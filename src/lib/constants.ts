import {
  CategoryInfo,
  OrderStatus,
  PlatformSettings,
  Product,
  SellerTier,
  Shop,
  SubscriptionPlanId,
  SubscriptionPlanInfo,
  UpazilaId,
  UpazilaInfo,
} from './types';

// Bootstrapped sole Super Admin email (change here and in firestore.rules to transfer ownership)
export const SUPER_ADMIN_EMAIL = 'zayembhuiya74@gmail.com';

// Madaripur district region center (used only as default viewport when a shop has not pinned its GPS yet)
export const MADARIPUR_REGION_CENTER = {
  lat: 23.1641,
  lng: 90.1897,
};

export const UPAZILAS: UpazilaInfo[] = [
  { id: 'sadar', nameBn: 'মাদারীপুর সদর', nameEn: 'Madaripur Sadar', fee: 40, etaBn: '১–২ ঘন্টা / একই দিন', etaEn: 'Same day delivery' },
  { id: 'shibchar', nameBn: 'শিবচর', nameEn: 'Shibchar', fee: 60, etaBn: '১ দিন', etaEn: 'Next day delivery' },
  { id: 'rajoir', nameBn: 'রাজৈর', nameEn: 'Rajoir', fee: 60, etaBn: '১ দিন', etaEn: 'Next day delivery' },
  { id: 'kalkini', nameBn: 'কালকিনি', nameEn: 'Kalkini', fee: 60, etaBn: '১–২ দিন', etaEn: '1–2 days delivery' },
  { id: 'dasar', nameBn: 'ডাসার', nameEn: 'Dasar', fee: 70, etaBn: '১–২ দিন', etaEn: '1–2 days delivery' },
];

export const UPAZILA_MAP: Record<UpazilaId, UpazilaInfo> = UPAZILAS.reduce((acc, u) => {
  acc[u.id] = u;
  return acc;
}, {} as Record<UpazilaId, UpazilaInfo>);

export const IMG_HERO = '/src/assets/images/hero_madaripur_market_1798142986935.jpg';
export const IMG_SAREE = '/src/assets/images/product_jamdani_saree_1798142987914.jpg';
export const IMG_GUR = '/src/assets/images/product_khejur_gur_1798142989806.jpg';
export const IMG_EARBUDS = '/src/assets/images/product_wireless_earbuds_1798142988515.jpg';
export const IMG_JUTE = '/src/assets/images/product_jute_craft_1798142988510.jpg';
export const IMG_SKINCARE = '/src/assets/images/product_herbal_skincare_1798142989758.jpg';

export const DEMO_IMAGE_PRESETS = [
  { labelBn: 'জামদানি শাড়ি', labelEn: 'Jamdani Saree', url: IMG_SAREE },
  { labelBn: 'খেজুর গুড় ও মধু', labelEn: 'Khejur Gur & Honey', url: IMG_GUR },
  { labelBn: 'ইয়ারবাডস ও ওয়াচ', labelEn: 'Earbuds & Watch', url: IMG_EARBUDS },
  { labelBn: 'পাটের ঝুড়ি ও ক্রাফট', labelEn: 'Jute Basket & Craft', url: IMG_JUTE },
  { labelBn: 'হারবাল স্কিনকেয়ার', labelEn: 'Herbal Skincare', url: IMG_SKINCARE },
];

export const CATEGORIES: CategoryInfo[] = [
  { id: 'fashion', nameBn: 'ফ্যাশন ও শাড়ি', nameEn: 'Fashion & Sarees', imageUrl: IMG_SAREE, sortOrder: 1, status: 'approved', isDefault: true },
  { id: 'grocery', nameBn: 'খাঁটি খাবার ও গুড়', nameEn: 'Fresh Food & Gur', imageUrl: IMG_GUR, sortOrder: 2, status: 'approved', isDefault: true },
  { id: 'electronics', nameBn: 'ইলেকট্রনিক্স', nameEn: 'Electronics', imageUrl: IMG_EARBUDS, sortOrder: 3, status: 'approved', isDefault: true },
  { id: 'home', nameBn: 'হোম ও পাটশিল্প', nameEn: 'Home & Jute Craft', imageUrl: IMG_JUTE, sortOrder: 4, status: 'approved', isDefault: true },
  { id: 'beauty', nameBn: 'স্কিনকেয়ার ও বিউটি', nameEn: 'Beauty & Care', imageUrl: IMG_SKINCARE, sortOrder: 5, status: 'approved', isDefault: true },
  { id: 'gifts', nameBn: 'উপহার ও লাইফস্টাইল', nameEn: 'Gifts & Lifestyle', imageUrl: IMG_HERO, sortOrder: 6, status: 'approved', isDefault: true },
];

