import { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Bot } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AssistantDrawer } from './components/AssistantDrawer';
import { AuthPortalModal, AuthPortalTab } from './components/AuthPortalModal';
import { BottomNav } from './components/BottomNav';
import { CartDrawer } from './components/CartDrawer';
import { CashMemoModal } from './components/CashMemoModal';
import { CheckoutModal } from './components/CheckoutModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HelpView } from './components/HelpView';
import { MapsProviderWrapper } from './components/MapsComponents';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductDetailModal } from './components/ProductDetailModal';
import { SellerPanelView } from './components/SellerPanelView';
import { ShopViewModal } from './components/ShopViewModal';
import { StorefrontView } from './components/StorefrontView';
import { TrackOrderView } from './components/TrackOrderView';
import {
  buildSubscriptionPlans,
  CATEGORIES as DEFAULT_CATEGORIES,
  DEFAULT_PLATFORM_SETTINGS,
  DEFAULT_PRODUCTS,
  DEFAULT_SHOPS,
  SUPER_ADMIN_EMAIL,
} from './lib/constants';
import {
  db,
  OperationType,
  registerWithEmail,
  resetPasswordByEmail,
  safeSignOut,
  signInWithEmail,
  signInWithGoogle,
  subscribeToAuth,
  testConnection,
} from './lib/firebase';
import { playOrderChime, t } from './lib/i18n';
import {
  ActiveView,
  AuditLog,
  CartItem,
  CategoryInfo,
  EntityStatus,
  Language,
  Order,
  OrderStatus,
  PaymentMethod,
  PlatformSettings,
  Product,
  SellerOrder,
  SellerSubscription,
  Shop,
  SubscriptionPlanId,
  SubscriptionStatus,
  UpazilaId,
  UserProfile,
} from './lib/types';

function parseExpiryMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return 0;
}

function mergeById<T extends { id: string; status?: EntityStatus }>(
  defaults: T[],
  remote: T[]
): T[] {
  const byId: Record<string, T> = {};
  for (const item of defaults) byId[item.id] = item;
  for (const item of remote) byId[item.id] = item;
  return Object.values(byId).filter((item) => item.status !== 'rejected');
}

