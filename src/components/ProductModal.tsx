import { useEffect, useState } from 'react';
import { Bell, Check, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import type { Sneaker } from '../types';
import { PriceChart } from './PriceChart';
import { SneakerImage } from './SneakerImage';

interface ProductModalProps {
  sneaker: Sneaker | null;
  initialSize?: string | null;
  onClose: () => void;
  onAddToBag: (sneaker: Sneaker, size: string, unitPrice: number) => void;
  onOpenBag: () => void;
  onCreateAlert: (payload: {
    sneakerId: string;
    size: string;
    targetPrice: number;
    email: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function ProductModal({
  sneaker,
  initialSize,
  onClose,
  onAddToBag,
  onOpenBag,
  onCreateAlert,
}: ProductModalProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [justAdded, setJustAdded] = useState(false);
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [alertPrice, setAlertPrice] = useState('');
  const [alertEmail, setAlertEmail] = useState('');
  const [alertStatus, setAlertStatus] = useState<{ type: 'idle' | 'saving' | 'ok' | 'err'; msg?: string }>({
    type: 'idle',
  });

  useEffect(() => {
    if (!sneaker) return;
    const preferred =
      initialSize && sneaker.sizes.some((s) => s.size === initialSize && s.stock > 0)
        ? initialSize
        : sneaker.sizes.find((s) => s.size === 'US 10' && s.stock > 0)?.size ??
          sneaker.sizes.find((s) => s.stock > 0)?.size ??
          '';
    setSelectedSize(preferred);
    setJustAdded(false);
    setShowAlertForm(false);
    setAlertStatus({ type: 'idle' });
    setAlertPrice(String(Math.max(50, sneaker.lowestAsk - 20)));
  }, [sneaker?.id, initialSize]);

  useEffect(() => {
    if (!sneaker) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [sneaker, onClose]);

  if (!sneaker) return null;

  const activeSizeObj = sneaker.sizes.find((s) => s.size === selectedSize);
  const displayPrice = activeSizeObj ? activeSizeObj.price : sneaker.lowestAsk;
  const canAdd = Boolean(activeSizeObj && activeSizeObj.stock > 0);
  const isPositive = sneaker.change24h >= 0;

  const handleAdd = () => {
    if (!activeSizeObj || activeSizeObj.stock <= 0) return;
    onAddToBag(sneaker, activeSizeObj.size, activeSizeObj.price);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 2400);
  };

  const handleAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertStatus({ type: 'saving' });
    const res = await onCreateAlert({
      sneakerId: sneaker.id,
      size: selectedSize || 'Any',
      targetPrice: Number(alertPrice),
      email: alertEmail,
    });
    if (res.ok) {
      setAlertStatus({ type: 'ok', msg: 'Alert saved. You will be notified as soon as an ask hits your target.' });
    } else {
      setAlertStatus({ type: 'err', msg: res.error ?? 'Could not save alert.' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#111114] shadow-2xl animate-modal-in">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-md border border-white/12 bg-[#111114]/90 text-[#D4D4DC] transition-colors hover:border-white/30 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 overflow-y-auto lg:grid-cols-12">
          <div className="flex flex-col border-b border-white/[0.08] bg-[#0D0D10] lg:col-span-7 lg:border-b-0 lg:border-r">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#0E0E12]">
              <SneakerImage
                src={sneaker.image}
                alt={sneaker.name}
                loading="eager"
                className="h-full w-full object-cover object-center"
              />
            </div>

            <div className="p-6 md:p-8 space-y-6">
              <PriceChart data={sneaker.priceHistory} positive={isPositive} />

              <div className="grid grid-cols-3 gap-4 border-t border-white/[0.07] pt-5 text-xs">
                <div>
                  <span className="block text-[#868690]">Style SKU</span>
                  <span className="mt-1 block font-mono text-[#E4E4E8]">{sneaker.sku}</span>
                </div>
                <div>
                  <span className="block text-[#868690]">Retail price</span>
                  <span className="mt-1 block font-mono text-[#E4E4E8] tabular-nums">
                    ${sneaker.retailPrice}
                  </span>
                </div>
                <div>
                  <span className="block text-[#868690]">Release year</span>
                  <span className="mt-1 block font-mono text-[#E4E4E8] tabular-nums">
                    {sneaker.releaseYear}
                  </span>
                </div>
              </div>

              <div className="border-t border-white/[0.07] pt-5">
                <p className="text-sm leading-relaxed text-[#B4B4BE]">{sneaker.description}</p>
                <p className="mt-2.5 text-xs leading-relaxed text-[#868690]">{sneaker.materials}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 md:p-8 lg:col-span-5">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[#9A9AA3] pr-10">
                <span>{sneaker.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{sneaker.silhouette}</span>
                <span aria-hidden="true">·</span>
                <span>Deadstock</span>
              </div>

              <h2
                id="pdp-title"
                className="mt-2 font-display text-3xl font-bold leading-tight text-[#F4F4F6] [text-wrap:balance]"
              >
                {sneaker.name}
              </h2>
              <p className="mt-1 text-xs text-[#8C8C96]">{sneaker.colorway}</p>

              <div className="mt-6 flex items-baseline justify-between border-y border-white/[0.08] py-4">
                <div>
                  <span className="block text-xs text-[#9A9AA3]">
                    {activeSizeObj ? `Price for ${activeSizeObj.size}` : 'Lowest ask'}
                  </span>
                  <span className="font-mono text-3xl font-medium text-[#F4F4F6] tabular-nums">
                    ${displayPrice}
                  </span>
                </div>
                <div className="text-right">
                  <span
                    className={`block font-mono text-xs font-medium tabular-nums ${
                      isPositive ? 'text-[#22C55E]' : 'text-[#F87171]'
                    }`}
                  >
                    {isPositive ? `+${sneaker.change24h}% up` : `${sneaker.change24h}% down`}
                  </span>
                  <span className="mt-0.5 block font-mono text-xs text-[#8C8C96] tabular-nums">
                    Bid ${sneaker.highestBid}
                  </span>
                </div>
              </div>

              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#E4E4E8]">Select US size</span>
                  <span className="text-[#9A9AA3] tabular-nums">
                    {activeSizeObj
                      ? activeSizeObj.stock > 0
                        ? `${activeSizeObj.stock} pair${activeSizeObj.stock === 1 ? '' : 's'} left`
                        : 'Out of stock'
                      : 'Choose a size'}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {sneaker.sizes.map((sz) => {
                    const isSelected = sz.size === selectedSize;
                    const out = sz.stock === 0;
                    return (
                      <button
                        key={sz.size}
                        type="button"
                        disabled={out}
                        onClick={() => {
                          setSelectedSize(sz.size);
                          setJustAdded(false);
                        }}
                        className={`flex flex-col items-center justify-center rounded-md border py-2.5 px-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-white ${
                          out
                            ? 'border-white/[0.05] bg-[#141418] text-[#55555F] line-through cursor-not-allowed'
                            : isSelected
                              ? 'border-[#E11D2E] bg-[#E11D2E]/12 text-[#F4F4F6] cursor-pointer'
                              : 'border-white/[0.09] bg-[#16161B] text-[#D4D4DC] hover:border-white/25 cursor-pointer'
                        }`}
                      >
                        <span className="text-xs font-medium tabular-nums">
                          {sz.size.replace('US ', '')}
                        </span>
                        <span className="mt-0.5 font-mono text-[10px] text-[#8E8E98] tabular-nums">
                          {out ? 'Sold' : `$${sz.price}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 space-y-2.5">
                {justAdded ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex items-center justify-center gap-2 rounded-md border border-[#22C55E]/30 bg-[#22C55E]/10 py-3 text-sm font-medium text-[#22C55E]">
                      <Check className="h-4 w-4" aria-hidden="true" />
                      Added
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBag();
                      }}
                      className="flex items-center justify-center gap-2 rounded-md bg-[#E11D2E] py-3 text-sm font-semibold text-white hover:bg-[#C81625] transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      View Bag
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canAdd}
                    onClick={handleAdd}
                    className={`flex w-full items-center justify-center gap-2 rounded-md py-3.5 px-5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D2E] ${
                      canAdd
                        ? 'bg-[#E11D2E] text-white hover:bg-[#C81625] cursor-pointer'
                        : 'bg-[#1D1D22] text-[#6E6E78] cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    {canAdd ? `Add to Bag — $${displayPrice}` : 'Select an Available Size'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setShowAlertForm((v) => !v);
                    setAlertStatus({ type: 'idle' });
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-transparent py-3 px-4 text-sm font-medium text-[#D4D4DC] transition-colors hover:border-white/25 hover:text-white cursor-pointer"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {showAlertForm ? 'Hide Price Alert' : 'Track Price Drop'}
                </button>
              </div>

              {showAlertForm && (
                <form
                  onSubmit={handleAlertSubmit}
                  className="mt-4 space-y-3 border-t border-white/[0.08] pt-4"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs text-[#9A9AA3]">Target price (USD)</span>
                      <input
                        type="number"
                        min={50}
                        max={5000}
                        required
                        value={alertPrice}
                        onChange={(e) => setAlertPrice(e.target.value)}
                        className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 font-mono text-sm text-[#F4F4F6] focus:border-white/30 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-[#9A9AA3]">Size watched</span>
                      <input
                        type="text"
                        readOnly
                        value={selectedSize || 'Any'}
                        className="mt-1 h-10 w-full rounded-md border border-white/[0.06] bg-[#141418] px-3 text-sm text-[#B4B4BE]"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-xs text-[#9A9AA3]">Email for instant alert</span>
                    <input
                      type="email"
                      required
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] placeholder:text-[#6E6E78] focus:border-white/30 focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={alertStatus.type === 'saving'}
                    className="w-full rounded-md bg-[#22222A] py-2.5 text-xs font-semibold text-[#F4F4F6] hover:bg-[#2C2C36] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {alertStatus.type === 'saving' ? 'Saving Alert...' : 'Save Automated Alert'}
                  </button>
                  {alertStatus.msg && (
                    <p
                      className={`text-xs ${
                        alertStatus.type === 'ok' ? 'text-[#22C55E]' : 'text-[#F87171]'
                      }`}
                    >
                      {alertStatus.msg}
                    </p>
                  )}
                </form>
              )}
            </div>

            <div className="mt-6 flex items-start gap-2.5 border-t border-white/[0.07] pt-5 text-xs text-[#9A9AA3]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#D4D4DC] mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                Every pair passes 4-point physical and UV authentication before dispatch. Free insured shipping on orders over $350.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
