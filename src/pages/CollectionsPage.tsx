import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  fetchCollections,
  fetchCollectionProducts,
  listItemToPerfume,
  type CollectionSummary,
} from '../api/catalog';
import { ProductCard } from '../components/ProductCard';
import { SEO } from '../components/SEO';
import { Perfume } from '../types';
import { buildPaginationItems, parsePageParam } from '../utils/catalogNavigation';
import {
  Snowflake,
  Briefcase,
  Flame,
  Wind,
  Coffee,
  Sun,
  Cake,
  Sparkles,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';

const PAGE_SIZE = 24;
const DEFAULT_COLLECTION_SLUG = 'winter';

const SLUG_ALIASES: Record<string, string> = {
  'winter-hits': 'winter',
  winter_hits: 'winter',
  hits: 'sillage',
};

const COLLECTION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  winter: Snowflake,
  evening: Flame,
  gourmand: Cake,
  cozy: Coffee,
  sillage: Wind,
  office: Briefcase,
  summer: Sun,
};

function normalizeCollectionSlug(raw: string | null): string {
  if (!raw) return DEFAULT_COLLECTION_SLUG;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return DEFAULT_COLLECTION_SLUG;
  return SLUG_ALIASES[cleaned] ?? cleaned;
}

function formatAromaCount(count: number): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  let word = 'ароматов';
  if (mod100 < 11 || mod100 > 19) {
    if (mod10 === 1) word = 'аромат';
    else if (mod10 >= 2 && mod10 <= 4) word = 'аромата';
  }
  return `${count.toLocaleString('ru-RU')} ${word}`;
}

