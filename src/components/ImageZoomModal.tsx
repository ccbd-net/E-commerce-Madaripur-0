import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { t } from '../lib/i18n';
import { Language } from '../lib/types';

interface Props {
  lang: Language;
  images: string[];
  initialIndex?: number;
  title?: string;
  onClose: () => void;
}

export const ImageZoomModal: React.FC<Props> = ({
  lang,
  images,
  initialIndex = 0,
  title,
  onClose,
}) => {
  const safeImages = images.length > 0 ? images : [];
  const [idx, setIdx] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, safeImages.length - 1))
  );
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [idx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && safeImages.length > 1) {
        setIdx((p) => (p + 1) % safeImages.length);
      }
      if (e.key === 'ArrowLeft' && safeImages.length > 1) {
        setIdx((p) => (p - 1 + safeImages.length) % safeImages.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, safeImages.length]);

  if (safeImages.length === 0) return null;

  const currentSrc = safeImages[idx];

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.min(4, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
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
    if (!dragRef.current.active || zoom <= 1) return;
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

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/95 flex flex-col select-none"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white bg-black/50 backdrop-blur">
        <div className="min-w-0">
          <p className="text-sm font-bold truncate">
            {title || t(lang, 'ছবি জুম ভিউ', 'Image Zoom View')}
          </p>
          {safeImages.length > 1 && (
            <p className="text-[11px] text-white/70 tabular-nums">
              {idx + 1} / {safeImages.length}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
          aria-label="Close zoom"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Canvas Area */}
      <div
        className={`relative flex-1 overflow-hidden flex items-center justify-center touch-none ${
          zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => (zoom > 1 ? handleReset() : setZoom(2.2))}
      >
        <img
          src={currentSrc}
          alt={title || 'Product'}
          draggable={false}
          referrerPolicy="no-referrer"
          className="max-w-full max-h-full object-contain transition-transform duration-100 will-change-transform"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
          }}
        />

        {safeImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIdx((p) => (p - 1 + safeImages.length) % safeImages.length);
              }}
              className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center border border-white/20"
              aria-label="Previous image"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIdx((p) => (p + 1) % safeImages.length);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center border border-white/20"
              aria-label="Next image"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="px-4 py-3 bg-black/70 backdrop-blur space-y-3">
        {safeImages.length > 1 && (
          <div className="flex items-center justify-center gap-2">
            {safeImages.map((img, i) => (
              <button
                key={`${i}-${img.slice(0, 18)}`}
                type="button"
                onClick={() => setIdx(i)}
                className={`h-12 w-12 rounded-lg overflow-hidden border-2 transition-all ${
                  i === idx ? 'border-[#F85606] scale-105' : 'border-white/25 opacity-70'
                }`}
              >
                <img
                  src={img}
                  alt={`Thumb ${i + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="max-w-md mx-auto flex items-center gap-3 text-white">
          <button
            type="button"
            onClick={() => adjustZoom(-0.5)}
            disabled={zoom <= 1}
            className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center shrink-0"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={1}
            max={4}
            step={0.1}
            value={zoom}
            onChange={(e) => {
              const v = Number(e.target.value);
              setZoom(v);
              if (v === 1) setOffset({ x: 0, y: 0 });
            }}
            className="flex-1 accent-[#F85606]"
          />
          <button
            type="button"
            onClick={() => adjustZoom(0.5)}
            disabled={zoom >= 4}
            className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center shrink-0"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold tabular-nums w-11 text-right">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            aria-label="Reset zoom"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <p className="text-center text-[11px] text-white/60">
          {t(
            lang,
            'ডাবল-ট্যাপ বা স্লাইডার দিয়ে বড় করুন, জুম অবস্থায় টেনে সরান।',
            'Double-tap or drag the slider to zoom; drag image to pan.'
          )}
        </p>
      </div>
    </div>
  );
};
