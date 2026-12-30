import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  LogOut,
  Mail,
  QrCode,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  buildSubscriptionPlans,
  DEFAULT_PLATFORM_SETTINGS,
  SUBSCRIPTION_PLAN_MAP,
} from '../lib/constants';
import { formatBDT, formatTimestamp, t } from '../lib/i18n';
import {
  ActiveView,
  Language,
  PaymentMethod,
  PlatformSettings,
  SellerSubscription,
  SubscriptionPlanId,
  UserProfile,
} from '../lib/types';
import { GoogleSignInButton } from './GoogleSignInButton';

export type AuthPortalTab = 'customer' | 'seller' | 'admin' | 'install';

interface SubscriptionFormProps {
  lang: Language;
  selectedPlan: SubscriptionPlanId;
  onSelectPlan: (id: SubscriptionPlanId) => void;
  user: UserProfile;
  platformSettings?: PlatformSettings;
  latestSubscription: SellerSubscription | null;
  isActive: boolean;
  onSubmitSubscription: (data: {
    plan: SubscriptionPlanId;
    phone: string;
    paymentMethod: Exclude<PaymentMethod, 'cod'>;
    trxId: string;
  }) => Promise<void>;
  onOpenSellerPanel?: () => void;
}

export const SellerSubscriptionBox: React.FC<SubscriptionFormProps> = ({
  lang,
  selectedPlan,
  onSelectPlan,
  user,
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  latestSubscription,
  isActive,
  onSubmitSubscription,
  onOpenSellerPanel,
}) => {
  const [phone, setPhone] = useState(user.phone || '');
  const [method, setMethod] = useState<Exclude<PaymentMethod, 'cod'>>('bkash');
  const [trxId, setTrxId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const dynamicPlans = buildSubscriptionPlans(platformSettings);
  const plan =
    dynamicPlans.find((p) => p.id === selectedPlan) ||
    dynamicPlans[0];
  const paymentNumbers = {
    bkash: platformSettings.bkashNumber || DEFAULT_PLATFORM_SETTINGS.bkashNumber,
    nagad: platformSettings.nagadNumber || DEFAULT_PLATFORM_SETTINGS.nagadNumber,
    rocket: platformSettings.rocketNumber || DEFAULT_PLATFORM_SETTINGS.rocketNumber,
  };

  if (isActive && latestSubscription) {
    return (
      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5 text-center">
        <CheckCircle2 className="h-9 w-9 text-emerald-600 mx-auto" />
        <h4 className="text-sm font-bold text-emerald-900">
          {t(lang, 'আপনার সেলার সাবস্ক্রিপশন সক্রিয়!', 'Your Seller Subscription is Active!')}
        </h4>
        <p className="text-xs text-emerald-800">
          {lang === 'bn'
            ? SUBSCRIPTION_PLAN_MAP[latestSubscription.plan]?.nameBn
            : SUBSCRIPTION_PLAN_MAP[latestSubscription.plan]?.nameEn}{' '}
          · {t(lang, 'মেয়াদ:', 'Expires:')} <strong>{formatTimestamp(latestSubscription.expiresAt)}</strong>
        </p>
        {onOpenSellerPanel && (
          <button
            type="button"
            onClick={onOpenSellerPanel}
            className="w-full rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white py-2.5 text-xs font-bold"
          >
            {t(lang, 'সেলার প্যানেলে প্রবেশ করুন', 'Open Seller Panel')}
          </button>
        )}
      </div>
    );
  }

  if (latestSubscription?.status === 'pending') {
    return (
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2 text-center">
        <Clock className="h-8 w-8 text-amber-600 mx-auto" />
        <h4 className="text-sm font-bold text-amber-900">
          {t(lang, 'সাবস্ক্রিপশন যাচাইয়ের অপেক্ষায়', 'Subscription Pending Approval')}
        </h4>
        <p className="text-xs text-amber-800">
          {lang === 'bn'
            ? SUBSCRIPTION_PLAN_MAP[latestSubscription.plan]?.nameBn
            : SUBSCRIPTION_PLAN_MAP[latestSubscription.plan]?.nameEn}{' '}
          ({formatBDT(latestSubscription.amount)}) · <span className="uppercase">{latestSubscription.paymentMethod}</span>
        </p>
        <p className="text-[11px] font-mono text-amber-900">TrxID: {latestSubscription.trxId}</p>
        <p className="text-[11px] text-amber-700">
          {t(
            lang,
            'অ্যাডমিন যাচাই করে অনুমোদন দিলে আপনার সেলার প্যানেল সাথে সাথে চালু হয়ে যাবে।',
            'Your Seller Panel will unlock automatically once Super Admin verifies your payment.'
          )}
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (phone.trim().length < 8) {
      setErr(t(lang, 'সঠিক মোবাইল নম্বর দিন।', 'Enter a valid mobile number.'));
      return;
    }
    if (trxId.trim().length < 4) {
      setErr(t(lang, 'সঠিক TrxID লিখুন।', 'Enter a valid TrxID.'));
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitSubscription({
        plan: selectedPlan,
        phone: phone.trim(),
        paymentMethod: method,
        trxId: trxId.trim(),
      });
      setTrxId('');
    } catch (eObj) {
      setErr(eObj instanceof Error ? eObj.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {latestSubscription?.status === 'rejected' && (
        <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          {t(lang, 'পূর্বের আবেদনটি বাতিল হয়েছিল। সঠিক TrxID দিয়ে আবার জমা দিন।', 'Previous request was rejected. Please resubmit with a valid TrxID.')}
        </p>
      )}
      {latestSubscription?.status === 'expired' && (
        <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {t(lang, 'আপনার সাবস্ক্রিপশনের মেয়াদ শেষ হয়েছে। নতুন মেয়াদ নিন।', 'Your subscription has expired. Please renew below.')}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {dynamicPlans.map((p) => {
          const active = selectedPlan === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPlan(p.id)}
              className={`relative rounded-xl border p-2.5 text-left transition-all ${
                active
                  ? 'border-[#F85606] bg-orange-50 ring-1 ring-[#F85606]/40'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              {p.badgeBn && (
                <span className="inline-block text-[9px] font-bold bg-[#F85606] text-white px-1.5 py-0.5 rounded mb-1">
                  {lang === 'bn' ? p.badgeBn : p.badgeEn}
                </span>
              )}
              <p className="text-xs font-bold text-[#0F172A] leading-tight">
                {lang === 'bn' ? p.nameBn : p.nameEn}
              </p>
              <p className="text-sm font-extrabold text-[#F85606] tabular-nums mt-0.5">
                {formatBDT(p.price)}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {lang === 'bn' ? p.durationBn : p.durationEn}
              </p>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">
            {t(lang, 'নির্বাচিত প্যাকেজ:', 'Selected:')} <strong>{lang === 'bn' ? plan.nameBn : plan.nameEn}</strong>
          </span>
          <span className="font-extrabold text-[#F85606] tabular-nums">{formatBDT(plan.price)}</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(['bkash', 'nagad', 'rocket'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`rounded-lg border py-1.5 text-xs font-bold uppercase transition-colors ${
                method === m
                  ? 'border-[#F85606] bg-white text-[#F85606]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-slate-700">
          {t(lang, 'Send Money করুন:', 'Send Money to:')}{' '}
          <strong className="font-mono text-[#0F172A]">{paymentNumbers[method]}</strong>
        </p>

        <div className="grid sm:grid-cols-2 gap-2">
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t(lang, 'আপনার মোবাইল নম্বর *', 'Your phone *')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
          />
          <input
            type="text"
            required
            value={trxId}
            onChange={(e) => setTrxId(e.target.value)}
            placeholder={t(lang, 'পেমেন্ট TrxID *', 'Payment TrxID *')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono focus:border-[#F85606] focus:outline-none"
          />
        </div>

        {err && <p className="text-xs font-semibold text-rose-700">{err}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#0F172A] hover:bg-[#F85606] disabled:opacity-60 text-white py-2.5 text-xs font-bold transition-colors"
        >
          {submitting
            ? '...'
            : t(
                lang,
                `সাবস্ক্রিপশন আবেদন জমা দিন (${formatBDT(plan.price)})`,
                `Submit Subscription Request (${formatBDT(plan.price)})`
              )}
        </button>
      </div>
    </form>
  );
};

interface EmailAuthBoxProps {
  lang: Language;
  defaultOpen?: boolean;
  loading: boolean;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailRegister: (name: string, email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
}

const EmailPasswordAuthBox: React.FC<EmailAuthBoxProps> = ({
  lang,
  defaultOpen = false,
  loading,
  onEmailSignIn,
  onEmailRegister,
  onPasswordReset,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localMsg, setLocalMsg] = useState('');
  const [localErr, setLocalErr] = useState('');

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr('');
    setLocalMsg('');
    if (!email.trim().includes('@')) {
      setLocalErr(t(lang, 'সঠিক ইমেইল দিন।', 'Enter a valid email address.'));
      return;
    }
    if (password.length < 6) {
      setLocalErr(t(lang, 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'Password must be at least 6 characters.'));
      return;
    }
    if (mode === 'signup' && name.trim().length < 2) {
      setLocalErr(t(lang, 'আপনার পূর্ণ নাম লিখুন।', 'Enter your full name.'));
      return;
    }
    try {
      if (mode === 'login') {
        await onEmailSignIn(email, password);
      } else {
        await onEmailRegister(name, email, password);
      }
    } catch {
      // handled & displayed via authError banner
    }
  };

  const handleReset = async () => {
    setLocalErr('');
    setLocalMsg('');
    if (!email.trim().includes('@')) {
      setLocalErr(t(lang, 'পাসওয়ার্ড রিসেট করতে আগে ইমেইল লিখুন।', 'Enter your email first to reset password.'));
      return;
    }
    try {
      await onPasswordReset(email);
      setLocalMsg(
        t(
          lang,
          'রিসেট লিংক ইমেইলে পাঠানো হয়েছে (Inbox/Spam দেখুন)।',
          'Password reset email sent (check Inbox/Spam).'
        )
      );
    } catch {
      // handled via authError banner
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 py-2.5 text-xs font-bold text-[#0F172A] transition-colors"
      >
        <Mail className="h-3.5 w-3.5 text-[#F85606]" />
        <span>
          {t(
            lang,
            'ইমেইল ও পাসওয়ার্ড দিয়ে লগইন / অ্যাকাউন্ট খুলুন',
            'Login / Sign up with Email & Password'
          )}
        </span>
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
    >
      <div className="grid grid-cols-2 gap-1 bg-white p-1 rounded-lg border border-slate-200">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setLocalErr('');
            setLocalMsg('');
          }}
          className={`rounded-md py-1.5 text-xs font-bold ${
            mode === 'login' ? 'bg-[#0F172A] text-white' : 'text-slate-600'
          }`}
        >
          {t(lang, 'লগইন', 'Login')}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setLocalErr('');
            setLocalMsg('');
          }}
          className={`rounded-md py-1.5 text-xs font-bold ${
            mode === 'signup' ? 'bg-[#F85606] text-white' : 'text-slate-600'
          }`}
        >
          {t(lang, 'নতুন অ্যাকাউন্ট', 'Sign Up')}
        </button>
      </div>

      {mode === 'signup' && (
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t(lang, 'আপনার পূর্ণ নাম *', 'Full name *')}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
        />
      )}

      <div className="relative">
        <Mail className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t(lang, 'ইমেইল ঠিকানা *', 'Email address *')}
          className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
        />
      </div>

      <div className="relative">
        <KeyRound className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t(lang, 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *', 'Password (min 6 chars) *')}
          className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
        />
      </div>

      {localErr && <p className="text-[11px] font-semibold text-rose-700">{localErr}</p>}
      {localMsg && <p className="text-[11px] font-semibold text-emerald-700">{localMsg}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-[#F85606] hover:bg-[#e04d05] disabled:opacity-60 text-white py-2.5 text-xs font-bold transition-colors"
      >
        {loading
          ? '...'
          : mode === 'login'
          ? t(lang, 'ইমেইল দিয়ে লগইন করুন', 'Sign In with Email')
          : t(lang, 'নতুন অ্যাকাউন্ট তৈরি করুন', 'Create Account')}
      </button>

      {mode === 'login' && (
        <button
          type="button"
          onClick={handleReset}
          className="w-full text-center text-[11px] font-semibold text-slate-600 hover:text-[#F85606]"
        >
          {t(lang, 'পাসওয়ার্ড ভুলে গেছেন?', 'Forgot password?')}
        </button>
      )}
    </form>
  );
};

interface Props {
  lang: Language;
  initialTab?: AuthPortalTab;
  fromQrInstall?: boolean;
  user: UserProfile | null;
  authLoading: boolean;
  authError?: string | null;
  onClearAuthError?: () => void;
  platformSettings?: PlatformSettings;
  mySubscription: SellerSubscription | null;
  hasActiveSubscription: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onEmailSignIn?: (email: string, password: string) => Promise<void>;
  onEmailRegister?: (name: string, email: string, password: string) => Promise<void>;
  onPasswordReset?: (email: string) => Promise<void>;
  onSignOut: () => void;
  onNavigate: (view: ActiveView) => void;
  onSubmitSubscription: (data: {
    plan: SubscriptionPlanId;
    phone: string;
    paymentMethod: Exclude<PaymentMethod, 'cod'>;
    trxId: string;
  }) => Promise<void>;
}

export const AuthPortalModal: React.FC<Props> = ({
  lang,
  initialTab = 'customer',
  fromQrInstall = false,
  user,
  authLoading,
  authError = null,
  onClearAuthError,
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  mySubscription,
  hasActiveSubscription,
  onClose,
  onSignIn,
  onEmailSignIn,
  onEmailRegister,
  onPasswordReset,
  onSignOut,
  onNavigate,
  onSubmitSubscription,
}) => {
  const [tab, setTab] = useState<AuthPortalTab>(initialTab);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('half_yearly');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [installFeedback, setInstallFeedback] = useState('');
  const [hostCopied, setHostCopied] = useState(false);

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const dynamicPlans = buildSubscriptionPlans(platformSettings);
  const activeSelectedPlan =
    dynamicPlans.find((p) => p.id === selectedPlan) || dynamicPlans[0];

  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();

  const resolvePublicAppOrigin = () => {
    const custom = (platformSettings.appUrl || '').trim().replace(/\/+$/, '');
    if (custom && /^https?:\/\//i.test(custom)) return custom;
    if (typeof window === 'undefined') return '';
    // Avoid pointing external QR scanners at the AI Studio dev editor URL
    const origin = window.location.origin;
    if (origin.includes('://ais-dev-')) {
      return origin.replace('://ais-dev-', '://ais-pre-');
    }
    return origin;
  };

  const publicAppOrigin = resolvePublicAppOrigin();
  const installUrl = publicAppOrigin ? `${publicAppOrigin}/?install=1` : '';
  const isAndroid =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

  const getOpenInChromeHref = (targetUrl: string): string => {
    if (!targetUrl) return '';
    if (isAndroid && !isInIframe && targetUrl.startsWith('https://')) {
      const stripped = targetUrl.replace(/^https:\/\//i, '');
      return `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(targetUrl)};end`;
    }
    return targetUrl;
  };
  const chromeHref = getOpenInChromeHref(installUrl);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    let active = true;
    const generateBrandedQr = async () => {
      try {
        const size = 320;
        const canvas = document.createElement('canvas');
        await QRCode.toCanvas(canvas, installUrl, {
          width: size,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: { dark: '#0F172A', light: '#FFFFFF' },
        });

        const ctx = canvas.getContext('2d');
        if (ctx) {
          await new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              const badgeSize = Math.round(size * 0.24);
              const x = Math.round((size - badgeSize) / 2);
              const y = Math.round((size - badgeSize) / 2);
              const pad = 6;
              ctx.save();
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.roundRect(x - pad, y - pad, badgeSize + pad * 2, badgeSize + pad * 2, 16);
              ctx.fill();
              ctx.beginPath();
              ctx.roundRect(x, y, badgeSize, badgeSize, 12);
              ctx.clip();
              ctx.drawImage(img, x, y, badgeSize, badgeSize);
              ctx.restore();
              resolve();
            };
            img.onerror = () => resolve();
            img.src = '/brand-logo.png';
          });
        }

        if (active) setQrDataUrl(canvas.toDataURL('image/png'));
      } catch {
        try {
          const fallback = await QRCode.toDataURL(installUrl, {
            width: 280,
            margin: 2,
            errorCorrectionLevel: 'H',
            color: { dark: '#0F172A', light: '#FFFFFF' },
          });
          if (active) setQrDataUrl(fallback);
        } catch {
          // ignore QR error
        }
      }
    };
    if (installUrl) {
      generateBrandedQr();
    }
    return () => {
      active = false;
    };
  }, [installUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(installUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShareQr = async () => {
    try {
      if (navigator.share) {
        if (qrDataUrl && navigator.canShare) {
          const res = await fetch(qrDataUrl);
          const blob = await res.blob();
          const file = new File([blob], 'madaripur-e-commerce-qr.png', { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Madaripur-E-Commerce',
              text: t(
                lang,
                'মাদারীপুর অনলাইন মার্কেটপ্লেস অ্যাপ ইনস্টল করতে QR স্ক্যান করুন অথবা লিংকে প্রবেশ করুন:',
                'Scan this QR or tap to install Madaripur-E-Commerce:'
              ),
              url: installUrl,
              files: [file],
            });
            setShared(true);
            setTimeout(() => setShared(false), 2000);
            return;
          }
        }
        await navigator.share({
          title: 'Madaripur-E-Commerce',
          text: t(
            lang,
            'মাদারীপুর অনলাইন মার্কেটপ্লেস অ্যাপ ইনস্টল করুন:',
            'Install Madaripur-E-Commerce app:'
          ),
          url: installUrl,
        });
        setShared(true);
        setTimeout(() => setShared(false), 2000);
        return;
      }
      await handleCopyLink();
    } catch {
      // user cancelled or unsupported share
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'madaripur-e-commerce-install-qr.png';
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl max-h-[94vh] flex flex-col">
        {/* Top Brand Bar */}
        <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand-logo.png"
              alt="Madaripur-E-Commerce"
              className="h-9 w-9 rounded-xl object-cover shrink-0 ring-1 ring-white/25 bg-[#FC6902]"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-bold leading-tight truncate">
                Madaripur-E-Commerce
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                {t(lang, 'মাদারীপুর অনলাইন মার্কেটপ্লেস · লগইন ও অ্যাপ', 'মাদারীপুর অনলাইন মার্কেটপ্লেস · Login & App')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Clean Mobile-Friendly Tabs */}
        <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 p-1 gap-1">
          <button
            type="button"
            onClick={() => {
              setTab('customer');
              onClearAuthError?.();
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'customer'
                ? 'bg-[#F85606] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
            <span>{t(lang, 'ক্রেতা', 'Buyer')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('seller');
              onClearAuthError?.();
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'seller'
                ? 'bg-[#F85606] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Store className="h-3.5 w-3.5 shrink-0" />
            <span>{t(lang, 'সেলার', 'Seller')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('admin');
              onClearAuthError?.();
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'admin'
                ? 'bg-[#0F172A] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{t(lang, 'অ্যাডমিন', 'Admin')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('install');
              onClearAuthError?.();
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 px-1 text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
              tab === 'install'
                ? 'bg-[#0F172A] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white'
            }`}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0" />
            <span>{t(lang, 'ইনস্টল', 'Install')}</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {authError && tab !== 'install' && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 space-y-2">
              <p className="font-bold leading-relaxed break-words">{authError}</p>
              {authError.includes('Authorized Domains') && currentHost && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(currentHost);
                      setHostCopied(true);
                      setTimeout(() => setHostCopied(false), 2000);
                    } catch {
                      // ignore clipboard error
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-rose-300 px-2.5 py-1.5 text-[11px] font-bold text-rose-900 hover:bg-rose-100"
                >
                  <Copy className="h-3 w-3" />
                  <span>
                    {hostCopied
                      ? t(lang, 'ডোমেইন কপি হয়েছে!', 'Domain copied!')
                      : t(lang, 'ডোমেইন কপি করুন', 'Copy domain')}
                  </span>
                </button>
              )}
              {(authError.includes('auth/internal-error') || authError.includes('Chrome')) && (
                <div className="flex flex-wrap gap-2">
                  {chromeHref && (
                    <a
                      href={chromeHref}
                      target={isAndroid && !isInIframe ? undefined : '_blank'}
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>{t(lang, 'Chrome-এ খুলুন', 'Open in Chrome')}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(installUrl || window.location.href);
                        setHostCopied(true);
                        setTimeout(() => setHostCopied(false), 2000);
                      } catch {
                        // ignore clipboard error
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-rose-300 px-2.5 py-1.5 text-[11px] font-bold text-rose-900 hover:bg-rose-100"
                  >
                    <Copy className="h-3 w-3" />
                    <span>
                      {hostCopied
                        ? t(lang, 'লিংক কপি হয়েছে!', 'Link copied!')
                        : t(lang, 'লিংক কপি করুন', 'Copy link')}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BUYER / CUSTOMER TAB */}
          {tab === 'customer' && (
            <div className="space-y-4">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 rounded-full object-cover border border-slate-300"
                      />
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-[#F85606] text-white flex items-center justify-center font-bold">
                        {user.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#0F172A] truncate">{user.displayName}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                      <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                        {user.role === 'admin'
                          ? 'Super Admin'
                          : user.role === 'seller'
                          ? t(lang, 'সেলার অ্যাকাউন্ট', 'Seller Account')
                          : t(lang, 'ক্রেতা অ্যাকাউন্ট', 'Buyer Account')}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('track');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 py-2.5 text-xs font-bold text-[#0F172A] hover:bg-slate-50"
                    >
                      <Truck className="h-3.5 w-3.5 text-[#F85606]" />
                      {t(lang, 'অর্ডার ট্র্যাক', 'Track Orders')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignOut();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t(lang, 'লগআউট', 'Logout')}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="text-center space-y-1.5">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-orange-50 text-[#F85606] flex items-center justify-center">
                      <ShoppingBag className="h-6 w-6" />
                    </div>
                    <h4 className="text-base font-bold text-[#0F172A]">
                      {t(lang, 'ক্রেতা হিসেবে Gmail দিয়ে লগইন করুন', 'Sign in with Gmail as a Buyer')}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {t(
                        lang,
                        'কোনো পাসওয়ার্ড ঝামেলা ছাড়াই ১-ক্লিকে Gmail দিয়ে লগইন করে সহজে অর্ডার করুন ও ট্র্যাক করুন।',
                        'Sign in with 1-click Gmail to place orders, view cash memos, and track deliveries.'
                      )}
                    </p>
                  </div>

                  <GoogleSignInButton
                    onClick={onSignIn}
                    loading={authLoading}
                    label={t(lang, 'Gmail দিয়ে লগইন করুন', 'Continue with Gmail')}
                    className="w-full !py-3 !text-sm shadow-sm"
                  />

                  {onEmailSignIn && onEmailRegister && onPasswordReset && (
                    <EmailPasswordAuthBox
                      lang={lang}
                      defaultOpen={
                        Boolean(
                          authError &&
                            (authError.includes('auth/internal-error') ||
                              authError.includes('popup') ||
                              authError.includes('পপ-আপ') ||
                              authError.includes('ইমেইল'))
                        )
                      }
                      loading={authLoading}
                      onEmailSignIn={onEmailSignIn}
                      onEmailRegister={onEmailRegister}
                      onPasswordReset={onPasswordReset}
                    />
                  )}

                  <ul className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs text-slate-700">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      {t(lang, 'মাদারীপুরের ৫ উপজেলায় দ্রুত হোম ডেলিভারি (সদর ৳40)', 'Fast delivery across all 5 Madaripur Upazilas (from ৳40)')}
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      {t(lang, 'ক্যাশ অন ডেলিভারি (COD), বিকাশ, নগদ ও রকেট সুবিধা', 'COD, bKash, Nagad & Rocket accepted')}
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      {t(lang, 'লাইভ অর্ডার ট্র্যাকিং ও ডিজিটাল ক্যাশ মেমো', 'Live order tracking & digital cash memo')}
                    </li>
                  </ul>

                  <button
                    type="button"
                    onClick={() => setTab('install')}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 py-2 text-xs font-bold text-[#0F172A] transition-colors"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#F85606]" />
                    <span>{t(lang, 'অ্যাপ ইনস্টল ও QR কোড দেখুন', 'Open App Install & QR Code')}</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* SELLER TAB (with Monthly / 6-Month / Yearly Subscriptions) */}
          {tab === 'seller' && (
            <div className="space-y-4">
              {user?.role === 'admin' ? (
                <div className="rounded-xl bg-[#0F172A] text-white p-4 space-y-3 text-center">
                  <ShieldCheck className="h-9 w-9 text-[#F85606] mx-auto" />
                  <h4 className="text-sm font-bold">Super Admin Access Active</h4>
                  <p className="text-xs text-slate-300">
                    {t(lang, 'সুপার অ্যাডমিনের জন্য কোনো সাবস্ক্রিপশন ফি প্রযোজ্য নয়।', 'No subscription required for Super Admin.')}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('admin');
                      }}
                      className="rounded-lg bg-[#F85606] py-2 text-xs font-bold text-white"
                    >
                      Admin Panel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('seller');
                      }}
                      className="rounded-lg bg-white/15 py-2 text-xs font-bold text-white"
                    >
                      Seller Panel
                    </button>
                  </div>
                </div>
              ) : user ? (
                <SellerSubscriptionBox
                  lang={lang}
                  selectedPlan={selectedPlan}
                  onSelectPlan={setSelectedPlan}
                  user={user}
                  platformSettings={platformSettings}
                  latestSubscription={mySubscription}
                  isActive={hasActiveSubscription}
                  onSubmitSubscription={onSubmitSubscription}
                  onOpenSellerPanel={() => {
                    onClose();
                    onNavigate('seller');
                  }}
                />
              ) : (
                <>
                  <div className="text-center space-y-1">
                    <h4 className="text-sm font-bold text-[#0F172A]">
                      {t(
                        lang,
                        'সেলার হতে সাবস্ক্রিপশন প্ল্যান বেছে নিয়ে লগইন করুন',
                        'Choose a Seller Plan & Sign in with Gmail'
                      )}
                    </h4>
                    <p className="text-[11px] text-slate-600">
                      {t(
                        lang,
                        'মাসিক, ৬ মাস বা ১ বছর মেয়াদে আপনার অনলাইন ব্যবসা শুরু করুন।',
                        'Launch your store with Monthly, 6-Month, or Yearly access.'
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {dynamicPlans.map((p) => {
                      const active = selectedPlan === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPlan(p.id)}
                          className={`rounded-xl border p-2.5 text-left transition-all ${
                            active
                              ? 'border-[#F85606] bg-orange-50 ring-1 ring-[#F85606]/40'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          {p.badgeBn && (
                            <span className="inline-block text-[9px] font-bold bg-[#F85606] text-white px-1.5 py-0.5 rounded mb-1">
                              {lang === 'bn' ? p.badgeBn : p.badgeEn}
                            </span>
                          )}
                          <p className="text-xs font-bold text-[#0F172A] leading-tight">
                            {lang === 'bn' ? p.nameBn : p.nameEn}
                          </p>
                          <p className="text-sm font-extrabold text-[#F85606] tabular-nums mt-0.5">
                            {formatBDT(p.price)}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {lang === 'bn' ? p.durationBn : p.durationEn}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1">
                    {(lang === 'bn'
                      ? activeSelectedPlan.featuresBn
                      : activeSelectedPlan.featuresEn
                    ).map((f) => (
                      <div key={f} className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>

                  <GoogleSignInButton
                    onClick={onSignIn}
                    loading={authLoading}
                    label={t(
                      lang,
                      `Gmail দিয়ে এগিয়ে যান (${activeSelectedPlan.nameBn})`,
                      `Continue with Gmail (${activeSelectedPlan.nameEn})`
                    )}
                    className="w-full !py-3 !text-xs shadow-sm"
                  />

                  {onEmailSignIn && onEmailRegister && onPasswordReset && (
                    <EmailPasswordAuthBox
                      lang={lang}
                      defaultOpen={
                        Boolean(
                          authError &&
                            (authError.includes('auth/internal-error') ||
                              authError.includes('popup') ||
                              authError.includes('পপ-আপ') ||
                              authError.includes('ইমেইল'))
                        )
                      }
                      loading={authLoading}
                      onEmailSignIn={onEmailSignIn}
                      onEmailRegister={onEmailRegister}
                      onPasswordReset={onPasswordReset}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* ADMIN TAB */}
          {tab === 'admin' && (
            <div className="space-y-4">
              {user?.role === 'admin' ? (
                <div className="rounded-xl bg-[#0F172A] text-white p-4 space-y-3 text-center">
                  <ShieldCheck className="h-10 w-10 text-[#F85606] mx-auto" />
                  <div>
                    <h4 className="text-sm font-bold">
                      {t(lang, 'Super Admin লগইন সফল!', 'Super Admin Verified!')}
                    </h4>
                    <p className="text-xs text-slate-300 mt-0.5 truncate">{user.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('admin');
                      }}
                      className="rounded-lg bg-[#F85606] hover:bg-[#D04100] py-2.5 text-xs font-bold text-white"
                    >
                      {t(lang, 'অ্যাডমিন প্যানেল', 'Admin Panel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('seller');
                      }}
                      className="rounded-lg bg-white/15 hover:bg-white/25 py-2.5 text-xs font-bold text-white"
                    >
                      {t(lang, 'সেলার প্যানেল', 'Seller Panel')}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 py-2 text-xs font-bold text-rose-100"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t(lang, 'লগআউট', 'Logout')}
                  </button>
                </div>
              ) : user ? (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 space-y-3 text-center">
                  <ShieldCheck className="h-9 w-9 text-rose-600 mx-auto" />
                  <h4 className="text-sm font-bold text-rose-900">
                    {t(lang, 'অ্যাডমিন অ্যাক্সেস অনুমোদিত নয়', 'Admin Access Restricted')}
                  </h4>
                  <p className="text-xs text-rose-800 leading-relaxed">
                    {t(
                      lang,
                      `আপনি বর্তমানে ${user.email} দিয়ে লগইন আছেন। কেবল অনুমোদিত Super Admin অ্যাকাউন্ট অ্যাডমিন প্যানেলে প্রবেশ করতে পারবেন।`,
                      `Signed in as ${user.email}. Only the authorized Super Admin account can access the Admin Panel.`
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white py-2.5 text-xs font-bold"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t(lang, 'লগআউট করে অন্য Gmail দিন', 'Sign out & switch Gmail')}
                  </button>
                </div>
              ) : (
                <>
                  <div className="text-center space-y-1.5">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-[#0F172A] text-[#F85606] flex items-center justify-center">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                    <h4 className="text-base font-bold text-[#0F172A]">
                      {t(lang, 'Super Admin লগইন', 'Super Admin Sign-In')}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {t(
                        lang,
                        'সাবস্ক্রিপশন অনুমোদন, সেলার, পণ্য ও ক্যাটাগরি পরিচালনার জন্য অনুমোদিত Admin Gmail দিয়ে লগইন করুন।',
                        'Sign in with the authorized Super Admin Gmail to manage subscriptions, sellers, products & categories.'
                      )}
                    </p>
                  </div>

                  <GoogleSignInButton
                    onClick={onSignIn}
                    loading={authLoading}
                    label={t(lang, 'Admin Gmail দিয়ে লগইন করুন', 'Continue with Admin Gmail')}
                    className="w-full !py-3 !text-sm shadow-sm"
                  />

                  <p className="text-[11px] text-center text-slate-500">
                    {t(
                      lang,
                      'নিরাপত্তার জন্য অন্য কোনো Gmail অ্যাকাউন্টকে অ্যাডমিন অ্যাক্সেস দেওয়া হয় না।',
                      'For security, only the verified Super Admin account receives Admin access.'
                    )}
                  </p>
                </>
              )}
            </div>
          )}

          {/* PWA INSTALL + QR CODE TAB */}
          {tab === 'install' && (
            <div className="space-y-3.5 text-center">
              {/* App Identity Preview Card */}
              <div className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#FC6902] to-[#F85606] p-3 text-left text-white shadow-sm">
                <img
                  src="/brand-logo.png"
                  alt="Madaripur-E-Commerce"
                  className="h-14 w-14 rounded-2xl object-cover shrink-0 shadow-md ring-2 ring-white/40 bg-[#FC6902]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold leading-tight truncate">
                    Madaripur-E-Commerce
                  </p>
                  <p className="text-[11px] text-white/90 truncate mt-0.5">
                    {t(lang, 'মাদারীপুর অনলাইন মার্কেটপ্লেস', 'Madaripur Online Marketplace')}
                  </p>
                  <p className="text-[10px] font-semibold text-white/85 mt-1">
                    {t(lang, 'দ্রুত, হালকা · সরাসরি হোম স্ক্রিনে ইনস্টল', 'Fast, lightweight · Direct Home Screen app')}
                  </p>
                </div>
              </div>

              {fromQrInstall && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-bold text-emerald-800">
                  {t(
                    lang,
                    'কিউআর কোড স্ক্যান সম্পন্ন! নিচের বাটনে ট্যাপ করে অ্যাপ ইনস্টল করুন।',
                    'QR scanned! Tap the Install button below to add this app to your phone.'
                  )}
                </div>
              )}

              {isInAppBrowser && !isInstalled && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-[11px] text-amber-900 text-left space-y-2">
                  <p className="font-bold">
                    {t(
                      lang,
                      'আপনি ইন-অ্যাপ ব্রাউজারে আছেন। সরাসরি ইনস্টল ও Gmail লগইনের জন্য Chrome-এ খুলুন:',
                      'You are inside an in-app browser. Open in Chrome for 1-tap install & Gmail login:'
                    )}
                  </p>
                  {chromeHref && (
                    <a
                      href={chromeHref}
                      target={isAndroid && !isInIframe ? undefined : '_blank'}
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white py-2 text-xs font-bold"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{t(lang, 'Chrome-এ খুলুন', 'Open in Chrome')}</span>
                    </a>
                  )}
                </div>
              )}

              {isInstalled ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                  <p className="text-sm font-bold text-emerald-900">
                    {t(lang, 'অ্যাপটি ইতিমধ্যেই ইনস্টল করা আছে!', 'App is already installed!')}
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2 text-xs font-bold"
                  >
                    {t(lang, 'সরাসরি কেনাকাটা শুরু করুন', 'Start Shopping Now')}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={async () => {
                        setInstallFeedback('');
                        const ok = await install();
                        if (ok) {
                          setInstallFeedback(
                            t(lang, 'অ্যাপ সফলভাবে ইনস্টল হয়েছে!', 'App installed successfully!')
                          );
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F85606] hover:bg-[#D04100] text-white py-3 text-sm font-extrabold shadow-md transition-colors cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      <span>{t(lang, 'এখনই অ্যাপ ইনস্টল করুন (১-ট্যাপ)', 'Install App Now (1-Tap)')}</span>
                    </button>
                  ) : isInIframe ? (
                    <a
                      href={installUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F85606] hover:bg-[#D04100] text-white py-3 text-sm font-extrabold shadow-md transition-colors"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>{t(lang, 'সরাসরি অ্যাপ খুলে ইনস্টল করুন', 'Open Standalone App to Install')}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (isIOS) {
                          setInstallFeedback(
                            t(
                              lang,
                              'Safari → Share → Add to Home Screen চাপুন।',
                              'Tap Safari → Share → Add to Home Screen.'
                            )
                          );
                        } else if (isInAppBrowser) {
                          setInstallFeedback(
                            t(
                              lang,
                              'উপরের (⋮) থেকে "Open in Chrome" করুন, তারপর ইনস্টল করুন।',
                              'Tap (⋮) → "Open in Chrome" to install.'
                            )
                          );
                        } else {
                          setInstallFeedback(
                            t(
                              lang,
                              'Chrome মেনু (⋮) → "Install app" বা "Add to Home screen" চাপুন।',
                              'Tap Chrome menu (⋮) → "Install app".'
                            )
                          );
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F85606] hover:bg-[#D04100] text-white py-3 text-sm font-extrabold shadow-md transition-colors cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                      <span>{t(lang, 'ফোনে অ্যাপ ইনস্টল করুন', 'Install App on Phone')}</span>
                    </button>
                  )}

                  {chromeHref && !isInIframe && !isInAppBrowser && (
                    <a
                      href={chromeHref}
                      target={isAndroid ? undefined : '_blank'}
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] py-2.5 text-xs font-bold transition-colors"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#F85606]" />
                      <span>{t(lang, 'Chrome-এ খুলুন', 'Open in Chrome')}</span>
                    </a>
                  )}

                  {installFeedback && (
                    <p className="text-[11px] font-bold text-[#D04100] bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
                      {installFeedback}
                    </p>
                  )}
                </div>
              )}

              {/* Scannable Branded Offline QR Code */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#0F172A] flex items-center justify-center gap-1.5">
                  <QrCode className="h-4 w-4 text-[#F85606]" />
                  {t(lang, 'QR কোড স্ক্যান করে সরাসরি অ্যাপ ইনস্টল করুন', 'Scan QR to Directly Install App')}
                </p>
                <div className="mx-auto w-44 h-44 bg-white rounded-2xl p-2 border border-slate-200 flex items-center justify-center shadow-sm">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="Madaripur-E-Commerce Install QR Code" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-400">...</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">
                  {t(
                    lang,
                    'দোকান, ভিজিটিং কার্ড বা ব্যানারে QRটি প্রিন্ট করে দিন — স্ক্যান করলেই সরাসরি ইনস্টল অপশন খুলবে।',
                    'Print or share this QR — scanning opens the direct install option.'
                  )}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    disabled={!qrDataUrl}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white py-2 text-[11px] font-bold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t(lang, 'QR সেভ', 'Save QR')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareQr}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white py-2 text-[11px] font-bold"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{shared ? t(lang, 'শেয়ার!', 'Shared!') : t(lang, 'শেয়ার', 'Share')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 py-2 text-[11px] font-bold text-[#0F172A]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copied ? t(lang, 'কপি!', 'Copied!') : t(lang, 'কপি', 'Copy')}</span>
                  </button>
                </div>
              </div>

              {!isInstalled && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-lg border border-slate-200 bg-white hover:bg-slate-50 py-2 text-xs font-bold text-[#0F172A]"
                >
                  {t(lang, 'সরাসরি মার্কেটপ্লেসে প্রবেশ করুন →', 'Enter Marketplace Directly →')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
