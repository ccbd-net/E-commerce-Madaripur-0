import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  MapPin,
  Navigation,
  Package,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import { CATEGORIES, DEMO_IMAGE_PRESETS, UPAZILA_MAP, UPAZILAS } from '../lib/constants';
import { formatBDT, getGoogleMapsDirectionsUrl, STATUS_LABELS, t } from '../lib/i18n';
import { compressImageToDataUrl } from '../lib/imageCompress';
import {
  Language,
  OrderStatus,
  Product,
  SellerOrder,
  Shop,
  UpazilaId,
  UserProfile,
} from '../lib/types';
import { DeliveryMapModal, MadaripurLocationPicker } from './MapsComponents';

interface Props {
  lang: Language;
  user: UserProfile | null;
  shops: Shop[];
  products: Product[];
  sellerOrders: SellerOrder[];
  initialShopId?: string;
  onCreateShop: (data: {
    name: string;
    nameBn: string;
    upazila: UpazilaId;
    address: string;
    phone: string;
    description: string;
  }) => Promise<Shop>;
  onSaveShopLocation: (shopId: string, lat: number, lng: number) => Promise<void>;
  onAddProduct: (data: {
    shopId: string;
    name: string;
    nameBn: string;
    category: string;
    price: number;
    originalPrice: number;
    stock: number;
    isFlashSale: boolean;
    description: string;
    imageUrl: string;
  }) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateSellerOrderStatus: (sellerOrder: SellerOrder, status: OrderStatus) => Promise<void>;
}