export const CollectionsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSlugParam = searchParams.get('collection') || searchParams.get('tab');
  const activeSlug = normalizeCollectionSlug(rawSlugParam);
  const page = parsePageParam(searchParams);

  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [activeCollection, setActiveCollection] = useState<CollectionSummary | null>(null);
  const [products, setProducts] = useState<Perfume[]>([]);
  const [total, setTotal] = useState(0);
  const [productsLoading, setProductsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setCollectionsLoading(true);
    fetchCollections()
      .then(res => {
        if (!cancelled && res.ok && Array.isArray(res.collections)) {
          setCollections(res.collections);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCollectionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const resolvedSlug = useMemo(() => {
    if (collections.length === 0) return activeSlug;
    const match = collections.find(c => c.slug === activeSlug || c.id === activeSlug);
    return match ? match.slug : collections[0].slug;
  }, [collections, activeSlug]);

  useEffect(() => {
    if (collectionsLoading || collections.length === 0) return;
    const currentRaw = searchParams.get('collection');
    const hasLegacyTab = Boolean(searchParams.get('tab'));
    if (currentRaw !== resolvedSlug || hasLegacyTab) {
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      next.set('collection', resolvedSlug);
      if (page <= 1) next.delete('page');
      setSearchParams(next, { replace: true });
    }
  }, [collectionsLoading, collections.length, resolvedSlug, searchParams, page, setSearchParams]);

  useEffect(() => {
    let cancelled = false;
    const hasExisting = products.length > 0;
    if (hasExisting) {
      setIsUpdating(true);
    } else {
      setProductsLoading(true);
    }
    setError(null);

    fetchCollectionProducts(resolvedSlug, { page, limit: PAGE_SIZE })
      .then(res => {
        if (cancelled) return;
        setActiveCollection(res.collection);
        setProducts(res.items.map(listItemToPerfume));
        setTotal(res.total);
      })
      .catch(err => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? `Не удалось загрузить подборку: ${err.message}`
            : 'Не удалось загрузить ароматы подборки. Проверьте подключение и попробуйте снова.'
        );
      })
      .finally(() => {
        if (!cancelled) {
          setProductsLoading(false);
          setIsUpdating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [resolvedSlug, page, reloadTick]);

  const currentSummary = useMemo(() => {
    return (
      collections.find(c => c.slug === resolvedSlug) ||
      activeCollection ||
      collections[0] ||
      null
    );
  }, [collections, resolvedSlug, activeCollection]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const paginationItems = useMemo(
    () => buildPaginationItems(page, totalPages),
    [page, totalPages]
  );

  const handleSelectCollection = useCallback(
    (slug: string) => {
      if (slug === resolvedSlug && page === 1) return;
      const next = new URLSearchParams();
      next.set('collection', slug);
      setSearchParams(next, { replace: false });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [resolvedSlug, page, setSearchParams]
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.max(1, Math.min(totalPages, nextPage));
      if (clamped === page) return;
      const next = new URLSearchParams();
      next.set('collection', resolvedSlug);
      if (clamped > 1) next.set('page', String(clamped));
      setSearchParams(next, { replace: false });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [totalPages, page, resolvedSlug, setSearchParams]
  );

  const ActiveIcon = COLLECTION_ICONS[resolvedSlug] || Sparkles;
  const pageTitle = currentSummary
    ? `${currentSummary.title} | Подборки Maison Arôme`
    : 'Подборки парфюмерии | Maison Arôme';
  const pageDescription =
    currentSummary?.description ||
    'Тематические подборки оригинальной парфюмерии Maison Arôme по сезону, шлейфу и нотам.';

  return (
    <div className="min-h-screen bg-white pb-20">
      <SEO
        title={pageTitle}
        description={pageDescription}
        canonical={`https://maison-arome.ru/collections?collection=${encodeURIComponent(resolvedSlug)}`}
      />

      <section className="border-b border-zinc-100 py-10 sm:py-14 bg-zinc-50/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-light text-zinc-950 tracking-[-0.03em] leading-tight">
            Подборки ароматов
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 max-w-2xl mx-auto leading-relaxed font-light text-delicate">
            Сезонные и тематические коллекции оригинальной парфюмерии: выбирайте аромат по характеру, нотам и поводу.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 space-y-8">
        <div
          role="tablist"
          aria-label="Тематические подборки"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {collectionsLoading && collections.length === 0
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-10 w-36 rounded-full bg-zinc-100 animate-pulse shrink-0"
                />
              ))
            : collections.map(col => {
                const Icon = COLLECTION_ICONS[col.slug] || Sparkles;
                const isActive = col.slug === resolvedSlug;
                return (
                  <button
                    key={col.slug}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectCollection(col.slug)}
                    className={`px-4 py-2.5 rounded-full text-sm font-medium flex items-center gap-2 shrink-0 transition-colors duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                      isActive
                        ? 'bg-black text-white shadow-xs'
                        : 'bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 border border-zinc-200/70'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-zinc-500'}`} />
                    <span>{col.shortTitle || col.title}</span>
                    <span
                      className={`text-xs tabular-nums ${
                        isActive ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      {col.count.toLocaleString('ru-RU')}
                    </span>
                  </button>
                );
              })}
        </div>

        {currentSummary && (
          <div className="p-6 sm:p-8 rounded-[28px] bg-zinc-50 border border-zinc-200/80 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-200/70">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                  <ActiveIcon className="w-4 h-4 text-zinc-900 shrink-0" />
                  <span className="font-medium text-[#5A6B32]">{currentSummary.badge}</span>
                  <span className="text-zinc-300">·</span>
                  <span className="tabular-nums font-medium text-zinc-700">
                    {formatAromaCount(total || currentSummary.count)}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-light text-zinc-950 tracking-[-0.02em]">
                  {currentSummary.title}
                </h2>
              </div>

              <Link
                to={`/catalog?collection=${encodeURIComponent(resolvedSlug)}`}
                className="pill-btn-black py-2.5 px-5 text-xs inline-flex items-center gap-2 self-start md:self-center shrink-0 active:scale-[0.98]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Открыть с фильтрами в каталоге</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <p className="text-sm sm:text-base text-zinc-600 leading-relaxed font-light max-w-4xl">
              {currentSummary.description}
            </p>

            {currentSummary.notesPill.length > 0 && (
              <div className="pt-1 flex items-center gap-2 flex-wrap">
                <span className="text-xs font-medium text-zinc-500">Ключевые ноты:</span>
                {currentSummary.notesPill.map(note => (
                  <Link
                    key={note}
                    to={`/catalog?collection=${encodeURIComponent(resolvedSlug)}&notes=${encodeURIComponent(note)}`}
                    className="px-3 py-1 rounded-full bg-white border border-zinc-200 hover:border-black text-xs text-zinc-800 transition-colors"
                  >
                    {note}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-zinc-100">
            <span className="text-sm font-medium text-zinc-800 tabular-nums">
              {total > 0 ? `Показано из ${formatAromaCount(total)}` : 'Подборка ароматов'}
            </span>
            <span className="text-xs text-zinc-500 font-light">
              Оригинальные флаконы и распивы от 1 мл
            </span>
          </div>

          {error ? (
            <div className="py-12 px-6 rounded-[24px] bg-rose-50 border border-rose-200 text-center space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-medium text-rose-950">Ошибка загрузки подборки</h3>
                <p className="text-sm text-rose-700 max-w-md mx-auto">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setReloadTick(t => t + 1)}
                className="pill-btn-black py-2.5 px-5 text-xs inline-flex items-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Повторить загрузку</span>
              </button>
            </div>
          ) : productsLoading && products.length === 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 py-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-white p-2 sm:p-3 flex flex-col justify-between select-none">
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-1 min-h-[26px]">
                      <div className="h-5 w-12 bg-zinc-100 rounded-md" />
                      <div className="h-5 w-5 bg-zinc-100 rounded-md" />
                    </div>
                    <div className="aspect-square bg-[#F7F7F8] rounded-[24px] flex items-center justify-center p-4">
                      <div className="w-1/3 h-3/5 bg-zinc-200/60 rounded-xl" />
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <div className="h-3 w-1/3 bg-zinc-200/80 rounded-md" />
                      <div className="h-4 w-3/4 bg-zinc-100 rounded-md" />
                    </div>
                  </div>
                  <div className="mt-3 pt-2 space-y-2">
                    <div className="h-5 w-1/3 bg-zinc-200/80 rounded-md" />
                    <div className="w-full h-9 bg-zinc-100 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 px-6 rounded-[28px] bg-zinc-50 border border-zinc-200/80 text-center space-y-3">
              <h3 className="text-lg font-medium text-zinc-900">В этой подборке пока нет позиций</h3>
              <p className="text-sm text-zinc-600 max-w-md mx-auto">
                Попробуйте выбрать другую подборку или перейти в полный каталог ароматов.
              </p>
              <Link
                to="/catalog"
                className="pill-btn-black py-2.5 px-6 text-xs inline-flex items-center gap-2"
              >
                <span>Открыть каталог</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className={`relative transition-opacity duration-200 ${isUpdating ? 'opacity-60' : 'opacity-100'}`}>
              {isUpdating && (
                <div className="absolute -top-3 left-0 right-0 h-0.5 bg-zinc-900 z-10" />
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                {products.map(perf => (
                  <ProductCard key={perf.id} perfume={perf} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Навигация по страницам подборки"
                  className="flex flex-col items-center gap-3 pt-8 border-t border-zinc-200/70 mt-8"
                >
                  <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-full">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => handlePageChange(page - 1)}
                      className="min-w-[36px] h-9 px-2.5 rounded-full border border-zinc-200 bg-white text-zinc-700 hover:border-black hover:text-black flex items-center justify-center disabled:opacity-25 disabled:pointer-events-none active:scale-[0.98] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                      aria-label="Предыдущая страница"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {paginationItems.map(item => {
                      if (typeof item !== 'number') {
                        return (
                          <span
                            key={item}
                            aria-hidden="true"
                            className="min-w-[20px] sm:min-w-[24px] h-9 flex items-center justify-center text-xs text-zinc-400 select-none"
                          >
                            ...
                          </span>
                        );
                      }

                      const isCurrent = item === page;
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-label={`Страница ${item}`}
                          aria-current={isCurrent ? 'page' : undefined}
                          disabled={isCurrent}
                          onClick={() => handlePageChange(item)}
                          className={`min-w-[36px] h-9 px-2.5 sm:px-3 rounded-full text-xs sm:text-sm tabular-nums flex items-center justify-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                            isCurrent
                              ? 'bg-black text-white border border-black font-medium cursor-default'
                              : 'bg-white text-zinc-700 border border-zinc-200 hover:border-black hover:text-black font-normal active:scale-[0.98] cursor-pointer'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => handlePageChange(page + 1)}
                      className="min-w-[36px] h-9 px-2.5 rounded-full border border-zinc-200 bg-white text-zinc-700 hover:border-black hover:text-black flex items-center justify-center disabled:opacity-25 disabled:pointer-events-none active:scale-[0.98] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                      aria-label="Следующая страница"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <span className="text-xs font-light text-zinc-500 tabular-nums">
                    Страница {page} из {totalPages}
                  </span>
                </nav>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
