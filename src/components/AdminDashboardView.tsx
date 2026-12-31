import React, { useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Crop,
  FileText,
  FolderTree,
  HardDrive,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Pencil,
  Phone,
  Plus,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  DEMO_IMAGE_PRESETS,
  SUBSCRIPTION_PLAN_MAP,
  SUPER_ADMIN_EMAIL,
  UPAZILA_MAP,
  UPAZILAS,
} from '../lib/constants';
import { getWorkspaceAccessToken, requestWorkspaceToken } from '../lib/firebase';
import {
  formatBDT,
  formatTimestamp,
  getGoogleMapsDirectionsUrl,
  getTelUrl,
  getWhatsAppUrl,
  STATUS_LABELS,
  t,
  toDateInputValue,
} from '../lib/i18n';
import {
  AuditLog,
  CategoryInfo,
  EntityStatus,
  Language,
  Order,
  OrderStatus,
  PlatformSettings,
  Product,
  SellerSubscription,
  Shop,
  SubscriptionStatus,
  UpazilaId,
  UserProfile,
} from '../lib/types';
import {
  buildOrdersCsv,
  fetchRecentOrderEmails,
  GmailMessageSummary,
  uploadSalesCsvToDrive,
  WorkspaceError,
} from '../lib/workspace';
import { CropAspect, ImageCropModal } from './ImageCropModal';
import { DeliveryMapModal } from './MapsComponents';

type AdminTab =
  | 'overview'
  | 'subscriptions'
  | 'settings'
  | 'approvals'
  | 'products'
  | 'categories'
  | 'users'
  | 'orders'
  | 'workspace'
  | 'audit';

interface Props {
  lang: Language;
  user: UserProfile | null;
  users: UserProfile[];
  categories: CategoryInfo[];
  shops: Shop[];
  products: Product[];
  orders: Order[];
  subscriptions: SellerSubscription[];
  auditLogs: AuditLog[];
  platformSettings: PlatformSettings;
  onSavePlatformSettings: (next: PlatformSettings) => Promise<void>;
  onApproveSubscription: (
    sub: SellerSubscription,
    custom?: { amount: number; expiresAtDate: string; status?: SubscriptionStatus }
  ) => Promise<void>;
  onUpdateSubscriptionStatus: (sub: SellerSubscription, status: SubscriptionStatus) => Promise<void>;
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
    status?: EntityStatus;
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
  onUpdateShopStatus: (shop: Shop, status: EntityStatus) => Promise<void>;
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
      status?: EntityStatus;
    }
  ) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onCreateCategory: (data: {
    id?: string;
    nameBn: string;
    nameEn: string;
    imageUrl?: string;
    sortOrder?: number;
  }) => Promise<void>;
  onUpdateCategory: (
    cat: CategoryInfo,
    updates: {
      nameBn: string;
      nameEn: string;
      imageUrl?: string;
      sortOrder?: number;
    }
  ) => Promise<void>;
  onDeleteCategory: (cat: CategoryInfo) => Promise<void>;
  onToggleUserRole: (target: UserProfile, nextRole: 'customer' | 'seller') => Promise<void>;
  onUpdateOrderStatus: (order: Order, status: OrderStatus) => Promise<void>;
  onOpenMemo: (order: Order) => void;
  onJumpToAddProduct: (shopId: string) => void;
}

