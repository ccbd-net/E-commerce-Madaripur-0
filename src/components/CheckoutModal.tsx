import React, { useState } from 'react';
import { CheckCircle2, CreditCard, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { DEFAULT_PLATFORM_SETTINGS, UPAZILA_MAP, UPAZILAS } from '../lib/constants';
import { formatBDT, getWhatsAppUrl, t } from '../lib/i18n';
import { verifyAndSplitOrder } from '../lib/orderVerify';
import {
  CartItem,
  Language,
  Order,
  PaymentMethod,
  PlatformSettings,
  Shop,
  UpazilaId,
  UserProfile,
} from '../lib/types';
import { GoogleSignInButton } from './GoogleSignInButton';
import { MadaripurLocationPicker } from './MapsComponents';

interface Props {
  lang: Language;
  items: CartItem[];
  shops?: Shop[];
  platformSettings?: PlatformSettings;
  defaultUpazila: UpazilaId;
  user: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onClose: () => void;
  onPlaceOrder: (orderPayload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    customerLat: number | null;
    customerLng: number | null;
    upazila: UpazilaId;
    paymentMethod: PaymentMethod;
    trxId: string;
    subtotal: number;
    deliveryFee: number;
    total: number;
    shopGroups: {
      shopId: string;
      shopName: string;
      shopOwnerUid: string;
      subtotal: number;
      items: Order['items'];
    }[];
  }) => Promise<Order>;
  onOrderComplete: (order: Order) => void;
}

