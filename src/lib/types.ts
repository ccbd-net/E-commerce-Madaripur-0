export type Language = 'bn' | 'en';

export type UpazilaId = 'sadar' | 'shibchar' | 'rajoir' | 'kalkini' | 'dasar';

export type UserRole = 'customer' | 'seller' | 'admin';

export type EntityStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket';

export type ActiveView =
  | 'home'
  | 'categories'
  | 'track'
  | 'seller'
  | 'admin'
  | 'help';

export interface UpazilaInfo {
  id: UpazilaId;
  nameBn: string;
  nameEn: string;
  fee: number;
  etaBn: string;
  etaEn: string;
}

export interface CategoryInfo {
  id: string;
  nameBn: string;
  nameEn: string;
  imageUrl?: string;
  sortOrder?: number;
  status?: EntityStatus;
  isDefault?: boolean;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  phone?: string;
  upazila?: UpazilaId;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Shop {
  id: string;
  ownerUid: string;
  name: string;
  nameBn?: string;
  slug?: string;
  description?: string;
  upazila: UpazilaId;
  address?: string;
  phone?: string;
  whatsapp?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  logoUrl?: string;
  coverUrl?: string;
  status: EntityStatus;
  lat?: number | null;
  lng?: number | null;
  rating?: number;
  tierId?: string;
  isDefault?: boolean;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface Product {
  id: string;
  shopId: string;
  shopName: string;
  ownerUid: string;
  name: string;
  nameBn?: string;
  category: string;
  description?: string;
  price: number;
  originalPrice?: number;
  stock: number;
  isFlashSale?: boolean;
  imageUrl?: string;
  imageUrls?: string[];
  status: EntityStatus;
  rating?: number;
  soldCount?: number;
  isDefault?: boolean;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface CartItem {
  productId: string;
  shopId: string;
  shopName: string;
  ownerUid: string;
  name: string;
  nameBn?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  stock: number;
  imageUrl?: string;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  nameBn?: string;
  price: number;
  quantity: number;
  shopId: string;
  shopName: string;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerLat?: number | null;
  customerLng?: number | null;
  upazila: UpazilaId;
  paymentMethod: PaymentMethod;
  trxId?: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  shopIds: string[];
  items: OrderItemSnapshot[];
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface SellerOrder {
  id: string;
  orderId: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  shopOwnerUid: string;
  customerUid: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerLat?: number | null;
  customerLng?: number | null;
  upazila: UpazilaId;
  paymentMethod: PaymentMethod;
  trxId?: string;
  subtotal: number;
  status: OrderStatus;
  items: OrderItemSnapshot[];
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  detail?: string;
  createdAt?: string | unknown;
}

export type SubscriptionPlanId = 'monthly' | 'half_yearly' | 'yearly' | 'custom';

export interface SellerTier {
  id: string;
  nameBn: string;
  nameEn: string;
  color: string;
  allowSlideshow: boolean;
}

export interface AssistantFaq {
  id: string;
  question: string;
  keywords?: string;
  answer: string;
}

export interface AdminNote {
  id: string;
  title: string;
  content: string;
  category?: string;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface PlatformSettings {
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  whatsappNumber: string;
  appUrl: string;
  monthlyPrice: number;
  monthlyDays: number;
  halfYearlyPrice: number;
  halfYearlyDays: number;
  yearlyPrice: number;
  yearlyDays: number;
  businessName?: string;
  ownerName?: string;
  supportPhone?: string;
  slideshowOpenToAll?: boolean;
  sellerTiers?: SellerTier[];
  customFaqs?: AssistantFaq[];
  updatedAt?: string | unknown;
}

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'rejected';

export interface SubscriptionPlanInfo {
  id: SubscriptionPlanId;
  nameBn: string;
  nameEn: string;
  durationBn: string;
  durationEn: string;
  durationDays: number;
  price: number;
  badgeBn?: string;
  badgeEn?: string;
  featuresBn: string[];
  featuresEn: string[];
}

export interface SellerSubscription {
  id: string;
  sellerUid: string;
  sellerEmail: string;
  sellerName: string;
  phone: string;
  plan: SubscriptionPlanId;
  amount: number;
  durationDays: number;
  paymentMethod: Exclude<PaymentMethod, 'cod'>;
  trxId: string;
  status: SubscriptionStatus;
  startedAt?: string | unknown;
  expiresAt?: string | unknown;
  createdAt?: string | unknown;
  updatedAt?: string | unknown;
}

export interface VerifiedOrderPlan {
  verified: boolean;
  source: string;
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
    items: OrderItemSnapshot[];
  }[];
}
