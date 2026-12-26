import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { Sneaker } from '../types';
import { SneakerImage } from './SneakerImage';

interface CatalogSectionProps {
  sneakers: Sneaker[];
  flashMap: Record<string, 'up' | 'down'>;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectSneaker: (sneaker: Sneaker) => void;
}

type BrandFilter = 'All' | 'Jordan' | 'Nike';
type SortOption = 'trending' | 'price_asc' | 'price_desc' | 'stock_desc';

const BRANDS: BrandFilter[] = ['All', 'Jordan', 'Nike'];

export function CatalogSection({
  sneakers,
  flashMap,
  loading,
  error,
  onRetry,
  onSelectSneaker,
}: CatalogSectionProps) {
  const [brand, setBrand] = useState<BrandFilter>('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('trending');

  const totalPairs = useMemo(
    () => sneakers.reduce((sum, s) => sum + s.totalStock, 0),
    [sneakers]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sneakers.filter((s) => {
      if (brand !== 'All' && s.brand !== brand) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.sku.toLowerCase().includes(q) ||
        s.colorway.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') sorted.sort((a, b) => a.lowestAsk - b.lowestAsk);
    else if (sortBy === 'price_desc') sorted.sort((a, b) => b.lowestAsk - a.lowestAsk);
    else if (sortBy === 'stock_desc') sorted.sort((a, b) => b.totalStock - a.totalStock);
    else sorted.sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h));
    return sorted;
  }, [sneakers, brand, query, sortBy]);

  const resetFilters = () => {
    setBrand('All');
    setQuery('');
    setSortBy('trending');
  };

  return (
    <section
      id="drops"
      aria-labelledby="drops-heading"
      className="mx-auto max-w-[1280px] px-6 py-20 md:px-10 md:py-24"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#9A9AA3] tabular-nums">
            Live Inventory · {totalPairs} verified pairs in stock
          </p>
          <h2
            id="drops-heading"
            className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F4F4F6] [text-wrap:balance]"
          >
            Featured Drops
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-[#9A9AA3]">
          Prices and per-size counts refresh continuously as verified asks and orders clear on the exchange.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-4 border-y border-white/[0.08] py-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filter by brand"
          className="inline-flex items-center gap-1 self-start rounded-md bg-[#131316] p-1 border border-white/[0.07] overflow-x-auto max-w-full"
        >
          {BRANDS.map((item) => {
            const active = brand === item;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setBrand(item)}
                className={`rounded px-3.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                  active
                    ? 'bg-[#222228] text-[#F4F4F6]'
                    : 'text-[#9A9AA3] hover:text-[#F4F4F6]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E7E88]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search model, colorway, SKU..."
              aria-label="Search sneakers"
              className="h-10 w-full rounded-md border border-white/[0.09] bg-[#131316] pl-9 pr-8 text-sm text-[#F4F4F6] placeholder:text-[#7A7A85] transition-colors focus:border-white/25 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8C96] hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#9A9AA3] shrink-0">
            <span className="whitespace-nowrap">Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 rounded-md border border-white/[0.09] bg-[#131316] px-3 text-sm text-[#F4F4F6] focus:border-white/25 focus:outline-none cursor-pointer"
            >
              <option value="trending">Trending</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="stock_desc">Most Available</option>
            </select>
          </label>
        </div>
      </div>

      {loading && sneakers.length === 0 ? (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-lg border border-white/[0.06] bg-[#131316]"
            >
              <div className="aspect-[4/3] w-full bg-[#18181D] animate-pulse" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-32 rounded bg-[#1E1E24] animate-pulse" />
                <div className="h-5 w-48 rounded bg-[#1E1E24] animate-pulse" />
                <div className="h-4 w-24 rounded bg-[#1E1E24] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : error && sneakers.length === 0 ? (
        <div className="mt-12 rounded-lg border border-white/[0.08] bg-[#131316] px-6 py-14 text-center">
          <p className="text-sm text-[#D4D4DC]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-md bg-[#E11D2E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#C81625] transition-colors cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-12 rounded-lg border border-white/[0.08] bg-[#131316] px-6 py-14 text-center">
          <p className="text-base font-medium text-[#F4F4F6]">No sneakers match your filters</p>
          <p className="mt-1 text-sm text-[#9A9AA3]">
            Try clearing your search or selecting another brand.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-[#F4F4F6] hover:border-white/30 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((sneaker) => {
            const isPositive = sneaker.change24h >= 0;
            const isLowStock = sneaker.totalStock > 0 && sneaker.totalStock <= 8;
            const isSoldOut = sneaker.totalStock === 0;
            const flash = flashMap[sneaker.id];
            const flashClass =
              flash === 'up' ? 'animate-flash-up' : flash === 'down' ? 'animate-flash-down' : '';

            return (
              <article
                key={sneaker.id}
                className="group flex flex-col overflow-hidden rounded-lg border border-white/[0.07] bg-[#131316] transition-all duration-200 hover:-translate-y-0.5 hover:border-white/[0.16]"
              >
                <button
                  type="button"
                  onClick={() => onSelectSneaker(sneaker)}
                  className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-white cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#111114]">
                    <SneakerImage
                      src={sneaker.image}
                      alt={`${sneaker.name} in ${sneaker.colorway}`}
                      className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs text-[#9A9AA3] tabular-nums">
                        <span>{sneaker.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sneaker.silhouette}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            isSoldOut
                              ? 'text-[#F87171]'
                              : isLowStock
                                ? 'text-[#F59E0B]'
                                : 'text-[#9A9AA3]'
                          }
                        >
                          {isSoldOut
                            ? 'Sold out'
                            : isLowStock
                              ? `${sneaker.totalStock} left (low)`
                              : `${sneaker.totalStock} in stock`}
                        </span>
                      </div>

                      <div className="mt-2 flex items-start justify-between gap-3">
                        <h3 className="text-[16px] font-semibold leading-snug text-[#F4F4F6] group-hover:text-white">
                          {sneaker.name}
                        </h3>
                        <ArrowUpRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#7A7A85] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F4F4F6]"
                          aria-hidden="true"
                        />
                      </div>

                      <p className="mt-1 text-xs text-[#868690] truncate">{sneaker.colorway}</p>
                    </div>

                    <div className="mt-5 flex items-baseline justify-between border-t border-white/[0.06] pt-4">
                      <div>
                        <span className="block text-[11px] text-[#868690]">Lowest ask</span>
                        <span
                          className={`font-mono text-lg font-medium text-[#F4F4F6] tabular-nums ${flashClass}`}
                        >
                          ${sneaker.lowestAsk}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-xs font-medium tabular-nums ${
                          isPositive ? 'text-[#22C55E]' : 'text-[#F87171]'
                        }`}
                      >
                        {isPositive ? `+${sneaker.change24h}%` : `${sneaker.change24h}%`} (24h)
                      </span>
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
