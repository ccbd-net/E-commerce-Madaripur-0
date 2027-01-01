import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCircle2,
  Crop,
  Film,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Pencil,
  Phone,
  Plus,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import {
  canShopUseSlideshow,
  DEFAULT_PLATFORM_SETTINGS,
  DEMO_IMAGE_PRESETS,
  getProductImages,
  getShopTier,
  SUBSCRIPTION_PLAN_MAP,
  UPAZILA_MAP,
  UPAZILAS,
} from '../lib/constants';
import {
  formatBDT,
  formatTimestamp,
  getGoogleMapsDirectionsUrl,
  getTelUrl,
  getWhatsAppUrl,
  STATUS_LABELS,
  t,
} from '../lib/i18n';
import {
  CategoryInfo,
  EntityStatus,
  Language,
  OrderStatus,
  PaymentMethod,
  PlatformSettings,
  Product,
  SellerOrder,
  SellerSubscription,
  Shop,
  SubscriptionPlanId,
  UpazilaId,
  UserProfile,
} from '../lib/types';
import { SellerSubscriptionBox } from './AuthPortalModal';
import { CropAspect, ImageCropModal } from './ImageCropModal';
import { DeliveryMapModal, MadaripurLocationPicker } from './MapsComponents';
import { SlideshowCreatorModal } from './SlideshowCreatorModal';

interface Props {
  lang: Language;
  user: UserProfile | null;
  categories: CategoryInfo[];
  shops: Shop[];
  products: Product[];
  sellerOrders: SellerOrder[];
  initialShopId?: string;
  platformSettings?: PlatformSettings;
  mySubscription: SellerSubscription | null;
  hasActiveSubscription: boolean;
  onSubmitSubscription: (data: {
    plan: SubscriptionPlanId;
    phone: string;
    paymentMethod: Exclude<PaymentMethod, 'cod'>;
    trxId: string;
  }) => Promise<void>;
  onCreateShop: (data: {
    name: string;
    nameBn: string;
    upazila: UpazilaId;
    address: string;
    phone: string;
    whatsapp?: string;
    bkashNumber?: string;
    nagadNumber?: string;
    rocketNumber?: string;
    description: string;
    logoUrl?: string;
  }) => Promise<Shop>;
  onUpdateShop: (
    shop: Shop,
    updates: {
      name: string;
      nameBn: string;
      upazila: UpazilaId;
      address: string;
      phone: string;
      whatsapp?: string;
      bkashNumber?: string;
      nagadNumber?: string;
      rocketNumber?: string;
      description: string;
      logoUrl?: string;
      status?: EntityStatus;
    }
  ) => Promise<void>;
  onDeleteShop: (shop: Shop) => Promise<void>;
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
    imageUrls?: string[];
  }) => Promise<void>;
  onUpdateProduct: (
    product: Product,
    data: {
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
      imageUrls?: string[];
      status?: EntityStatus;
    }
  ) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onUpdateSellerOrderStatus: (sellerOrder: SellerOrder, status: OrderStatus) => Promise<void>;
}

