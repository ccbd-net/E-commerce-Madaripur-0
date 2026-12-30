import { GoogleGenAI } from '@google/genai';

export default async function handler(req: { method?: string; body?: Record<string, unknown> }, res: { status: (c: number) => { json: (d: unknown) => void } }) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';
  const lang = req.body?.lang === 'en' ? 'en' : 'bn';
  const catalog = Array.isArray(req.body?.catalog) ? req.body.catalog.slice(0, 20) : [];

  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'AI service unavailable' });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const catalogSummary = catalog
      .map((item: { name?: string; nameBn?: string; price?: number; category?: string; shopName?: string }) =>
        `- ${lang === 'bn' ? (item.nameBn || item.name || '') : (item.name || item.nameBn || '')} | ৳${Number(item.price) || 0} | ${item.category || ''} | ${item.shopName || ''}`
      )
      .join('\n');

    const systemInstruction =
      lang === 'bn'
        ? 'আপনি Madaripur-E-Commerce (মাদারীপুর অনলাইন মার্কেটপ্লেস)-এর শপিং অ্যাসিস্ট্যান্ট। সংক্ষিপ্ত ও ভদ্র বাংলায় উত্তর দিন। ডেলিভারি ফি: সদর ৳40, শিবচর ৳60, রাজৈর ৳60, কালকিনি ৳60, ডাসার ৳70।'
        : 'You are the shopping assistant for Madaripur-E-Commerce (মাদারীপুর অনলাইন মার্কেটপ্লেস). Reply concisely in English. Delivery fees: Sadar ৳40, Shibchar ৳60, Rajoir ৳60, Kalkini ৳60, Dasar ৳70.';

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), 8000)
    );

    const interaction = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: `${catalogSummary}\n\n${message}`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      }),
      timeoutPromise,
    ]);

    const reply = interaction.output_text?.trim();
    if (!reply) return res.status(502).json({ error: 'Empty reply' });
    return res.status(200).json({ reply, source: 'gemini' });
  } catch (err) {
    return res.status(504).json({ error: err instanceof Error ? err.message : 'Timeout' });
  }
}
