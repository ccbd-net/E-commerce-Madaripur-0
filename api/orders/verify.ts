const UPAZILA_FEES: Record<string, number> = {
  sadar: 40,
  shibchar: 60,
  rajoir: 60,
  kalkini: 60,
  dasar: 70,
};

export default function handler(req: { method?: string; body?: Record<string, unknown> }, res: { status: (c: number) => { json: (d: unknown) => void } }) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const upazila = typeof req.body?.upazila === 'string' ? req.body.upazila : 'sadar';
  const paymentMethod = typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod : 'cod';
  const trxId = typeof req.body?.trxId === 'string' ? req.body.trxId.trim() : '';
  const items = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!(upazila in UPAZILA_FEES)) {
    return res.status(400).json({ error: 'Invalid upazila' });
  }
  if (!['cod', 'bkash', 'nagad', 'rocket'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Invalid payment method' });
  }
  if (paymentMethod !== 'cod' && trxId.length < 6) {
    return res.status(400).json({ error: 'Valid TrxID required' });
  }
  if (items.length === 0 || items.length > 50) {
    return res.status(400).json({ error: 'Invalid items list' });
  }

  const grouped: Record<string, { shopId: string; shopName: string; shopOwnerUid: string; subtotal: number; items: unknown[] }> = {};
  let subtotal = 0;
  for (const raw of items as Record<string, unknown>[]) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(raw.quantity) || 1)));
    const price = Math.max(0, Number(raw.price) || 0);
    subtotal += price * qty;
    const shopId = String(raw.shopId || 'shop-unknown').slice(0, 128);
    if (!grouped[shopId]) {
      grouped[shopId] = {
        shopId,
        shopName: String(raw.shopName || 'Local Shop').slice(0, 160),
        shopOwnerUid: String(raw.ownerUid || 'system').slice(0, 128),
        subtotal: 0,
        items: [],
      };
    }
    grouped[shopId].subtotal += price * qty;
    grouped[shopId].items.push({
      productId: String(raw.productId || '').slice(0, 128),
      name: String(raw.name || '').slice(0, 160),
      nameBn: String(raw.nameBn || raw.name || '').slice(0, 200),
      price,
      quantity: qty,
      shopId,
      shopName: grouped[shopId].shopName,
      imageUrl: typeof raw.imageUrl === 'string' && raw.imageUrl.length <= 1000 ? raw.imageUrl : '',
    });
  }

  const deliveryFee = UPAZILA_FEES[upazila];
  return res.status(200).json({
    verified: true,
    source: 'vercel-api',
    upazila,
    paymentMethod,
    trxId: paymentMethod === 'cod' ? '' : trxId,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    shopGroups: Object.values(grouped),
  });
}
