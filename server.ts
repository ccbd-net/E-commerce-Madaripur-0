import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const UPAZILA_FEES: Record<string, { nameEn: string; nameBn: string; fee: number }> = {
  sadar: { nameEn: 'Madaripur Sadar', nameBn: 'মাদারীপুর সদর', fee: 40 },
  shibchar: { nameEn: 'Shibchar', nameBn: 'শিবচর', fee: 60 },
  rajoir: { nameEn: 'Rajoir', nameBn: 'রাজৈর', fee: 60 },
  kalkini: { nameEn: 'Kalkini', nameBn: 'কালকিনি', fee: 60 },
  dasar: { nameEn: 'Dasar', nameBn: 'ডাসার', fee: 70 },
};

const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

// POST /api/chat — Gemini shopping assistant with 8s server timeout
app.post('/api/chat', async (req, res) => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';
    const lang = req.body?.lang === 'en' ? 'en' : 'bn';
    const catalog = Array.isArray(req.body?.catalog) ? req.body.catalog.slice(0, 20) : [];

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'AI service unavailable', code: 'NO_KEY' });
    }

    const catalogSummary = catalog
      .map((item: { name?: string; nameBn?: string; price?: number; category?: string; shopName?: string; stock?: number }) => {
        const title = lang === 'bn' ? (item.nameBn || item.name || '') : (item.name || item.nameBn || '');
        return `- ${title} | ৳${Number(item.price) || 0} | ${item.category || ''} | ${item.shopName || ''} | stock:${Number(item.stock) || 0}`;
      })
      .join('\n');

    const systemInstruction =
      lang === 'bn'
        ? `আপনি "Madaripur-E-Commerce" (মাদারীপুর অনলাইন মার্কেটপ্লেস)-এর সহায়ক শপিং অ্যাসিস্ট্যান্ট। সবসময় সহজ, সংক্ষিপ্ত ও ভদ্র বাংলায় উত্তর দিন। ডেলিভারি ফি: মাদারীপুর সদর ৪০ টাকা, শিবচর ৬০ টাকা, রাজৈর ৬০ টাকা, কালকিনি ৬০ টাকা, ডাসার ৭০ টাকা। পেমেন্ট: ক্যাশ অন ডেলিভারি, বিকাশ, নগদ, রকেট। নিচের ক্যাটালগ থেকে প্রাসঙ্গিক পণ্য ও দাম উল্লেখ করুন।`
        : `You are the helpful shopping assistant for "Madaripur-E-Commerce" (মাদারীপুর অনলাইন মার্কেটপ্লেস). Reply clearly and concisely in English. Delivery fees: Madaripur Sadar ৳40, Shibchar ৳60, Rajoir ৳60, Kalkini ৳60, Dasar ৳70. Payment: COD, bKash, Nagad, Rocket. Recommend relevant items and prices from the live catalog below.`;

    const prompt = `${lang === 'bn' ? 'লাইভ ক্যাটালগ' : 'Live catalog'}:\n${catalogSummary || '(empty)'}\n\n${lang === 'bn' ? 'গ্রাহকের প্রশ্ন' : 'Customer question'}: ${message}`;

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), 8000)
    );

    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      timeoutPromise,
    ]);

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'Empty model reply' });
    }

    return res.json({ reply, source: 'gemini' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    const status = msg === 'GEMINI_TIMEOUT' ? 504 : 502;
    return res.status(status).json({ error: msg, source: 'error' });
  }
});

// POST /api/orders/verify — Server-verified multi-shop fee & order splitting
app.post('/api/orders/verify', (req, res) => {
  try {
    const upazila = typeof req.body?.upazila === 'string' ? req.body.upazila : 'sadar';
    const paymentMethod = typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod : 'cod';
    const trxId = typeof req.body?.trxId === 'string' ? req.body.trxId.trim() : '';
    const items = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!UPAZILA_FEES[upazila]) {
      return res.status(400).json({ error: 'Invalid Madaripur upazila' });
    }
    if (!['cod', 'bkash', 'nagad', 'rocket'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Invalid payment method' });
    }
    if (paymentMethod !== 'cod' && trxId.length < 6) {
      return res.status(400).json({ error: 'Valid TrxID (min 6 chars) is required for digital payment' });
    }
    if (items.length === 0 || items.length > 50) {
      return res.status(400).json({ error: 'Order must contain 1-50 items' });
    }

    const grouped: Record<string, { shopId: string; shopName: string; shopOwnerUid: string; subtotal: number; items: unknown[] }> = {};
    let subtotal = 0;

    for (const raw of items) {
      const qty = Math.max(1, Math.min(99, Math.floor(Number(raw.quantity) || 1)));
      const price = Math.max(0, Number(raw.price) || 0);
      const lineTotal = price * qty;
      subtotal += lineTotal;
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
      grouped[shopId].subtotal += lineTotal;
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

    const deliveryFee = UPAZILA_FEES[upazila].fee;
    const total = subtotal + deliveryFee;

    return res.json({
      verified: true,
      source: 'server',
      upazila,
      paymentMethod,
      trxId: paymentMethod === 'cod' ? '' : trxId,
      subtotal,
      deliveryFee,
      total,
      shopGroups: Object.values(grouped),
    });
  } catch {
    return res.status(400).json({ error: 'Invalid order payload' });
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Madaripur-E-Commerce running on http://localhost:${PORT}`);
  });
}

start();
