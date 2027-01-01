import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { formatBDT, t } from '../lib/i18n';
import { Language } from '../lib/types';

interface Props {
  lang: Language;
  images: string[];
  title?: string;
  price?: number;
  shopName?: string;
  onClose: () => void;
}

export const SlideshowCreatorModal: React.FC<Props> = ({
  lang,
  images,
  title = '',
  price,
  shopName = '',
  onClose,
}) => {
  const validImages = images.filter(Boolean).slice(0, 3);
  const [caption, setCaption] = useState(title);
  const [priceText, setPriceText] = useState(
    typeof price === 'number' && price > 0 ? formatBDT(price) : ''
  );
  const [brandText, setBrandText] = useState(shopName || 'Madaripur-E-Commerce');
  const [durationSec, setDurationSec] = useState(7);
  const [playing, setPlaying] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exportSuccess, setExportSuccess] = useState('');

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const totalMs = Math.max(2, Math.min(7, durationSec)) * 1000;

  useEffect(() => {
    setElapsedMs(0);
  }, [durationSec, validImages.length]);

  useEffect(() => {
    if (!playing || validImages.length === 0) {
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dt = ts - lastTsRef.current;
      lastTsRef.current = ts;
      setElapsedMs((prev) => (prev + dt) % totalMs);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, totalMs, validImages.length]);

  const segMs = validImages.length > 0 ? totalMs / validImages.length : totalMs;
  const currentIdx =
    validImages.length > 0
      ? Math.min(validImages.length - 1, Math.floor(elapsedMs / segMs))
      : 0;
  const segProgress = segMs > 0 ? (elapsedMs % segMs) / segMs : 0;
  const totalProgress = totalMs > 0 ? (elapsedMs / totalMs) * 100 : 0;

  const loadImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });

  const handleDownloadWebM = async () => {
    if (validImages.length === 0) return;
    setExportError('');
    setExportSuccess('');

    if (
      typeof MediaRecorder === 'undefined' ||
      !HTMLCanvasElement.prototype.captureStream
    ) {
      setExportError(
        t(
          lang,
          'আপনার ব্রাউজারে ভিডিও ডাউনলোড সাপোর্ট করে না। অনুগ্রহ করে স্ক্রিন রেকর্ড করুন অথবা Chrome ব্যবহার করুন।',
          'Video export is not supported in this browser. Please use Chrome or screen-record the preview.'
        )
      );
      return;
    }

    setExporting(true);
    try {
      const loadedImgs = await Promise.all(validImages.map(loadImage));
      const width = 720;
      const height = 540;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const preferredTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const stream = canvas.captureStream(30);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
      });

      const drawFrame = (ms: number) => {
        const sMs = totalMs / loadedImgs.length;
        const i = Math.min(loadedImgs.length - 1, Math.floor(ms / sMs));
        const nextI = (i + 1) % loadedImgs.length;
        const localP = Math.min(1, Math.max(0, (ms % sMs) / sMs));
        const img = loadedImgs[i];

        ctx.fillStyle = '#0F172A';
        ctx.fillRect(0, 0, width, height);

        const drawKenBurns = (image: HTMLImageElement, alpha: number, p: number) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          const scale = Math.max(width / image.width, height / image.height) * (1 + p * 0.08);
          const dw = image.width * scale;
          const dh = image.height * scale;
          ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
          ctx.restore();
        };

        drawKenBurns(img, 1, localP);
        if (loadedImgs.length > 1 && localP > 0.8) {
          const fade = (localP - 0.8) / 0.2;
          drawKenBurns(loadedImgs[nextI], fade, 0);
        }

        // Gradient overlay
        const grad = ctx.createLinearGradient(0, height * 0.55, 0, height);
        grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
        grad.addColorStop(1, 'rgba(15, 23, 42, 0.86)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, height * 0.55, width, height * 0.45);

        // Brand badge
        if (brandText.trim()) {
          ctx.fillStyle = 'rgba(248, 86, 6, 0.95)';
          ctx.fillRect(28, 24, Math.min(340, brandText.length * 11 + 28), 34);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 17px sans-serif';
          ctx.fillText(brandText.slice(0, 32), 42, 47);
        }

        // Caption + Price
        if (caption.trim()) {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 28px sans-serif';
          ctx.fillText(caption.slice(0, 38), 28, height - 62);
        }
        if (priceText.trim()) {
          ctx.fillStyle = '#FCD34D';
          ctx.font = 'bold 30px sans-serif';
          ctx.fillText(priceText.slice(0, 20), 28, height - 24);
        }

        // Progress bar
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(0, height - 6, width, 6);
        ctx.fillStyle = '#F85606';
        ctx.fillRect(0, height - 6, (width * ms) / totalMs, 6);
      };

      recorder.start();
      const startPerf = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const ms = performance.now() - startPerf;
          if (ms >= totalMs) {
            drawFrame(totalMs);
            resolve();
            return;
          }
          drawFrame(ms);
          setTimeout(step, 33);
        };
        step();
      });

      recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `madaripur-slideshow-${durationSec}s.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      setExportSuccess(
        t(
          lang,
          `${durationSec} সেকেন্ডের স্লাইডশো ভিডিও ডাউনলোড হয়েছে!`,
          `${durationSec}-second slideshow video downloaded!`
        )
      );
    } catch {
      setExportError(
        t(
          lang,
          'কিছু ছবির কারণে ভিডিও এক্সপোর্ট ব্যর্থ হয়েছে। ফোনের গ্যালারি থেকে ছবি আপলোড করে চেষ্টা করুন।',
          'Could not export video due to image CORS restrictions. Try uploading photos directly from your device.'
        )
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] bg-black/75 flex items-center justify-center p-3">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-lg bg-[#F85606]/10 text-[#F85606] flex items-center justify-center">
              <Film className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                {t(lang, '৭-সেকেন্ড স্লাইডশো ক্রিয়েটর', '7-Second Slideshow Creator')}
              </h3>
              <p className="text-[11px] text-slate-500">
                {t(
                  lang,
                  `সর্বোচ্চ ৩টি ছবি · ${durationSec} সেকেন্ড`,
                  `Up to 3 photos · ${durationSec} seconds`
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full hover:bg-slate-100 flex items-center justify-center"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {validImages.length === 0 ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800 text-center">
              {t(
                lang,
                'প্রথমে অন্তত ১টি (সর্বোচ্চ ৩টি) পণ্যের ছবি যোগ করুন।',
                'Please add at least 1 (up to 3) product photo first.'
              )}
            </div>
          ) : (
            <>
              {/* Live Slideshow Stage */}
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#0F172A] shadow-inner">
                {validImages.map((src, i) => {
                  const isActive = i === currentIdx;
                  return (
                    <img
                      key={`${i}-${src.slice(0, 16)}`}
                      src={src}
                      alt={`Slide ${i + 1}`}
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                        isActive ? 'opacity-100' : 'opacity-0'
                      }`}
                      style={
                        isActive
                          ? { transform: `scale(${1 + segProgress * 0.08})` }
                          : undefined
                      }
                    />
                  );
                })}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-transparent to-transparent" />

                {brandText.trim() && (
                  <span className="absolute top-3 left-3 rounded-md bg-[#F85606] text-white text-[11px] font-bold px-2.5 py-1 shadow">
                    {brandText}
                  </span>
                )}

                <div className="absolute bottom-4 left-3 right-3 text-white">
                  {caption.trim() && (
                    <p className="text-sm sm:text-base font-bold line-clamp-1 drop-shadow">
                      {caption}
                    </p>
                  )}
                  {priceText.trim() && (
                    <p className="text-base sm:text-lg font-extrabold text-amber-300 drop-shadow tabular-nums">
                      {priceText}
                    </p>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/30">
                  <div
                    className="h-full bg-[#F85606] transition-none"
                    style={{ width: `${Math.min(100, Math.max(0, totalProgress))}%` }}
                  />
                </div>
              </div>

              {/* Playback Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] text-white px-3 py-2 text-xs font-bold"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? t(lang, 'পজ', 'Pause') : t(lang, 'প্লে', 'Play')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setElapsedMs(0);
                    setPlaying(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t(lang, 'শুরু থেকে', 'Restart')}
                </button>
                <span className="ml-auto text-xs font-bold text-slate-600 tabular-nums">
                  {(elapsedMs / 1000).toFixed(1)}s / {durationSec}.0s
                </span>
              </div>

              {/* Duration Slider */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                  <span>{t(lang, 'মোট সময়কাল (সর্বোচ্চ ৭ সেকেন্ড)', 'Duration (max 7 seconds)')}</span>
                  <span className="text-[#F85606] tabular-nums">{durationSec}s</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={7}
                  step={1}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="w-full accent-[#F85606]"
                />
              </div>

              {/* Overlay Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {t(lang, 'পণ্যের শিরোনাম', 'Product Title')}
                  </label>
                  <input
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder={t(lang, 'যেমন: খাঁটি খেজুরের গুড়', 'e.g. Pure Khejur Gur')}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {t(lang, 'দাম / অফার টেক্সট', 'Price / Offer Text')}
                  </label>
                  <input
                    value={priceText}
                    onChange={(e) => setPriceText(e.target.value)}
                    placeholder={t(lang, 'যেমন: মাত্র ৳780', 'e.g. Only ৳780')}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {t(lang, 'দোকানের নাম (ব্যাজ)', 'Shop Badge')}
                  </label>
                  <input
                    value={brandText}
                    onChange={(e) => setBrandText(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {exportError && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">
                  {exportError}
                </div>
              )}
              {exportSuccess && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-700 font-semibold">
                  {exportSuccess}
                </div>
              )}

              <button
                type="button"
                onClick={handleDownloadWebM}
                disabled={exporting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F85606] hover:bg-[#e04b04] disabled:opacity-60 text-white py-2.5 text-xs font-bold shadow-sm"
              >
                <Download className="h-4 w-4" />
                {exporting
                  ? t(lang, 'ভিডিও তৈরি হচ্ছে... অপেক্ষা করুন', 'Rendering video... please wait')
                  : t(lang, `${durationSec}-সেকেন্ড ভিডিও ডাউনলোড (WebM)`, `Download ${durationSec}s Video (WebM)`)}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
