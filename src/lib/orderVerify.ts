import { UPAZILA_MAP } from './constants';
import { CartItem, PaymentMethod, UpazilaId, VerifiedOrderPlan } from './types';

export function buildClientOrderPlan(
  items: CartItem[],
  upazila: UpazilaId,
  paymentMethod: PaymentMethod,
  trxId: string
): VerifiedOrderPlan {
  const grouped: VerifiedOrderPlan['shopGroups'] = [];
  const byShop: Record<string, VerifiedOrderPlan['shopGroups'][number]> = {};
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.min(99, Math.floor(item.quantity)));
    const lineTotal = item.price * qty;
    subtotal += lineTotal;
    if (!byShop[item.shopId]) {
      byShop[item.shopId] = {
        shopId: item.shopId,
        shopName: item.shopName,
        shopOwnerUid: item.ownerUid || 'seed-admin',
        subtotal: 0,
        items: [],
      };
      grouped.push(byShop[item.shopId]);
    }
    byShop[item.shopId].subtotal += lineTotal;
    byShop[item.shopId].items.push({
      productId: item.productId,
      name: item.name,
      nameBn: item.nameBn || item.name,
      price: item.price,
      quantity: qty,
      shopId: item.shopId,
      shopName: item.shopName,
      imageUrl: item.imageUrl && item.imageUrl.length <= 1000 ? item.imageUrl : '',
    });
  }

  const deliveryFee = UPAZILA_MAP[upazila]?.fee ?? 40;
  return {
    verified: true,
    source: 'client-fallback',
    upazila,
    paymentMethod,
    trxId: paymentMethod === 'cod' ? '' : trxId.trim(),
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    shopGroups: grouped,
  };
}

export async function verifyAndSplitOrder(
  items: CartItem[],
  upazila: UpazilaId,
  paymentMethod: PaymentMethod,
  trxId: string
): Promise<VerifiedOrderPlan> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('/api/orders/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        upazila,
        paymentMethod,
        trxId,
        items: items.map((i) => ({
          productId: i.productId,
          shopId: i.shopId,
          shopName: i.shopName,
          ownerUid: i.ownerUid,
          name: i.name,
          nameBn: i.nameBn,
          price: i.price,
          quantity: i.quantity,
          imageUrl: i.imageUrl && i.imageUrl.length <= 1000 ? i.imageUrl : '',
        })),
      }),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as VerifiedOrderPlan;
    if (!data?.verified || !Array.isArray(data.shopGroups)) {
      throw new Error('Malformed verify payload');
    }
    return data;
  } catch {
    return buildClientOrderPlan(items, upazila, paymentMethod, trxId);
  } finally {
    clearTimeout(timer);
  }
}
