import React, { useEffect, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  ShoppingBag,
  Star,
  Store,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getProductImages,
  getShopTier,
  HERO_SLIDES,
  UPAZILA_MAP,
} from '../lib/constants';
import { formatBDT, t } from '../lib/i18n';
import { CategoryInfo, Language, PlatformSettings, Product, Shop } from '../lib/types';

interface Props {
  lang: Language;
  categories: CategoryInfo[];
  products: Product[];
  shops: Shop[];
  selectedCategory: string;
  searchQuery: string;
  onSelectCategory: (cat: string) => void;
  onClearFilters: () => void;
  onAddToCart: (product: Product) => void;
  onOpenProduct: (product: Product) => void;
  onOpenShop: (shop: Shop) => void;
  onOpenAssistantProduct?: (product: Product) => void;
  platformSettings?: PlatformSettings;
  mode?: 'home' | 'categories';
}

export const StorefrontView: React.FC<Props> = ({
  lang,
  categories,
  products,
  shops,
  selectedCategory,
  searchQuery,
  onSelectCategory,
  onClearFilters,
  onAddToCart,
  onOpenProduct,
  onOpenShop,
  onOpenAssistantProduct,
  platformSettings = DEFAULT_PLATFORM_SETTINGS,
  mode = 'home',
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [countdown, setCountdown] = useState({ h: 5, m: 42, s: 18 });

  useEffect(() => {
    const id = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown((prev) => {
        if (prev.s > 0) return { ...prev, s: prev.s - 1 };
        if (prev.m > 0) return { ...prev, m: prev.m - 1, s: 59 };
        if (prev.h > 0) return { h: prev.h - 1, m: 59, s: 59 };
        return { h: 6, m: 0, s: 0 };
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const approvedShops = shops.filter((s) => s.status === 'approved');
  const approvedProducts = products.filter((p) => p.status === 'approved');

  const filteredProducts = approvedProducts.filter((p) => {
    const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      `${p.name} ${p.nameBn || ''} ${p.shopName} ${p.category} ${p.description || ''}`
        .toLowerCase()
        .includes(q);
    return matchCat && matchQuery;
  });

  const flashProducts = approvedProducts.filter((p) => p.isFlashSale).slice(0, 4);
  const slide = HERO_SLIDES[slideIdx];
  const pad2 = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 space-y-6 pb-24 md:pb-10">
      {mode === 'home' && !searchQuery && selectedCategory === 'all' && (
        <>
          {/* Hero Slider */}
          <section className="relative rounded-xl overflow-hidden bg-[#0F172A] shadow-sm min-h-[210px] sm:min-h-[300px] lg:min-h-[360px]">
            <img
              src={slide.imageUrl}
              alt={lang === 'bn' ? slide.titleBn : slide.titleEn}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/90 via-[#0F172A]/60 to-transparent" />
            <div className="relative z-10 p-5 sm:p-10 max-w-xl flex flex-col justify-center min-h-[210px] sm:min-h-[300px] lg:min-h-[360px]">
              <h1 className="text-xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                {lang === 'bn' ? slide.titleBn : slide.titleEn}
              </h1>
              <p className="mt-2 sm:mt-3 text-xs sm:text-base text-slate-200 max-w-md leading-relaxed">
                {lang === 'bn' ? slide.subtitleBn : slide.subtitleEn}
              </p>
              <div className="mt-4 sm:mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectCategory(slide.targetCategory)}
                  className="bg-[#F85606] hover:bg-[#D04100] text-white px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-colors shadow-sm"
                >
                  {lang === 'bn' ? slide.ctaBn : slide.ctaEn}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSlideIdx((slideIdx - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white/80 hover:bg-white text-[#0F172A]"
              aria-label="Previous slide"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((slideIdx + 1) % HERO_SLIDES.length)}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-10 h-9 w-9 items-center justify-center rounded-full bg-white/80 hover:bg-white text-[#0F172A]"
              aria-label="Next slide"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
              {HERO_SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === slideIdx ? 'w-6 bg-[#F85606]' : 'w-2 bg-white/60'
                  }`}
                  aria-label={`Slide ${i + 1}`}
                />
              ))}
            </div>
          </section>

          {/* Flash Sale Section */}
          {flashProducts.length > 0 && (
            <section className="bg-white rounded-xl p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="inline-flex items-center gap-1.5 text-[#F85606] font-bold text-base sm:text-lg">
                    <Zap className="h-5 w-5 fill-[#F85606]" />
                    <span>{t(lang, 'ফ্ল্যাশ সেল', 'Flash Sale')}</span>
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-mono font-bold tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-slate-500 mr-0.5" />
                    <span className="bg-[#0F172A] text-white px-1.5 py-0.5 rounded">{pad2(countdown.h)}</span>
                    <span className="text-slate-500">:</span>
                    <span className="bg-[#0F172A] text-white px-1.5 py-0.5 rounded">{pad2(countdown.m)}</span>
                    <span className="text-slate-500">:</span>
                    <span className="bg-[#0F172A] text-white px-1.5 py-0.5 rounded">{pad2(countdown.s)}</span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {t(lang, 'সীমিত সময়ের অফার', 'Limited-time local deals')}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                {flashProducts.map((p) => {
                  const pShop = shops.find((s) => s.id === p.shopId);
                  return (
                    <ProductCard
                      key={p.id}
                      lang={lang}
                      product={p}
                      shop={pShop}
                      platformSettings={platformSettings}
                      onOpen={() => onOpenProduct(p)}
                      onAdd={() => onAddToCart(p)}
                      onOpenShop={pShop ? () => onOpenShop(pShop) : undefined}
                      onOpenAssistant={
                        onOpenAssistantProduct ? () => onOpenAssistantProduct(p) : undefined
                      }
                    />
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {/* Categories Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
            {t(lang, 'জনপ্রিয় ক্যাটাগরি', 'Categories')}
          </h2>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="text-xs font-semibold text-[#F85606] hover:underline"
            >
              {t(lang, 'সব দেখুন', 'Show All')}
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-3">
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(active ? 'all' : cat.id)}
                className={`group rounded-xl bg-white p-2.5 text-center transition-all shadow-sm border ${
                  active
                    ? 'border-[#F85606] ring-1 ring-[#F85606]/30'
                    : 'border-transparent hover:border-slate-200'
                }`}
              >
                <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-slate-100 mb-2">
                  {cat.imageUrl ? (
                    <img
                      src={cat.imageUrl}
                      alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <ShoppingBag className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <span className="text-xs font-semibold text-[#0F172A] leading-tight block truncate">
                  {lang === 'bn' ? cat.nameBn : cat.nameEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Verified Local Shops */}
      {mode === 'home' && approvedShops.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
            {t(lang, 'যাচাইকৃত স্থানীয় সেলার', 'Verified Local Sellers')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {approvedShops.map((shop) => {
              const count = approvedProducts.filter((p) => p.shopId === shop.id).length;
              const upz = UPAZILA_MAP[shop.upazila];
              return (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => onOpenShop(shop)}
                  className="text-left rounded-xl bg-white p-3.5 shadow-sm border border-transparent hover:border-[#F85606]/40 hover:-translate-y-0.5 transition-all flex items-start gap-3"
                >
                  <div className="h-12 w-12 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-100">
                    {shop.logoUrl ? (
                      <img
                        src={shop.logoUrl}
                        alt={shop.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#F85606]">
                        <Store className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {(() => {
                        const tier = getShopTier(shop, platformSettings);
                        return tier ? (
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0 ring-2 ring-white shadow-sm"
                            style={{ backgroundColor: tier.color }}
                            title={lang === 'bn' ? tier.nameBn : tier.nameEn}
                          />
                        ) : null;
                      })()}
                      <h3 className="text-sm font-bold text-[#0F172A] truncate">
                        {lang === 'bn' ? shop.nameBn || shop.name : shop.name}
                      </h3>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3 text-[#F85606] shrink-0" />
                      <span className="truncate">
                        {upz ? (lang === 'bn' ? upz.nameBn : upz.nameEn) : shop.upazila}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                      <span>{count} {t(lang, 'পণ্য', 'items')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                        <Star className="h-3 w-3 fill-amber-500" />
                        {(shop.rating || 4.7).toFixed(1)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Product Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-[#0F172A]">
            {searchQuery
              ? `${t(lang, 'খোঁজার ফলাফল:', 'Search results for')} "${searchQuery}"`
              : t(lang, 'সকল পণ্য', 'All Products')}
          </h2>
          <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
            <span>{filteredProducts.length} {t(lang, 'টি পণ্য', 'products')}</span>
            {(selectedCategory !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={onClearFilters}
                className="font-semibold text-[#F85606] hover:underline"
              >
                {t(lang, 'ফিল্টার মুছুন', 'Clear filters')}
              </button>
            )}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-xl p-10 text-center shadow-sm">
            <ShoppingBag className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {t(lang, 'কোনো পণ্য পাওয়া যায়নি', 'No matching products found')}
            </p>
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-3 text-xs font-bold text-[#F85606] hover:underline"
            >
              {t(lang, 'সব পণ্য দেখুন', 'View all products')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {filteredProducts.map((p) => {
              const pShop = shops.find((s) => s.id === p.shopId);
              return (
                <ProductCard
                  key={p.id}
                  lang={lang}
                  product={p}
                  shop={pShop}
                  platformSettings={platformSettings}
                  onOpen={() => onOpenProduct(p)}
                  onAdd={() => onAddToCart(p)}
                  onOpenShop={pShop ? () => onOpenShop(pShop) : undefined}
                  onOpenAssistant={
                    onOpenAssistantProduct ? () => onOpenAssistantProduct(p) : undefined
                  }
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

const ProductCard: React.FC<{
  lang: Language;
  product: Product;
  shop?: Shop;
  platformSettings: PlatformSettings;
  onOpen: () => void;
  onAdd: () => void;
  onOpenShop?: () => void;
  onOpenAssistant?: () => void;
}> = ({ lang, product, shop, platformSettings, onOpen, onAdd, onOpenShop, onOpenAssistant }) => {
  const images = getProductImages(product);
  const [imgIdx, setImgIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgIdx(0);
    setImgErr(false);
  }, [product.id, images.length]);

  useEffect(() => {
    if (images.length <= 1 || paused) return;
    const id = setInterval(() => {
      setImgIdx((prev) => (prev + 1) % images.length);
      setImgErr(false);
    }, 3500);
    return () => clearInterval(id);
  }, [images.length, paused]);

  const currentImg = images[imgIdx] || '';
  const tier = getShopTier(shop, platformSettings);
  const discount =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  return (
    <article
      className="bg-white rounded-xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={onOpen}
          className="w-full h-full block text-left"
        >
          {currentImg && !imgErr ? (
            <img
              src={currentImg}
              alt={lang === 'bn' ? product.nameBn || product.name : product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className="w-full h-full object-cover transition-opacity duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 to-slate-100 text-slate-400 p-3 text-center">
              <ShoppingBag className="h-7 w-7 text-[#F85606]/60 mb-1" />
              <span className="text-[11px] font-medium line-clamp-1">{product.name}</span>
            </div>
          )}
        </button>

        {discount > 0 && (
          <span className="absolute top-2 left-2 rounded bg-[#F85606] text-white text-[10px] font-bold px-1.5 py-0.5 tabular-nums pointer-events-none">
            -{discount}%
          </span>
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setImgErr(false);
                setImgIdx((p) => (p - 1 + images.length) % images.length);
              }}
              className="absolute left-1 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center"
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setImgErr(false);
                setImgIdx((p) => (p + 1) % images.length);
              }}
              className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center"
              aria-label="Next photo"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex gap-1">
              {images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgErr(false);
                    setImgIdx(i);
                  }}
                  className={`h-1.5 rounded-full transition-all ${
                    i === imgIdx ? 'w-3.5 bg-[#F85606]' : 'w-1.5 bg-white/80'
                  }`}
                  aria-label={`Photo ${i + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="p-2.5 sm:p-3 flex-1 flex flex-col">
        <div className="flex items-center gap-1 min-w-0">
          {tier && (
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-slate-200"
              style={{ backgroundColor: tier.color }}
              title={lang === 'bn' ? tier.nameBn : tier.nameEn}
            />
          )}
          <span className="text-[11px] text-slate-500 truncate">{product.shopName}</span>
        </div>

        <button
          type="button"
          onClick={onOpen}
          className="text-left text-xs sm:text-sm font-semibold text-[#0F172A] leading-snug line-clamp-2 mt-0.5 hover:text-[#F85606] transition-colors"
        >
          {lang === 'bn' ? product.nameBn || product.name : product.name}
        </button>

        <div className="mt-auto pt-2 flex items-baseline gap-1.5 flex-wrap">
          <span className="text-sm sm:text-base font-bold text-[#F85606] tabular-nums">
            {formatBDT(product.price)}
          </span>
          {product.originalPrice && product.originalPrice > product.price && (
            <span className="text-[11px] text-slate-400 line-through tabular-nums">
              {formatBDT(product.originalPrice)}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
          <span>
            {product.stock > 0
              ? `${t(lang, 'স্টক:', 'Stock:')} ${product.stock}`
              : t(lang, 'স্টক শেষ', 'Out of stock')}
          </span>
          {typeof product.rating === 'number' && (
            <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
              <Star className="h-3 w-3 fill-amber-500" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>

        {(onOpenShop || onOpenAssistant) && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {onOpenShop && (
              <button
                type="button"
                onClick={onOpenShop}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 hover:border-[#F85606]/50 hover:text-[#F85606] px-1.5 py-1.5 text-[10px] font-bold text-slate-700 transition-colors"
              >
                <Store className="h-3 w-3 shrink-0" />
                <span className="truncate">{t(lang, 'স্টোর ভিজিট', 'Visit Shop')}</span>
              </button>
            )}
            {onOpenAssistant && (
              <button
                type="button"
                onClick={onOpenAssistant}
                className={`inline-flex items-center justify-center gap-1 rounded-md border border-orange-200 bg-orange-50 hover:bg-[#F85606] hover:text-white px-1.5 py-1.5 text-[10px] font-bold text-[#F85606] transition-colors ${
                  !onOpenShop ? 'col-span-2' : ''
                }`}
              >
                <Bot className="h-3 w-3 shrink-0" />
                <span className="truncate">{t(lang, 'অ্যাসিস্ট্যান্ট', 'Assistant')}</span>
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onAdd}
          disabled={product.stock <= 0}
          className="mt-2 w-full rounded-lg bg-[#0F172A] hover:bg-[#F85606] disabled:bg-slate-200 disabled:text-slate-400 text-white py-2 text-xs font-bold transition-colors"
        >
          {product.stock > 0
            ? t(lang, 'কার্টে যোগ করুন', 'Add to Cart')
            : t(lang, 'পাওয়া যাচ্ছে না', 'Unavailable')}
        </button>
      </div>
    </article>
  );
};