export const ORDER_STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
];

export const PAYMENT_NUMBERS = {
  bkash: '01700-000000 (Personal / Send Money)',
  nagad: '01800-000000 (Personal / Send Money)',
  rocket: '01900-000000-1 (Personal / Send Money)',
};

export const SUBSCRIPTION_PLANS: SubscriptionPlanInfo[] = [
  {
    id: 'monthly',
    nameBn: 'মাসিক প্ল্যান',
    nameEn: 'Monthly Plan',
    durationBn: '১ মাস (৩০ দিন)',
    durationEn: '1 Month (30 days)',
    durationDays: 30,
    price: 299,
    featuresBn: ['আনলিমিটেড পণ্য আপলোড', 'অর্ডার ও GPS ডেলিভারি ম্যাপ'],
    featuresEn: ['Unlimited product listings', 'Orders & GPS delivery map'],
  },
  {
    id: 'half_yearly',
    nameBn: '৬ মাস প্ল্যান',
    nameEn: '6 Months Plan',
    durationBn: '৬ মাস (১৮০ দিন)',
    durationEn: '6 Months (180 days)',
    durationDays: 180,
    price: 1499,
    badgeBn: 'জনপ্রিয়',
    badgeEn: 'Popular',
    featuresBn: ['মাসিক থেকে ৳295 সাশ্রয়', 'ফ্ল্যাশ সেলে অগ্রাধিকার'],
    featuresEn: ['Save ৳295 vs monthly', 'Flash Sale priority'],
  },
  {
    id: 'yearly',
    nameBn: '১ বছর প্ল্যান',
    nameEn: 'Yearly Plan',
    durationBn: '১ বছর (৩৬৫ দিন)',
    durationEn: '1 Year (365 days)',
    durationDays: 365,
    price: 2499,
    badgeBn: 'সেরা ভ্যালু',
    badgeEn: 'Best Value',
    featuresBn: ['মাসিক থেকে ৳1,089 সাশ্রয়', 'ভেরিফায়েড সেলার ব্যাজ'],
    featuresEn: ['Save ৳1,089 vs monthly', 'Verified seller badge'],
  },
];

