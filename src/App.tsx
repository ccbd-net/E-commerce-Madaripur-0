import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Bot } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AssistantDrawer } from './components/AssistantDrawer';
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
import { DEFAULT_PRODUCTS, DEFAULT_SHOPS, SUPER_ADMIN_EMAIL } from './lib/constants';
import {
  db,
  OperationType,
  safeSignOut,
  signInWithGoogle,
  subscribeToAuth,
  testConnection,
} from './lib/firebase';
import { t } from './lib/i18n';
import {
  ActiveView,
  AuditLog,
  CartItem,
  EntityStatus,
  Language,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  SellerOrder,
  Shop,
  UpazilaId,
  UserProfile,
} from './lib/types';

function mergeById<T extends { id: string }>(defaults: T[], remote: T[]): T[] {
  const byId: Record<string, T> = {};
  for (const item of defaults) byId[item.id] = item;
  for (const item of remote) byId[item.id] = item;
  return Object.values(byId);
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
  const [toast, setToast] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [remoteShops, setRemoteShops] = useState<Shop[]>([]);
  const [remoteProducts, setRemoteProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrder[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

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
  const [accountOpen, setAccountOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [memoOrder, setMemoOrder] = useState<Order | null>(null);
  const [sellerPresetShopId, setSellerPresetShopId] = useState<string>('');

  const shops = mergeById(DEFAULT_SHOPS, remoteShops);
  const products = mergeById(DEFAULT_PRODUCTS, remoteProducts);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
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

  // Test Firestore connection on mount + load public catalog
  useEffect(() => {
    testConnection();
    const loadCatalog = async () => {
      try {
        const [sSnap, pSnap] = await Promise.all([
          getDocs(query(collection(db, 'shops'), limit(60))),
          getDocs(query(collection(db, 'products'), limit(100))),
        ]);
        setRemoteShops(sSnap.docs.map((d) => ({ ...(d.data() as Shop), id: d.id })));
        setRemoteProducts(pSnap.docs.map((d) => ({ ...(d.data() as Product), id: d.id })));
      } catch (err) {
        console.warn('Public catalog read fallback to curated defaults:', err);
      }
    };
    loadCatalog();
  }, []);

  // Auth listener with strict Super Admin email check
  useEffect(() => {
    const unsub = subscribeToAuth(async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setOrders([]);
        setSellerOrders([]);
        setAllUsers([]);
        setAuditLogs([]);
        setAuthReady(true);
        return;
      }

      const isRootAdmin =
        fbUser.emailVerified && fbUser.email === SUPER_ADMIN_EMAIL;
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
          setUser({ ...data, uid: fbUser.uid, role: safeRole });
        } else {
          const profile: UserProfile = {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
            photoURL: fbUser.photoURL || '',
            role: isRootAdmin ? 'admin' : 'customer',
          };
          try {
            await setDoc(userRef, {
              ...profile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (writeErr) {
            console.warn('User profile create skipped:', writeErr);
          }
          setUser(profile);
        }
      } catch (err) {
        console.warn('Auth profile sync warning:', err);
        setUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || 'User',
          photoURL: fbUser.photoURL || '',
          role: isRootAdmin ? 'admin' : 'customer',
        });
      } finally {
        setAuthReady(true);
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
            const list = snap.docs.map((d) => ({ ...(d.data() as SellerOrder), id: d.id }));
            setSellerOrders(list.sort((a, b) => (b.id > a.id ? 1 : -1)));
          },
          (err) => console.warn('Seller orders listener warning:', err.message)
        )
      );
    }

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
    try {
      await signInWithGoogle();
      showToast(t(lang, 'সফলভাবে লগইন হয়েছে!', 'Signed in successfully!'));
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      console.error('Google sign-in error:', err);
      if (code === 'auth/unauthorized-domain') {
        showToast(
          t(
            lang,
            'এই ডোমেইনটি Firebase Authorized Domains-এ যুক্ত করা হয়নি।',
            'This domain is not in Firebase Authorized Domains yet.'
          )
        );
      } else if (code === 'auth/popup-blocked') {
        showToast(
          t(
            lang,
            'ব্রাউজার পপ-আপ ব্লক করেছে। পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।',
            'Popup was blocked by browser. Please allow popups and retry.'
          )
        );
      } else if (code === 'auth/operation-not-allowed') {
        showToast(
          t(
            lang,
            'Firebase Console-এ Google Sign-In চালু করুন।',
            'Enable Google Sign-In in Firebase Console.'
          )
        );
      } else if (code === 'auth/popup-closed-by-user') {
        showToast(t(lang, 'লগইন বাতিল করা হয়েছে।', 'Sign-in popup was closed.'));
      } else {
        showToast(
          t(
            lang,
            `লগইন হয়নি (${code || 'error'})। আবার চেষ্টা করুন।`,
            `Sign-in failed (${code || 'error'}). Please retry.`
          )
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await safeSignOut(() => {
      setUser(null);
      setOrders([]);
      setSellerOrders([]);
      setAllUsers([]);
      setAuditLogs([]);
      if (activeView === 'admin' || activeView === 'seller') {
        setActiveView('home');
      }
    });
    showToast(t(lang, 'সফলভাবে লগআউট হয়েছে।', 'Logged out cleanly.'));
  };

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
    description: string;
    status?: EntityStatus;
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
      status,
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
    showToast(t(lang, 'দোকান তৈরি হয়েছে!', 'Shop created!'));
    return shopObj;
  };

  const handleUpdateShopStatus = async (shop: Shop, status: EntityStatus) => {
    // setDoc upsert fallback so default/curated shops can be approved/suspended safely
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
    showToast(t(lang, `দোকান স্ট্যাটাস আপডেট হয়েছে: ${status}`, `Shop status updated: ${status}`));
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
  }) => {
    if (!user) throw new Error('Sign in required');
    const chosenShop = shops.find((s) => s.id === data.shopId);
    if (!chosenShop) throw new Error('Chosen shop not found');
    const id = makeId('prod');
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
      imageUrl: data.imageUrl,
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

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch {
      // ignore if curated default
    }
    setRemoteProducts((prev) => prev.filter((p) => p.id !== productId));
    showToast(t(lang, 'পণ্য মুছে ফেলা হয়েছে।', 'Product removed.'));
  };

  const handleToggleUserRole = async (target: UserProfile, nextRole: 'customer' | 'seller') => {
    if (target.email === SUPER_ADMIN_EMAIL) return;
    await updateDoc(doc(db, 'users', target.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    await writeAudit('TOGGLE_ROLE', 'user', target.uid, `${target.email} -> ${nextRole}`);
    showToast(`${target.displayName} is now ${nextRole}`);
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
      setAccountOpen(true);
      showToast(t(lang, 'দোকান খুলতে আগে Google দিয়ে লগইন করুন।', 'Sign in with Google to open a shop.'));
      return;
    }
    setActiveView('seller');
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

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
            category={category}
            onCategoryChange={setCategory}
            upazila={upazila}
            onUpazilaChange={setUpazila}
            cartCount={cartCount}
            onOpenCart={() => setCartOpen(true)}
            onNavigate={setActiveView}
            user={user}
            authLoading={authLoading}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenAccount={() => setAccountOpen(true)}
            onBecomeSeller={handleBecomeSeller}
          />

          <main className="flex-1">
            {(activeView === 'home' || activeView === 'categories') && (
              <StorefrontView
                lang={lang}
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
                shops={shops}
                products={products}
                sellerOrders={sellerOrders}
                initialShopId={sellerPresetShopId}
                onCreateShop={handleCreateShop}
                onSaveShopLocation={handleSaveShopLocation}
                onAddProduct={handleAddProduct}
                onDeleteProduct={handleDeleteProduct}
                onUpdateSellerOrderStatus={handleUpdateSellerOrderStatus}
              />
            )}

            {activeView === 'admin' && (
              <AdminDashboardView
                lang={lang}
                user={user}
                users={allUsers}
                shops={shops}
                products={products}
                orders={orders}
                auditLogs={auditLogs}
                onCreateShop={handleCreateShop}
                onUpdateShopStatus={handleUpdateShopStatus}
                onToggleUserRole={handleToggleUserRole}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onOpenMemo={(o) => setMemoOrder(o)}
                onJumpToAddProduct={(shopId) => {
                  setSellerPresetShopId(shopId);
                  setActiveView('seller');
                }}
              />
            )}

            {activeView === 'help' && <HelpView lang={lang} />}
          </main>

          {/* Subtle Footer */}
          <footer className="hidden md:block bg-[#0F172A] text-slate-300 text-xs py-6 px-4 mt-8 no-print">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-bold text-white text-sm">E-commerce Madaripur</p>
                <p className="text-slate-400 mt-0.5">
                  মাদারীপুরের অনলাইন মার্কেটপ্লেস · Sadar, Shibchar, Rajoir, Kalkini & Dasar
                </p>
              </div>
              <div className="flex items-center gap-4">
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
            <div className="fixed top-28 right-4 z-50 rounded-lg bg-[#0F172A] text-white px-4 py-2.5 text-xs font-bold shadow-xl no-print">
              {toast}
            </div>
          )}

          {/* Modals & Drawers */}
          {selectedProduct && (
            <ProductDetailModal
              lang={lang}
              product={selectedProduct}
              shop={shops.find((s) => s.id === selectedProduct.shopId)}
              onClose={() => setSelectedProduct(null)}
              onAddToCart={(p, q) => addToCart(p, q)}
              onBuyNow={(p, q) => {
                addToCart(p, q);
                setCheckoutOpen(true);
              }}
              onOpenShop={(s) => setSelectedShop(s)}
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
              onClose={() => setAssistantOpen(false)}
            />
          )}

          {accountOpen && (
            <AccountModal
              lang={lang}
              user={user}
              authLoading={authLoading}
              onClose={() => setAccountOpen(false)}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onNavigate={setActiveView}
              onBecomeSeller={handleBecomeSeller}
            />
          )}
        </div>
      </MapsProviderWrapper>
    </ErrorBoundary>
  );
}
