import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { t } from '../lib/i18n';
import { Language } from '../lib/types';

export const PWAInstallButton: React.FC<{ lang: Language; variant?: 'header' | 'panel' }> = ({
  lang,
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const baseClass =
    variant === 'header'
      ? 'inline-flex items-center gap-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0'
      : 'w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-4 py-2.5 text-sm font-semibold transition-colors';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{t(lang, 'অ্যাপ ইনস্টল', 'Install App')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseClass}>
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>{t(lang, 'অ্যাপ ইনস্টল', 'Install App')}</span>
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-[#0F172A]">
                  {t(lang, 'আইফোনে ইনস্টল করুন', 'Install on iPhone / iPad')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t(
                  lang,
                  '১. Safari ব্রাউজারের Share বাটনে ট্যাপ করুন।\n২. নিচে স্ক্রল করে "Add to Home Screen" নির্বাচন করুন।',
                  '1. Tap the Share button in Safari.\n2. Scroll down and choose "Add to Home Screen".'
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#F85606] py-2 text-sm font-semibold text-white"
              >
                {t(lang, 'বুঝেছি', 'Got it')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