export const DEFAULT_SELLER_TIERS: SellerTier[] = [
  {
    id: 'tier-1',
    nameBn: 'প্রিমিয়াম সেলার',
    nameEn: 'Premium Seller',
    color: '#F59E0B',
    allowSlideshow: true,
  },
  {
    id: 'tier-2',
    nameBn: 'ভেরিফায়েড সেলার',
    nameEn: 'Verified Seller',
    color: '#2563EB',
    allowSlideshow: true,
  },
  {
    id: 'tier-3',
    nameBn: 'স্ট্যান্ডার্ড সেলার',
    nameEn: 'Standard Seller',
    color: '#10B981',
    allowSlideshow: true,
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  bkashNumber: PAYMENT_NUMBERS.bkash,
  nagadNumber: PAYMENT_NUMBERS.nagad,
  rocketNumber: PAYMENT_NUMBERS.rocket,
  whatsappNumber: '01700-000000',
  appUrl: '',
  monthlyPrice: 299,
  monthlyDays: 30,
  halfYearlyPrice: 1499,
  halfYearlyDays: 180,
  yearlyPrice: 2499,
  yearlyDays: 365,
  businessName: 'Madaripur-E-Commerce',
  ownerName: 'Super Admin',
  supportPhone: '01700-000000',
  slideshowOpenToAll: true,
  sellerTiers: DEFAULT_SELLER_TIERS,
  customFaqs: [],
};

export function getProductImages(product: Pick<Product, 'imageUrl' | 'imageUrls'>): string[] {
  const list: string[] = [];
  if (Array.isArray(product.imageUrls)) {
    for (const url of product.imageUrls) {
      if (typeof url === 'string' && url.trim() && !list.includes(url.trim())) {
        list.push(url.trim());
      }
    }
  }
  if (typeof product.imageUrl === 'string' && product.imageUrl.trim() && !list.includes(product.imageUrl.trim())) {
    list.unshift(product.imageUrl.trim());
  }
  return list.slice(0, 3);
}

export function getShopTier(shop: Shop | null | undefined, settings: PlatformSettings): SellerTier | null {
  if (!shop?.tierId) return null;
  const tiers = settings.sellerTiers && settings.sellerTiers.length > 0 ? settings.sellerTiers : DEFAULT_SELLER_TIERS;
  return tiers.find((t) => t.id === shop.tierId) || null;
}

export function canShopUseSlideshow(
  shop: Shop | null | undefined,
  settings: PlatformSettings,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  if (settings.slideshowOpenToAll !== false) return true;
  const tier = getShopTier(shop, settings);
  return Boolean(tier?.allowSlideshow);
}

export function buildSubscriptionPlans(settings: PlatformSettings): SubscriptionPlanInfo[] {
  const mDays = Math.max(1, Number(settings.monthlyDays) || 30);
  const hDays = Math.max(1, Number(settings.halfYearlyDays) || 180);
  const yDays = Math.max(1, Number(settings.yearlyDays) || 365);
  return [
    {
      id: 'monthly',
      nameBn: 'মাসিক প্ল্যান',
      nameEn: 'Monthly Plan',
      durationBn: `${mDays} দিন`,
      durationEn: `${mDays} days`,
      durationDays: mDays,
      price: Math.max(0, Number(settings.monthlyPrice ?? 299)),
      featuresBn: ['আনলিমিটেড পণ্য আপলোড', 'অর্ডার, WhatsApp ও GPS ম্যাপ'],
      featuresEn: ['Unlimited product listings', 'Orders, WhatsApp & GPS map'],
    },
    {
      id: 'half_yearly',
      nameBn: '৬ মাস প্ল্যান',
      nameEn: '6 Months Plan',
      durationBn: `${hDays} দিন`,
      durationEn: `${hDays} days`,
      durationDays: hDays,
      price: Math.max(0, Number(settings.halfYearlyPrice ?? 1499)),
      badgeBn: 'জনপ্রিয়',
      badgeEn: 'Popular',
      featuresBn: ['ফ্ল্যাশ সেলে অগ্রাধিকার', 'WhatsApp অর্ডার অ্যালার্ট'],
      featuresEn: ['Flash Sale priority', 'WhatsApp order alerts'],
    },
    {
      id: 'yearly',
      nameBn: '১ বছর প্ল্যান',
      nameEn: 'Yearly Plan',
      durationBn: `${yDays} দিন`,
      durationEn: `${yDays} days`,
      durationDays: yDays,
      price: Math.max(0, Number(settings.yearlyPrice ?? 2499)),
      badgeBn: 'সেরা ভ্যালু',
      badgeEn: 'Best Value',
      featuresBn: ['ভেরিফায়েড সেলার ব্যাজ', 'প্রায়োরিটি সাপোর্ট'],
      featuresEn: ['Verified seller badge', 'Priority support'],
    },
  ];
}

export const SUBSCRIPTION_PLAN_MAP: Record<SubscriptionPlanId, SubscriptionPlanInfo> = {
  ...SUBSCRIPTION_PLANS.reduce((acc, p) => {
    acc[p.id] = p;
    return acc;
  }, {} as Record<SubscriptionPlanId, SubscriptionPlanInfo>),
  custom: {
    id: 'custom',
    nameBn: 'কাস্টম প্ল্যান',
    nameEn: 'Custom Plan',
    durationBn: 'কাস্টম মেয়াদ',
    durationEn: 'Custom duration',
    durationDays: 30,
    price: 0,
    featuresBn: ['অ্যাডমিন নির্ধারিত মেয়াদ ও ফি'],
    featuresEn: ['Admin-configured duration & fee'],
  },
};

// Curated starter shops — intentionally WITHOUT fake street lat/lng coordinates.
// Sellers or Admin can pin the real shop coordinates via Google Maps inside Seller Panel.
export const DEFAULT_SHOPS: Shop[] = [
  {
    id: 'shop-padma-loom',
    ownerUid: 'seed-admin',
    name: 'Padma Loom & Saree',
    nameBn: 'পদ্মা লুম অ্যান্ড শাড়ি হাউস',
    slug: 'padma-loom-saree',
    description: 'হাতে বোনা জামদানি, সুতি ও উৎসবের শাড়ির বিশ্বস্ত প্রতিষ্ঠান।',
    upazila: 'sadar',
    address: 'Puran Bazar, Madaripur Sadar',
    phone: '01711-000101',
    logoUrl: IMG_SAREE,
    coverUrl: IMG_HERO,
    status: 'approved',
    lat: null,
    lng: null,
    rating: 4.8,
    isDefault: true,
  },
  {
    id: 'shop-arial-organic',
    ownerUid: 'seed-admin',
    name: 'Arial Organic Foods',
    nameBn: 'আড়িয়াল খাঁ অর্গানিক ফুডস',
    slug: 'arial-organic-foods',
    description: 'মাদারীপুরের খাঁটি খেজুর গুড়, সরিষার ফুলের মধু ও ঘরোয়া মসলা।',
    upazila: 'shibchar',
    address: 'Shibchar Bazar, Madaripur',
    phone: '01711-000102',
    logoUrl: IMG_GUR,
    coverUrl: IMG_GUR,
    status: 'approved',
    lat: null,
    lng: null,
    rating: 4.9,
    isDefault: true,
  },
  {
    id: 'shop-madaripur-tech',
    ownerUid: 'seed-admin',
    name: 'Madaripur Tech Hub',
    nameBn: 'মাদারীপুর টেক হাব',
    slug: 'madaripur-tech-hub',
    description: 'অরিজিনাল ইয়ারবাডস, স্মার্টওয়াচ, চার্জার ও মোবাইল অ্যাক্সেসরিজ।',
    upazila: 'sadar',
    address: 'Town Hall Road, Madaripur Sadar',
    phone: '01711-000103',
    logoUrl: IMG_EARBUDS,
    coverUrl: IMG_EARBUDS,
    status: 'approved',
    lat: null,
    lng: null,
    rating: 4.7,
    isDefault: true,
  },
  {
    id: 'shop-kalkini-crafts',
    ownerUid: 'seed-admin',
    name: 'Kalkini Jute & Heritage',
    nameBn: 'কালকিনি জুট ও হেরিটেজ',
    slug: 'kalkini-jute-heritage',
    description: 'পরিবেশবান্ধব পাটের ঝুড়ি, সিরামিক ও হস্তশিল্পের সংগ্রহ।',
    upazila: 'kalkini',
    address: 'Kalkini Bazar, Madaripur',
    phone: '01711-000104',
    logoUrl: IMG_JUTE,
    coverUrl: IMG_JUTE,
    status: 'approved',
    lat: null,
    lng: null,
    rating: 4.6,
    isDefault: true,
  },
];

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'prod-jamdani-crimson',
    shopId: 'shop-padma-loom',
    shopName: 'পদ্মা লুম অ্যান্ড শাড়ি হাউস',
    ownerUid: 'seed-admin',
    name: 'Handwoven Crimson Cotton Jamdani Saree',
    nameBn: 'হাতে বোনা লাল-ক্রিম জামদানি শাড়ি',
    category: 'fashion',
    description: 'প্রিমিয়াম সুতি ও সোনালি জরি পাড়ের আরামদায়ক ১২ হাত জামদানি শাড়ি। উৎসব ও উপহারের জন্য সেরা।',
    price: 2850,
    originalPrice: 3600,
    stock: 14,
    isFlashSale: true,
    imageUrl: IMG_SAREE,
    status: 'approved',
    rating: 4.9,
    soldCount: 64,
    isDefault: true,
  },
  {
    id: 'prod-khejur-gur-combo',
    shopId: 'shop-arial-organic',
    shopName: 'আড়িয়াল খাঁ অর্গানিক ফুডস',
    ownerUid: 'seed-admin',
    name: 'Pure Madaripur Khejur Gur & Mustard Honey Combo',
    nameBn: 'খাঁটি খেজুরের পাটালি গুড় ও মধু কম্বো (১ কেজি)',
    category: 'grocery',
    description: 'মাদারীপুরের ঐতিহ্যবাহী ভেজালমুক্ত খেজুরের পাটালি গুড় (৫০০ গ্রাম) এবং খাঁটি সরিষা ফুলের মধু (৫০০ গ্রাম)।',
    price: 780,
    originalPrice: 950,
    stock: 32,
    isFlashSale: true,
    imageUrl: IMG_GUR,
    status: 'approved',
    rating: 4.9,
    soldCount: 148,
    isDefault: true,
  },
  {
    id: 'prod-tws-earbuds',
    shopId: 'shop-madaripur-tech',
    shopName: 'মাদারীপুর টেক হাব',
    ownerUid: 'seed-admin',
    name: 'ANC Wireless Earbuds Pro + Charging Case',
    nameBn: 'অ্যাক্টিভ নয়েজ ক্যান্সেলিং ওয়্যারলেস ইয়ারবাডস',
    category: 'electronics',
    description: '২৪ ঘন্টা ব্যাটারি ব্যাকআপ, ক্রিস্টাল ক্লিয়ার কল কোয়ালিটি এবং ফাস্ট টাইপ-সি চার্জিং।',
    price: 1290,
    originalPrice: 1850,
    stock: 19,
    isFlashSale: true,
    imageUrl: IMG_EARBUDS,
    status: 'approved',
    rating: 4.7,
    soldCount: 92,
    isDefault: true,
  },
  {
    id: 'prod-jute-basket',
    shopId: 'shop-kalkini-crafts',
    shopName: 'কালকিনি জুট ও হেরিটেজ',
    ownerUid: 'seed-admin',
    name: 'Braided Natural Jute Storage Basket',
    nameBn: 'হাতে তৈরি প্রাকৃতিক পাটের স্টোরেজ ঝুড়ি',
    category: 'home',
    description: 'মজবুত লেদার হ্যান্ডেল সহ টেকসই পাটের ঝুড়ি। কাপড়, বই বা ঘরের ডেকোরেশনে দারুণ মানায়।',
    price: 690,
    originalPrice: 890,
    stock: 22,
    isFlashSale: false,
    imageUrl: IMG_JUTE,
    status: 'approved',
    rating: 4.8,
    soldCount: 41,
    isDefault: true,
  },
  {
    id: 'prod-herbal-care-set',
    shopId: 'shop-arial-organic',
    shopName: 'আড়িয়াল খাঁ অর্গানিক ফুডস',
    ownerUid: 'seed-admin',
    name: 'Herbal Hair Oil, Face Cream & Neem Soap Set',
    nameBn: 'হারবাল হেয়ার অয়েল, ক্রিম ও নিম সাবান সেট',
    category: 'beauty',
    description: 'প্রাকৃতিক ভেষজ উপাদানে তৈরি চুল ও ত্বকের সম্পূর্ণ যত্নের ৩-পিস কম্বো প্যাক।',
    price: 920,
    originalPrice: 1200,
    stock: 26,
    isFlashSale: true,
    imageUrl: IMG_SKINCARE,
    status: 'approved',
    rating: 4.8,
    soldCount: 57,
    isDefault: true,
  },
  {
    id: 'prod-gift-hamper',
    shopId: 'shop-padma-loom',
    shopName: 'পদ্মা লুম অ্যান্ড শাড়ি হাউস',
    ownerUid: 'seed-admin',
    name: 'Madaripur Festival Gift Box',
    nameBn: 'মাদারীপুর উৎসব স্পেশাল গিফট বক্স',
    category: 'gifts',
    description: 'শাড়ি, খাঁটি মধু ও হস্তশিল্প দিয়ে সাজানো প্রিয়জনের জন্য বিশেষ উপহার বক্স।',
    price: 3450,
    originalPrice: 4200,
    stock: 8,
    isFlashSale: false,
    imageUrl: IMG_HERO,
    status: 'approved',
    rating: 4.9,
    soldCount: 23,
    isDefault: true,
  },
];

