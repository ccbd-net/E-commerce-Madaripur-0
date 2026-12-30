import React from 'react';
import {
  HelpCircle,
  LogOut,
  QrCode,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { t } from '../lib/i18n';
import { ActiveView, Language, UserProfile } from '../lib/types';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

interface Props {
  lang: Language;
  user: UserProfile | null;
  authLoading: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onNavigate: (view: ActiveView) => void;
  onBecomeSeller: () => void;
  onOpenInstallQR: () => void;
}

export const AccountModal: React.FC<Props> = ({
  lang,
  user,
  authLoading,
  onClose,
  onSignIn,
  onSignOut,
  onNavigate,
  onBecomeSeller,
  onOpenInstallQR,
}) => {
  const roleLabel =
    user?.role === 'admin'
      ? 'Super Admin'
      : user?.role === 'seller'
      ? t(lang, 'সেলার', 'Seller')
      : t(lang, 'গ্রাহক', 'Customer');

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="w-full max-w-sm bg-white rounded-t-2xl sm:rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 bg-[#0F172A] text-white">
          <h3 className="text-sm font-bold">{t(lang, 'আমার অ্যাকাউন্ট', 'My Account')}</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {user ? (
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-[#F85606] text-white flex items-center justify-center font-bold text-lg">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-bold text-sm text-[#0F172A] truncate">{user.displayName}</p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
                <p className="text-[11px] font-bold text-[#F85606] mt-0.5">{roleLabel}</p>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-3 pb-4 border-b border-slate-100">
              <p className="text-sm text-slate-600">
                {t(
                  lang,
                  'অর্ডার ট্র্যাক ও সেলার সুবিধা পেতে Google অ্যাকাউন্ট দিয়ে লগইন করুন।',
                  'Sign in with Google to track orders, check out, or manage a shop.'
                )}
              </p>
              <GoogleSignInButton
                onClick={onSignIn}
                loading={authLoading}
                label={t(lang, 'Google দিয়ে লগইন', 'Sign in with Google')}
                className="w-full"
              />
            </div>
          )}

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('track');
              }}
              className="w-full flex items-center gap-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
            >
              <Truck className="h-4 w-4 text-[#F85606]" />
              {t(lang, 'অর্ডার ট্র্যাক করুন', 'Track My Orders')}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                if (user && (user.role === 'seller' || user.role === 'admin')) {
                  onNavigate('seller');
                } else {
                  onBecomeSeller();
                }
              }}
              className="w-full flex items-center gap-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
            >
              <Store className="h-4 w-4 text-[#F85606]" />
              {user && (user.role === 'seller' || user.role === 'admin')
                ? t(lang, 'সেলার প্যানেল', 'Seller Panel')
                : t(lang, 'সেলার হন / অ্যাকাউন্ট খুলুন', 'Become a Seller')}
            </button>

            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('admin');
                }}
                className="w-full flex items-center gap-2.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-white"
              >
                <ShieldCheck className="h-4 w-4 text-[#F85606]" />
                Super Admin Dashboard
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('help');
              }}
              className="w-full flex items-center gap-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
            >
              <HelpCircle className="h-4 w-4 text-slate-500" />
              {t(lang, 'সাহায্য ও ডেলিভারি তথ্য', 'Help & Delivery Info')}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInstallQR();
              }}
              className="w-full flex items-center gap-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
            >
              <QrCode className="h-4 w-4 text-[#F85606]" />
              {t(lang, 'QR কোড ও অ্যাপ ইনস্টল', 'QR Code & Install App')}
            </button>

            <PWAInstallButton lang={lang} variant="panel" />
          </div>

          {user && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 py-2.5 text-sm font-bold transition-colors"
            >
              <LogOut className="h-4 w-4" />
              {t(lang, 'লগআউট করুন', 'Logout')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
