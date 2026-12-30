import React from 'react';
import {
  HelpCircle,
  LogOut,
  MapPin,
  QrCode,
  Search,
  ShoppingCart,
  Store,
  Truck,
  UserCheck,
} from 'lucide-react';
import { UPAZILAS } from '../lib/constants';
import { formatBDT, t } from '../lib/i18n';
import { ActiveView, CategoryInfo, Language, UpazilaId, UserProfile } from '../lib/types';
import { BrandLogo } from './BrandLogo';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

interface Props {
  lang: Language;
  onToggleLang: () => void;
  search: string;
  onSearchChange: (val: string) => void;
  categories: CategoryInfo[];
  category: string;
  onCategoryChange: (cat: string) => void;
  upazila: UpazilaId;
  onUpazilaChange: (u: UpazilaId) => void;
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (view: ActiveView) => void;
  user: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenAccount: () => void;
  onBecomeSeller: () => void;
  onOpenInstallQR: () => void;
  pendingSellerOrdersCount?: number;
}

export const Header: React.FC<Props> = ({
  lang,
  onToggleLang,
  search,
  onSearchChange,
  categories,
  category,
  onCategoryChange,
  upazila,
  onUpazilaChange,
  cartCount,
  onOpenCart,
  onNavigate,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  onOpenAccount,
  onBecomeSeller,
  onOpenInstallQR,
  pendingSellerOrdersCount = 0,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-[#F85606] text-white shadow-md no-print">
      {/* Compact Utility Strip */}
      <div className="bg-[#D04100] text-[11px] sm:text-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-7 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBecomeSeller}
              className="inline-flex items-center gap-1 font-semibold hover:underline whitespace-nowrap shrink-0"
            >
              <Store className="h-3 w-3 shrink-0" />
              <span>{t(lang, 'সেলার হন', 'Become a Seller')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="inline-flex items-center gap-1 hover:underline whitespace-nowrap shrink-0"
            >
              <Truck className="h-3 w-3 shrink-0" />
              <span>{t(lang, 'অর্ডার ট্র্যাক', 'Track Order')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('help')}
              className="hidden sm:inline-flex items-center gap-1 hover:underline whitespace-nowrap shrink-0"
            >
              <HelpCircle className="h-3 w-3 shrink-0" />
              <span>{t(lang, 'সাহায্য', 'Help')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton lang={lang} variant="header" />
            <button
              type="button"
              onClick={onOpenInstallQR}
              className="inline-flex items-center gap-1 rounded bg-white/15 hover:bg-white/25 px-2 py-0.5 font-semibold whitespace-nowrap shrink-0 transition-colors"
              aria-label={t(lang, 'অ্যাপ ইনস্টল ও QR কোড', 'Install App & QR Code')}
            >
              <QrCode className="h-3 w-3 shrink-0" />
              <span>{t(lang, 'অ্যাপ / QR', 'App / QR')}</span>
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="rounded bg-white/15 hover:bg-white/25 px-2 py-0.5 font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap md:flex-nowrap items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center shrink-0 focus:outline-none"
          aria-label="Madaripur-E-Commerce Home"
        >
          <BrandLogo />
        </button>

        {/* Upazila selector */}
        <label className="hidden lg:flex items-center gap-1 bg-white/15 hover:bg-white/20 rounded-lg px-2 py-1.5 text-xs font-medium shrink-0 cursor-pointer">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <select
            value={upazila}
            onChange={(e) => onUpazilaChange(e.target.value as UpazilaId)}
            className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
            aria-label="Select Upazila"
          >
            {UPAZILAS.map((u) => (
              <option key={u.id} value={u.id} className="text-[#0F172A]">
                {lang === 'bn' ? `${u.nameBn} (${formatBDT(u.fee)})` : `${u.nameEn} (${formatBDT(u.fee)})`}
              </option>
            ))}
          </select>
        </label>

        {/* Search & Category Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
          className="order-3 md:order-2 w-full md:flex-1 flex items-center bg-white rounded-lg overflow-hidden shadow-sm min-w-0"
        >
          <select
            value={category}
            onChange={(e) => {
              onCategoryChange(e.target.value);
              onNavigate('home');
            }}
            className="hidden sm:block bg-slate-100 text-[#0F172A] text-xs font-semibold px-2.5 py-2.5 border-r border-slate-200 focus:outline-none cursor-pointer shrink-0 max-w-[130px]"
            aria-label="Filter category"
          >
            <option value="all">{t(lang, 'সব ক্যাটাগরি', 'All')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'bn' ? c.nameBn : c.nameEn}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t(
              lang,
              'মাদারীপুরে পণ্য বা সেলার খুঁজুন...',
              'Search products or local sellers...'
            )}
            className="flex-1 min-w-0 px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            className="bg-[#0F172A] hover:bg-slate-800 text-white px-3.5 py-2.5 flex items-center justify-center shrink-0 transition-colors"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        {/* Right Action Controls */}
        <div className="order-2 md:order-3 ml-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {user && (user.role === 'seller' || user.role === 'admin') && (
            <button
              type="button"
              onClick={() => onNavigate('seller')}
              className="relative hidden sm:inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Store className="h-3.5 w-3.5" />
              <span>{t(lang, 'সেলার', 'Seller')}</span>
              {pendingSellerOrdersCount > 0 && (
                <span className="ml-0.5 min-w-[16px] h-[16px] rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center px-1 tabular-nums">
                  {pendingSellerOrdersCount}
                </span>
              )}
            </button>
          )}
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-[#0F172A] hover:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#F85606]" />
              <span>Admin</span>
            </button>
          )}

          {/* Cart Button */}
          <button
            type="button"
            onClick={onOpenCart}
            className="relative inline-flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 p-2 transition-colors shrink-0"
            aria-label={t(lang, 'কার্ট', 'Cart')}
          >
            <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#0F172A] text-white text-[10px] font-bold flex items-center justify-center px-1 tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          {/* 1-Click Auth / Logout */}
          {user ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1.5 text-xs font-semibold max-w-[110px] sm:max-w-[140px] transition-colors"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover shrink-0 border border-white/50"
                  />
                ) : (
                  <span className="h-5 w-5 rounded-full bg-[#0F172A] text-white text-[10px] flex items-center justify-center font-bold shrink-0">
                    {user.displayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="truncate hidden sm:inline">{user.displayName.split(' ')[0]}</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title={t(lang, 'লগআউট', 'Logout')}
                aria-label={t(lang, 'লগআউট', 'Logout')}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-2 py-1.5 text-xs font-semibold shrink-0 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{t(lang, 'লগআউট', 'Logout')}</span>
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={onSignIn}
              loading={authLoading}
              label={t(lang, 'লগইন', 'Sign in')}
              className="!py-1.5 !px-2.5 !text-xs !border-0 shadow-sm"
            />
          )}
        </div>
      </div>

      {/* Mobile Upazila bar (compact, single line) */}
      <div className="lg:hidden bg-[#0F172A] text-white/90 text-[11px] px-3 py-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="h-3 w-3 text-[#F85606] shrink-0" />
          <span className="truncate">{t(lang, 'ডেলিভারি:', 'Deliver to:')}</span>
          <select
            value={upazila}
            onChange={(e) => onUpazilaChange(e.target.value as UpazilaId)}
            className="bg-transparent text-white font-semibold focus:outline-none truncate"
          >
            {UPAZILAS.map((u) => (
              <option key={u.id} value={u.id} className="text-[#0F172A]">
                {lang === 'bn' ? `${u.nameBn} — ${formatBDT(u.fee)}` : `${u.nameEn} — ${formatBDT(u.fee)}`}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('help')}
          className="text-white/80 hover:text-white shrink-0 font-medium"
        >
          {t(lang, 'সাহায্য', 'Help')}
        </button>
      </div>
    </header>
  );
};