export const HERO_SLIDES = [
  {
    id: 'slide-1',
    titleBn: 'মাদারীপুরের সেরা সেলার, এখন এক ঠিকানায়',
    titleEn: 'Madaripur’s Finest Local Sellers, All in One Place',
    subtitleBn: 'সদর ৳40, শিবচর/রাজৈর/কালকিনি ৳60 ও ডাসার ৳70 দ্রুত হোম ডেলিভারি।',
    subtitleEn: 'Fast doorstep delivery across all 5 Upazilas starting at ৳40.',
    ctaBn: 'এখনই কিনুন',
    ctaEn: 'Shop Now',
    targetCategory: 'all',
    imageUrl: IMG_HERO,
  },
  {
    id: 'slide-2',
    titleBn: 'খাঁটি খেজুর গুড় ও সরিষার ফুলের মধু',
    titleEn: 'Pure Madaripur Date Jaggery & Natural Honey',
    subtitleBn: 'সরাসরি আড়িয়াল খাঁ পাড়ের বিশ্বস্ত খামারিদের কাছ থেকে আপনার ঘরে।',
    subtitleEn: 'Sourced directly from trusted local producers in Shibchar & Sadar.',
    ctaBn: 'খাবার দেখুন',
    ctaEn: 'Browse Foods',
    targetCategory: 'grocery',
    imageUrl: IMG_GUR,
  },
  {
    id: 'slide-3',
    titleBn: 'উৎসবের জামদানি শাড়ি ও হস্তশিল্প',
    titleEn: 'Festive Jamdani Sarees & Heritage Jute Crafts',
    subtitleBn: 'ক্যাশ অন ডেলিভারি, বিকাশ, নগদ ও রকেট পেমেন্টে নিশ্চিন্তে শপিং করুন।',
    subtitleEn: 'Shop confidently with COD, bKash, Nagad, and Rocket payments.',
    ctaBn: 'ফ্যাশন দেখুন',
    ctaEn: 'Explore Fashion',
    targetCategory: 'fashion',
    imageUrl: IMG_SAREE,
  },
];