export const SellerPanelView: React.FC<Props> = ({
  lang,
  user,
  shops,
  products,
  sellerOrders,
  initialShopId,
  onCreateShop,
  onSaveShopLocation,
  onAddProduct,
  onDeleteProduct,
  onUpdateSellerOrderStatus,
}) => {
  const isAdmin = user?.role === 'admin';
  const availableShops = isAdmin
    ? shops
    : shops.filter((s) => s.ownerUid === user?.uid);

  // Strict shop selection — NEVER silently fall back to shops[0] when adding a product
  const [selectedShopId, setSelectedShopId] = useState<string>(initialShopId || '');
  const [showAllProducts, setShowAllProducts] = useState(false);

  useEffect(() => {
    if (initialShopId) {
      setSelectedShopId(initialShopId);
    }
  }, [initialShopId]);

  const selectedShop = availableShops.find((s) => s.id === selectedShopId) || null;

  // Product Form State
  const [prodName, setProdName] = useState('');
  const [prodNameBn, setProdNameBn] = useState('');
  const [prodCat, setProdCat] = useState('fashion');
  const [prodPrice, setProdPrice] = useState('');
  const [prodOrigPrice, setProdOrigPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodFlash, setProdFlash] = useState(false);
  const [prodDesc, setProdDesc] = useState('');
  const [prodImg, setProdImg] = useState('');
  const [imgMeta, setImgMeta] = useState('');
  const [savingProd, setSavingProd] = useState(false);
  const [prodNotice, setProdNotice] = useState('');
  const [prodError, setProdError] = useState('');

  // Two SEPARATE file inputs: Rear camera + Gallery
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // New Shop Request Form State (when user has no shop yet)
  const [shopName, setShopName] = useState('');
  const [shopNameBn, setShopNameBn] = useState('');
  const [shopUpazila, setShopUpazila] = useState<UpazilaId>('sadar');
  const [shopAddress, setShopAddress] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [shopDesc, setShopDesc] = useState('');
  const [creatingShop, setCreatingShop] = useState(false);

  // Shop GPS Pin State
  const [pinLat, setPinLat] = useState<number | null>(selectedShop?.lat ?? null);
  const [pinLng, setPinLng] = useState<number | null>(selectedShop?.lng ?? null);
  const [savingPin, setSavingPin] = useState(false);
  const [pinNotice, setPinNotice] = useState('');

  // Order Delivery Map Modal
  const [mapOrder, setMapOrder] = useState<SellerOrder | null>(null);

  useEffect(() => {
    setPinLat(selectedShop?.lat ?? null);
    setPinLng(selectedShop?.lng ?? null);
    setPinNotice('');
  }, [selectedShop?.id, selectedShop?.lat, selectedShop?.lng]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProdError('');
    try {
      const { dataUrl, sizeKB } = await compressImageToDataUrl(file, 480);
      setProdImg(dataUrl);
      setImgMeta(
        t(
          lang,
          `কমপ্রেস করা হয়েছে: ${sizeKB} KB (Firestore Spark ফ্রিতে সেভ হবে)`,
          `Compressed: ${sizeKB} KB (free Firestore Spark storage)`
        )
      );
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Image compression failed');
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdError('');
    setProdNotice('');
    if (!selectedShopId || !selectedShop) {
      setProdError(
        t(
          lang,
          'অনুগ্রহ করে প্রথমে ড্রপডাউন থেকে একটি দোকান নির্বাচন করুন!',
          'Please strictly choose a shop from the dropdown before adding a product.'
        )
      );
      return;
    }
    if (!prodName.trim()) {
      setProdError(t(lang, 'পণ্যের নাম লিখুন।', 'Product name is required.'));
      return;
    }
    const priceNum = Number(prodPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setProdError(t(lang, 'সঠিক বিক্রয়মূল্য লিখুন।', 'Enter a valid selling price.'));
      return;
    }
    setSavingProd(true);
    try {
      await onAddProduct({
        shopId: selectedShopId,
        name: prodName.trim(),
        nameBn: prodNameBn.trim() || prodName.trim(),
        category: prodCat,
        price: priceNum,
        originalPrice: Number(prodOrigPrice) || priceNum,
        stock: Math.max(0, Number(prodStock) || 0),
        isFlashSale: prodFlash,
        description: prodDesc.trim(),
        imageUrl: prodImg.trim() || DEMO_IMAGE_PRESETS[0].url,
      });
      setProdName('');
      setProdNameBn('');
      setProdPrice('');
      setProdOrigPrice('');
      setProdDesc('');
      setProdImg('');
      setImgMeta('');
      setProdFlash(false);
      setProdNotice(
        t(
          lang,
          `"${selectedShop.nameBn || selectedShop.name}" দোকানে পণ্য সফলভাবে যুক্ত হয়েছে!`,
          `Product successfully attached to "${selectedShop.name}"!`
        )
      );
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSavingProd(false);
    }
  };

  const handleSavePin = async () => {
    if (!selectedShopId || pinLat === null || pinLng === null) return;
    setSavingPin(true);
    setPinNotice('');
    try {
      await onSaveShopLocation(selectedShopId, pinLat, pinLng);
      setPinNotice(t(lang, 'দোকানের GPS লোকেশন সংরক্ষিত হয়েছে!', 'Shop GPS location saved!'));
    } catch {
      setPinNotice(t(lang, 'লোকেশন সেভ করতে সমস্যা হয়েছে।', 'Failed to save location.'));
    } finally {
      setSavingPin(false);
    }
  };

  const handleCreateShopSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setCreatingShop(true);
    try {
      const created = await onCreateShop({
        name: shopName.trim(),
        nameBn: shopNameBn.trim() || shopName.trim(),
        upazila: shopUpazila,
        address: shopAddress.trim(),
        phone: shopPhone.trim(),
        description: shopDesc.trim(),
      });
      setSelectedShopId(created.id);
      setShopName('');
      setShopNameBn('');
      setShopAddress('');
      setShopPhone('');
      setShopDesc('');
    } finally {
      setCreatingShop(false);
    }
  };

  // Filtered products view
  const displayedProducts = isAdmin && showAllProducts
    ? products
    : selectedShopId
    ? products.filter((p) => p.shopId === selectedShopId)
    : availableShops.length === 0
    ? []
    : products.filter((p) => availableShops.some((s) => s.id === p.shopId));

  const myOrders = isAdmin
    ? sellerOrders
    : sellerOrders.filter(
        (o) =>
          o.shopOwnerUid === user?.uid ||
          availableShops.some((s) => s.id === o.shopId)
      );

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-xl p-8 shadow-sm space-y-3">
          <Store className="h-10 w-10 text-[#F85606] mx-auto" />
          <h2 className="text-lg font-bold text-[#0F172A]">
            {t(lang, 'সেলার প্যানেল ব্যবহার করতে লগইন করুন', 'Sign in to access Seller Panel')}
          </h2>
          <p className="text-sm text-slate-600">
            {t(lang, 'উপরের Google লগইন বাটনে ক্লিক করে আপনার দোকান তৈরি বা পরিচালনা করুন।', 'Use Google Sign-In in the header to open or manage your shop.')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-5 space-y-6 pb-24 md:pb-12">
      {/* Header Banner */}
      <div className="bg-[#0F172A] text-white rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2">
            <Store className="h-5 w-5 text-[#F85606]" />
            <span>{t(lang, 'সেলার প্যানেল', 'Seller Panel')}</span>
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">
            {t(
              lang,
              'দোকান নির্বাচন করে নতুন পণ্য যুক্ত করুন, লোকেশন পিন করুন এবং অর্ডার পরিচালনা করুন।',
              'Select a shop strictly before adding products, pin your GPS location, and manage incoming orders.'
            )}
          </p>
        </div>
      </div>

      {/* Create Shop form when seller has no shop yet */}
      {availableShops.length === 0 && (
        <form onSubmit={handleCreateShopSubmit} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#0F172A]">
            {t(lang, 'আপনার নতুন দোকান খুলুন', 'Open Your Shop on Madaripur Marketplace')}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={t(lang, 'দোকানের নাম (ইংরেজি) *', 'Shop Name (English) *')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopNameBn}
              onChange={(e) => setShopNameBn(e.target.value)}
              placeholder={t(lang, 'দোকানের বাংলা নাম', 'Shop Name (Bangla)')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <select
              value={shopUpazila}
              onChange={(e) => setShopUpazila(e.target.value as UpazilaId)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#F85606] focus:outline-none"
            >
              {UPAZILAS.map((u) => (
                <option key={u.id} value={u.id}>
                  {lang === 'bn' ? u.nameBn : u.nameEn}
                </option>
              ))}
            </select>
            <input
              type="tel"
              value={shopPhone}
              onChange={(e) => setShopPhone(e.target.value)}
              placeholder={t(lang, 'মোবাইল নম্বর', 'Phone number')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopAddress}
              onChange={(e) => setShopAddress(e.target.value)}
              placeholder={t(lang, 'বাজার / ঠিকানা', 'Market / Address')}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <textarea
              rows={2}
              value={shopDesc}
              onChange={(e) => setShopDesc(e.target.value)}
              placeholder={t(lang, 'দোকানের সংক্ষিপ্ত বিবরণ', 'Short shop description')}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creatingShop}
            className="rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-5 py-2.5 text-sm font-bold"
          >
            {creatingShop ? '...' : t(lang, 'দোকানের আবেদন জমা দিন', 'Submit Shop Request')}
          </button>
        </form>
      )}

      {availableShops.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Add New Product Form */}
          <form onSubmit={handleProductSubmit} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-[#F85606]" />
              {t(lang, 'নতুন পণ্য যুক্ত করুন', 'Add New Product')}
            </h2>

            {/* Prominent Shop Selector Dropdown */}
            <div className="rounded-lg bg-orange-50 border border-orange-200 p-3 space-y-1.5">
              <label className="block text-xs font-bold text-[#D04100]">
                কোন দোকানে পণ্য যুক্ত করবেন? *
              </label>
              <select
                required
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                className="w-full rounded-lg border border-orange-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#F85606] focus:outline-none"
              >
                <option value="">
                  {t(lang, '-- একটি দোকান নির্বাচন করুন --', '-- Select a shop strictly --')}
                </option>
                {availableShops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'bn' ? `${s.nameBn || s.name} (${UPAZILA_MAP[s.upazila]?.nameBn || s.upazila})` : `${s.name} (${s.upazila})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder={t(lang, 'পণ্যের নাম (ইংরেজি) *', 'Product Name (EN) *')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={prodNameBn}
                onChange={(e) => setProdNameBn(e.target.value)}
                placeholder={t(lang, 'পণ্যের বাংলা নাম', 'Product Name (BN)')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <select
                value={prodCat}
                onChange={(e) => setProdCat(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#F85606] focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'bn' ? c.nameBn : c.nameEn}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                required
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                placeholder={t(lang, 'স্টক সংখ্যা *', 'Stock qty *')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="number"
                min="1"
                required
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                placeholder={t(lang, 'বিক্রয়মূল্য (৳) *', 'Selling Price (৳) *')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="number"
                min="0"
                value={prodOrigPrice}
                onChange={(e) => setProdOrigPrice(e.target.value)}
                placeholder={t(lang, 'পূর্বমূল্য (ঐচ্ছিক ৳)', 'Original Price (optional)')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
            </div>

            <textarea
              rows={2}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder={t(lang, 'পণ্যের বিবরণ', 'Product description')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />

            {/* TWO SEPARATE Photo Upload Buttons (Camera + Gallery) + URL + Presets */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#0F172A]">
                {t(lang, 'পণ্যের ছবি (ফ্রি কমপ্রেসড JPEG — সর্বোচ্চ ১৪৫ KB)', 'Product Photo (Compressed JPEG < 145 KB)')}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white py-2.5 px-3 text-xs font-bold transition-colors"
                >
                  <Camera className="h-4 w-4 text-[#F85606]" />
                  <span>ক্যামেরা দিয়ে তুলুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#0F172A] py-2.5 px-3 text-xs font-bold transition-colors"
                >
                  <ImageIcon className="h-4 w-4 text-[#F85606]" />
                  <span>গ্যালারি থেকে নিন</span>
                </button>
              </div>

              <input
                type="url"
                value={prodImg.startsWith('data:') ? '' : prodImg}
                onChange={(e) => {
                  setProdImg(e.target.value);
                  setImgMeta('');
                }}
                placeholder={t(lang, 'অথবা ছবির লিংক (URL) পেস্ট করুন', 'Or paste image URL')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
              />

              <div className="flex flex-wrap gap-1.5">
                {DEMO_IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      setProdImg(preset.url);
                      setImgMeta(lang === 'bn' ? preset.labelBn : preset.labelEn);
                    }}
                    className="text-[11px] font-semibold bg-slate-100 hover:bg-orange-50 hover:text-[#F85606] px-2 py-1 rounded border border-slate-200"
                  >
                    {lang === 'bn' ? preset.labelBn : preset.labelEn}
                  </button>
                ))}
              </div>

              {prodImg && (
                <div className="flex items-center gap-3 p-2 rounded-lg border border-slate-200 bg-slate-50">
                  <img src={prodImg} alt="Preview" className="h-14 w-14 rounded-md object-cover border border-slate-200" />
                  <div className="text-xs text-slate-600 min-w-0">
                    <p className="font-semibold text-emerald-700">{imgMeta || t(lang, 'ছবি প্রস্তুত', 'Photo ready')}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setProdImg('');
                        setImgMeta('');
                      }}
                      className="text-rose-600 hover:underline mt-0.5"
                    >
                      {t(lang, 'সরান', 'Remove')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={prodFlash}
                onChange={(e) => setProdFlash(e.target.checked)}
                className="rounded border-slate-300 text-[#F85606]"
              />
              <span>{t(lang, 'ফ্ল্যাশ সেলে দেখান', 'Feature in Flash Sale')}</span>
            </label>

            {prodError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {prodError}
              </p>
            )}
            {prodNotice && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {prodNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProd}
              className="w-full rounded-lg bg-[#F85606] hover:bg-[#D04100] disabled:opacity-60 text-white py-2.5 text-sm font-bold transition-colors"
            >
              {savingProd ? '...' : t(lang, 'পণ্য প্রকাশ করুন', 'Publish Product')}
            </button>
          </form>

          {/* Shop GPS Location Pin Card */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
              <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#F85606]" />
                {t(lang, 'দোকানের সঠিক লোকেশন পিন করুন', 'Pin Shop GPS Location')}
              </h2>
              {!selectedShop ? (
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    'লোকেশন সেভ করতে বাম পাশের ড্রপডাউন থেকে একটি দোকান নির্বাচন করুন।',
                    'Choose a shop from the dropdown to pin and save its Google Maps location.'
                  )}
                </p>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    {t(lang, 'নির্বাচিত দোকান:', 'Selected shop:')}{' '}
                    <strong>{lang === 'bn' ? selectedShop.nameBn || selectedShop.name : selectedShop.name}</strong>
                  </p>
                  <MadaripurLocationPicker
                    lang={lang}
                    lat={pinLat}
                    lng={pinLng}
                    onChange={(newLat, newLng) => {
                      setPinLat(newLat);
                      setPinLng(newLng);
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSavePin}
                    disabled={savingPin || pinLat === null || pinLng === null}
                    className="w-full rounded-lg bg-[#0F172A] hover:bg-slate-800 disabled:bg-slate-300 text-white py-2.5 text-xs font-bold transition-colors"
                  >
                    {savingPin ? '...' : t(lang, 'দোকানের লোকেশন সংরক্ষণ করুন', 'Save Shop Location')}
                  </button>
                  {pinNotice && (
                    <p className="text-xs font-semibold text-emerald-700">{pinNotice}</p>
                  )}
                </>
              )}
            </div>

            {/* Product List filtered strictly by shop */}
            <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-[#F85606]" />
                  {t(lang, 'পণ্য তালিকা', 'Shop Products')} ({displayedProducts.length})
                </h2>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowAllProducts((v) => !v)}
                    className="text-xs font-semibold text-[#F85606] hover:underline"
                  >
                    {showAllProducts
                      ? t(lang, 'শুধু নির্বাচিত দোকান দেখুন', 'Filter by selected shop')
                      : t(lang, 'সকল দোকানের পণ্য দেখুন', 'View all shops')}
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
                {displayedProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    {t(lang, 'এই দোকানে এখনো কোনো পণ্য নেই।', 'No products in this shop yet.')}
                  </p>
                ) : (
                  displayedProducts.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center gap-3">
                      <div className="h-11 w-11 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                        {p.imageUrl && (
                          <img src={p.imageUrl} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#0F172A] truncate">
                          {lang === 'bn' ? p.nameBn || p.name : p.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.shopName} · <strong className="text-[#F85606] tabular-nums">{formatBDT(p.price)}</strong> · {t(lang, 'স্টক', 'Stock')}: {p.stock}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(p.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                        aria-label="Delete product"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Incoming Seller Orders */}
      <section className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-[#0F172A]">
          {t(lang, 'ইনকামিং অর্ডারসমূহ', 'Incoming Orders')} ({myOrders.length})
        </h2>
        {myOrders.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {t(lang, 'এখনো কোনো অর্ডার আসেনি।', 'No incoming orders yet.')}
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {myOrders.map((so) => {
              const st = STATUS_LABELS[so.status] || STATUS_LABELS.pending;
              const hasPin = typeof so.customerLat === 'number' && typeof so.customerLng === 'number';
              return (
                <div key={so.id} className="border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#0F172A]">#{so.orderNumber}</p>
                      <p className="text-xs font-semibold text-[#F85606] truncate">{so.shopName}</p>
                      <p className="text-xs text-slate-600">{so.customerName} · {so.customerPhone}</p>
                      <p className="text-[11px] text-slate-500">{so.customerAddress}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${st.color}`}>
                      {lang === 'bn' ? st.bn : st.en}
                    </span>
                  </div>

                  <div className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2 space-y-0.5">
                    {so.items.map((item, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span className="truncate">{lang === 'bn' ? item.nameBn || item.name : item.name} × {item.quantity}</span>
                        <span className="font-semibold tabular-nums">{formatBDT(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(['confirmed', 'packed', 'shipped', 'delivered'] as OrderStatus[]).map((next) => (
                      <button
                        key={next}
                        type="button"
                        disabled={so.status === next || so.status === 'delivered' || so.status === 'cancelled'}
                        onClick={() => onUpdateSellerOrderStatus(so, next)}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                          so.status === next
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-[#F85606] hover:text-[#F85606] disabled:opacity-40'
                        }`}
                      >
                        {lang === 'bn' ? STATUS_LABELS[next].bn : STATUS_LABELS[next].en}
                      </button>
                    ))}
                  </div>

                  {hasPin && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setMapOrder(so)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A] bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg"
                      >
                        <MapPin className="h-3.5 w-3.5 text-[#F85606]" />
                        {t(lang, 'কাস্টমার ম্যাপ পিন', 'View Map Pin')}
                      </button>
                      <a
                        href={getGoogleMapsDirectionsUrl(so.customerLat!, so.customerLng!)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-white bg-[#F85606] hover:bg-[#D04100] px-2.5 py-1.5 rounded-lg"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        {t(lang, 'ডিরেকশন', 'Directions')}
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {mapOrder && typeof mapOrder.customerLat === 'number' && typeof mapOrder.customerLng === 'number' && (
        <DeliveryMapModal
          lang={lang}
          title={`${mapOrder.customerName} (#${mapOrder.orderNumber})`}
          address={mapOrder.customerAddress}
          phone={mapOrder.customerPhone}
          lat={mapOrder.customerLat}
          lng={mapOrder.customerLng}
          onClose={() => setMapOrder(null)}
        />
      )}
    </div>
  );
};
