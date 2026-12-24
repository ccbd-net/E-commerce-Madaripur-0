import React from 'react';
import {
  Grid,
  Home,
  MessageCircle,
  ShoppingCart,
  User,
} from 'lucide-react';
import { t } from '../lib/i18n';
import { ActiveView, Language } from '../lib/types';

interface Props {
  lang: Language;
  activeView: ActiveView;
  cartCount: number;
  onNavigate: (view: ActiveView) => void;
  onOpenCart: () => void;
  onOpenAssistant: () => void;
  onOpenAccount: () => void;
}

export const BottomNav: React.FC<Props> = ({
  lang,
  activeView,
  cartCount,
  onNavigate,
  onOpenCart,
  onOpenAssistant,
  onOpenAccount,
}) => {
  const itemClass = (active: boolean) =>
    `flex flex-col items-center justify-center min-h-[52px] gap-0.5 text-[10px] font-semibold transition-colors ${
      active ? 'text-[#F85606]' : 'text-slate-600 hover:text-[#0F172A]'
    }`;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 grid grid-cols-5 pb-safe shadow-[0_-2px_10px_rgba(15,23,42,0.06)] no-print">
      <button type="button" onClick={() => onNavigate('home')} className={itemClass(activeView === 'home')}>
        <Home className="h-5 w-5" />
        <span>{t(lang, 'হোম', 'Home')}</span>
      </button>
      <button
        type="button"
        onClick={() => onNavigate('categories')}
        className={itemClass(activeView === 'categories')}
      >
        <Grid className="h-5 w-5" />
        <span>{t(lang, 'ক্যাটাগরি', 'Categories')}</span>
      </button>
      <button type="button" onClick={onOpenCart} className={`relative ${itemClass(false)}`}>
        <div className="relative">
          <ShoppingCart className="h-5 w-5" />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] rounded-full bg-[#F85606] text-white text-[9px] font-bold flex items-center justify-center px-1 tabular-nums">
              {cartCount}
            </span>
          )}
        </div>
        <span>{t(lang, 'কার্ট', 'Cart')}</span>
      </button>
      <button type="button" onClick={onOpenAssistant} className={itemClass(false)}>
        <MessageCircle className="h-5 w-5" />
        <span>{t(lang, 'অ্যাসিস্ট্যান্ট', 'Assistant')}</span>
      </button>
      <button type="button" onClick={onOpenAccount} className={itemClass(false)}>
        <User className="h-5 w-5" />
        <span>{t(lang, 'অ্যাকাউন্ট', 'Account')}</span>
      </button>
    </nav>
  );
};