export const SellerPanelView: React.FC<Props> = ({
  lang,
  user,
  categories,
  shops,
  products,
  sellerOrders,
  initialShopId,
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  mySubscription,
  hasActiveSubscription,
  onSubmitSubscription,
  onCreateShop,
  onUpdateShop,
  onDeleteShop,
  onSaveShopLocation,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onUpdateSellerOrderStatus,
}) => {
  const isAdmin = user?.role === 'admin';
  const availableShops = isAdmin
    ? shops
    : shops.filter((s) => s.ownerUid === user?.uid);

  const defaultCatId = categories[0]?.id || 'fashion';
  const [subPlan, setSubPlan] = useState<SubscriptionPlanId>('half_yearly');

  // Strict shop selection — NEVER silently fall back to shops[0] when adding a product
  const [selectedShopId, setSelectedShopId] = useState<string>(initialShopId || '');
  const [showAllProducts, setShowAllProducts] = useState(false);

  useEffect(() => {
    if (initialShopId) {
      setSelectedShopId(initialShopId);
    }
  }, [initialShopId]);

  const selectedShop = availableShops.find((s) => s.id === selectedShopId) || null;

  // Product Form State (supports both Add and Edit)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodNameBn, setProdNameBn] = useState('');
  const [prodCat, setProdCat] = useState(defaultCatId);
  const [prodPrice, setProdPrice] = useState('');
  const [prodOrigPrice, setProdOrigPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodFlash, setProdFlash] = useState(false);
  const [prodDesc, setProdDesc] = useState('');
  const [prodImgs, setProdImgs] = useState<string[]>([]);
  const [imgUrlDraft, setImgUrlDraft] = useState('');
  const [imgMeta, setImgMeta] = useState('');
  const [savingProd, setSavingProd] = useState(false);
  const [prodNotice, setProdNotice] = useState('');
  const [prodError, setProdError] = useState('');
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [cropState, setCropState] = useState<{
    src: string;
    target: 'product' | 'logo';
    replaceIndex?: number;
    aspect: CropAspect;
    revoke?: boolean;
  } | null>(null);

  // Two SEPARATE file inputs: Rear camera + Gallery
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const shopLogoInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // New Shop Request Form State (when user has no shop yet)
  const [shopName, setShopName] = useState('');
  const [shopNameBn, setShopNameBn] = useState('');
  const [shopUpazila, setShopUpazila] = useState<UpazilaId>('sadar');
  const [shopAddress, setShopAddress] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [shopBkash, setShopBkash] = useState('');
  const [shopNagad, setShopNagad] = useState('');
  const [shopRocket, setShopRocket] = useState('');
  const [shopDesc, setShopDesc] = useState('');
  const [creatingShop, setCreatingShop] = useState(false);

  // Edit Selected Shop State
  const [editingShop, setEditingShop] = useState(false);
  const [editShopName, setEditShopName] = useState('');
  const [editShopNameBn, setEditShopNameBn] = useState('');
  const [editShopUpazila, setEditShopUpazila] = useState<UpazilaId>('sadar');
  const [editShopAddress, setEditShopAddress] = useState('');
  const [editShopPhone, setEditShopPhone] = useState('');
  const [editShopBkash, setEditShopBkash] = useState('');
  const [editShopNagad, setEditShopNagad] = useState('');
  const [editShopRocket, setEditShopRocket] = useState('');
  const [editShopDesc, setEditShopDesc] = useState('');
  const [editShopLogo, setEditShopLogo] = useState('');
  const [savingShop, setSavingShop] = useState(false);
  const [confirmDeleteShop, setConfirmDeleteShop] = useState(false);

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
    setEditingShop(false);
    setConfirmDeleteShop(false);
  }, [selectedShop?.id, selectedShop?.lat, selectedShop?.lng]);

  useEffect(() => {
    if (!categories.some((c) => c.id === prodCat) && categories.length > 0) {
      setProdCat(categories[0].id);
    }
  }, [categories, prodCat]);

  const resetProductForm = () => {
    setEditingProduct(null);
    setProdName('');
    setProdNameBn('');
    setProdCat(defaultCatId);
    setProdPrice('');
    setProdOrigPrice('');
    setProdStock('10');
    setProdDesc('');
    setProdImgs([]);
    setImgUrlDraft('');
    setImgMeta('');
    setProdFlash(false);
    setProdError('');
  };

  const startEditProduct = (p: Product) => {
    setEditingProduct(p);
    setSelectedShopId(p.shopId);
    setProdName(p.name);
    setProdNameBn(p.nameBn || '');
    setProdCat(p.category || defaultCatId);
    setProdPrice(String(p.price));
    setProdOrigPrice(p.originalPrice ? String(p.originalPrice) : '');
    setProdStock(String(p.stock));
    setProdFlash(!!p.isFlashSale);
    setProdDesc(p.description || '');
    setProdImgs(getProductImages(p));
    setImgUrlDraft('');
    setImgMeta('');
    setProdNotice('');
    setProdError('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const startEditShop = () => {
    if (!selectedShop) return;
    setEditShopName(selectedShop.name);
    setEditShopNameBn(selectedShop.nameBn || '');
    setEditShopUpazila(selectedShop.upazila);
    setEditShopAddress(selectedShop.address || '');
    setEditShopPhone(selectedShop.phone || '');
    setEditShopBkash(selectedShop.bkashNumber || '');
    setEditShopNagad(selectedShop.nagadNumber || '');
    setEditShopRocket(selectedShop.rocketNumber || '');
    setEditShopDesc(selectedShop.description || '');
    setEditShopLogo(selectedShop.logoUrl || '');
    setEditingShop(true);
  };

  const closeCropModal = () => {
    setCropState((prev) => {
      if (prev?.revoke) URL.revokeObjectURL(prev.src);
      return null;
    });
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (prodImgs.length >= 3) {
      setProdError(
        t(lang, 'সর্বোচ্চ ৩টি ছবি যুক্ত করা যাবে।', 'Maximum 3 photos allowed per product.')
      );
      return;
    }
    setProdError('');
    const objectUrl = URL.createObjectURL(file);
    setCropState({ src: objectUrl, target: 'product', aspect: '4:3', revoke: true });
  };

  const handleShopLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setCropState({ src: objectUrl, target: 'logo', aspect: '1:1', revoke: true });
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdError('');
    setProdNotice('');
    if (!selectedShopId || !selectedShop) {
      setProdError(
        t(
          lang,
          'অনুগ্রহ করে প্রথমে ড্রপডাউন থেকে একটি সেলার নির্বাচন করুন!',
          'Please strictly choose a seller from the dropdown before saving a product.'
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
      const cleanImgs = prodImgs.map((u) => u.trim()).filter(Boolean).slice(0, 3);
      const primaryImg =
        cleanImgs[0] || editingProduct?.imageUrl || DEMO_IMAGE_PRESETS[0].url;
      const finalImgs = cleanImgs.length > 0 ? cleanImgs : [primaryImg];
      if (editingProduct) {
        await onUpdateProduct(editingProduct, {
          shopId: selectedShopId,
          name: prodName.trim(),
          nameBn: prodNameBn.trim() || prodName.trim(),
          category: prodCat,
          price: priceNum,
          originalPrice: Number(prodOrigPrice) || priceNum,
          stock: Math.max(0, Number(prodStock) || 0),
          isFlashSale: prodFlash,
          description: prodDesc.trim(),
          imageUrl: primaryImg,
          imageUrls: finalImgs,
        });
        setProdNotice(
          t(lang, 'পণ্যের তথ্য সফলভাবে আপডেট হয়েছে!', 'Product updated successfully!')
        );
        resetProductForm();
      } else {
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
          imageUrl: primaryImg,
          imageUrls: finalImgs,
        });
        setProdNotice(
          t(
            lang,
            `"${selectedShop.nameBn || selectedShop.name}" সেলারের অধীনে পণ্য যুক্ত হয়েছে!`,
            `Product successfully attached to "${selectedShop.name}"!`
          )
        );
        resetProductForm();
      }
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSavingProd(false);
    }
  };

  const handleSaveShopEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShop || !editShopName.trim()) return;
    setSavingShop(true);
    try {
      await onUpdateShop(selectedShop, {
        name: editShopName.trim(),
        nameBn: editShopNameBn.trim() || editShopName.trim(),
        upazila: editShopUpazila,
        address: editShopAddress.trim(),
        phone: editShopPhone.trim(),
        whatsapp: editShopPhone.trim(),
        bkashNumber: editShopBkash.trim(),
        nagadNumber: editShopNagad.trim(),
        rocketNumber: editShopRocket.trim(),
        description: editShopDesc.trim(),
        logoUrl: editShopLogo,
      });
      setEditingShop(false);
    } finally {
      setSavingShop(false);
    }
  };

  const handleConfirmDeleteShop = async () => {
    if (!selectedShop) return;
    setSavingShop(true);
    try {
      await onDeleteShop(selectedShop);
      setSelectedShopId('');
      setConfirmDeleteShop(false);
    } finally {
      setSavingShop(false);
    }
  };

  const handleSavePin = async () => {
    if (!selectedShopId || pinLat === null || pinLng === null) return;
    setSavingPin(true);
    setPinNotice('');
    try {
      await onSaveShopLocation(selectedShopId, pinLat, pinLng);
      setPinNotice(t(lang, 'সেলারের GPS লোকেশন সংরক্ষিত হয়েছে!', 'Seller GPS location saved!'));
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
        whatsapp: shopPhone.trim(),
        bkashNumber: shopBkash.trim(),
        nagadNumber: shopNagad.trim(),
        rocketNumber: shopRocket.trim(),
        description: shopDesc.trim(),
      });
      setSelectedShopId(created.id);
      setShopName('');
      setShopNameBn('');
      setShopAddress('');
      setShopPhone('');
      setShopBkash('');
      setShopNagad('');
      setShopRocket('');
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
            {t(
              lang,
              'উপরের লগইন বাটনে ক্লিক করে সেলার হিসেবে Gmail দিয়ে লগইন ও সাবস্ক্রিপশন নির্বাচন করুন।',
              'Use the Login button above to sign in with Gmail and choose a Seller subscription plan.'
            )}
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin && !hasActiveSubscription) {
    return (
      <div className="max-w-lg mx-auto px-3 sm:px-4 py-8 pb-24 md:pb-12">
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 border border-slate-200">
          <div className="text-center space-y-1">
            <Store className="h-10 w-10 text-[#F85606] mx-auto" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              {t(lang, 'সেলার সাবস্ক্রিপশন সক্রিয় করুন', 'Activate Seller Subscription')}
            </h2>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                'সেলার প্যানেল ব্যবহার ও পণ্য বিক্রি শুরু করতে মাসিক, ৬ মাস অথবা ১ বছর মেয়াদ নির্বাচন করুন।',
                'Select a Monthly, 6-Month, or Yearly plan to unlock your Seller Panel.'
              )}
            </p>
          </div>
          <SellerSubscriptionBox
            lang={lang}
            selectedPlan={subPlan}
            onSelectPlan={setSubPlan}
            user={user}
            platformSettings={platformSettings}
            latestSubscription={mySubscription}
            isActive={hasActiveSubscription}
            onSubmitSubscription={onSubmitSubscription}
          />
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
              'সেলার নির্বাচন করে পণ্য যোগ/এডিট/ডিলিট করুন, লোকেশন পিন করুন এবং অর্ডার পরিচালনা করুন।',
              'Select a seller to add, edit, or remove products, pin GPS location, and manage incoming orders.'
            )}
          </p>
        </div>
        {!isAdmin && mySubscription && (
          <div className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-xs text-emerald-100">
            <span className="font-bold">
              {lang === 'bn'
                ? SUBSCRIPTION_PLAN_MAP[mySubscription.plan]?.nameBn
                : SUBSCRIPTION_PLAN_MAP[mySubscription.plan]?.nameEn}
            </span>
            <span className="mx-1.5">·</span>
            <span>
              {t(lang, 'মেয়াদ:', 'Expires:')} {formatTimestamp(mySubscription.expiresAt)}
            </span>
          </div>
        )}
      </div>

      {/* Create Shop form when seller has no shop yet */}
      {availableShops.length === 0 && (
        <form onSubmit={handleCreateShopSubmit} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#0F172A]">
            {t(lang, 'সেলার হিসেবে নিবন্ধন করুন', 'Register Your Seller Account')}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={t(lang, 'সেলার / স্টোরের নাম (ইংরেজি) *', 'Seller / Store Name (English) *')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopNameBn}
              onChange={(e) => setShopNameBn(e.target.value)}
              placeholder={t(lang, 'সেলার / স্টোরের বাংলা নাম', 'Seller / Store Name (Bangla)')}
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
              placeholder={t(lang, 'মোবাইল / WhatsApp নম্বর *', 'Mobile / WhatsApp number *')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopBkash}
              onChange={(e) => setShopBkash(e.target.value)}
              placeholder={t(lang, 'বিকাশ নম্বর (bKash)', 'bKash Number')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopNagad}
              onChange={(e) => setShopNagad(e.target.value)}
              placeholder={t(lang, 'নগদ নম্বর (Nagad)', 'Nagad Number')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopRocket}
              onChange={(e) => setShopRocket(e.target.value)}
              placeholder={t(lang, 'রকেট নম্বর (ঐচ্ছিক)', 'Rocket Number (optional)')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              value={shopAddress}
              onChange={(e) => setShopAddress(e.target.value)}
              placeholder={t(lang, 'বাজার / ঠিকানা', 'Market / Address')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <textarea
              rows={2}
              value={shopDesc}
              onChange={(e) => setShopDesc(e.target.value)}
              placeholder={t(lang, 'সংক্ষিপ্ত বিবরণ', 'Short seller description')}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creatingShop}
            className="rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-5 py-2.5 text-sm font-bold"
          >
            {creatingShop ? '...' : t(lang, 'সেলার আবেদন জমা দিন', 'Submit Seller Request')}
          </button>
        </form>
      )}

      {availableShops.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Add / Edit Product Form */}
          <form
            ref={formRef}
            onSubmit={handleProductSubmit}
            className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                {editingProduct ? (
                  <>
                    <Pencil className="h-4 w-4 text-[#F85606]" />
                    <span>{t(lang, 'পণ্য এডিট করুন', 'Edit Product')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 text-[#F85606]" />
                    <span>{t(lang, 'নতুন পণ্য যুক্ত করুন', 'Add New Product')}</span>
                  </>
                )}
              </h2>
              {editingProduct && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
              )}
            </div>

            {editingProduct && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900">
                {t(
                  lang,
                  `এডিট করছেন: "${editingProduct.nameBn || editingProduct.name}"`,
                  `Editing: "${editingProduct.name}"`
                )}
              </div>
            )}

            {/* Prominent Seller Selector Dropdown */}
            <div className="rounded-lg bg-orange-50 border border-orange-200 p-3 space-y-1.5">
              <label className="block text-xs font-bold text-[#D04100]">
                {t(lang, 'কোন সেলারের অধীনে পণ্য যুক্ত করবেন? *', 'Attach product to which seller? *')}
              </label>
              <select
                required
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                disabled={!!editingProduct && !isAdmin}
                className="w-full rounded-lg border border-orange-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#0F172A] focus:border-[#F85606] focus:outline-none disabled:opacity-70"
              >
                <option value="">
                  {t(lang, '-- একটি সেলার নির্বাচন করুন --', '-- Select a seller strictly --')}
                </option>
                {availableShops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'bn'
                      ? `${s.nameBn || s.name} (${UPAZILA_MAP[s.upazila]?.nameBn || s.upazila})`
                      : `${s.name} (${s.upazila})`}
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
                {categories.map((c) => (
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

              <div className="flex gap-2">
                <input
                  type="url"
                  value={imgUrlDraft}
                  onChange={(e) => setImgUrlDraft(e.target.value)}
                  placeholder={t(lang, 'অথবা ছবির লিংক (URL) পেস্ট করুন', 'Or paste image URL')}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!imgUrlDraft.trim() || prodImgs.length >= 3}
                  onClick={() => {
                    const url = imgUrlDraft.trim();
                    if (!url || prodImgs.length >= 3) return;
                    setProdImgs((prev) => (prev.includes(url) ? prev : [...prev, url].slice(0, 3)));
                    setImgUrlDraft('');
                    setImgMeta('');
                  }}
                  className="rounded-lg bg-[#0F172A] disabled:bg-slate-300 text-white px-3 py-2 text-xs font-bold shrink-0"
                >
                  {t(lang, 'যোগ', 'Add')}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DEMO_IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    disabled={prodImgs.length >= 3}
                    onClick={() => {
                      setProdImgs((prev) =>
                        prev.includes(preset.url) ? prev : [...prev, preset.url].slice(0, 3)
                      );
                      setImgMeta(lang === 'bn' ? preset.labelBn : preset.labelEn);
                    }}
                    className="text-[11px] font-semibold bg-slate-100 hover:bg-orange-50 hover:text-[#F85606] disabled:opacity-40 px-2 py-1 rounded border border-slate-200"
                  >
                    {lang === 'bn' ? preset.labelBn : preset.labelEn}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-bold">
                  {t(
                    lang,
                    `ছবি যুক্ত হয়েছে: ${prodImgs.length}/৩ (একাধিক সাইড বা কালার)`,
                    `Photos added: ${prodImgs.length}/3 (multiple angles/colors)`
                  )}
                </span>
                {imgMeta && <span className="text-emerald-700 font-semibold truncate max-w-[180px]">{imgMeta}</span>}
              </div>

              {prodImgs.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {prodImgs.map((src, i) => (
                    <div
                      key={`${i}-${src.slice(0, 18)}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 space-y-1.5"
                    >
                      <div className="relative aspect-[4/3] rounded overflow-hidden bg-white border border-slate-200">
                        <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-contain" />
                        <span className="absolute top-1 left-1 rounded bg-[#0F172A]/80 text-white text-[9px] font-bold px-1">
                          {i === 0 ? t(lang, 'মূল', 'Main') : `#${i + 1}`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setCropState({
                              src,
                              target: 'product',
                              replaceIndex: i,
                              aspect: '4:3',
                              revoke: false,
                            })
                          }
                          className="inline-flex items-center gap-0.5 font-bold text-[#F85606] hover:underline"
                        >
                          <Crop className="h-3 w-3" />
                          <span>{t(lang, 'ক্রপ', 'Crop')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setProdImgs((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-rose-600 font-semibold hover:underline"
                        >
                          {t(lang, 'সরান', 'Remove')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 7-Second Slideshow Creator (controlled by Admin global/tier setting) */}
              {prodImgs.length > 0 && (() => {
                const allowed = canShopUseSlideshow(selectedShop, platformSettings, user?.role === 'admin');
                const tier = getShopTier(selectedShop, platformSettings);
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {tier && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: tier.color }}
                        />
                        {lang === 'bn' ? tier.nameBn : tier.nameEn}
                      </span>
                    )}
                    {allowed ? (
                      <button
                        type="button"
                        onClick={() => setSlideshowOpen(true)}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F85606] to-amber-500 text-white px-3 py-1.5 text-xs font-bold shadow-sm hover:opacity-95"
                      >
                        <Film className="h-3.5 w-3.5" />
                        {t(lang, '৭-সেকেন্ড স্লাইডশো তৈরি করুন', 'Create 7s Slideshow')}
                      </button>
                    ) : (
                      <span className="ml-auto text-[11px] text-amber-700 font-semibold">
                        {t(
                          lang,
                          'স্লাইডশো ফিচারটি আপনার টিয়ারে চালু নেই।',
                          'Slideshow is disabled for your seller tier.'
                        )}
                      </span>
                    )}
                  </div>
                );
              })()}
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
              {savingProd
                ? '...'
                : editingProduct
                ? t(lang, 'পরিবর্তন সংরক্ষণ করুন', 'Save Product Changes')
                : t(lang, 'পণ্য প্রকাশ করুন', 'Publish Product')}
            </button>
          </form>

          {/* Right Column: Seller Info/Edit + GPS Location + Product List */}
          <div className="space-y-6">
            {/* Selected Seller Edit / Delete / GPS Card */}
            <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#F85606]" />
                  {t(lang, 'সেলার তথ্য ও GPS লোকেশন', 'Seller Info & GPS Location')}
                </h2>
                {selectedShop && !editingShop && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={startEditShop}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 hover:border-[#F85606] hover:text-[#F85606] px-2.5 py-1 text-xs font-bold"
                    >
                      <Pencil className="h-3 w-3" />
                      {t(lang, 'এডিট', 'Edit')}
                    </button>
                    {!confirmDeleteShop ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteShop(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 px-2.5 py-1 text-xs font-bold"
                      >
                        <Trash2 className="h-3 w-3" />
                        {t(lang, 'মুছুন', 'Delete')}
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={savingShop}
                          onClick={handleConfirmDeleteShop}
                          className="rounded bg-rose-600 text-white px-2 py-1 text-[11px] font-bold"
                        >
                          {t(lang, 'নিশ্চিত মুছুন', 'Confirm')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteShop(false)}
                          className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                        >
                          {t(lang, 'না', 'No')}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!selectedShop ? (
                <p className="text-xs text-slate-500">
                  {t(
                    lang,
                    'লোকেশন সেভ বা এডিট করতে বাম পাশের ড্রপডাউন থেকে একটি সেলার নির্বাচন করুন।',
                    'Choose a seller from the dropdown to edit details or save GPS location.'
                  )}
                </p>
              ) : editingShop ? (
                <form onSubmit={handleSaveShopEdit} className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={editShopName}
                      onChange={(e) => setEditShopName(e.target.value)}
                      placeholder={t(lang, 'সেলার নাম (EN) *', 'Seller Name (EN) *')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editShopNameBn}
                      onChange={(e) => setEditShopNameBn(e.target.value)}
                      placeholder={t(lang, 'সেলার বাংলা নাম', 'Seller Name (BN)')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    />
                    <select
                      value={editShopUpazila}
                      onChange={(e) => setEditShopUpazila(e.target.value as UpazilaId)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    >
                      {UPAZILAS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {lang === 'bn' ? u.nameBn : u.nameEn}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      value={editShopPhone}
                      onChange={(e) => setEditShopPhone(e.target.value)}
                      placeholder={t(lang, 'ফোন / WhatsApp নম্বর', 'Phone / WhatsApp')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editShopBkash}
                      onChange={(e) => setEditShopBkash(e.target.value)}
                      placeholder={t(lang, 'বিকাশ নম্বর (bKash)', 'bKash Number')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editShopNagad}
                      onChange={(e) => setEditShopNagad(e.target.value)}
                      placeholder={t(lang, 'নগদ নম্বর (Nagad)', 'Nagad Number')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={editShopRocket}
                      onChange={(e) => setEditShopRocket(e.target.value)}
                      placeholder={t(lang, 'রকেট নম্বর (ঐচ্ছিক)', 'Rocket Number (optional)')}
                      className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    value={editShopAddress}
                    onChange={(e) => setEditShopAddress(e.target.value)}
                    placeholder={t(lang, 'ঠিকানা / বাজার', 'Address')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={editShopDesc}
                    onChange={(e) => setEditShopDesc(e.target.value)}
                    placeholder={t(lang, 'বিবরণ', 'Description')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#F85606] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      ref={shopLogoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleShopLogoSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => shopLogoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <ImageIcon className="h-3 w-3 text-[#F85606]" />
                      {t(lang, 'লোগো বদলান', 'Change Logo')}
                    </button>
                    {editShopLogo && (
                      <div className="flex items-center gap-1.5">
                        <img src={editShopLogo} alt="Logo" className="h-8 w-8 rounded object-contain bg-white border" />
                        <button
                          type="button"
                          onClick={() =>
                            setCropState({ src: editShopLogo, target: 'logo', aspect: '1:1', revoke: false })
                          }
                          className="text-[11px] font-bold text-[#F85606] hover:underline"
                        >
                          {t(lang, 'ক্রপ', 'Crop')}
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingShop}
                      className="rounded-lg bg-[#F85606] text-white px-4 py-1.5 text-xs font-bold"
                    >
                      {savingShop ? '...' : t(lang, 'সেভ করুন', 'Save')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingShop(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                    >
                      {t(lang, 'বাতিল', 'Cancel')}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    {t(lang, 'নির্বাচিত সেলার:', 'Selected seller:')}{' '}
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
                    {savingPin ? '...' : t(lang, 'সেলারের লোকেশন সংরক্ষণ করুন', 'Save Seller Location')}
                  </button>
                  {pinNotice && (
                    <p className="text-xs font-semibold text-emerald-700">{pinNotice}</p>
                  )}
                </>
              )}
            </div>

            {/* Product List filtered strictly by seller */}
            <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-[#F85606]" />
                  {t(lang, 'পণ্য তালিকা', 'Seller Products')} ({displayedProducts.length})
                </h2>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowAllProducts((v) => !v)}
                    className="text-xs font-semibold text-[#F85606] hover:underline"
                  >
                    {showAllProducts
                      ? t(lang, 'শুধু নির্বাচিত সেলার দেখুন', 'Filter by selected seller')
                      : t(lang, 'সকল সেলারের পণ্য দেখুন', 'View all sellers')}
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                {displayedProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    {t(lang, 'এই সেলারের এখনো কোনো পণ্য নেই।', 'No products for this seller yet.')}
                  </p>
                ) : (
                  displayedProducts.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center gap-2.5">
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
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          className="p-1.5 rounded text-slate-500 hover:bg-orange-50 hover:text-[#F85606]"
                          title={t(lang, 'এডিট', 'Edit')}
                          aria-label="Edit product"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteProdId === p.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteProduct(p);
                                setConfirmDeleteProdId(null);
                                if (editingProduct?.id === p.id) resetProductForm();
                              }}
                              className="rounded bg-rose-600 text-white px-2 py-1 text-[10px] font-bold"
                            >
                              {t(lang, 'মুছুন', 'Yes')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProdId(null)}
                              className="rounded border border-slate-300 px-1.5 py-1 text-[10px]"
                            >
                              {t(lang, 'না', 'No')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProdId(p.id)}
                            className="p-1.5 rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title={t(lang, 'মুছুন', 'Delete')}
                            aria-label="Delete product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#F85606]" />
            <span>{t(lang, 'ইনকামিং অর্ডারসমূহ', 'Incoming Orders')} ({myOrders.length})</span>
          </h2>
          {myOrders.some((o) => o.status === 'pending') && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2.5 py-1 text-[11px] font-bold">
              {myOrders.filter((o) => o.status === 'pending').length}{' '}
              {t(lang, 'টি নতুন অর্ডার অপেক্ষমাণ!', 'pending new order(s)!')}
            </span>
          )}
        </div>
        {myOrders.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            {t(lang, 'এখনো কোনো অর্ডার আসেনি।', 'No incoming orders yet.')}
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {myOrders.map((so) => {
              const st = STATUS_LABELS[so.status] || STATUS_LABELS.pending;
              const hasPin = typeof so.customerLat === 'number' && typeof so.customerLng === 'number';
              const callHref = getTelUrl(so.customerPhone);
              const waHref = getWhatsAppUrl(
                so.customerPhone,
                `আসসালামু আলাইকুম ${so.customerName}, Madaripur-E-Commerce-এর অর্ডার #${so.orderNumber} (${formatBDT(so.subtotal)}) নিয়ে যোগাযোগ করছি।`
              );
              return (
                <div
                  key={so.id}
                  className={`border rounded-xl p-3.5 space-y-2.5 ${
                    so.status === 'pending'
                      ? 'border-[#F85606]/50 bg-orange-50/30'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#0F172A]">#{so.orderNumber}</p>
                      <p className="text-xs font-semibold text-[#F85606] truncate">{so.shopName}</p>
                      <p className="text-xs text-slate-700 font-semibold">{so.customerName} · {so.customerPhone}</p>
                      <p className="text-[11px] text-slate-500">{so.customerAddress}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${st.color}`}>
                      {lang === 'bn' ? st.bn : st.en}
                    </span>
                  </div>

                  {/* Unified Phone Call + WhatsApp buttons */}
                  <div className="flex flex-wrap gap-2">
                    {callHref && (
                      <a
                        href={callHref}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-2.5 py-1.5 text-[11px] font-bold"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{t(lang, 'কল করুন', 'Call')}</span>
                      </a>
                    )}
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>WhatsApp</span>
                      </a>
                    )}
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

      {cropState && (
        <ImageCropModal
          lang={lang}
          imageSrc={cropState.src}
          defaultAspect={cropState.aspect}
          maxOutputWidth={cropState.target === 'logo' ? 360 : 480}
          title={
            cropState.target === 'logo'
              ? t(lang, 'দোকানের লোগো ক্রপ ও রিসাইজ করুন', 'Crop & Resize Shop Logo')
              : t(lang, 'পণ্যের ছবি ক্রপ ও ছোট-বড় করুন', 'Crop & Resize Product Photo')
          }
          onCancel={closeCropModal}
          onSave={(dataUrl, sizeKB) => {
            if (cropState.target === 'logo') {
              setEditShopLogo(dataUrl);
            } else {
              if (typeof cropState.replaceIndex === 'number') {
                setProdImgs((prev) =>
                  prev.map((item, i) => (i === cropState.replaceIndex ? dataUrl : item))
                );
              } else {
                setProdImgs((prev) => [...prev, dataUrl].slice(0, 3));
              }
              setImgMeta(
                t(
                  lang,
                  `ক্রপ ও সেভ করা হয়েছে: ${sizeKB} KB`,
                  `Cropped & saved: ${sizeKB} KB`
                )
              );
            }
            closeCropModal();
          }}
        />
      )}

      {slideshowOpen && (
        <SlideshowCreatorModal
          lang={lang}
          images={prodImgs}
          title={prodNameBn || prodName}
          price={Number(prodPrice) || undefined}
          shopName={selectedShop?.nameBn || selectedShop?.name}
          onClose={() => setSlideshowOpen(false)}
        />
      )}
    </div>
  );
};
