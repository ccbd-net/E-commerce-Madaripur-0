/**
 * Compresses an uploaded/captured image via HTML5 Canvas into a JPEG data URL
 * strictly under 145,000 chars so it stores safely in Firestore (free Spark plan).
 */
export async function compressImageToDataUrl(
  file: File,
  maxSide = 480
): Promise<{ dataUrl: string; sizeKB: number }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to read image file'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    let width = Math.max(1, Math.round(img.width * scale));
    let height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    const attempts: { quality: number; factor: number }[] = [
      { quality: 0.72, factor: 1 },
      { quality: 0.56, factor: 1 },
      { quality: 0.5, factor: 0.85 },
      { quality: 0.45, factor: 0.7 },
    ];

    for (const attempt of attempts) {
      canvas.width = Math.max(1, Math.round(width * attempt.factor));
      canvas.height = Math.max(1, Math.round(height * attempt.factor));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= 145000) {
        return {
          dataUrl,
          sizeKB: Math.round((dataUrl.length * 0.75) / 1024),
        };
      }
    }

    throw new Error('Image is still too large after compression (limit: 145 KB). Please try another photo.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