export const AdminDashboardView: React.FC<Props> = ({
  lang,
  user,
  users,
  categories,
  shops,
  products,
  orders,
  subscriptions,
  auditLogs,
  platformSettings,
  onSavePlatformSettings,
  onApproveSubscription,
  onUpdateSubscriptionStatus,
  onCreateShop,
  onUpdateShop,
  onDeleteShop,
  onUpdateShopStatus,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onToggleUserRole,
  onUpdateOrderStatus,
  onOpenMemo,
  onJumpToAddProduct,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');

  // Platform Settings & Dynamic Subscription Plan Pricing state
  const [settingsDraft, setSettingsDraft] = useState<PlatformSettings>(
    platformSettings || DEFAULT_PLATFORM_SETTINGS
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState('');

  React.useEffect(() => {
    setSettingsDraft(platformSettings || DEFAULT_PLATFORM_SETTINGS);
  }, [platformSettings]);

  // Manual Subscription Approval / Calendar Edit Modal state
  const [editingSub, setEditingSub] = useState<SellerSubscription | null>(null);
  const [subAmount, setSubAmount] = useState('');
  const [subExpiryDate, setSubExpiryDate] = useState('');
  const [subStatusDraft, setSubStatusDraft] = useState<SubscriptionStatus>('active');
  const [savingSub, setSavingSub] = useState(false);

  // Direct Add / Edit Seller form state
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [shopName, setShopName] = useState('');
  const [shopNameBn, setShopNameBn] = useState('');
  const [shopUpazila, setShopUpazila] = useState<UpazilaId>('sadar');
  const [shopPhone, setShopPhone] = useState('');
  const [shopWhatsapp, setShopWhatsapp] = useState('');
  const [shopBkash, setShopBkash] = useState('');
  const [shopNagad, setShopNagad] = useState('');
  const [shopRocket, setShopRocket] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [shopDesc, setShopDesc] = useState('');
  const [shopStatus, setShopStatus] = useState<EntityStatus>('approved');
  const [savingShop, setSavingShop] = useState(false);
  const [createdShop, setCreatedShop] = useState<Shop | null>(null);
  const [confirmDeleteShopId, setConfirmDeleteShopId] = useState<string | null>(null);

  // Admin Products management state
  const [prodFilterShop, setProdFilterShop] = useState('all');
  const [prodSearch, setProdSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [prodShopId, setProdShopId] = useState('');
  const [prodName, setProdName] = useState('');
  const [prodNameBn, setProdNameBn] = useState('');
  const [prodCat, setProdCat] = useState(categories[0]?.id || 'fashion');
  const [prodPrice, setProdPrice] = useState('');
  const [prodOrigPrice, setProdOrigPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodFlash, setProdFlash] = useState(false);
  const [prodDesc, setProdDesc] = useState('');
  const [prodImg, setProdImg] = useState('');
  const [savingProd, setSavingProd] = useState(false);
  const [prodErr, setProdErr] = useState('');
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);
  const prodCamRef = useRef<HTMLInputElement>(null);
  const prodGalRef = useRef<HTMLInputElement>(null);

  // Admin Categories management state
  const [editingCat, setEditingCat] = useState<CategoryInfo | null>(null);
  const [catSlug, setCatSlug] = useState('');
  const [catNameBn, setCatNameBn] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catImage, setCatImage] = useState('');
  const [catOrder, setCatOrder] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [catErr, setCatErr] = useState('');
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const catGalRef = useRef<HTMLInputElement>(null);

  // Order Map modal
  const [mapOrder, setMapOrder] = useState<Order | null>(null);
  const [cropState, setCropState] = useState<{
    src: string;
    target: 'product' | 'category';
    aspect: CropAspect;
    revoke?: boolean;
  } | null>(null);

  // Google Workspace state
  const [emails, setEmails] = useState<GmailMessageSummary[]>([]);
  const [wsLoading, setWsLoading] = useState(false);
  const [wsNotice, setWsNotice] = useState('');
  const [wsError, setWsError] = useState<WorkspaceError | null>(null);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; webViewLink?: string } | null>(null);

  if (user?.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-xl p-8 shadow-sm space-y-2">
          <ShieldCheck className="h-10 w-10 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-[#0F172A]">Super Admin Access Only</h2>
          <p className="text-xs text-slate-600">
            {t(
              lang,
              `শুধুমাত্র Super Admin (${SUPER_ADMIN_EMAIL}) এই ড্যাশবোর্ডে প্রবেশ করতে পারবেন।`,
              `Only the Super Admin account (${SUPER_ADMIN_EMAIL}) can access this dashboard.`
            )}
          </p>
        </div>
      </div>
    );
  }

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((s, o) => s + o.total, 0);
  const pendingShopsCount = shops.filter((s) => s.status === 'pending').length;

  const resetShopForm = () => {
    setEditingShop(null);
    setShopName('');
    setShopNameBn('');
    setShopUpazila('sadar');
    setShopPhone('');
    setShopWhatsapp('');
    setShopBkash('');
    setShopNagad('');
    setShopRocket('');
    setShopAddress('');
    setShopDesc('');
    setShopStatus('approved');
  };

  const handleSaveSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsNotice('');
    try {
      await onSavePlatformSettings({
        ...settingsDraft,
        bkashNumber: settingsDraft.bkashNumber.trim(),
        nagadNumber: settingsDraft.nagadNumber.trim(),
        rocketNumber: settingsDraft.rocketNumber.trim(),
        whatsappNumber: settingsDraft.whatsappNumber.trim(),
        appUrl: settingsDraft.appUrl.trim().replace(/\/+$/, ''),
        monthlyPrice: Math.max(0, Number(settingsDraft.monthlyPrice) || 0),
        monthlyDays: Math.max(1, Number(settingsDraft.monthlyDays) || 30),
        halfYearlyPrice: Math.max(0, Number(settingsDraft.halfYearlyPrice) || 0),
        halfYearlyDays: Math.max(1, Number(settingsDraft.halfYearlyDays) || 180),
        yearlyPrice: Math.max(0, Number(settingsDraft.yearlyPrice) || 0),
        yearlyDays: Math.max(1, Number(settingsDraft.yearlyDays) || 365),
      });
      setSettingsNotice(
        t(lang, 'সেটিংস সফলভাবে সংরক্ষিত হয়েছে!', 'Platform settings saved successfully!')
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const openSubEditor = (sub: SellerSubscription) => {
    setEditingSub(sub);
    setSubAmount(String(sub.amount ?? 0));
    setSubExpiryDate(
      sub.expiresAt
        ? toDateInputValue(sub.expiresAt)
        : toDateInputValue(new Date(Date.now() + (sub.durationDays || 30) * 86400000).toISOString())
    );
    setSubStatusDraft(sub.status === 'pending' ? 'active' : sub.status);
  };

  const handleSaveSubEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    setSavingSub(true);
    try {
      await onApproveSubscription(editingSub, {
        amount: Math.max(0, Number(subAmount) || 0),
        expiresAtDate: subExpiryDate,
        status: subStatusDraft,
      });
      setEditingSub(null);
    } finally {
      setSavingSub(false);
    }
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setSavingShop(true);
    setCreatedShop(null);
    try {
      if (editingShop) {
        await onUpdateShop(editingShop, {
          name: shopName.trim(),
          nameBn: shopNameBn.trim() || shopName.trim(),
          upazila: shopUpazila,
          phone: shopPhone.trim(),
          whatsapp: shopWhatsapp.trim() || shopPhone.trim(),
          bkashNumber: shopBkash.trim(),
          nagadNumber: shopNagad.trim(),
          rocketNumber: shopRocket.trim(),
          address: shopAddress.trim(),
          description: shopDesc.trim(),
          status: shopStatus,
        });
        resetShopForm();
      } else {
        const shop = await onCreateShop({
          name: shopName.trim(),
          nameBn: shopNameBn.trim() || shopName.trim(),
          upazila: shopUpazila,
          phone: shopPhone.trim(),
          whatsapp: shopWhatsapp.trim() || shopPhone.trim(),
          bkashNumber: shopBkash.trim(),
          nagadNumber: shopNagad.trim(),
          rocketNumber: shopRocket.trim(),
          address: shopAddress.trim(),
          description: shopDesc.trim(),
          status: shopStatus,
        });
        setCreatedShop(shop);
        resetShopForm();
      }
    } finally {
      setSavingShop(false);
    }
  };

  const startEditSeller = (s: Shop) => {
    setEditingShop(s);
    setShopName(s.name);
    setShopNameBn(s.nameBn || '');
    setShopUpazila(s.upazila);
    setShopPhone(s.phone || '');
    setShopWhatsapp(s.whatsapp || s.phone || '');
    setShopBkash(s.bkashNumber || '');
    setShopNagad(s.nagadNumber || '');
    setShopRocket(s.rocketNumber || '');
    setShopAddress(s.address || '');
    setShopDesc(s.description || '');
    setShopStatus(s.status);
    setTab('approvals');
  };

  // Product modal handlers
  const openNewProductModal = () => {
    setEditingProduct(null);
    setProdShopId(shops[0]?.id || '');
    setProdName('');
    setProdNameBn('');
    setProdCat(categories[0]?.id || 'fashion');
    setProdPrice('');
    setProdOrigPrice('');
    setProdStock('10');
    setProdFlash(false);
    setProdDesc('');
    setProdImg('');
    setProdErr('');
    setProdModalOpen(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setProdShopId(p.shopId);
    setProdName(p.name);
    setProdNameBn(p.nameBn || '');
    setProdCat(p.category || categories[0]?.id || 'fashion');
    setProdPrice(String(p.price));
    setProdOrigPrice(p.originalPrice ? String(p.originalPrice) : '');
    setProdStock(String(p.stock));
    setProdFlash(!!p.isFlashSale);
    setProdDesc(p.description || '');
    setProdImg(p.imageUrl || '');
    setProdErr('');
    setProdModalOpen(true);
  };

  const closeCropModal = () => {
    setCropState((prev) => {
      if (prev?.revoke) URL.revokeObjectURL(prev.src);
      return null;
    });
  };

  const handleProductPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProdErr('');
    const objectUrl = URL.createObjectURL(file);
    setCropState({ src: objectUrl, target: 'product', aspect: '4:3', revoke: true });
  };

  const handleSaveProductModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdErr('');
    if (!prodShopId) {
      setProdErr(t(lang, 'একটি সেলার নির্বাচন করুন।', 'Select a seller.'));
      return;
    }
    const priceNum = Number(prodPrice);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setProdErr(t(lang, 'সঠিক মূল্য লিখুন।', 'Enter a valid price.'));
      return;
    }
    setSavingProd(true);
    try {
      if (editingProduct) {
        await onUpdateProduct(editingProduct, {
          shopId: prodShopId,
          name: prodName.trim(),
          nameBn: prodNameBn.trim() || prodName.trim(),
          category: prodCat,
          price: priceNum,
          originalPrice: Number(prodOrigPrice) || priceNum,
          stock: Math.max(0, Number(prodStock) || 0),
          isFlashSale: prodFlash,
          description: prodDesc.trim(),
          imageUrl: prodImg.trim() || editingProduct.imageUrl || DEMO_IMAGE_PRESETS[0].url,
        });
      } else {
        await onAddProduct({
          shopId: prodShopId,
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
      }
      setProdModalOpen(false);
      setEditingProduct(null);
    } catch (err) {
      setProdErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingProd(false);
    }
  };

  // Category handlers
  const resetCatForm = () => {
    setEditingCat(null);
    setCatSlug('');
    setCatNameBn('');
    setCatNameEn('');
    setCatImage('');
    setCatOrder('');
    setCatErr('');
  };

  const startEditCat = (cat: CategoryInfo) => {
    setEditingCat(cat);
    setCatSlug(cat.id);
    setCatNameBn(cat.nameBn);
    setCatNameEn(cat.nameEn);
    setCatImage(cat.imageUrl || '');
    setCatOrder(cat.sortOrder !== undefined ? String(cat.sortOrder) : '');
    setCatErr('');
  };

  const handleCatPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCatErr('');
    const objectUrl = URL.createObjectURL(file);
    setCropState({ src: objectUrl, target: 'category', aspect: '4:3', revoke: true });
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatErr('');
    if (!catNameBn.trim() && !catNameEn.trim()) {
      setCatErr(t(lang, 'ক্যাটাগরির নাম লিখুন।', 'Category name is required.'));
      return;
    }
    setSavingCat(true);
    try {
      const orderNum = catOrder.trim() ? Number(catOrder) : undefined;
      if (editingCat) {
        await onUpdateCategory(editingCat, {
          nameBn: catNameBn.trim() || catNameEn.trim(),
          nameEn: catNameEn.trim() || catNameBn.trim(),
          imageUrl: catImage,
          sortOrder: orderNum,
        });
      } else {
        await onCreateCategory({
          id: catSlug.trim() || undefined,
          nameBn: catNameBn.trim() || catNameEn.trim(),
          nameEn: catNameEn.trim() || catNameBn.trim(),
          imageUrl: catImage,
          sortOrder: orderNum,
        });
      }
      resetCatForm();
    } catch (err) {
      setCatErr(err instanceof Error ? err.message : 'Failed to save category');
    } finally {
      setSavingCat(false);
    }
  };

  const ensureToken = async (): Promise<string> => {
    let token = getWorkspaceAccessToken();
    if (!token) {
      token = await requestWorkspaceToken();
    }
    if (!token) {
      throw {
        status: 401,
        messageBn: 'Google Workspace অনুমোদন পাওয়া যায়নি। আবার চেষ্টা করুন।',
        messageEn: 'Could not acquire Google OAuth access token. Please retry.',
      } as WorkspaceError;
    }
    return token;
  };

  const handleReadGmail = async () => {
    setWsLoading(true);
    setWsError(null);
    setWsNotice('');
    try {
      const token = await ensureToken();
      const msgs = await fetchRecentOrderEmails(token);
      setEmails(msgs);
      setWsNotice(t(lang, `${msgs.length}টি সাম্প্রতিক ইমেইল পাওয়া গেছে।`, `Loaded ${msgs.length} recent email(s).`));
    } catch (err) {
      setWsError(err as WorkspaceError);
    } finally {
      setWsLoading(false);
    }
  };

  const handleUploadDrive = async () => {
    setWsLoading(true);
    setWsError(null);
    setWsNotice('');
    try {
      const token = await ensureToken();
      const csv = buildOrdersCsv(orders);
      const filename = `madaripur-sales-${new Date().toISOString().slice(0, 10)}.csv`;
      const result = await uploadSalesCsvToDrive(token, csv, filename);
      setUploadedFile({ name: result.name, webViewLink: result.webViewLink });
      setWsNotice(t(lang, 'সেলস রিপোর্ট CSV সফলভাবে Google Drive-এ আপলোড হয়েছে!', 'Sales CSV report uploaded to Google Drive!'));
    } catch (err) {
      setWsError(err as WorkspaceError);
    } finally {
      setWsLoading(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchShop = prodFilterShop === 'all' || p.shopId === prodFilterShop;
    const q = prodSearch.trim().toLowerCase();
    const matchQ =
      !q ||
      `${p.name} ${p.nameBn || ''} ${p.shopName} ${p.category}`
        .toLowerCase()
        .includes(q);
    return matchShop && matchQ;
  });

  const pendingSubsCount = subscriptions.filter((s) => s.status === 'pending').length;

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: t(lang, 'ওভারভিউ', 'Overview'), icon: <ShieldCheck className="h-3.5 w-3.5" /> },
    { id: 'subscriptions', label: `${t(lang, 'সাবস্ক্রিপশন', 'Plans')} (${pendingSubsCount || subscriptions.length})`, icon: <CreditCard className="h-3.5 w-3.5" /> },
    { id: 'settings', label: t(lang, 'পেমেন্ট ও অ্যাপ', 'Settings'), icon: <Settings className="h-3.5 w-3.5" /> },
    { id: 'approvals', label: `${t(lang, 'সেলার', 'Sellers')} (${shops.length})`, icon: <Store className="h-3.5 w-3.5" /> },
    { id: 'products', label: `${t(lang, 'পণ্য', 'Products')} (${products.length})`, icon: <Package className="h-3.5 w-3.5" /> },
    { id: 'categories', label: `${t(lang, 'ক্যাটাগরি', 'Categories')} (${categories.length})`, icon: <FolderTree className="h-3.5 w-3.5" /> },
    { id: 'users', label: `${t(lang, 'ইউজার', 'Users')} (${users.length})`, icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'orders', label: `${t(lang, 'অর্ডার', 'Orders')} (${orders.length})`, icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'workspace', label: 'Gmail & Drive', icon: <Mail className="h-3.5 w-3.5" /> },
    { id: 'audit', label: t(lang, 'অডিট লগ', 'Audit Logs'), icon: <ClipboardList className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-5 space-y-5 pb-24 md:pb-12">
      {/* Header */}
      <div className="bg-[#0F172A] text-white rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#F85606]" />
            <span>Super Admin Dashboard</span>
          </h1>
          <p className="text-xs text-slate-300 mt-0.5">{user.email}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              tab === tb.id
                ? 'bg-[#F85606] text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            {tb.icon}
            <span>{tb.label}</span>
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <KpiCard label={t(lang, 'মোট বিক্রি', 'Total Revenue')} value={formatBDT(totalRevenue)} accent />
            <KpiCard label={t(lang, 'মোট অর্ডার', 'Total Orders')} value={String(orders.length)} />
            <KpiCard label={t(lang, 'মোট সেলার', 'Total Sellers')} value={`${shops.length} (${pendingShopsCount} pending)`} />
            <KpiCard label={t(lang, 'মোট পণ্য / ক্যাটাগরি', 'Products / Categories')} value={`${products.length} / ${categories.length}`} />
          </div>

          {/* Direct Add New Seller Form */}
          <form onSubmit={handleSaveShop} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-[#F85606]" />
              {t(lang, 'সরাসরি নতুন সেলার যোগ করুন', 'Add New Seller Directly')}
            </h2>

            {createdShop && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      lang,
                      `"${createdShop.nameBn || createdShop.name}" সেলার তৈরি হয়েছে!`,
                      `Seller "${createdShop.name}" created!`
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToAddProduct(createdShop.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-3 py-1.5 text-xs font-bold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>+ এই সেলারের পণ্য যোগ করুন</span>
                </button>
              </div>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder={t(lang, 'সেলারের ইংরেজি নাম *', 'Seller Name (EN) *')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={shopNameBn}
                onChange={(e) => setShopNameBn(e.target.value)}
                placeholder={t(lang, 'সেলারের বাংলা নাম', 'Seller Name (BN)')}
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
                placeholder={t(lang, 'ফোন নম্বর', 'Phone')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                placeholder={t(lang, 'ঠিকানা / বাজার', 'Address / Market')}
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingShop}
              className="rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-5 py-2.5 text-sm font-bold"
            >
              {savingShop ? '...' : t(lang, 'সেলার তৈরি ও অনুমোদন করুন', 'Create & Approve Seller')}
            </button>
          </form>
        </div>
      )}

      {/* SELLER SUBSCRIPTIONS (Dynamic Pricing + Calendar Manual Approval) */}
      {tab === 'subscriptions' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                {t(lang, 'সাবস্ক্রিপশন ফি ও মেয়াদ নিয়ন্ত্রণ', 'Dynamic Subscription Fees & Duration')}
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {t(
                  lang,
                  `মাসিক: ৳${settingsDraft.monthlyPrice} (${settingsDraft.monthlyDays} দিন) · ৬ মাস: ৳${settingsDraft.halfYearlyPrice} (${settingsDraft.halfYearlyDays} দিন) · ১ বছর: ৳${settingsDraft.yearlyPrice} (${settingsDraft.yearlyDays} দিন)`,
                  `Monthly: ৳${settingsDraft.monthlyPrice} (${settingsDraft.monthlyDays}d) · 6-Month: ৳${settingsDraft.halfYearlyPrice} (${settingsDraft.halfYearlyDays}d) · Yearly: ৳${settingsDraft.yearlyPrice} (${settingsDraft.yearlyDays}d)`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] hover:bg-[#F85606] text-white px-3.5 py-2 text-xs font-bold transition-colors"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{t(lang, 'প্ল্যান ও পেমেন্ট সেটিংস বদলান', 'Edit Plans & Numbers')}</span>
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[760px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-bold">{t(lang, 'সেলার', 'Seller')}</th>
                  <th className="p-3 font-bold">{t(lang, 'প্যাকেজ', 'Plan')}</th>
                  <th className="p-3 font-bold">{t(lang, 'পেমেন্ট / TrxID', 'Payment / TrxID')}</th>
                  <th className="p-3 font-bold">{t(lang, 'স্ট্যাটাস', 'Status')}</th>
                  <th className="p-3 font-bold">{t(lang, 'মেয়াদ', 'Expires')}</th>
                  <th className="p-3 font-bold text-right">{t(lang, 'অ্যাকশন', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      {t(lang, 'এখনো কোনো সাবস্ক্রিপশন আবেদন নেই।', 'No subscription requests yet.')}
                    </td>
                  </tr>
                ) : (
                  subscriptions.map((sub) => {
                    const plan = SUBSCRIPTION_PLAN_MAP[sub.plan];
                    const badge =
                      sub.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : sub.status === 'pending'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200';
                    const waUrl = getWhatsAppUrl(
                      sub.phone,
                      `Madaripur-E-Commerce: ${sub.sellerName}, আপনার সাবস্ক্রিপশন স্ট্যাটাস এখন ${sub.status}।`
                    );
                    return (
                      <tr key={sub.id}>
                        <td className="p-3">
                          <p className="font-bold text-[#0F172A]">{sub.sellerName}</p>
                          <p className="text-[11px] text-slate-500">{sub.sellerEmail}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-slate-600">{sub.phone}</span>
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 hover:underline"
                              >
                                <MessageCircle className="h-3 w-3" />
                                WA
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-[#0F172A]">
                            {plan ? (lang === 'bn' ? plan.nameBn : plan.nameEn) : sub.plan}
                          </p>
                          <p className="text-[11px] font-bold text-[#F85606] tabular-nums">
                            {formatBDT(sub.amount)} · {sub.durationDays}d
                          </p>
                        </td>
                        <td className="p-3">
                          <span className="uppercase font-bold text-slate-700">{sub.paymentMethod}</span>
                          <span className="block font-mono text-[11px] text-slate-600">{sub.trxId}</span>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${badge}`}>
                            {sub.status}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600 whitespace-nowrap">
                          {formatTimestamp(sub.expiresAt)}
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openSubEditor(sub)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                            >
                              <Calendar className="h-3 w-3" />
                              <span>
                                {sub.status !== 'active'
                                  ? t(lang, 'অনুমোদন / তারিখ', 'Approve / Date')
                                  : t(lang, 'মেয়াদ ও ফি এডিট', 'Edit Date / Fee')}
                              </span>
                            </button>
                            {sub.status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => onUpdateSubscriptionStatus(sub, 'rejected')}
                                className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                              >
                                {t(lang, 'বাতিল', 'Reject')}
                              </button>
                            )}
                            {sub.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => onUpdateSubscriptionStatus(sub, 'expired')}
                                className="rounded-lg border border-slate-300 hover:border-rose-400 hover:text-rose-600 px-2.5 py-1.5 text-[11px] font-bold"
                              >
                                {t(lang, 'বন্ধ', 'Expire')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PLATFORM PAYMENT, QR URL & PLAN SETTINGS */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettingsSubmit} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#F85606]" />
              <span>{t(lang, 'পেমেন্ট নম্বর, WhatsApp, QR লিংক ও প্ল্যান সেটিংস', 'Payment Numbers, WhatsApp, QR URL & Plans')}</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {t(
                lang,
                'এখানে পরিবর্তন করলে সেলার সাবস্ক্রিপশন, চেকআউট ও QR কোডে সাথে সাথে আপডেট হবে।',
                'Changes here apply immediately to seller subscriptions, checkout, and QR codes.'
              )}
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {t(lang, 'অ্যাডমিন বিকাশ / নগদ / রকেট ও WhatsApp', 'Admin bKash / Nagad / Rocket & WhatsApp')}
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">bKash Number</span>
                <input
                  type="text"
                  value={settingsDraft.bkashNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, bkashNumber: e.target.value })}
                  placeholder="017XX-XXXXXX (Personal / Merchant)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Nagad Number</span>
                <input
                  type="text"
                  value={settingsDraft.nagadNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, nagadNumber: e.target.value })}
                  placeholder="018XX-XXXXXX (Personal / Merchant)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Rocket Number</span>
                <input
                  type="text"
                  value={settingsDraft.rocketNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, rocketNumber: e.target.value })}
                  placeholder="019XX-XXXXXX-1"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-700">Admin WhatsApp / Phone</span>
                <input
                  type="tel"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })}
                  placeholder="017XX-XXXXXX"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {t(lang, 'পাবলিক অ্যাপ লিংক (QR কোডের জন্য — AI Studio ছাড়া)', 'Public App URL (for QR Code — without AI Studio)')}
            </h3>
            <input
              type="url"
              value={settingsDraft.appUrl}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, appUrl: e.target.value })}
              placeholder="https://your-live-domain.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#F85606] focus:outline-none"
            />
            <p className="text-[11px] text-slate-500">
              {t(
                lang,
                'আপনার কাস্টম ডোমেইন বা সরাসরি পাবলিশড লিংক এখানে দিন। খালি রাখলে সরাসরি শেয়ার্ড অ্যাপ লিংক ব্যবহার হবে।',
                'Paste your custom domain or direct published app URL here. Leave blank to use the shared app URL.'
              )}
            </p>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {t(lang, 'সেলার সাবস্ক্রিপশন ফি ও দিন সংখ্যা (যেকোনো সময় পরিবর্তনযোগ্য)', 'Editable Seller Subscription Plans')}
            </h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50">
                <p className="text-xs font-bold text-[#0F172A]">{t(lang, 'মাসিক প্ল্যান', 'Monthly Plan')}</p>
                <input
                  type="number"
                  min="0"
                  value={settingsDraft.monthlyPrice}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, monthlyPrice: Number(e.target.value) })}
                  placeholder="Amount (৳)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  value={settingsDraft.monthlyDays}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, monthlyDays: Number(e.target.value) })}
                  placeholder="Days"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50">
                <p className="text-xs font-bold text-[#0F172A]">{t(lang, '৬ মাস প্ল্যান', '6-Month Plan')}</p>
                <input
                  type="number"
                  min="0"
                  value={settingsDraft.halfYearlyPrice}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, halfYearlyPrice: Number(e.target.value) })}
                  placeholder="Amount (৳)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  value={settingsDraft.halfYearlyDays}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, halfYearlyDays: Number(e.target.value) })}
                  placeholder="Days"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50">
                <p className="text-xs font-bold text-[#0F172A]">{t(lang, '১ বছর প্ল্যান', 'Yearly Plan')}</p>
                <input
                  type="number"
                  min="0"
                  value={settingsDraft.yearlyPrice}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, yearlyPrice: Number(e.target.value) })}
                  placeholder="Amount (৳)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  value={settingsDraft.yearlyDays}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, yearlyDays: Number(e.target.value) })}
                  placeholder="Days"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>

          {settingsNotice && (
            <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {settingsNotice}
            </p>
          )}

          <button
            type="submit"
            disabled={savingSettings}
            className="rounded-lg bg-[#F85606] hover:bg-[#D04100] disabled:opacity-60 text-white px-5 py-2.5 text-xs font-bold"
          >
            {savingSettings ? '...' : t(lang, 'সব সেটিংস সংরক্ষণ করুন', 'Save All Settings')}
          </button>
        </form>
      )}

      {/* SELLERS (ADD, EDIT, APPROVE, SUSPEND, DELETE) */}
      {tab === 'approvals' && (
        <div className="space-y-5">
          <form onSubmit={handleSaveShop} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                {editingShop ? (
                  <>
                    <Pencil className="h-4 w-4 text-[#F85606]" />
                    <span>{t(lang, 'সেলার এডিট করুন', 'Edit Seller')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 text-[#F85606]" />
                    <span>{t(lang, 'নতুন সেলার যোগ করুন', 'Add New Seller')}</span>
                  </>
                )}
              </h2>
              {editingShop && (
                <button
                  type="button"
                  onClick={resetShopForm}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder={t(lang, 'সেলারের ইংরেজি নাম *', 'Seller Name (EN) *')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={shopNameBn}
                onChange={(e) => setShopNameBn(e.target.value)}
                placeholder={t(lang, 'সেলারের বাংলা নাম', 'Seller Name (BN)')}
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
                placeholder={t(lang, 'ফোন / WhatsApp নম্বর', 'Phone / WhatsApp')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                placeholder={t(lang, 'ঠিকানা / বাজার', 'Address')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <select
                value={shopStatus}
                onChange={(e) => setShopStatus(e.target.value as EntityStatus)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#F85606] focus:outline-none"
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
              </select>
              <input
                type="text"
                value={shopBkash}
                onChange={(e) => setShopBkash(e.target.value)}
                placeholder={t(lang, 'সেলারের বিকাশ নম্বর', 'Seller bKash Number')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={shopNagad}
                onChange={(e) => setShopNagad(e.target.value)}
                placeholder={t(lang, 'সেলারের নগদ নম্বর', 'Seller Nagad Number')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
              <input
                type="text"
                value={shopRocket}
                onChange={(e) => setShopRocket(e.target.value)}
                placeholder={t(lang, 'রকেট নম্বর (ঐচ্ছিক)', 'Rocket Number (optional)')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={shopDesc}
              onChange={(e) => setShopDesc(e.target.value)}
              placeholder={t(lang, 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)', 'Short description (optional)')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingShop}
              className="rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-5 py-2 text-xs font-bold"
            >
              {savingShop
                ? '...'
                : editingShop
                ? t(lang, 'সেলার আপডেট করুন', 'Save Seller Changes')
                : t(lang, 'সেলার যোগ করুন', 'Create Seller')}
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shops.map((shop) => {
              const count = products.filter((p) => p.shopId === shop.id).length;
              const upz = UPAZILA_MAP[shop.upazila];
              const statusStyle =
                shop.status === 'approved'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : shop.status === 'suspended'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200';

              return (
                <div key={shop.id} className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0F172A] truncate">
                        {lang === 'bn' ? shop.nameBn || shop.name : shop.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {upz ? (lang === 'bn' ? upz.nameBn : upz.nameEn) : shop.upazila} · <strong className="tabular-nums">{count} {t(lang, 'পণ্য', 'products')}</strong>
                      </p>
                      {shop.phone && <p className="text-[11px] text-slate-500 mt-0.5">{shop.phone}</p>}
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase shrink-0 ${statusStyle}`}>
                      {shop.status}
                    </span>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-1.5">
                    {shop.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => onUpdateShopStatus(shop, 'approved')}
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                      >
                        Approve
                      </button>
                    )}
                    {shop.status !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => onUpdateShopStatus(shop, 'suspended')}
                        className="rounded-lg bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 text-[11px] font-bold"
                      >
                        Suspend
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditSeller(shop)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 hover:border-[#F85606] hover:text-[#F85606] px-2.5 py-1.5 text-[11px] font-bold"
                    >
                      <Pencil className="h-3 w-3" />
                      {t(lang, 'এডিট', 'Edit')}
                    </button>
                    {confirmDeleteShopId === shop.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteShop(shop);
                            setConfirmDeleteShopId(null);
                            if (editingShop?.id === shop.id) resetShopForm();
                          }}
                          className="rounded bg-rose-600 text-white px-2 py-1 text-[10px] font-bold"
                        >
                          {t(lang, 'মুছুন', 'Yes')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteShopId(null)}
                          className="rounded border border-slate-300 px-1.5 py-1 text-[10px]"
                        >
                          {t(lang, 'না', 'No')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteShopId(shop.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 px-2 py-1.5 text-[11px] font-bold"
                        aria-label="Delete seller"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onJumpToAddProduct(shop.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-2.5 py-1.5 text-[11px] font-bold"
                    >
                      + পণ্য যোগ
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PRODUCTS (ADD, EDIT, DELETE) */}
      {tab === 'products' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-4 shadow-sm flex flex-wrap items-center gap-3 justify-between">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <input
                type="search"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder={t(lang, 'পণ্য বা সেলার খুঁজুন...', 'Search product or seller...')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none min-w-[180px] flex-1"
              />
              <select
                value={prodFilterShop}
                onChange={(e) => setProdFilterShop(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white focus:border-[#F85606] focus:outline-none"
              >
                <option value="all">{t(lang, 'সকল সেলার', 'All Sellers')}</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'bn' ? s.nameBn || s.name : s.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-4 py-2 text-xs font-bold shrink-0"
            >
              <Plus className="h-4 w-4" />
              {t(lang, 'নতুন পণ্য যোগ করুন', 'Add Product')}
            </button>
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[680px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-bold">{t(lang, 'পণ্য', 'Product')}</th>
                  <th className="p-3 font-bold">{t(lang, 'সেলার', 'Seller')}</th>
                  <th className="p-3 font-bold">{t(lang, 'ক্যাটাগরি', 'Category')}</th>
                  <th className="p-3 font-bold">{t(lang, 'মূল্য', 'Price')}</th>
                  <th className="p-3 font-bold">{t(lang, 'স্টক', 'Stock')}</th>
                  <th className="p-3 font-bold text-right">{t(lang, 'অ্যাকশন', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-500">
                      {t(lang, 'কোনো পণ্য পাওয়া যায়নি।', 'No products found.')}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const cat = categories.find((c) => c.id === p.category);
                    return (
                      <tr key={p.id}>
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-10 w-10 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                              {p.imageUrl && (
                                <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F172A] truncate max-w-[200px]">
                                {lang === 'bn' ? p.nameBn || p.name : p.name}
                              </p>
                              {p.isFlashSale && (
                                <span className="text-[10px] font-bold text-[#F85606]">Flash Sale</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-slate-600">{p.shopName}</td>
                        <td className="p-3 text-slate-600">
                          {cat ? (lang === 'bn' ? cat.nameBn : cat.nameEn) : p.category}
                        </td>
                        <td className="p-3 font-bold text-[#F85606] tabular-nums">{formatBDT(p.price)}</td>
                        <td className="p-3 tabular-nums">{p.stock}</td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProductModal(p)}
                              className="inline-flex items-center gap-1 rounded border border-slate-300 hover:border-[#F85606] hover:text-[#F85606] px-2.5 py-1 font-bold"
                            >
                              <Pencil className="h-3 w-3" />
                              {t(lang, 'এডিট', 'Edit')}
                            </button>
                            {confirmDeleteProdId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteProduct(p);
                                    setConfirmDeleteProdId(null);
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
                                className="inline-flex items-center gap-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 px-2 py-1 font-bold"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORIES (ADD, EDIT, DELETE) */}
      {tab === 'categories' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <form onSubmit={handleSaveCategory} className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-1.5">
                {editingCat ? (
                  <>
                    <Pencil className="h-4 w-4 text-[#F85606]" />
                    <span>{t(lang, 'ক্যাটাগরি এডিট করুন', 'Edit Category')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 text-[#F85606]" />
                    <span>{t(lang, 'নতুন ক্যাটাগরি যোগ করুন', 'Add New Category')}</span>
                  </>
                )}
              </h2>
              {editingCat && (
                <button
                  type="button"
                  onClick={resetCatForm}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-600"
                >
                  {t(lang, 'বাতিল', 'Cancel')}
                </button>
              )}
            </div>

            <input
              type="text"
              required
              value={catNameBn}
              onChange={(e) => setCatNameBn(e.target.value)}
              placeholder={t(lang, 'বাংলা নাম * (যেমন: মোবাইল)', 'Bangla Name *')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <input
              type="text"
              required
              value={catNameEn}
              onChange={(e) => setCatNameEn(e.target.value)}
              placeholder={t(lang, 'ইংরেজি নাম * (যেমন: Mobiles)', 'English Name *')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                disabled={!!editingCat}
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder={t(lang, 'আইডি/স্লাগ (ঐচ্ছিক)', 'Slug ID (optional)')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none disabled:bg-slate-100"
              />
              <input
                type="number"
                min="0"
                value={catOrder}
                onChange={(e) => setCatOrder(e.target.value)}
                placeholder={t(lang, 'ক্রম (Sort Order)', 'Order')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <input
                ref={catGalRef}
                type="file"
                accept="image/*"
                onChange={handleCatPhoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => catGalRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 py-2 text-xs font-bold text-[#0F172A]"
              >
                <ImageIcon className="h-4 w-4 text-[#F85606]" />
                {t(lang, 'ক্যাটাগরির ছবি আপলোড করুন', 'Upload Category Image')}
              </button>
              <input
                type="url"
                value={catImage.startsWith('data:') ? '' : catImage}
                onChange={(e) => setCatImage(e.target.value)}
                placeholder={t(lang, 'অথবা ছবির লিংক (URL) দিন', 'Or paste image URL')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#F85606] focus:outline-none"
              />
              <div className="flex flex-wrap gap-1">
                {DEMO_IMAGE_PRESETS.slice(0, 4).map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setCatImage(preset.url)}
                    className="text-[10px] font-semibold bg-slate-100 hover:bg-orange-50 px-2 py-0.5 rounded border border-slate-200"
                  >
                    {lang === 'bn' ? preset.labelBn : preset.labelEn}
                  </button>
                ))}
              </div>
              {catImage && (
                <div className="flex items-center gap-3 pt-1">
                  <img src={catImage} alt="Preview" className="h-12 w-16 rounded-lg object-contain bg-white border" />
                  <button
                    type="button"
                    onClick={() =>
                      setCropState({ src: catImage, target: 'category', aspect: '4:3', revoke: false })
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#F85606] hover:underline"
                  >
                    <Crop className="h-3 w-3" />
                    <span>{t(lang, 'ক্রপ / ছোট-বড়', 'Crop / Resize')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatImage('')}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    {t(lang, 'ছবি সরান', 'Remove')}
                  </button>
                </div>
              )}
            </div>

            {catErr && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {catErr}
              </p>
            )}

            <button
              type="submit"
              disabled={savingCat}
              className="w-full rounded-lg bg-[#F85606] hover:bg-[#D04100] disabled:opacity-60 text-white py-2.5 text-sm font-bold"
            >
              {savingCat
                ? '...'
                : editingCat
                ? t(lang, 'ক্যাটাগরি আপডেট করুন', 'Save Changes')
                : t(lang, 'ক্যাটাগরি যোগ করুন', 'Add Category')}
            </button>
          </form>

          <div className="lg:col-span-2 grid sm:grid-cols-2 gap-3 h-fit">
            {categories.map((cat) => {
              const pCount = products.filter((p) => p.category === cat.id).length;
              return (
                <div
                  key={cat.id}
                  className="bg-white rounded-xl p-3.5 shadow-sm border border-slate-200 flex items-center gap-3"
                >
                  <div className="h-14 w-14 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                    {cat.imageUrl ? (
                      <img src={cat.imageUrl} alt={cat.nameEn} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <FolderTree className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#0F172A] truncate">{cat.nameBn}</h3>
                    <p className="text-xs text-slate-500 truncate">{cat.nameEn}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono truncate">
                      {cat.id} · {pCount} {t(lang, 'পণ্য', 'items')}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditCat(cat)}
                      className="inline-flex items-center justify-center gap-1 rounded border border-slate-300 hover:border-[#F85606] hover:text-[#F85606] px-2 py-1 text-[11px] font-bold"
                    >
                      <Pencil className="h-3 w-3" />
                      {t(lang, 'এডিট', 'Edit')}
                    </button>
                    {confirmDeleteCatId === cat.id ? (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteCategory(cat);
                            setConfirmDeleteCatId(null);
                            if (editingCat?.id === cat.id) resetCatForm();
                          }}
                          className="rounded bg-rose-600 text-white px-2 py-1 text-[10px] font-bold"
                        >
                          {t(lang, 'হ্যাঁ', 'Yes')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(null)}
                          className="rounded border border-slate-300 px-1.5 py-1 text-[10px]"
                        >
                          {t(lang, 'না', 'No')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatId(cat.id)}
                        className="inline-flex items-center justify-center gap-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 px-2 py-1 text-[11px] font-bold"
                      >
                        <Trash2 className="h-3 w-3" />
                        {t(lang, 'ডিলিট', 'Delete')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* USERS (1-click toggle customer <-> seller ONLY, never admin) */}
      {tab === 'users' && (
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[560px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-3 font-bold">Name</th>
                <th className="p-3 font-bold">Email</th>
                <th className="p-3 font-bold">Role</th>
                <th className="p-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isRootAdmin = u.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
                return (
                  <tr key={u.uid}>
                    <td className="p-3 font-semibold text-[#0F172A]">{u.displayName}</td>
                    <td className="p-3 text-slate-600">{u.email}</td>
                    <td className="p-3">
                      <span className="font-bold uppercase text-[11px] text-[#F85606]">
                        {u.role}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      {isRootAdmin ? (
                        <span className="text-[11px] text-slate-400 font-semibold">Protected Super Admin</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleUserRole(u, u.role === 'seller' ? 'customer' : 'seller')
                          }
                          className="rounded-lg border border-slate-300 hover:border-[#F85606] hover:text-[#F85606] px-3 py-1.5 font-bold transition-colors"
                        >
                          {u.role === 'seller' ? 'Set Customer' : 'Make Seller'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS & MEMO */}
      {tab === 'orders' && (
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[760px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-3 font-bold">Order #</th>
                <th className="p-3 font-bold">Customer</th>
                <th className="p-3 font-bold">Upazila / Payment</th>
                <th className="p-3 font-bold">Total</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 font-bold text-right">Tools</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    {t(lang, 'কোনো অর্ডার পাওয়া যায়নি।', 'No orders yet.')}
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const hasPin =
                    typeof o.customerLat === 'number' && typeof o.customerLng === 'number';
                  return (
                    <tr key={o.id}>
                      <td className="p-3 font-mono font-bold text-[#0F172A]">#{o.orderNumber}</td>
                      <td className="p-3">
                        <p className="font-semibold text-[#0F172A]">{o.customerName}</p>
                        <p className="text-[11px] text-slate-500">{o.customerPhone}</p>
                      </td>
                      <td className="p-3 text-slate-600">
                        {UPAZILA_MAP[o.upazila]?.nameEn || o.upazila} ·{' '}
                        <span className="uppercase font-semibold">{o.paymentMethod}</span>
                        {o.trxId && <span className="block font-mono text-[10px]">Trx: {o.trxId}</span>}
                      </td>
                      <td className="p-3 font-bold text-[#F85606] tabular-nums">{formatBDT(o.total)}</td>
                      <td className="p-3">
                        <select
                          value={o.status}
                          onChange={(e) => onUpdateOrderStatus(o, e.target.value as OrderStatus)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold focus:border-[#F85606] focus:outline-none"
                        >
                          {(['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {lang === 'bn' ? STATUS_LABELS[st].bn : STATUS_LABELS[st].en}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {getTelUrl(o.customerPhone) && (
                            <a
                              href={getTelUrl(o.customerPhone)}
                              className="inline-flex items-center rounded bg-slate-100 hover:bg-slate-200 px-2 py-1.5 text-[#0F172A]"
                              title="Call"
                            >
                              <Phone className="h-3 w-3" />
                            </a>
                          )}
                          {getWhatsAppUrl(o.customerPhone, `Madaripur-E-Commerce Order #${o.orderNumber} (${formatBDT(o.total)})`) && (
                            <a
                              href={getWhatsAppUrl(o.customerPhone, `Madaripur-E-Commerce Order #${o.orderNumber} (${formatBDT(o.total)})`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1.5"
                              title="WhatsApp"
                            >
                              <MessageCircle className="h-3 w-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenMemo(o)}
                            className="inline-flex items-center gap-1 rounded bg-[#0F172A] text-white px-2.5 py-1.5 font-bold hover:bg-slate-800"
                          >
                            <FileText className="h-3 w-3" />
                            Memo
                          </button>
                          {hasPin && (
                            <>
                              <button
                                type="button"
                                onClick={() => setMapOrder(o)}
                                className="inline-flex items-center gap-1 rounded bg-slate-100 hover:bg-slate-200 px-2 py-1.5 font-bold text-[#0F172A]"
                                title="View Map Pin"
                              >
                                <MapPin className="h-3 w-3 text-[#F85606]" />
                              </button>
                              <a
                                href={getGoogleMapsDirectionsUrl(o.customerLat!, o.customerLng!)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-[#F85606] hover:bg-[#D04100] text-white px-2 py-1.5 font-bold"
                                title="Directions"
                              >
                                <Navigation className="h-3 w-3" />
                              </a>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* GOOGLE WORKSPACE (GMAIL & DRIVE) */}
      {tab === 'workspace' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-[#0F172A]">
              {t(lang, 'Google Workspace (Gmail ও Drive)', 'Google Workspace (Gmail & Drive)')}
            </h2>
            <p className="text-xs text-slate-600">
              {t(
                lang,
                'অর্ডার ও পেমেন্ট কনফার্মেশন ইমেইল পড়তে এবং Google Drive-এ CSV সেলস রিপোর্ট ব্যাকআপ রাখতে নিচের বাটনে ক্লিক করুন। (টোকেন শুধুমাত্র ব্রাউজার মেমোরিতে সংরক্ষিত থাকে।)',
                'Read recent order emails from Gmail and upload CSV sales reports directly to Google Drive. Access tokens remain strictly in memory.'
              )}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={wsLoading}
                onClick={handleReadGmail}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white px-4 py-2.5 text-xs font-bold disabled:opacity-60"
              >
                <Mail className="h-4 w-4 text-[#F85606]" />
                <span>{t(lang, 'Gmail অর্ডার ইমেইল পড়ুন', 'Read Recent Order Emails')}</span>
              </button>
              <button
                type="button"
                disabled={wsLoading}
                onClick={handleUploadDrive}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-4 py-2.5 text-xs font-bold disabled:opacity-60"
              >
                <HardDrive className="h-4 w-4" />
                <span>{t(lang, 'Drive-এ CSV রিপোর্ট আপলোড', 'Upload CSV Sales Report to Drive')}</span>
              </button>
            </div>

            {wsNotice && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {wsNotice}
              </p>
            )}
            {uploadedFile && (
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono">{uploadedFile.name}</span>
                {uploadedFile.webViewLink && (
                  <a
                    href={uploadedFile.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#F85606] hover:underline"
                  >
                    Open in Drive
                  </a>
                )}
              </div>
            )}
            {wsError && (
              <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 text-xs text-amber-900 space-y-1">
                <p className="font-bold">{lang === 'bn' ? wsError.messageBn : wsError.messageEn}</p>
                {wsError.disabledApi && (
                  <p className="text-[11px]">
                    {t(
                      lang,
                      'নির্দেশনা: Google Cloud Console → আপনার প্রোজেক্ট → APIs & Services → Library → Gmail API এবং Google Drive API খুঁজে "Enable" করুন।',
                      'Steps: Open Google Cloud Console → APIs & Services → Library → enable Gmail API and Google Drive API.'
                    )}
                  </p>
                )}
              </div>
            )}
          </div>

          {emails.length > 0 && (
            <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-[#0F172A]">
                {t(lang, 'সাম্প্রতিক ইমেইলসমূহ', 'Recent Emails')}
              </h3>
              <div className="divide-y divide-slate-100">
                {emails.map((em) => (
                  <div key={em.id} className="py-2.5 text-xs space-y-0.5">
                    <p className="font-bold text-[#0F172A]">{em.subject}</p>
                    <p className="text-slate-500">{em.from} · {em.date}</p>
                    <p className="text-slate-600">{em.snippet}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[540px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="p-3 font-bold">Time</th>
                <th className="p-3 font-bold">Actor</th>
                <th className="p-3 font-bold">Action</th>
                <th className="p-3 font-bold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-500">
                    No audit entries yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="p-3 text-slate-500 whitespace-nowrap">{formatTimestamp(l.createdAt)}</td>
                    <td className="p-3 font-semibold text-[#0F172A]">{l.actorEmail}</td>
                    <td className="p-3 font-mono text-[#F85606]">{l.action}</td>
                    <td className="p-3 text-slate-600">{l.detail || l.targetId}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* PRODUCT ADD / EDIT MODAL */}
      {prodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <form
            onSubmit={handleSaveProductModal}
            className="w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#0F172A] text-white">
              <h3 className="text-sm font-bold">
                {editingProduct
                  ? t(lang, 'পণ্য এডিট করুন', 'Edit Product')
                  : t(lang, 'নতুন পণ্য যোগ করুন', 'Add Product')}
              </h3>
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              <select
                required
                value={prodShopId}
                onChange={(e) => setProdShopId(e.target.value)}
                className="w-full rounded-lg border border-orange-300 bg-orange-50 px-3 py-2 text-sm font-semibold focus:border-[#F85606] focus:outline-none"
              >
                <option value="">{t(lang, '-- সেলার নির্বাচন করুন --', '-- Select Seller --')}</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'bn' ? s.nameBn || s.name : s.name}
                  </option>
                ))}
              </select>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder={t(lang, 'পণ্যের নাম (EN) *', 'Name (EN) *')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
                <input
                  type="text"
                  value={prodNameBn}
                  onChange={(e) => setProdNameBn(e.target.value)}
                  placeholder={t(lang, 'পণ্যের বাংলা নাম', 'Name (BN)')}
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
                  placeholder={t(lang, 'স্টক *', 'Stock *')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
                <input
                  type="number"
                  min="1"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder={t(lang, 'মূল্য (৳) *', 'Price (৳) *')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  value={prodOrigPrice}
                  onChange={(e) => setProdOrigPrice(e.target.value)}
                  placeholder={t(lang, 'পূর্বমূল্য (৳)', 'Original Price')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </div>

              <textarea
                rows={2}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder={t(lang, 'বিবরণ', 'Description')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input ref={prodCamRef} type="file" accept="image/*" capture="environment" onChange={handleProductPhoto} className="hidden" />
                <input ref={prodGalRef} type="file" accept="image/*" onChange={handleProductPhoto} className="hidden" />
                <button
                  type="button"
                  onClick={() => prodCamRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] text-white py-2 text-xs font-bold"
                >
                  <Camera className="h-3.5 w-3.5 text-[#F85606]" />
                  ক্যামেরা দিয়ে তুলুন
                </button>
                <button
                  type="button"
                  onClick={() => prodGalRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-100 border border-slate-300 py-2 text-xs font-bold"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#F85606]" />
                  গ্যালারি থেকে নিন
                </button>
              </div>
              <input
                type="url"
                value={prodImg.startsWith('data:') ? '' : prodImg}
                onChange={(e) => setProdImg(e.target.value)}
                placeholder={t(lang, 'অথবা ছবির লিংক (URL)', 'Or image URL')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              {prodImg && (
                <div className="flex items-center gap-3">
                  <img src={prodImg} alt="Preview" className="h-14 w-[74px] rounded-lg object-contain bg-white border" />
                  <button
                    type="button"
                    onClick={() =>
                      setCropState({ src: prodImg, target: 'product', aspect: '4:3', revoke: false })
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#F85606] hover:underline"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    <span>{t(lang, 'ক্রপ / ছোট-বড় করুন', 'Crop / Resize Photo')}</span>
                  </button>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodFlash}
                  onChange={(e) => setProdFlash(e.target.checked)}
                />
                {t(lang, 'ফ্ল্যাশ সেলে দেখান', 'Feature in Flash Sale')}
              </label>

              {prodErr && <p className="text-xs font-semibold text-rose-700">{prodErr}</p>}
            </div>

            <div className="px-4 py-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold"
              >
                {t(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={savingProd}
                className="rounded-lg bg-[#F85606] hover:bg-[#D04100] text-white px-5 py-2 text-xs font-bold"
              >
                {savingProd ? '...' : t(lang, 'সংরক্ষণ করুন', 'Save Product')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANUAL SUBSCRIPTION CALENDAR & AMOUNT MODAL */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
          <form
            onSubmit={handleSaveSubEditor}
            className="w-full max-w-sm bg-white rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#0F172A] text-white">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#F85606]" />
                {t(lang, 'মেয়াদ ও এমাউন্ট সেট করুন', 'Set Expiry Date & Amount')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                <p className="font-bold text-[#0F172A]">{editingSub.sellerName}</p>
                <p className="text-[11px] text-slate-500">{editingSub.sellerEmail}</p>
              </div>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{t(lang, 'মেয়াদ শেষের তারিখ (ক্যালেন্ডার) *', 'Expiry Date (Calendar) *')}</span>
                <input
                  type="date"
                  required
                  value={subExpiryDate}
                  onChange={(e) => setSubExpiryDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{t(lang, 'ফি / এমাউন্ট (৳) *', 'Amount (৳) *')}</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={subAmount}
                  onChange={(e) => setSubAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#F85606] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700">{t(lang, 'স্ট্যাটাস', 'Status')}</span>
                <select
                  value={subStatusDraft}
                  onChange={(e) => setSubStatusDraft(e.target.value as SubscriptionStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#F85606] focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="expired">Expired</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold"
              >
                {t(lang, 'বাতিল', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={savingSub}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 text-xs font-bold"
              >
                {savingSub ? '...' : t(lang, 'সেভ ও সক্রিয় করুন', 'Save & Apply')}
              </button>
            </div>
          </form>
        </div>
      )}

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
          maxOutputWidth={cropState.target === 'category' ? 400 : 480}
          title={
            cropState.target === 'category'
              ? t(lang, 'ক্যাটাগরির ছবি ক্রপ ও রিসাইজ করুন', 'Crop & Resize Category Photo')
              : t(lang, 'পণ্যের ছবি ক্রপ ও ছোট-বড় করুন', 'Crop & Resize Product Photo')
          }
          onCancel={closeCropModal}
          onSave={(dataUrl) => {
            if (cropState.target === 'category') {
              setCatImage(dataUrl);
            } else {
              setProdImg(dataUrl);
            }
            closeCropModal();
          }}
        />
      )}
    </div>
  );
};

const KpiCard: React.FC<{ label: string; value: string; accent?: boolean }> = ({
  label,
  value,
  accent = false,
}) => (
  <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100">
    <p className="text-xs font-semibold text-slate-500">{label}</p>
    <p
      className={`text-lg sm:text-2xl font-extrabold mt-1 tabular-nums ${
        accent ? 'text-[#F85606]' : 'text-[#0F172A]'
      }`}
    >
      {value}
    </p>
  </div>
);
