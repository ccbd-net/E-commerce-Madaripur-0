import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { t } from '../lib/i18n';
import { Language } from '../lib/types';

export type CropAspect = '4:3' | '1:1';

interface Props {
  lang: Language;
  imageSrc: string;
  defaultAspect?: CropAspect;
  title?: string;
  maxOutputWidth?: number;
  onCancel: () => void;
  onSave: (dataUrl: string, sizeKB: number) => void;
}

export const ImageCropModal: React.FC<Props> = ({
  lang,
  imageSrc,
  defaultAspect = '4:3',
  title,
  maxOutputWidth = 480,
  onCancel,
  onSave,
}) => {
  const [aspect, setAspect] = useState<CropAspect>(defaultAspect);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [zoom, setZoom] = useState(1); // 1 = full photo fits inside frame (no crop)
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [bgColor, setBgColor] = useState<'#FFFFFF' | '#0F172A'>('#FFFFFF');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // Fixed logical preview dimensions for exact WYSIWYG export scaling
  const boxW = aspect === '4:3' ? 304 : 260;
  const boxH = aspect === '4:3' ? 228 : 260;

  useEffect(() => {
    setLoadError('');
    setNaturalSize(null);
    setRotation(0);
    setZoom(1);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setNaturalSize({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height });
    };
    img.onerror = () => {
      setLoadError(
        t(
          lang,
          'ছবিটি লোড করা যায়নি। অনুগ্রহ করে অন্য একটি ছবি নির্বাচন করুন।',
          'Could not load this image. Please try another photo.'
        )
      );
    };
    img.src = imageSrc;
  }, [imageSrc, lang]);

  const isSwapped = rotation === 90 || rotation === 270;
  const rotW = naturalSize ? (isSwapped ? naturalSize.h : naturalSize.w) : 1;
  const rotH = naturalSize ? (isSwapped ? naturalSize.w : naturalSize.h) : 1;

  const containScale = Math.min(boxW / rotW, boxH / rotH);
  const coverScale = Math.max(boxW / rotW, boxH / rotH);
  const coverZoomRatio = Math.min(3.5, Math.max(1, coverScale / Math.max(0.0001, containScale)));

  const drawW = (naturalSize ? naturalSize.w : 1) * containScale * zoom;
  const drawH = (naturalSize ? naturalSize.h : 1) * containScale * zoom;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleFitFull = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleFillFrame = () => {
    setZoom(Number(coverZoomRatio.toFixed(2)));
    setOffset({ x: 0, y: 0 });
  };

  const handleRotate = () => {
    setRotation((r) => (r + 90) % 360);
    setOffset({ x: 0, y: 0 });
  };

  const handleSave = () => {
    const img = imgRef.current;
    if (!img || !naturalSize) return;
    setSaving(true);
    setLoadError('');

    try {
      const baseOutW = aspect === '4:3' ? maxOutputWidth : Math.min(maxOutputWidth, 420);
      const baseOutH = aspect === '4:3' ? Math.round((baseOutW * 3) / 4) : baseOutW;

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const attempts = [
        { factor: 1, quality: 0.78 },
        { factor: 1, quality: 0.64 },
        { factor: 0.85, quality: 0.56 },
        { factor: 0.72, quality: 0.5 },
        { factor: 0.6, quality: 0.44 },
      ];

      for (const att of attempts) {
        const outW = Math.max(120, Math.round(baseOutW * att.factor));
        const outH = Math.max(120, Math.round(baseOutH * att.factor));
        const ratioX = outW / boxW;
        const ratioY = outH / boxH;

        canvas.width = outW;
        canvas.height = outH;
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, outW, outH);

        ctx.save();
        ctx.translate(outW / 2 + offset.x * ratioX, outH / 2 + offset.y * ratioY);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.drawImage(
          img,
          -(drawW * ratioX) / 2,
          -(drawH * ratioY) / 2,
          drawW * ratioX,
          drawH * ratioY
        );
        ctx.restore();

        const dataUrl = canvas.toDataURL('image/jpeg', att.quality);
        if (dataUrl.length <= 145000) {
          onSave(dataUrl, Math.round((dataUrl.length * 0.75) / 1024));
          return;
        }
      }

      setLoadError(
        t(
          lang,
          'ছবিটি কমপ্রেস করার পরও বড় হয়ে গেছে। অনুগ্রহ করে অন্য একটি ছবি চেষ্টা করুন।',
          'Image is still too large after compression (limit: 145 KB). Try another photo.'
        )
      );
    } catch {
      setLoadError(
        t(
          lang,
          'ছবিটি সেভ করা যায়নি। আবার চেষ্টা করুন।',
          'Could not export cropped image. Please try again.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-3 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold leading-tight">
              {title || t(lang, 'ছবি ক্রপ ও ছোট-বড় করুন', 'Crop & Resize Photo')}
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {t(
                lang,
                'আঙুল বা মাউস দিয়ে টেনে ছবি ঠিক করুন এবং ছোট-বড় করুন',
                'Drag to reposition and zoom to fit perfectly'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-white/10"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto">
          {/* Aspect Ratio Toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAspect('4:3');
                setOffset({ x: 0, y: 0 });
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${
                aspect === '4:3'
                  ? 'bg-[#F85606] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              {t(lang, '৪:৩ (পণ্য কার্ড)', '4:3 (Product Card)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setAspect('1:1');
                setOffset({ x: 0, y: 0 });
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${
                aspect === '1:1'
                  ? 'bg-[#0F172A] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              {t(lang, '১:১ (স্কয়ার / লোগো)', '1:1 (Square / Logo)')}
            </button>
          </div>

          {/* Interactive Crop Frame */}
          <div className="flex flex-col items-center justify-center">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                width: `${boxW}px`,
                height: `${boxH}px`,
                backgroundColor: bgColor,
              }}
              className="relative overflow-hidden rounded-xl border-2 border-[#F85606] shadow-inner cursor-grab active:cursor-grabbing touch-none select-none flex items-center justify-center"
            >
              {naturalSize ? (
                <img
                  src={imageSrc}
                  alt="Crop preview"
                  draggable={false}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: `${drawW}px`,
                    height: `${drawH}px`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg)`,
                    pointerEvents: 'none',
                  }}
                />
              ) : !loadError ? (
                <span className="text-xs font-semibold text-slate-400">
                  {t(lang, 'ছবি লোড হচ্ছে...', 'Loading photo...')}
                </span>
              ) : null}

              {/* Subtle rule-of-thirds guides */}
              <div className="pointer-events-none absolute inset-0 border border-white/40 grid grid-cols-3 grid-rows-3">
                <div className="border-r border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-r border-b border-white/25" />
                <div className="border-b border-white/25" />
                <div className="border-r border-white/25" />
                <div className="border-r border-white/25" />
                <div />
              </div>
            </div>
          </div>

          {/* Zoom Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
              <span>{t(lang, 'জুম (ছোট-বড় করুন)', 'Zoom (Shrink / Enlarge)')}</span>
              <span className="font-mono text-[#F85606]">{Math.round(zoom * 100)}%</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={0.5}
                max={3.5}
                step={0.02}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-[#F85606] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.1).toFixed(2))))}
                className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Quick Actions: Fit (No Crop) / Fill / Rotate / Bg */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleFitFull}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 py-2 text-[11px] font-bold text-emerald-800"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>{t(lang, 'পুরো ছবি ফিট', 'Fit Full')}</span>
            </button>
            <button
              type="button"
              onClick={handleFillFrame}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 py-2 text-[11px] font-bold text-[#0F172A]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{t(lang, 'ফ্রেম ভরাট', 'Fill Frame')}</span>
            </button>
            <button
              type="button"
              onClick={handleRotate}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 py-2 text-[11px] font-bold text-[#0F172A]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>{t(lang, 'ঘোরান', 'Rotate')}</span>
            </button>
          </div>

          {/* Background Fill Swatch */}
          <div className="flex items-center justify-between text-[11px] text-slate-600 px-0.5">
            <span className="font-semibold">
              {t(lang, 'ফাঁকা জায়গার ব্যাকগ্রাউন্ড:', 'Empty border background:')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBgColor('#FFFFFF')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold border ${
                  bgColor === '#FFFFFF'
                    ? 'border-[#F85606] bg-orange-50 text-[#D04100]'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <span className="h-3 w-3 rounded-full border border-slate-300 bg-white" />
                {t(lang, 'সাদা', 'White')}
              </button>
              <button
                type="button"
                onClick={() => setBgColor('#0F172A')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold border ${
                  bgColor === '#0F172A'
                    ? 'border-[#F85606] bg-orange-50 text-[#D04100]'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <span className="h-3 w-3 rounded-full bg-[#0F172A]" />
                {t(lang, 'কালো', 'Dark')}
              </button>
            </div>
          </div>

          {loadError && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {loadError}
            </p>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-100 py-2.5 text-xs font-bold text-slate-700"
          >
            {t(lang, 'বাতিল', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !naturalSize}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F85606] hover:bg-[#D04100] disabled:opacity-60 text-white py-2.5 text-xs font-extrabold shadow-sm"
          >
            <Check className="h-4 w-4" />
            <span>
              {saving
                ? '...'
                : t(lang, 'ক্রপ করে যুক্ত করুন', 'Save & Use Photo')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
