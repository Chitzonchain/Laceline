import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Menu, ShoppingBag, X } from 'lucide-react';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CatalogSection } from './components/CatalogSection';
import { HeroReel } from './components/HeroReel';
import { MarketAndAlertsSection } from './components/MarketAndAlertsSection';
import { ProductModal } from './components/ProductModal';
import type {
  CartItem,
  MarketEvent,
  Order,
  PriceAlert,
  Sneaker,
  StreamPayload,
} from './types';

const CART_STORAGE_KEY = 'hypekicks_bag_v1';

const NAV_LINKS = [
  { href: '#drops', label: 'Drops' },
  { href: '#market', label: 'Live Market' },
  { href: '#alerts', label: 'Price Alerts' },
  { href: '#authentication', label: 'Authentication' },
];

export default function App() {
  const [sneakers, setSneakers] = useState<Sneaker[]>([]);
  const [feed, setFeed] = useState<MarketEvent[]>([]);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);

  const [flashMap, setFlashMap] = useState<Record<string, 'up' | 'down'>>({});
  const flashTimersRef = useRef<Record<string, number>>({});

  const [selectedSneakerId, setSelectedSneakerId] = useState<string | null>(null);
  const [selectedSizeHint, setSelectedSizeHint] = useState<string | null>(null);
  const [alertSneakerHint, setAlertSneakerHint] = useState<string | null>(null);

  const [bagOpen, setBagOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [triggeredToast, setTriggeredToast] = useState<PriceAlert | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, fRes, aRes, oRes] = await Promise.all([
        fetch('/api/sneakers'),
        fetch('/api/market/feed'),
        fetch('/api/alerts'),
        fetch('/api/orders'),
      ]);
      if (!sRes.ok) throw new Error('Could not load sneaker catalog.');
      const sData = await sRes.json();
      setSneakers(sData.sneakers ?? []);
      if (fRes.ok) {
        const fData = await fRes.json();
        setFeed(fData.feed ?? []);
      }
      if (aRes.ok) {
        const aData = await aRes.json();
        setAlerts(aData.alerts ?? []);
      }
      if (oRes.ok) {
        const oData = await oRes.json();
        setOrders(oData.orders ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach the exchange server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    const source = new EventSource('/api/market/stream');

    source.onopen = () => {
      setStreamConnected(true);
    };

    source.onerror = () => {
      setStreamConnected(false);
    };

    source.onmessage = (evt) => {
      try {
        const payload = JSON.parse(evt.data) as StreamPayload;
        if (payload.kind === 'connected') {
          setStreamConnected(true);
          return;
        }
        if (payload.kind === 'market_tick' || payload.kind === 'inventory_update') {
          const updated = payload.sneaker;
          setSneakers((prev) => {
            const existing = prev.find((s) => s.id === updated.id);
            if (existing && existing.lowestAsk !== updated.lowestAsk) {
              const dir: 'up' | 'down' = updated.lowestAsk > existing.lowestAsk ? 'up' : 'down';
              setFlashMap((fm) => ({ ...fm, [updated.id]: dir }));
              if (flashTimersRef.current[updated.id]) {
                window.clearTimeout(flashTimersRef.current[updated.id]);
              }
              flashTimersRef.current[updated.id] = window.setTimeout(() => {
                setFlashMap((fm) => {
                  const next = { ...fm };
                  delete next[updated.id];
                  return next;
                });
              }, 1150);
            }
            return prev.map((s) => (s.id === updated.id ? updated : s));
          });

          setCart((prev) =>
            prev.map((item) => {
              if (item.sneakerId !== updated.id) return item;
              const liveSize = updated.sizes.find((sz) => sz.size === item.size);
              if (!liveSize) return item;
              return { ...item, unitPrice: liveSize.price };
            })
          );

          setFeed((prev) => [payload.event, ...prev].slice(0, 20));
          return;
        }
        if (payload.kind === 'alert_triggered') {
          setAlerts((prev) => {
            const exists = prev.some((a) => a.id === payload.alert.id);
            if (!exists) return [payload.alert, ...prev];
            return prev.map((a) => (a.id === payload.alert.id ? payload.alert : a));
          });
          setTriggeredToast(payload.alert);
        }
      } catch {
        // Ignore malformed frame
      }
    };

    return () => {
      source.close();
      Object.values(flashTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const activeSneaker = useMemo(
    () => sneakers.find((s) => s.id === selectedSneakerId) ?? null,
    [sneakers, selectedSneakerId]
  );

  const openProduct = useCallback((sneakerId: string, size?: string) => {
    setSelectedSneakerId(sneakerId);
    setSelectedSizeHint(size ?? null);
  }, []);

  const handleJumpToAlert = useCallback((sneaker: Sneaker) => {
    setAlertSneakerHint(sneaker.id);
    const el = document.getElementById('alerts');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleAddToBag = useCallback((sneaker: Sneaker, size: string, unitPrice: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.sneakerId === sneaker.id && i.size === size);
      const liveStock = sneaker.sizes.find((s) => s.size === size)?.stock ?? 0;
      if (idx >= 0) {
        const nextQty = Math.min(liveStock, prev[idx].quantity + 1);
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: nextQty, unitPrice } : item
        );
      }
      return [
        ...prev,
        {
          sneakerId: sneaker.id,
          name: sneaker.name,
          brand: sneaker.brand,
          sku: sneaker.sku,
          image: sneaker.image,
          size,
          unitPrice,
          quantity: 1,
        },
      ];
    });
  }, []);

  const handleUpdateQty = useCallback(
    (sneakerId: string, size: string, delta: number) => {
      setCart((prev) =>
        prev
          .map((item) => {
            if (item.sneakerId !== sneakerId || item.size !== size) return item;
            const liveSneaker = sneakers.find((s) => s.id === sneakerId);
            const maxStock = liveSneaker?.sizes.find((s) => s.size === size)?.stock ?? 10;
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return { ...item, quantity: Math.min(maxStock, nextQty) };
          })
          .filter((item): item is CartItem => item !== null)
      );
    },
    [sneakers]
  );

  const handleRemoveItem = useCallback((sneakerId: string, size: string) => {
    setCart((prev) => prev.filter((i) => !(i.sneakerId === sneakerId && i.size === size)));
  }, []);

  const handleCreateAlert = useCallback(
    async (payload: { sneakerId: string; size: string; targetPrice: number; email: string }) => {
      try {
        const res = await fetch('/api/alerts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error };
        setAlerts((prev) => {
          const filtered = prev.filter((a) => a.id !== data.alert.id);
          return [data.alert, ...filtered];
        });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error saving alert.' };
      }
    },
    []
  );

  const handleDeleteAlert = useCallback(async (id: string) => {
    await fetch(`/api/alerts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const handleRearmAlert = useCallback(async (id: string) => {
    const res = await fetch(`/api/alerts/${encodeURIComponent(id)}/rearm`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setAlerts((prev) => prev.map((a) => (a.id === id ? data.alert : a)));
    }
  }, []);

  const handleSimulateDrop = useCallback(async (sneakerId: string) => {
    try {
      const res = await fetch('/api/market/simulate-drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sneakerId }),
      });
      if (!res.ok) return { ok: false };
      const data = await res.json();
      if (data.sneaker) {
        setSneakers((prev) => prev.map((s) => (s.id === data.sneaker.id ? data.sneaker : s)));
      }
      return { ok: true, triggeredCount: data.triggeredCount ?? 0 };
    } catch {
      return { ok: false };
    }
  }, []);

  const handleOrderComplete = useCallback((order: Order, updatedSneakers: Sneaker[]) => {
    setCart([]);
    setOrders((prev) => [order, ...prev]);
    if (Array.isArray(updatedSneakers) && updatedSneakers.length > 0) {
      setSneakers(updatedSneakers);
    }
  }, []);

  const bagCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F6] flex flex-col">
      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#0B0B0D]/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-8 px-6 md:px-10">
          <a
            href="#"
            className="font-display text-2xl font-bold tracking-[0.06em] text-[#F4F4F6] whitespace-nowrap shrink-0"
          >
            HypeKicks
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A8A8B2]"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="relative py-1 transition-colors hover:text-[#F4F4F6] after:absolute after:bottom-0 after:left-0 after:h-px after:w-0 after:bg-[#F4F4F6] after:transition-all after:duration-200 hover:after:w-full whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-md text-[#D4D4DC] hover:bg-white/[0.06] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-white/15 bg-[#131316] px-4 text-sm font-medium text-[#F4F4F6] transition-colors hover:border-white/30 hover:bg-[#1A1A20] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-[#E11D2E]" aria-hidden="true" />
              <span className="tabular-nums">Bag ({bagCount})</span>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="border-b border-white/[0.08] bg-[#111114] px-6 py-4 md:hidden"
          >
            <ul className="flex flex-col gap-3 text-sm font-medium text-[#D4D4DC]">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1.5 hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <HeroReel
          sneakers={sneakers}
          onShopDrop={(s) => openProduct(s.id)}
          onSetAlert={handleJumpToAlert}
        />

        <CatalogSection
          sneakers={sneakers}
          flashMap={flashMap}
          loading={loading}
          error={error}
          onRetry={loadInitialData}
          onSelectSneaker={(s) => openProduct(s.id)}
        />

        <MarketAndAlertsSection
          sneakers={sneakers}
          feed={feed}
          alerts={alerts}
          streamConnected={streamConnected}
          preselectedSneakerId={alertSneakerHint}
          onSelectSneaker={openProduct}
          onCreateAlert={handleCreateAlert}
          onDeleteAlert={handleDeleteAlert}
          onRearmAlert={handleRearmAlert}
          onSimulateDrop={handleSimulateDrop}
        />

        <section
          id="authentication"
          aria-labelledby="auth-heading"
          className="border-t border-white/[0.07] bg-[#0B0B0D]"
        >
          <div className="mx-auto max-w-[1280px] px-6 py-20 md:px-10 md:py-24">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-[#9A9AA3]">Verification Standard</p>
              <h2
                id="auth-heading"
                className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F4F4F6] [text-wrap:balance]"
              >
                Every pair verified before it leaves the vault
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
              {[
                {
                  title: '01. Physical & Stitch Audit',
                  body: 'Specialists inspect leather grain, midsole paint lines, heel shape, insole printing, and factory stitch density against verified reference pairs.',
                },
                {
                  title: '02. UV & Packaging Check',
                  body: 'Blacklight scans check for concealed markings and adhesive consistency while box labels, fonts, and spare laces are matched to SKU records.',
                },
                {
                  title: '03. Protected Checkout & Dispatch',
                  body: 'Cleared pairs receive a serialized tamper-evident tag and ship double-boxed with insured tracking. Payment is held until inspection passes.',
                },
              ].map((step) => (
                <div key={step.title} className="border-t border-white/12 pt-6">
                  <h3 className="text-base font-semibold text-[#F4F4F6]">{step.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#9A9AA3]">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.07] bg-[#0B0B0D]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 py-10 md:flex-row md:items-center md:justify-between md:px-10">
          <div>
            <span className="font-display text-xl font-bold tracking-[0.06em] text-[#F4F4F6]">
              HypeKicks
            </span>
            <p className="mt-1 text-xs text-[#7E7E88]">
              Authenticated sneaker exchange · Checkout runs in simulated test mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#8C8C96]">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="hover:text-[#F4F4F6] transition-colors">
                {link.label}
              </a>
            ))}
            <span className="text-[#6E6E78]">© 2026 HypeKicks</span>
          </div>
        </div>
      </footer>

      <ProductModal
        sneaker={activeSneaker}
        initialSize={selectedSizeHint}
        onClose={() => {
          setSelectedSneakerId(null);
          setSelectedSizeHint(null);
        }}
        onAddToBag={handleAddToBag}
        onOpenBag={() => setBagOpen(true)}
        onCreateAlert={handleCreateAlert}
      />

      <CartCheckoutDrawer
        open={bagOpen}
        items={cart}
        sneakers={sneakers}
        orders={orders}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderComplete={handleOrderComplete}
      />

      {triggeredToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-sm rounded-lg border border-[#22C55E]/35 bg-[#131316] p-4 shadow-2xl animate-modal-in"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#22C55E]/15 text-[#22C55E]">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#22C55E]">Price alert triggered</p>
                <p className="mt-0.5 truncate text-sm font-medium text-[#F4F4F6]">
                  {triggeredToast.sneakerName}
                </p>
                <p className="mt-0.5 text-xs text-[#A4A4AE] tabular-nums">
                  {triggeredToast.size} dropped to{' '}
                  <span className="font-mono text-[#F4F4F6]">
                    ${triggeredToast.triggeredPrice ?? triggeredToast.targetPrice}
                  </span>{' '}
                  (target ${triggeredToast.targetPrice})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    openProduct(
                      triggeredToast.sneakerId,
                      triggeredToast.size === 'Any' ? undefined : triggeredToast.size
                    );
                    setTriggeredToast(null);
                  }}
                  className="mt-3 rounded bg-[#E11D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C81625] transition-colors cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTriggeredToast(null)}
              aria-label="Dismiss notification"
              className="text-[#8C8C96] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