export const CheckoutModal: React.FC<Props> = ({
  lang,
  items,
  shops = [],
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  defaultUpazila,
  user,
  authLoading,
  onSignIn,
  onClose,
  onPlaceOrder,
  onOrderComplete,
}) => {
  const [name, setName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState('');
  const [upazila, setUpazila] = useState<UpazilaId>(defaultUpazila);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [trxId, setTrxId] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const deliveryFee = UPAZILA_MAP[upazila].fee;
  const total = subtotal + deliveryFee;

  // Use single seller's own bKash/Nagad/Rocket/WhatsApp when all items belong to one seller
  const uniqueShopIds = Array.from(new Set(items.map((i) => i.shopId)));
  const singleShop =
    uniqueShopIds.length === 1 ? shops.find((s) => s.id === uniqueShopIds[0]) || null : null;
  const activePaymentNumbers = {
    bkash: singleShop?.bkashNumber || platformSettings.bkashNumber || DEFAULT_PLATFORM_SETTINGS.bkashNumber,
    nagad: singleShop?.nagadNumber || platformSettings.nagadNumber || DEFAULT_PLATFORM_SETTINGS.nagadNumber,
    rocket: singleShop?.rocketNumber || platformSettings.rocketNumber || DEFAULT_PLATFORM_SETTINGS.rocketNumber,
  };
  const notifyPhone =
    singleShop?.whatsapp || singleShop?.phone || platformSettings.whatsappNumber || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError(t(lang, 'অর্ডার সম্পন্ন করতে আগে Google দিয়ে লগইন করুন।', 'Please sign in with Google before placing an order.'));
      return;
    }
    if (name.trim().length < 2) {
      setError(t(lang, 'আপনার পূর্ণ নাম লিখুন।', 'Please enter your full name.'));
      return;
    }
    if (phone.trim().length < 8) {
      setError(t(lang, 'সঠিক মোবাইল নম্বর দিন।', 'Please enter a valid mobile number.'));
      return;
    }
    if (address.trim().length < 5) {
      setError(t(lang, 'পূর্ণ ডেলিভারি ঠিকানা লিখুন।', 'Please enter your complete delivery address.'));
      return;
    }
    if (paymentMethod !== 'cod' && trxId.trim().length < 6) {
      setError(t(lang, 'সঠিক TrxID দিন (কমপক্ষে ৬ অক্ষর)।', 'Please enter a valid TrxID (at least 6 characters).'));
      return;
    }

    setSubmitting(true);
    try {
      const plan = await verifyAndSplitOrder(items, upazila, paymentMethod, trxId.trim());
      const order = await onPlaceOrder({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        customerAddress: address.trim(),
        customerLat: lat,
        customerLng: lng,
        upazila: plan.upazila,
        paymentMethod: plan.paymentMethod,
        trxId: plan.trxId,
        subtotal: plan.subtotal,
        deliveryFee: plan.deliveryFee,
        total: plan.total,
        shopGroups: plan.shopGroups,
      });
      setPlacedOrder(order);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      console.error('Order submit error:', err);
      if (rawMsg.toLowerCase().includes('insufficient permissions') || rawMsg.toLowerCase().includes('permission-denied')) {
        setError(
          t(
            lang,
            'অর্ডার জমা দেওয়ার অনুমতি পাওয়া যায়নি। একবার লগআউট করে আবার লগইন করে চেষ্টা করুন।',
            'Permission denied while placing order. Please log out, sign in again, and retry.'
          )
        );
      } else {
        setError(
          rawMsg ||
            t(lang, 'অর্ডার সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।', 'Could not place order. Please try again.')
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="w-full max-w-md bg-white rounded-xl p-6 text-center shadow-2xl space-y-4">
          <CheckCircle2 className="h-14 w-14 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-bold text-[#0F172A]">
            {t(lang, 'অর্ডার সফল হয়েছে!', 'Order Confirmed!')}
          </h2>
          <p className="text-sm text-slate-600">
            {t(lang, 'আপনার অর্ডার নম্বর:', 'Your order number:')}{' '}
            <strong className="font-mono text-[#F85606]">#{placedOrder.orderNumber}</strong>
          </p>
          <p className="text-xs text-slate-500">
            {t(lang, 'মোট প্রদেয়:', 'Total payable:')} <strong className="tabular-nums">{formatBDT(placedOrder.total)}</strong>
          </p>
          {(() => {
            const firstShop =
              placedOrder.shopIds.length === 1
                ? shops.find((s) => s.id === placedOrder.shopIds[0])
                : null;
            const targetWa =
              firstShop?.whatsapp || firstShop?.phone || platformSettings.whatsappNumber || '';
            const msg = `নতুন অর্ডার #${placedOrder.orderNumber}\nনাম: ${placedOrder.customerName}\nফোন: ${placedOrder.customerPhone}\nঠিকানা: ${placedOrder.customerAddress}\nপণ্য: ${placedOrder.items.map((it) => `${it.nameBn || it.name} x${it.quantity}`).join(', ')}\nমোট: ${formatBDT(placedOrder.total)} (${placedOrder.paymentMethod.toUpperCase()})`;
            const waUrl = getWhatsAppUrl(targetWa, msg);
            return waUrl ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-bold shadow-sm"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t(lang, 'WhatsApp-এ সেলারকে অর্ডার জানান', 'Notify Seller on WhatsApp')}</span>
              </a>
            ) : null;
          })()}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOrderComplete(placedOrder)}
              className="rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white py-2.5 text-xs font-bold"
            >
              {t(lang, 'ক্যাশ মেমো দেখুন', 'View Cash Memo')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white py-2.5 text-xs font-bold"
            >
              {t(lang, 'হোমে ফিরে যান', 'Done')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
      <div className="w-full max-w-2xl bg-white rounded-t-2xl sm:rounded-xl overflow-hidden max-h-[94vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 bg-[#0F172A] text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ShoppingBag className="h-4 w-4 text-[#F85606]" />
            <span>{t(lang, 'চেকআউট', 'Checkout')}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 sm:p-5 space-y-5">
          {!user && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-orange-50 border border-orange-200 p-3.5">
              <p className="text-xs font-semibold text-slate-700">
                {t(
                  lang,
                  'অর্ডার সংরক্ষণ ও ট্র্যাকিংয়ের জন্য Google দিয়ে লগইন করুন।',
                  'Sign in with Google to save and track your order.'
                )}
              </p>
              <GoogleSignInButton
                onClick={onSignIn}
                loading={authLoading}
                label={t(lang, 'লগইন', 'Sign in')}
                className="!py-1.5 !px-3 !text-xs"
              />
            </div>
          )}

          {/* Customer Info */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t(lang, 'পূর্ণ নাম *', 'Full Name *')}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t(lang, 'মোবাইল নম্বর *', 'Mobile Number *')}
              </label>
              <input
                type="tel"
                required
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t(lang, 'মাদারীপুরের উপজেলা *', 'Madaripur Upazila *')}
              </label>
              <select
                value={upazila}
                onChange={(e) => setUpazila(e.target.value as UpazilaId)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none bg-white"
              >
                {UPAZILAS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'bn'
                      ? `${u.nameBn} — ডেলিভারি ${formatBDT(u.fee)}`
                      : `${u.nameEn} — Delivery ${formatBDT(u.fee)}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t(lang, 'বিস্তারিত ঠিকানা (গ্রাম/রোড/বাড়ি) *', 'Detailed Address *')}
              </label>
              <input
                type="text"
                required
                placeholder={t(lang, 'যেমন: পুরান বাজার, রোড ২, বাড়ি ১২', 'e.g., Puran Bazar, House 12')}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
            </div>
          </div>

          {/* Interactive Google Maps Delivery Pin Picker */}
          <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/60">
            <MadaripurLocationPicker
              lang={lang}
              lat={lat}
              lng={lng}
              onChange={(newLat, newLng) => {
                setLat(newLat);
                setLng(newLng);
              }}
              label={t(
                lang,
                'ডেলিভারি লোকেশন পিন করুন (ঐচ্ছিক, দ্রুত ডেলিভারির জন্য)',
                'Pin Delivery Location (Optional, for faster drop-off)'
              )}
            />
          </div>

          {/* Payment Methods */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 text-[#F85606]" />
              {t(lang, 'পেমেন্ট পদ্ধতি নির্বাচন করুন', 'Select Payment Method')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'cod', label: t(lang, 'ক্যাশ অন ডেলিভারি', 'COD') },
                  { id: 'bkash', label: 'bKash' },
                  { id: 'nagad', label: 'Nagad' },
                  { id: 'rocket', label: 'Rocket' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                    paymentMethod === m.id
                      ? 'border-[#F85606] bg-orange-50 text-[#F85606]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {paymentMethod !== 'cod' && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2">
                <p className="text-xs text-slate-700">
                  {singleShop && (singleShop.bkashNumber || singleShop.nagadNumber || singleShop.rocketNumber)
                    ? t(lang, 'সেলারের নম্বরে Send Money করুন:', "Send Money to Seller's number:")
                    : t(lang, 'এই নম্বরে Send Money করুন:', 'Send Money to:')}{' '}
                  <strong className="font-mono text-[#0F172A]">{activePaymentNumbers[paymentMethod]}</strong>
                </p>
                {notifyPhone && (
                  <p className="text-[11px] text-slate-500">
                    {t(lang, 'পেমেন্ট বা অর্ডার সংক্রান্ত WhatsApp:', 'Order/Payment WhatsApp:')}{' '}
                    <strong className="font-mono text-emerald-700">{notifyPhone}</strong>
                  </p>
                )}
                <input
                  type="text"
                  required
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder={t(lang, 'ট্রানজেকশন আইডি (TrxID) লিখুন', 'Enter Transaction ID (TrxID)')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-[#F85606] focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'সাবটোটাল', 'Subtotal')} ({items.reduce((s, i) => s + i.quantity, 0)} items)</span>
              <span className="font-semibold text-[#0F172A]">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'ডেলিভারি ফি', 'Delivery Fee')} ({lang === 'bn' ? UPAZILA_MAP[upazila].nameBn : UPAZILA_MAP[upazila].nameEn})</span>
              <span className="font-semibold text-[#0F172A]">{formatBDT(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-[#0F172A] pt-2 border-t border-slate-200">
              <span>{t(lang, 'মোট প্রদেয়', 'Total Payable')}</span>
              <span className="text-[#F85606] text-base">{formatBDT(total)}</span>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#F85606] hover:bg-[#D04100] disabled:opacity-60 text-white py-3 text-sm font-bold transition-colors shadow-sm"
          >
            {submitting
              ? t(lang, 'অর্ডার নিশ্চিত হচ্ছে...', 'Placing Order...')
              : `${t(lang, 'অর্ডার কনফার্ম করুন', 'Confirm Order')} · ${formatBDT(total)}`}
          </button>
        </form>
      </div>
    </div>
  );
};