function makeSlugId(prefix: string, raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || `${prefix}-${Date.now()}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [upazila, setUpazila] = useState<UpazilaId>('sadar');

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [remoteShops, setRemoteShops] = useState<Shop[]>([]);
  const [remoteProducts, setRemoteProducts] = useState<Product[]>([]);
  const [remoteCategories, setRemoteCategories] = useState<CategoryInfo[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrder[]>([]);
  const [subscriptions, setSubscriptions] = useState<SellerSubscription[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS
  );
  const prevSellerOrderIdsRef = useRef<Set<string> | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('madaripur_cart');
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  // Modals & Drawers
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantProduct, setAssistantProduct] = useState<Product | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authPortalOpen, setAuthPortalOpen] = useState(false);
  const [authPortalTab, setAuthPortalTab] = useState<AuthPortalTab>('customer');
  const [fromQrInstall, setFromQrInstall] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [memoOrder, setMemoOrder] = useState<Order | null>(null);
  const [sellerPresetShopId, setSellerPresetShopId] = useState<string>('');

  const openAssistantWithProduct = (p: Product) => {
    setAssistantProduct(p);
    setAssistantOpen(true);
  };

  const shops = mergeById(DEFAULT_SHOPS, remoteShops);
  const products = mergeById(DEFAULT_PRODUCTS, remoteProducts);
  const categories = mergeById(DEFAULT_CATEGORIES, remoteCategories).sort(
    (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
  );

  // Compute live sold count per product from non-cancelled orders visible to the current user
  const soldCountByProduct: Record<string, number> = {};
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    for (const item of o.items || []) {
      soldCountByProduct[item.productId] =
        (soldCountByProduct[item.productId] || 0) + (Number(item.quantity) || 0);
    }
  }

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    try {
      localStorage.setItem('madaripur_cart', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Listen for Google Maps quota exceeded event (Case A)
  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Open Auth/Install portal directly when arriving from QR code or login link
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const installParam = params.get('install');
      const viewParam = params.get('view');
      const loginParam = params.get('login');

      if (installParam === '1') {
        setAuthPortalTab('install');
        setFromQrInstall(true);
        setAuthPortalOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      } else if (viewParam === 'seller') {
        setAuthPortalTab('seller');
        setAuthPortalOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      } else if (viewParam === 'login' || loginParam === '1') {
        setAuthPortalTab('customer');
        setAuthPortalOpen(true);
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {
      // ignore URL parsing issues
    }
  }, []);

  // Test Firestore connection on mount + live real-time public catalog sync across all phones
  useEffect(() => {
    testConnection();

    const unsubShops = onSnapshot(
      query(collection(db, 'shops'), limit(100)),
      (snap) => {
        setRemoteShops(snap.docs.map((d) => ({ ...(d.data() as Shop), id: d.id })));
      },
      (err) => {
        console.warn('Shops live listener fallback to curated defaults:', err.message);
      }
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), limit(150)),
      (snap) => {
        setRemoteProducts(snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id })));
      },
      (err) => {
        console.warn('Products live listener fallback to curated defaults:', err.message);
      }
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), limit(80)),
      (snap) => {
        setRemoteCategories(
          snap.docs.map((d) => ({ ...(d.data() as CategoryInfo), id: d.id }))
        );
      },
      (err) => {
        console.warn('Categories live listener fallback to curated defaults:', err.message);
      }
    );

    // Live public listener for platform settings (payment numbers, dynamic plan pricing, QR URL)
    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'platform'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PlatformSettings>;
          setPlatformSettings({
            ...DEFAULT_PLATFORM_SETTINGS,
            ...data,
          });
        } else {
          setPlatformSettings(DEFAULT_PLATFORM_SETTINGS);
        }
      },
      (err) => {
        console.warn('Platform settings listener fallback to defaults:', err.message);
      }
    );

    return () => {
      unsubShops();
      unsubProducts();
      unsubCategories();
      unsubSettings();
    };
  }, []);

  // Auth listener with strict Super Admin email check
  useEffect(() => {
    const unsub = subscribeToAuth(async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setOrders([]);
        setSellerOrders([]);
        prevSellerOrderIdsRef.current = null;
        setSubscriptions([]);
        setAllUsers([]);
        setAuditLogs([]);
        setAuthReady(true);
        return;
      }

      const isRootAdmin =
        fbUser.emailVerified &&
        fbUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
      const baseProfile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
        photoURL: fbUser.photoURL || '',
        role: isRootAdmin ? 'admin' : 'customer',
      };

      // Update UI immediately on sign-in so mobile users never appear stuck waiting for Firestore
      setUser(baseProfile);
      setAuthReady(true);

      const userRef = doc(db, 'users', fbUser.uid);

      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          const safeRole = isRootAdmin
            ? 'admin'
            : data.role === 'seller'
            ? 'seller'
            : 'customer';
          setUser({ ...baseProfile, ...data, uid: fbUser.uid, role: safeRole });
        } else {
          try {
            await setDoc(userRef, {
              ...baseProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (writeErr) {
            console.warn('User profile create skipped:', writeErr);
          }
        }
      } catch (err) {
        console.warn('Auth profile sync warning:', err);
      }
    });
    return unsub;
  }, []);

  // Live orders & admin subscriptions (gated on authReady + uid)
  const uid = user?.uid;
  const role = user?.role;
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubs: (() => void)[] = [];

    // Customer or Admin parent orders
    const ordersQ =
      role === 'admin'
        ? query(collection(db, 'orders'), limit(60))
        : query(collection(db, 'orders'), where('customerUid', '==', uid), limit(40));
    unsubs.push(
      onSnapshot(
        ordersQ,
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id }));
          setOrders(list.sort((a, b) => (b.id > a.id ? 1 : -1)));
        },
        (err) => console.warn('Orders listener warning:', OperationType.LIST, err.message)
      )
    );

    // Seller or Admin split seller_orders
    if (role === 'seller' || role === 'admin') {
      const soQ =
        role === 'admin'
          ? query(collection(db, 'seller_orders'), limit(80))
          : query(collection(db, 'seller_orders'), where('shopOwnerUid', '==', uid), limit(50));
      unsubs.push(
        onSnapshot(
          soQ,
          (snap) => {
            const list = snap.docs
              .map((d) => ({ ...(d.data() as SellerOrder), id: d.id }))
              .sort((a, b) => (b.id > a.id ? 1 : -1));
            const nextIds = new Set(list.map((o) => o.id));
            if (prevSellerOrderIdsRef.current !== null) {
              const newPending = list.filter(
                (o) => o.status === 'pending' && !prevSellerOrderIdsRef.current!.has(o.id)
              );
              if (newPending.length > 0) {
                playOrderChime();
                const latest = newPending[0];
                showToast(
                  t(
                    lang,
                    `🔔 নতুন অর্ডার এসেছে! #${latest.orderNumber}`,
                    `🔔 New order received! #${latest.orderNumber}`
                  )
                );
              }
            }
            prevSellerOrderIdsRef.current = nextIds;
            setSellerOrders(list);
          },
          (err) => console.warn('Seller orders listener warning:', err.message)
        )
      );
    }

    // Seller subscriptions (Admin sees all, signed-in user sees own)
    const subsQ =
      role === 'admin'
        ? query(collection(db, 'subscriptions'), limit(100))
        : query(collection(db, 'subscriptions'), where('sellerUid', '==', uid), limit(20));
    unsubs.push(
      onSnapshot(
        subsQ,
        (snap) => {
          const list = snap.docs.map((d) => ({ ...(d.data() as SellerSubscription), id: d.id }));
          setSubscriptions(list.sort((a, b) => (b.id > a.id ? 1 : -1)));
        },
        (err) => console.warn('Subscriptions listener warning:', err.message)
      )
    );

    // Admin users & audit logs
    if (role === 'admin') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            setAllUsers(snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id })));
          },
          (err) => console.warn('Users listener warning:', err.message)
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'audit_logs'), limit(60)),
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as AuditLog), id: d.id }));
            setAuditLogs(list.sort((a, b) => (b.id > a.id ? 1 : -1)));
          },
          (err) => console.warn('Audit logs listener warning:', err.message)
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, role]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await signInWithGoogle();
      if (!res.redirected) {
        setAuthError(null);
        showToast(t(lang, 'সফলভাবে লগইন হয়েছে!', 'Signed in successfully!'));
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      console.error('Google sign-in error:', err);
      let msg = '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        msg = t(
          lang,
          `Firebase Authorized Domains-এ "${host}" ডোমেইনটি যুক্ত করুন।`,
          `Add "${host}" to Firebase Authorized Domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        msg = t(
          lang,
          'ব্রাউজার পপ-আপ ব্লক করেছে। Chrome-এ খুলে পপ-আপ অনুমতি দিন।',
          'Popup blocked by browser. Open in Chrome and allow popups.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        msg = t(
          lang,
          'Firebase Console-এ Google Sign-In চালু করুন।',
          'Enable Google Sign-In in Firebase Console.'
        );
      } else if (code === 'auth/network-request-failed') {
        msg = t(
          lang,
          'ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
          'Network error. Please check your internet connection.'
        );
      } else if (code === 'auth/user-disabled') {
        msg = t(
          lang,
          'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।',
          'This account has been disabled.'
        );
      } else if (code === 'auth/internal-error') {
        msg = t(
          lang,
          'এই ব্রাউজারে Google পপ-আপ ব্লক হয়েছে। নিচে ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন, অথবা লিংক কপি করে Chrome-এ খুলুন।',
          'Google popup is blocked in this browser/PWA. Use Email & Password below, or copy the link and open in Chrome.'
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        msg = t(
          lang,
          'লগইন পপ-আপ বন্ধ হয়ে গেছে। আবার চেষ্টা করুন।',
          'Sign-in popup was closed. Please try again.'
        );
      } else {
        msg = t(
          lang,
          `লগইন হয়নি (${code || 'error'})। আবার চেষ্টা করুন।`,
          `Sign-in failed (${code || 'error'}). Please retry.`
        );
      }
      setAuthError(msg);
      showToast(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const mapEmailAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    if (code === 'auth/operation-not-allowed') {
      return t(
        lang,
        'Firebase Console → Authentication → Sign-in method থেকে "Email/Password" অপশনটি চালু (Enable) করুন।',
        'Please enable "Email/Password" in Firebase Console → Authentication → Sign-in method.'
      );
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return t(
        lang,
        'ইমেইল বা পাসওয়ার্ড সঠিক নয়। নতুন হলে "নতুন অ্যাকাউন্ট" ট্যাবে সাইন আপ করুন।',
        'Invalid email or password. Use "Sign Up" if you are a new user.'
      );
    }
    if (code === 'auth/email-already-in-use') {
      return t(
        lang,
        'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। "লগইন" ট্যাবে প্রবেশ করুন।',
        'This email is already registered. Please switch to Login.'
      );
    }
    if (code === 'auth/weak-password') {
      return t(
        lang,
        'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
        'Password must be at least 6 characters.'
      );
    }
    if (code === 'auth/invalid-email') {
      return t(lang, 'সঠিক ইমেইল ঠিকানা দিন।', 'Please enter a valid email address.');
    }
    if (code === 'auth/network-request-failed') {
      return t(lang, 'ইন্টারনেট সংযোগ পরীক্ষা করুন।', 'Network error. Check your connection.');
    }
    return t(
      lang,
      `লগইন হয়নি (${code || 'error'})। আবার চেষ্টা করুন।`,
      `Auth failed (${code || 'error'}). Please retry.`
    );
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithEmail(email, password);
      setAuthError(null);
      showToast(t(lang, 'সফলভাবে লগইন হয়েছে!', 'Signed in successfully!'));
    } catch (err) {
      const msg = mapEmailAuthError(err);
      setAuthError(msg);
      throw err;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailRegister = async (name: string, email: string, password: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await registerWithEmail(name, email, password);
      setAuthError(null);
      showToast(t(lang, 'নতুন অ্যাকাউন্ট তৈরি হয়েছে ও লগইন সফল!', 'Account created & signed in!'));
    } catch (err) {
      const msg = mapEmailAuthError(err);
      setAuthError(msg);
      throw err;
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await resetPasswordByEmail(email);
      showToast(t(lang, 'পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।', 'Password reset email sent.'));
    } catch (err) {
      const msg = mapEmailAuthError(err);
      setAuthError(msg);
      throw err;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await safeSignOut(() => {
      setUser(null);
      setOrders([]);
      setSellerOrders([]);
      prevSellerOrderIdsRef.current = null;
      setSubscriptions([]);
      setAllUsers([]);
      setAuditLogs([]);
      if (activeView === 'admin' || activeView === 'seller') {
        setActiveView('home');
      }
    });
    showToast(t(lang, 'সফলভাবে লগআউট হয়েছে।', 'Logged out cleanly.'));
  };

  const openAuthPortal = (tab: AuthPortalTab = 'customer') => {
    setAuthPortalTab(tab);
    setAuthPortalOpen(true);
  };

  const mySubscription = uid
    ? subscriptions.find((s) => s.sellerUid === uid) || null
    : null;
  const hasActiveSubscription =
    user?.role === 'admin' ||
    (mySubscription?.status === 'active' &&
      parseExpiryMillis(mySubscription.expiresAt) > Date.now());

  const addToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(Math.max(1, product.stock), i.quantity + qty) }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          shopId: product.shopId,
          shopName: product.shopName,
          ownerUid: product.ownerUid,
          name: product.name,
          nameBn: product.nameBn,
          price: product.price,
          originalPrice: product.originalPrice,
          quantity: qty,
          stock: product.stock,
          imageUrl: product.imageUrl,
        },
      ];
    });
    showToast(t(lang, 'কার্টে যোগ হয়েছে!', 'Added to cart!'));
  };

  const writeAudit = async (action: string, targetType: string, targetId: string, detail: string) => {
    if (!user) return;
    const logId = makeId('log');
    try {
      await setDoc(doc(db, 'audit_logs', logId), {
        id: logId,
        actorUid: user.uid,
        actorEmail: user.email,
        action,
        targetType,
        targetId,
        detail,
        createdAt: serverTimestamp(),
      });
    } catch {
      // non-fatal
    }
  };

  const handleCreateShop = async (data: {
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
    tierId?: string;
  }): Promise<Shop> => {
    if (!user) throw new Error('Please sign in first');
    const id = makeId('shop');
    const status: EntityStatus = user.role === 'admin' ? data.status || 'approved' : 'pending';
    const shopObj: Shop = {
      id,
      ownerUid: user.uid,
      name: data.name,
      nameBn: data.nameBn || data.name,
      slug: id,
      description: data.description,
      upazila: data.upazila,
      address: data.address,
      phone: data.phone,
      whatsapp: (data.whatsapp || data.phone || '').trim(),
      bkashNumber: (data.bkashNumber || '').trim(),
      nagadNumber: (data.nagadNumber || '').trim(),
      rocketNumber: (data.rocketNumber || '').trim(),
      logoUrl: data.logoUrl || '',
      status,
      ...(user.role === 'admin' && data.tierId ? { tierId: data.tierId } : {}),
      lat: null,
      lng: null,
      rating: 5,
    };
    await setDoc(doc(db, 'shops', id), {
      ...shopObj,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setRemoteShops((prev) => [shopObj, ...prev.filter((s) => s.id !== id)]);
    await writeAudit('CREATE_SHOP', 'shop', id, `${shopObj.name} (${status})`);
    showToast(t(lang, 'সেলার তৈরি হয়েছে!', 'Seller shop created!'));
    return shopObj;
  };

  const handleUpdateShop = async (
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
      tierId?: string;
    }
  ) => {
    if (!user) throw new Error('Sign in required');
    const nextStatus =
      user.role === 'admin' && updates.status ? updates.status : shop.status;
    const nextTierId =
      user.role === 'admin' && updates.tierId !== undefined
        ? updates.tierId
        : shop.tierId || '';
    const ref = doc(db, 'shops', shop.id);
    const snap = await getDoc(ref);
    const updatedLocal: Shop = {
      ...shop,
      name: updates.name,
      nameBn: updates.nameBn || updates.name,
      upazila: updates.upazila,
      address: updates.address,
      phone: updates.phone,
      whatsapp: (updates.whatsapp !== undefined ? updates.whatsapp : shop.whatsapp || updates.phone || '').trim(),
      bkashNumber: (updates.bkashNumber !== undefined ? updates.bkashNumber : shop.bkashNumber || '').trim(),
      nagadNumber: (updates.nagadNumber !== undefined ? updates.nagadNumber : shop.nagadNumber || '').trim(),
      rocketNumber: (updates.rocketNumber !== undefined ? updates.rocketNumber : shop.rocketNumber || '').trim(),
      description: updates.description,
      logoUrl: updates.logoUrl !== undefined ? updates.logoUrl : shop.logoUrl || '',
      status: nextStatus,
      tierId: nextTierId,
    };

    if (snap.exists()) {
      const patch: Record<string, unknown> = {
        name: updatedLocal.name,
        nameBn: updatedLocal.nameBn,
        upazila: updatedLocal.upazila,
        address: updatedLocal.address,
        phone: updatedLocal.phone,
        whatsapp: updatedLocal.whatsapp || '',
        bkashNumber: updatedLocal.bkashNumber || '',
        nagadNumber: updatedLocal.nagadNumber || '',
        rocketNumber: updatedLocal.rocketNumber || '',
        description: updatedLocal.description,
        logoUrl: updatedLocal.logoUrl || '',
        updatedAt: serverTimestamp(),
      };
      if (user.role === 'admin' && updates.status) {
        patch.status = nextStatus;
      }
      if (user.role === 'admin' && updates.tierId !== undefined) {
        patch.tierId = nextTierId;
      }
      await updateDoc(ref, patch);
    } else {
      await setDoc(ref, {
        id: updatedLocal.id,
        ownerUid: updatedLocal.ownerUid || user.uid,
        name: updatedLocal.name,
        nameBn: updatedLocal.nameBn,
        slug: updatedLocal.slug || updatedLocal.id,
        description: updatedLocal.description || '',
        upazila: updatedLocal.upazila,
        address: updatedLocal.address || '',
        phone: updatedLocal.phone || '',
        whatsapp: updatedLocal.whatsapp || '',
        bkashNumber: updatedLocal.bkashNumber || '',
        nagadNumber: updatedLocal.nagadNumber || '',
        rocketNumber: updatedLocal.rocketNumber || '',
        logoUrl: updatedLocal.logoUrl || '',
        coverUrl: updatedLocal.coverUrl || '',
        status: nextStatus,
        ...(user.role === 'admin' ? { tierId: nextTierId } : {}),
        lat: updatedLocal.lat ?? null,
        lng: updatedLocal.lng ?? null,
        rating: updatedLocal.rating ?? 4.8,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    setRemoteShops((prev) => [updatedLocal, ...prev.filter((s) => s.id !== shop.id)]);
    await writeAudit('UPDATE_SHOP', 'shop', shop.id, `${updatedLocal.name}`);
    showToast(t(lang, 'সেলারের তথ্য আপডেট হয়েছে!', 'Seller info updated!'));
  };

  const handleDeleteShop = async (shop: Shop) => {
    if (!user) throw new Error('Sign in required');
    const isDefault = DEFAULT_SHOPS.some((d) => d.id === shop.id);
    const ref = doc(db, 'shops', shop.id);
    if (isDefault) {
      // Tombstone default shop as rejected so it stays removed across reloads
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { status: 'rejected', updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: shop.id,
          ownerUid: shop.ownerUid || 'seed-admin',
          name: shop.name,
          nameBn: shop.nameBn || shop.name,
          slug: shop.slug || shop.id,
          description: shop.description || '',
          upazila: shop.upazila,
          address: shop.address || '',
          phone: shop.phone || '',
          logoUrl: shop.logoUrl || '',
          coverUrl: shop.coverUrl || '',
          status: 'rejected',
          lat: shop.lat ?? null,
          lng: shop.lng ?? null,
          rating: shop.rating ?? 4.8,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setRemoteShops((prev) => [
        { ...shop, status: 'rejected' },
        ...prev.filter((s) => s.id !== shop.id),
      ]);
    } else {
      await deleteDoc(ref);
      setRemoteShops((prev) => prev.filter((s) => s.id !== shop.id));
    }
    await writeAudit('DELETE_SHOP', 'shop', shop.id, shop.name);
    showToast(t(lang, 'সেলার মুছে ফেলা হয়েছে।', 'Seller removed.'));
  };

  const handleUpdateShopStatus = async (shop: Shop, status: EntityStatus) => {
    const payload: Record<string, unknown> = {
      id: shop.id,
      ownerUid: shop.ownerUid || 'seed-admin',
      name: shop.name,
      nameBn: shop.nameBn || shop.name,
      slug: shop.slug || shop.id,
      description: shop.description || '',
      upazila: shop.upazila,
      address: shop.address || '',
      phone: shop.phone || '',
      logoUrl: shop.logoUrl || '',
      coverUrl: shop.coverUrl || '',
      status,
      lat: shop.lat ?? null,
      lng: shop.lng ?? null,
      rating: shop.rating ?? 4.8,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'shops', shop.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { status, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    setRemoteShops((prev) => {
      const updated = { ...shop, status };
      return [updated, ...prev.filter((s) => s.id !== shop.id)];
    });
    await writeAudit('UPDATE_SHOP_STATUS', 'shop', shop.id, `${shop.name} -> ${status}`);
    showToast(t(lang, `সেলার স্ট্যাটাস আপডেট হয়েছে: ${status}`, `Seller status updated: ${status}`));
  };

  const handleSaveShopLocation = async (shopId: string, lat: number, lng: number) => {
    const shop = shops.find((s) => s.id === shopId);
    if (!shop) return;
    const ref = doc(db, 'shops', shopId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, { lat, lng, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        id: shop.id,
        ownerUid: user?.uid || shop.ownerUid,
        name: shop.name,
        nameBn: shop.nameBn || shop.name,
        upazila: shop.upazila,
        address: shop.address || '',
        phone: shop.phone || '',
        status: shop.status,
        lat,
        lng,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setRemoteShops((prev) => {
      const updated = { ...shop, lat, lng };
      return [updated, ...prev.filter((s) => s.id !== shopId)];
    });
  };

  const handleAddProduct = async (data: {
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
  }) => {
    if (!user) throw new Error('Sign in required');
    const chosenShop = shops.find((s) => s.id === data.shopId);
    if (!chosenShop) throw new Error('Chosen seller shop not found');
    const id = makeId('prod');
    const safeUrls = (data.imageUrls && data.imageUrls.length > 0 ? data.imageUrls : [data.imageUrl])
      .filter(Boolean)
      .slice(0, 3);
    const prodObj: Product = {
      id,
      shopId: chosenShop.id,
      shopName: chosenShop.nameBn || chosenShop.name,
      ownerUid: user.role === 'admin' ? chosenShop.ownerUid || user.uid : user.uid,
      name: data.name,
      nameBn: data.nameBn || data.name,
      category: data.category,
      description: data.description,
      price: data.price,
      originalPrice: data.originalPrice,
      stock: data.stock,
      isFlashSale: data.isFlashSale,
      imageUrl: safeUrls[0] || data.imageUrl,
      imageUrls: safeUrls,
      status: 'approved',
      rating: 5,
      soldCount: 0,
    };
    await setDoc(doc(db, 'products', id), {
      ...prodObj,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setRemoteProducts((prev) => [prodObj, ...prev.filter((p) => p.id !== id)]);
    await writeAudit('ADD_PRODUCT', 'product', id, `${prodObj.name} -> ${prodObj.shopName}`);
  };

  const handleUpdateProduct = async (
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
  ) => {
    if (!user) throw new Error('Sign in required');
    const chosenShop = shops.find((s) => s.id === data.shopId) || {
      id: product.shopId,
      name: product.shopName,
      nameBn: product.shopName,
      ownerUid: product.ownerUid,
    };
    const nextShopName = chosenShop.nameBn || chosenShop.name;
    const nextStatus =
      user.role === 'admin' && data.status ? data.status : product.status;
    const safeUrls = (data.imageUrls && data.imageUrls.length > 0 ? data.imageUrls : [data.imageUrl])
      .filter(Boolean)
      .slice(0, 3);

    const updatedProd: Product = {
      ...product,
      shopId: chosenShop.id,
      shopName: nextShopName,
      name: data.name,
      nameBn: data.nameBn || data.name,
      category: data.category,
      description: data.description,
      price: data.price,
      originalPrice: data.originalPrice,
      stock: data.stock,
      isFlashSale: data.isFlashSale,
      imageUrl: safeUrls[0] || data.imageUrl,
      imageUrls: safeUrls,
      status: nextStatus,
    };

    const ref = doc(db, 'products', product.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const patch: Record<string, unknown> = {
        shopName: nextShopName,
        name: updatedProd.name,
        nameBn: updatedProd.nameBn,
        category: updatedProd.category,
        description: updatedProd.description,
        price: updatedProd.price,
        originalPrice: updatedProd.originalPrice,
        stock: updatedProd.stock,
        isFlashSale: updatedProd.isFlashSale,
        imageUrl: updatedProd.imageUrl || '',
        imageUrls: safeUrls,
        updatedAt: serverTimestamp(),
      };
      if (user.role === 'admin') {
        patch.shopId = updatedProd.shopId;
        patch.status = nextStatus;
      }
      await updateDoc(ref, patch);
    } else {
      await setDoc(ref, {
        id: updatedProd.id,
        shopId: updatedProd.shopId,
        shopName: updatedProd.shopName,
        ownerUid: updatedProd.ownerUid || user.uid,
        name: updatedProd.name,
        nameBn: updatedProd.nameBn,
        category: updatedProd.category,
        description: updatedProd.description || '',
        price: updatedProd.price,
        originalPrice: updatedProd.originalPrice ?? updatedProd.price,
        stock: updatedProd.stock,
        isFlashSale: !!updatedProd.isFlashSale,
        imageUrl: updatedProd.imageUrl || '',
        imageUrls: safeUrls,
        status: nextStatus,
        rating: updatedProd.rating ?? 4.8,
        soldCount: updatedProd.soldCount ?? 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    setRemoteProducts((prev) => [updatedProd, ...prev.filter((p) => p.id !== product.id)]);
    await writeAudit('UPDATE_PRODUCT', 'product', product.id, updatedProd.name);
    showToast(t(lang, 'পণ্য আপডেট হয়েছে!', 'Product updated!'));
  };

  const handleDeleteProduct = async (product: Product) => {
    const isDefault = DEFAULT_PRODUCTS.some((d) => d.id === product.id);
    const ref = doc(db, 'products', product.id);
    if (isDefault) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { status: 'rejected', updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: product.id,
          shopId: product.shopId,
          shopName: product.shopName,
          ownerUid: product.ownerUid || 'seed-admin',
          name: product.name,
          nameBn: product.nameBn || product.name,
          category: product.category,
          description: product.description || '',
          price: product.price,
          originalPrice: product.originalPrice ?? product.price,
          stock: product.stock,
          isFlashSale: !!product.isFlashSale,
          imageUrl: product.imageUrl || '',
          status: 'rejected',
          rating: product.rating ?? 4.8,
          soldCount: product.soldCount ?? 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setRemoteProducts((prev) => [
        { ...product, status: 'rejected' },
        ...prev.filter((p) => p.id !== product.id),
      ]);
    } else {
      await deleteDoc(ref);
      setRemoteProducts((prev) => prev.filter((p) => p.id !== product.id));
    }
    await writeAudit('DELETE_PRODUCT', 'product', product.id, product.name);
    showToast(t(lang, 'পণ্য মুছে ফেলা হয়েছে।', 'Product removed.'));
  };

  const handleCreateCategory = async (data: {
    id?: string;
    nameBn: string;
    nameEn: string;
    imageUrl?: string;
    sortOrder?: number;
  }) => {
    if (!user || user.role !== 'admin') throw new Error('Admin access required');
    const id = data.id?.trim()
      ? makeSlugId('cat', data.id)
      : makeSlugId('cat', data.nameEn || data.nameBn);
    const catObj: CategoryInfo = {
      id,
      nameBn: data.nameBn.trim(),
      nameEn: data.nameEn.trim() || data.nameBn.trim(),
      imageUrl: data.imageUrl?.trim() || '',
      sortOrder: data.sortOrder ?? categories.length + 1,
      status: 'approved',
    };
    await setDoc(doc(db, 'categories', id), {
      id: catObj.id,
      nameBn: catObj.nameBn,
      nameEn: catObj.nameEn,
      imageUrl: catObj.imageUrl || '',
      sortOrder: catObj.sortOrder,
      status: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setRemoteCategories((prev) => [catObj, ...prev.filter((c) => c.id !== id)]);
    await writeAudit('CREATE_CATEGORY', 'category', id, `${catObj.nameBn} / ${catObj.nameEn}`);
    showToast(t(lang, 'নতুন ক্যাটাগরি যোগ হয়েছে!', 'Category added!'));
  };

  const handleUpdateCategory = async (
    cat: CategoryInfo,
    updates: {
      nameBn: string;
      nameEn: string;
      imageUrl?: string;
      sortOrder?: number;
    }
  ) => {
    if (!user || user.role !== 'admin') throw new Error('Admin access required');
    const updatedCat: CategoryInfo = {
      ...cat,
      nameBn: updates.nameBn.trim(),
      nameEn: updates.nameEn.trim() || updates.nameBn.trim(),
      imageUrl: updates.imageUrl !== undefined ? updates.imageUrl.trim() : cat.imageUrl || '',
      sortOrder: updates.sortOrder ?? cat.sortOrder ?? 10,
      status: 'approved',
    };
    const ref = doc(db, 'categories', cat.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        nameBn: updatedCat.nameBn,
        nameEn: updatedCat.nameEn,
        imageUrl: updatedCat.imageUrl || '',
        sortOrder: updatedCat.sortOrder,
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: updatedCat.id,
        nameBn: updatedCat.nameBn,
        nameEn: updatedCat.nameEn,
        imageUrl: updatedCat.imageUrl || '',
        sortOrder: updatedCat.sortOrder,
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setRemoteCategories((prev) => [updatedCat, ...prev.filter((c) => c.id !== cat.id)]);
    await writeAudit('UPDATE_CATEGORY', 'category', cat.id, `${updatedCat.nameBn}`);
    showToast(t(lang, 'ক্যাটাগরি আপডেট হয়েছে!', 'Category updated!'));
  };

  const handleDeleteCategory = async (cat: CategoryInfo) => {
    if (!user || user.role !== 'admin') throw new Error('Admin access required');
    const isDefault = DEFAULT_CATEGORIES.some((d) => d.id === cat.id);
    const ref = doc(db, 'categories', cat.id);
    if (isDefault) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { status: 'rejected', updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: cat.id,
          nameBn: cat.nameBn,
          nameEn: cat.nameEn,
          imageUrl: cat.imageUrl || '',
          sortOrder: cat.sortOrder ?? 10,
          status: 'rejected',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setRemoteCategories((prev) => [
        { ...cat, status: 'rejected' },
        ...prev.filter((c) => c.id !== cat.id),
      ]);
    } else {
      await deleteDoc(ref);
      setRemoteCategories((prev) => prev.filter((c) => c.id !== cat.id));
    }
    if (category === cat.id) setCategory('all');
    await writeAudit('DELETE_CATEGORY', 'category', cat.id, `${cat.nameBn}`);
    showToast(t(lang, 'ক্যাটাগরি মুছে ফেলা হয়েছে।', 'Category deleted.'));
  };

  const handleToggleUserRole = async (target: UserProfile, nextRole: 'customer' | 'seller') => {
    if (target.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) return;
    await updateDoc(doc(db, 'users', target.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    await writeAudit('TOGGLE_ROLE', 'user', target.uid, `${target.email} -> ${nextRole}`);
    showToast(`${target.displayName} is now ${nextRole}`);
  };

  const handleSavePlatformSettings = async (next: PlatformSettings) => {
    if (!user || user.role !== 'admin') throw new Error('Admin access required');
    const cleanedUrl = (next.appUrl || '').trim().replace(/\/+$/, '');
    const safeUrl = cleanedUrl && /^https?:\/\//i.test(cleanedUrl) ? cleanedUrl : '';
    const sanitized: PlatformSettings = {
      bkashNumber: (next.bkashNumber || '').trim(),
      nagadNumber: (next.nagadNumber || '').trim(),
      rocketNumber: (next.rocketNumber || '').trim(),
      whatsappNumber: (next.whatsappNumber || '').trim(),
      appUrl: safeUrl,
      monthlyPrice: Math.max(0, Math.round(Number(next.monthlyPrice) || 0)),
      monthlyDays: Math.max(1, Math.min(3650, Math.round(Number(next.monthlyDays) || 30))),
      halfYearlyPrice: Math.max(0, Math.round(Number(next.halfYearlyPrice) || 0)),
      halfYearlyDays: Math.max(1, Math.min(3650, Math.round(Number(next.halfYearlyDays) || 180))),
      yearlyPrice: Math.max(0, Math.round(Number(next.yearlyPrice) || 0)),
      yearlyDays: Math.max(1, Math.min(3650, Math.round(Number(next.yearlyDays) || 365))),
      businessName: (next.businessName ?? platformSettings.businessName ?? 'Madaripur-E-Commerce').trim(),
      ownerName: (next.ownerName ?? platformSettings.ownerName ?? '').trim(),
      supportPhone: (next.supportPhone ?? platformSettings.supportPhone ?? '').trim(),
      slideshowOpenToAll:
        next.slideshowOpenToAll !== undefined
          ? Boolean(next.slideshowOpenToAll)
          : platformSettings.slideshowOpenToAll !== false,
      sellerTiers: Array.isArray(next.sellerTiers)
        ? next.sellerTiers.slice(0, 5)
        : platformSettings.sellerTiers || DEFAULT_PLATFORM_SETTINGS.sellerTiers,
      customFaqs: Array.isArray(next.customFaqs)
        ? next.customFaqs.slice(0, 50)
        : platformSettings.customFaqs || [],
    };
    await setDoc(doc(db, 'settings', 'platform'), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    setPlatformSettings(sanitized);
    await writeAudit('UPDATE_SETTINGS', 'settings', 'platform', `Updated payment, plan fees & QR URL`);
    showToast(
      t(
        lang,
        'পেমেন্ট নাম্বার, প্ল্যান ফি ও অ্যাপ লিংক সংরক্ষণ হয়েছে!',
        'Payment numbers, plan fees & app URL saved!'
      )
    );
  };

  const handleSubmitSubscription = async (data: {
    plan: SubscriptionPlanId;
    phone: string;
    paymentMethod: Exclude<PaymentMethod, 'cod'>;
    trxId: string;
  }) => {
    if (!user) throw new Error('Sign in required');
    const dynamicPlans = buildSubscriptionPlans(platformSettings);
    const planInfo =
      dynamicPlans.find((p) => p.id === data.plan) || dynamicPlans[0];
    const subId = makeId('sub');
    const payload = {
      id: subId,
      sellerUid: user.uid,
      sellerEmail: user.email,
      sellerName: user.displayName,
      phone: data.phone,
      plan: data.plan,
      amount: planInfo.price,
      durationDays: planInfo.durationDays,
      paymentMethod: data.paymentMethod,
      trxId: data.trxId,
      status: 'pending' as SubscriptionStatus,
      startedAt: null,
      expiresAt: null,
    };
    await setDoc(doc(db, 'subscriptions', subId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setSubscriptions((prev) => [
      { ...payload, createdAt: new Date().toISOString() },
      ...prev.filter((s) => s.id !== subId),
    ]);
    await writeAudit(
      'SUBMIT_SUBSCRIPTION',
      'subscription',
      subId,
      `${user.email} -> ${data.plan} (${data.paymentMethod}: ${data.trxId})`
    );
    showToast(
      t(
        lang,
        'সাবস্ক্রিপশন আবেদন জমা হয়েছে! অ্যাডমিন যাচাইয়ের পর চালু হবে।',
        'Subscription request submitted! Waiting for Super Admin verification.'
      )
    );
  };

  const handleApproveSubscription = async (
    sub: SellerSubscription,
    custom?: { amount: number; expiresAtDate: string; status?: SubscriptionStatus }
  ) => {
    if (!user || user.role !== 'admin') throw new Error('Admin access required');
    const nextStatus: SubscriptionStatus = custom?.status || 'active';
    const nextAmount =
      custom && Number.isFinite(custom.amount)
        ? Math.max(0, Math.round(custom.amount))
        : sub.amount;

    let expiresDate = new Date(Date.now() + sub.durationDays * 86400000);
    if (custom?.expiresAtDate) {
      const parsed = new Date(`${custom.expiresAtDate}T23:59:59`);
      if (!Number.isNaN(parsed.getTime())) {
        expiresDate = parsed;
      }
    }
    const nextDurationDays = Math.max(
      1,
      Math.min(3650, Math.ceil((expiresDate.getTime() - Date.now()) / 86400000))
    );

    const patch: Record<string, unknown> = {
      status: nextStatus,
      amount: nextAmount,
      durationDays: nextDurationDays,
      expiresAt: Timestamp.fromDate(expiresDate),
      updatedAt: serverTimestamp(),
    };
    if (nextStatus === 'active') {
      patch.startedAt = serverTimestamp();
    }

    await updateDoc(doc(db, 'subscriptions', sub.id), patch);

    if (
      nextStatus === 'active' &&
      sub.sellerEmail.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()
    ) {
      try {
        await updateDoc(doc(db, 'users', sub.sellerUid), {
          role: 'seller',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Seller role promotion skipped:', err);
      }
    }
    await writeAudit(
      'APPROVE_SUBSCRIPTION',
      'subscription',
      sub.id,
      `${sub.sellerEmail} -> ${nextStatus} (৳${nextAmount}, until ${expiresDate.toISOString().slice(0, 10)})`
    );
    showToast(
      t(
        lang,
        `${sub.sellerName}-এর সাবস্ক্রিপশন আপডেট হয়েছে (৳${nextAmount})!`,
        `Updated subscription for ${sub.sellerName} (৳${nextAmount})!`
      )
    );
  };

  const handleUpdateSubscriptionStatus = async (
    sub: SellerSubscription,
    status: SubscriptionStatus
  ) => {
    if (!user || user.role !== 'admin') throw new Error('Admin access required');
    await updateDoc(doc(db, 'subscriptions', sub.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeAudit('UPDATE_SUBSCRIPTION', 'subscription', sub.id, `${sub.sellerEmail} -> ${status}`);
    showToast(t(lang, `সাবস্ক্রিপশন স্ট্যাটাস আপডেট হয়েছে: ${status}`, `Subscription status: ${status}`));
  };

  const handlePlaceOrder = async (payload: {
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
  }): Promise<Order> => {
    if (!user) throw new Error('Sign in required');
    const orderId = makeId('ord');
    const orderNumber = `MDR-${String(Date.now()).slice(-6)}`;
    const allItems = payload.shopGroups.flatMap((g) => g.items);
    const shopIds = payload.shopGroups.map((g) => g.shopId);

    const parentOrder: Order = {
      id: orderId,
      orderNumber,
      customerUid: user.uid,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      customerAddress: payload.customerAddress,
      customerLat: payload.customerLat,
      customerLng: payload.customerLng,
      upazila: payload.upazila,
      paymentMethod: payload.paymentMethod,
      trxId: payload.trxId,
      subtotal: payload.subtotal,
      deliveryFee: payload.deliveryFee,
      total: payload.total,
      status: 'pending',
      shopIds,
      items: allItems,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      ...parentOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const g of payload.shopGroups) {
      const soId = makeId('sord');
      batch.set(doc(db, 'seller_orders', soId), {
        id: soId,
        orderId,
        orderNumber,
        shopId: g.shopId,
        shopName: g.shopName,
        shopOwnerUid: g.shopOwnerUid,
        customerUid: user.uid,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        customerAddress: payload.customerAddress,
        customerLat: payload.customerLat,
        customerLng: payload.customerLng,
        upazila: payload.upazila,
        paymentMethod: payload.paymentMethod,
        trxId: payload.trxId,
        subtotal: g.subtotal,
        status: 'pending',
        items: g.items,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    setCart([]);
    setOrders((prev) => [{ ...parentOrder, createdAt: new Date().toISOString() }, ...prev]);
    return { ...parentOrder, createdAt: new Date().toISOString() };
  };

  const handleUpdateOrderStatus = async (order: Order, status: OrderStatus) => {
    await updateDoc(doc(db, 'orders', order.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    // Sync matching seller_orders
    const matching = sellerOrders.filter((so) => so.orderId === order.id);
    for (const so of matching) {
      try {
        await updateDoc(doc(db, 'seller_orders', so.id), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // continue
      }
    }
    await writeAudit('ORDER_STATUS', 'order', order.id, `#${order.orderNumber} -> ${status}`);
    showToast(t(lang, 'অর্ডার স্ট্যাটাস আপডেট হয়েছে।', 'Order status synced.'));
  };

  const handleUpdateSellerOrderStatus = async (so: SellerOrder, status: OrderStatus) => {
    await updateDoc(doc(db, 'seller_orders', so.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (user?.role === 'admin') {
      try {
        await updateDoc(doc(db, 'orders', so.orderId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-fatal
      }
    }
    showToast(t(lang, 'অর্ডার স্ট্যাটাস আপডেট হয়েছে।', 'Order status updated.'));
  };

  const handleBecomeSeller = () => {
    if (!user) {
      openAuthPortal('seller');
      return;
    }
    setActiveView('seller');
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const pendingSellerOrdersCount = sellerOrders.filter(
    (o) => o.status === 'pending' && (user?.role === 'admin' || o.shopOwnerUid === user?.uid)
  ).length;

  return (
    <ErrorBoundary>
      <MapsProviderWrapper lang={lang}>
        <div className="min-h-screen flex flex-col bg-[#EFF0F5] text-[#0F172A] overflow-x-hidden">
          {mapsQuotaExceeded && (
            <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print">
              <span>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-amber-950 hover:text-amber-800"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}

          <Header
            lang={lang}
            onToggleLang={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
            search={search}
            onSearchChange={setSearch}
            categories={categories}
            category={category}
            onCategoryChange={setCategory}
            upazila={upazila}
            onUpazilaChange={setUpazila}
            cartCount={cartCount}
            onOpenCart={() => setCartOpen(true)}
            onNavigate={setActiveView}
            user={user}
            authLoading={authLoading}
            onSignIn={() => openAuthPortal('customer')}
            onSignOut={handleSignOut}
            onOpenAccount={() => setAccountOpen(true)}
            onBecomeSeller={handleBecomeSeller}
            onOpenInstallQR={() => openAuthPortal('install')}
            pendingSellerOrdersCount={pendingSellerOrdersCount}
          />

          <main className="flex-1">
            {(activeView === 'home' || activeView === 'categories') && (
              <StorefrontView
                lang={lang}
                categories={categories}
                products={products}
                shops={shops}
                selectedCategory={category}
                searchQuery={search}
                onSelectCategory={(cat) => {
                  setCategory(cat);
                  setActiveView('home');
                }}
                onClearFilters={() => {
                  setCategory('all');
                  setSearch('');
                }}
                onAddToCart={(p) => addToCart(p, 1)}
                onOpenProduct={(p) => setSelectedProduct(p)}
                onOpenShop={(s) => setSelectedShop(s)}
                onOpenAssistantProduct={openAssistantWithProduct}
                platformSettings={platformSettings}
                mode={activeView}
              />
            )}

            {activeView === 'track' && (
              <TrackOrderView
                lang={lang}
                orders={orders}
                onOpenMemo={(o) => setMemoOrder(o)}
                isSignedIn={!!user}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'seller' && (
              <SellerPanelView
                lang={lang}
                user={user}
                categories={categories}
                shops={shops}
                products={products}
                sellerOrders={sellerOrders}
                initialShopId={sellerPresetShopId}
                platformSettings={platformSettings}
                mySubscription={mySubscription}
                hasActiveSubscription={hasActiveSubscription}
                onSubmitSubscription={handleSubmitSubscription}
                onCreateShop={handleCreateShop}
                onUpdateShop={handleUpdateShop}
                onDeleteShop={handleDeleteShop}
                onSaveShopLocation={handleSaveShopLocation}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
                onUpdateSellerOrderStatus={handleUpdateSellerOrderStatus}
              />
            )}

            {activeView === 'admin' && (
              <AdminDashboardView
                lang={lang}
                user={user}
                users={allUsers}
                categories={categories}
                shops={shops}
                products={products}
                orders={orders}
                subscriptions={subscriptions}
                auditLogs={auditLogs}
                platformSettings={platformSettings}
                onSavePlatformSettings={handleSavePlatformSettings}
                onApproveSubscription={handleApproveSubscription}
                onUpdateSubscriptionStatus={handleUpdateSubscriptionStatus}
                onCreateShop={handleCreateShop}
                onUpdateShop={handleUpdateShop}
                onDeleteShop={handleDeleteShop}
                onUpdateShopStatus={handleUpdateShopStatus}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
                onCreateCategory={handleCreateCategory}
                onUpdateCategory={handleUpdateCategory}
                onDeleteCategory={handleDeleteCategory}
                onToggleUserRole={handleToggleUserRole}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onOpenMemo={(o) => setMemoOrder(o)}
                onJumpToAddProduct={(shopId) => {
                  setSellerPresetShopId(shopId);
                  setActiveView('seller');
                }}
                onSignIn={handleSignIn}
              />
            )}

            {activeView === 'help' && <HelpView lang={lang} />}
          </main>

          {/* Subtle Footer */}
          <footer className="hidden md:block bg-[#0F172A] text-slate-300 text-xs py-6 px-4 mt-8 no-print">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-bold text-white text-sm">Madaripur-E-Commerce</p>
                <p className="text-slate-400 mt-0.5">
                  মাদারীপুর অনলাইন মার্কেটপ্লেস · Sadar, Shibchar, Rajoir, Kalkini & Dasar
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => openAuthPortal('install')} className="hover:text-white font-semibold">
                  {t(lang, 'অ্যাপ ইনস্টল ও QR', 'Install App & QR')}
                </button>
                <button type="button" onClick={() => setActiveView('track')} className="hover:text-white">
                  {t(lang, 'অর্ডার ট্র্যাক', 'Track Order')}
                </button>
                <button type="button" onClick={handleBecomeSeller} className="hover:text-white">
                  {t(lang, 'সেলার হন', 'Become a Seller')}
                </button>
                <button type="button" onClick={() => setActiveView('help')} className="hover:text-white">
                  {t(lang, 'সাহায্য', 'Help')}
                </button>
              </div>
            </div>
          </footer>

          {/* Desktop Floating Assistant Button */}
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="hidden md:inline-flex items-center gap-2 fixed bottom-5 right-5 z-40 rounded-full bg-[#0F172A] hover:bg-[#F85606] text-white px-4 py-3 text-xs font-bold shadow-lg transition-colors no-print"
            aria-label="Open Shopping Assistant"
          >
            <Bot className="h-4 w-4" />
            <span>{t(lang, 'অ্যাসিস্ট্যান্ট', 'Assistant')}</span>
          </button>

          <BottomNav
            lang={lang}
            activeView={activeView}
            cartCount={cartCount}
            onNavigate={setActiveView}
            onOpenCart={() => setCartOpen(true)}
            onOpenAssistant={() => setAssistantOpen(true)}
            onOpenAccount={() => setAccountOpen(true)}
          />

          <OfflineIndicator lang={lang} />

          {/* Toast */}
          {toast && (
            <div className="fixed top-4 right-4 left-4 sm:left-auto z-[70] rounded-lg bg-[#0F172A] text-white px-4 py-2.5 text-xs font-bold shadow-xl no-print text-center sm:text-left">
              {toast}
            </div>
          )}

          {/* Modals & Drawers */}
          {selectedProduct && (
            <ProductDetailModal
              lang={lang}
              product={selectedProduct}
              shop={shops.find((s) => s.id === selectedProduct.shopId)}
              platformSettings={platformSettings}
              soldOrdersCount={soldCountByProduct[selectedProduct.id] || 0}
              onClose={() => setSelectedProduct(null)}
              onAddToCart={(p, q) => addToCart(p, q)}
              onBuyNow={(p, q) => {
                addToCart(p, q);
                setCheckoutOpen(true);
              }}
              onOpenShop={(s) => setSelectedShop(s)}
              onOpenAssistantProduct={openAssistantWithProduct}
            />
          )}

          {selectedShop && (
            <ShopViewModal
              lang={lang}
              shop={selectedShop}
              products={products}
              onClose={() => setSelectedShop(null)}
              onAddToCart={(p) => addToCart(p, 1)}
            />
          )}

          {cartOpen && (
            <CartDrawer
              lang={lang}
              items={cart}
              upazila={upazila}
              onClose={() => setCartOpen(false)}
              onUpdateQty={(id, qty) => {
                if (qty <= 0) {
                  setCart((prev) => prev.filter((i) => i.productId !== id));
                } else {
                  setCart((prev) =>
                    prev.map((i) =>
                      i.productId === id ? { ...i, quantity: Math.min(i.stock || 99, qty) } : i
                    )
                  );
                }
              }}
              onRemove={(id) => setCart((prev) => prev.filter((i) => i.productId !== id))}
              onCheckout={() => {
                setCartOpen(false);
                setCheckoutOpen(true);
              }}
            />
          )}

          {checkoutOpen && (
            <CheckoutModal
              lang={lang}
              items={cart}
              shops={shops}
              platformSettings={platformSettings}
              defaultUpazila={upazila}
              user={user}
              authLoading={authLoading}
              onSignIn={handleSignIn}
              onClose={() => setCheckoutOpen(false)}
              onPlaceOrder={handlePlaceOrder}
              onOrderComplete={(order) => {
                setCheckoutOpen(false);
                setMemoOrder(order);
              }}
            />
          )}

          {memoOrder && (
            <CashMemoModal
              lang={lang}
              order={memoOrder}
              onClose={() => setMemoOrder(null)}
            />
          )}

          {assistantOpen && (
            <AssistantDrawer
              lang={lang}
              products={products}
              shops={shops}
              platformSettings={platformSettings}
              soldCountByProduct={soldCountByProduct}
              focusedProduct={assistantProduct}
              onClearFocusedProduct={() => setAssistantProduct(null)}
              onOpenShop={(s) => setSelectedShop(s)}
              onClose={() => {
                setAssistantOpen(false);
                setAssistantProduct(null);
              }}
            />
          )}

          {accountOpen && (
            <AccountModal
              lang={lang}
              user={user}
              authLoading={authLoading}
              onClose={() => setAccountOpen(false)}
              onSignIn={() => {
                setAccountOpen(false);
                openAuthPortal('customer');
              }}
              onSignOut={handleSignOut}
              onNavigate={setActiveView}
              onBecomeSeller={handleBecomeSeller}
              onOpenInstallQR={() => {
                setAccountOpen(false);
                openAuthPortal('install');
              }}
            />
          )}

          {authPortalOpen && (
            <AuthPortalModal
              lang={lang}
              initialTab={authPortalTab}
              fromQrInstall={fromQrInstall}
              user={user}
              authLoading={authLoading}
              authError={authError}
              onClearAuthError={() => setAuthError(null)}
              platformSettings={platformSettings}
              mySubscription={mySubscription}
              hasActiveSubscription={hasActiveSubscription}
              onClose={() => {
                setAuthPortalOpen(false);
                setFromQrInstall(false);
                setAuthError(null);
              }}
              onSignIn={handleSignIn}
              onEmailSignIn={handleEmailSignIn}
              onEmailRegister={handleEmailRegister}
              onPasswordReset={handlePasswordReset}
              onSignOut={handleSignOut}
              onNavigate={setActiveView}
              onSubmitSubscription={handleSubmitSubscription}
            />
          )}
        </div>
      </MapsProviderWrapper>
    </ErrorBoundary>
  );
}
