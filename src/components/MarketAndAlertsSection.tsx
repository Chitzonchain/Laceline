import { useEffect, useState } from 'react';
import { Bell, RotateCcw, Trash2, TrendingDown } from 'lucide-react';
import type { MarketEvent, PriceAlert, Sneaker } from '../types';
import { SneakerImage } from './SneakerImage';

interface MarketAndAlertsSectionProps {
  sneakers: Sneaker[];
  feed: MarketEvent[];
  alerts: PriceAlert[];
  streamConnected: boolean;
  preselectedSneakerId: string | null;
  onSelectSneaker: (sneakerId: string, size?: string) => void;
  onCreateAlert: (payload: {
    sneakerId: string;
    size: string;
    targetPrice: number;
    email: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDeleteAlert: (id: string) => Promise<void>;
  onRearmAlert: (id: string) => Promise<void>;
  onSimulateDrop: (sneakerId: string) => Promise<{ ok: boolean; triggeredCount?: number }>;
}

const SIZE_OPTIONS = ['Any', 'US 7', 'US 8', 'US 8.5', 'US 9', 'US 9.5', 'US 10', 'US 10.5', 'US 11', 'US 12', 'US 13'];

function formatRelativeTime(timestamp: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

function eventLabel(type: MarketEvent['type']): { text: string; className: string } {
  switch (type) {
    case 'sale':
      return { text: 'Sale', className: 'text-[#E4E4E8]' };
    case 'price_drop':
      return { text: 'Ask drop', className: 'text-[#22C55E]' };
    case 'price_rise':
      return { text: 'Ask up', className: 'text-[#F87171]' };
    case 'restock':
      return { text: 'Restock', className: 'text-[#60A5FA]' };
  }
}

export function MarketAndAlertsSection({
  sneakers,
  feed,
  alerts,
  streamConnected,
  preselectedSneakerId,
  onSelectSneaker,
  onCreateAlert,
  onDeleteAlert,
  onRearmAlert,
  onSimulateDrop,
}: MarketAndAlertsSectionProps) {
  const [sneakerId, setSneakerId] = useState<string>('');
  const [size, setSize] = useState<string>('Any');
  const [targetPrice, setTargetPrice] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (sneakers.length === 0) return;
    if (preselectedSneakerId && sneakers.some((s) => s.id === preselectedSneakerId)) {
      const target = sneakers.find((s) => s.id === preselectedSneakerId)!;
      setSneakerId(target.id);
      setTargetPrice(String(Math.max(50, Math.round(target.lowestAsk * 0.94))));
      return;
    }
    if (!sneakerId) {
      const first = sneakers[0];
      setSneakerId(first.id);
      setTargetPrice(String(Math.max(50, Math.round(first.lowestAsk * 0.94))));
    }
  }, [sneakers, preselectedSneakerId, sneakerId]);

  const selectedSneaker = sneakers.find((s) => s.id === sneakerId) ?? sneakers[0];
  const currentRefPrice = (() => {
    if (!selectedSneaker) return 0;
    if (size === 'Any') return selectedSneaker.lowestAsk;
    const found = selectedSneaker.sizes.find((s) => s.size === size);
    return found ? found.price : selectedSneaker.lowestAsk;
  })();

  const handleSneakerChange = (nextId: string) => {
    setSneakerId(nextId);
    const next = sneakers.find((s) => s.id === nextId);
    if (next) {
      setTargetPrice(String(Math.max(50, Math.round(next.lowestAsk * 0.94))));
    }
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSneaker) return;
    setSubmitting(true);
    setFeedback(null);
    const res = await onCreateAlert({
      sneakerId: selectedSneaker.id,
      size,
      targetPrice: Number(targetPrice),
      email,
    });
    setSubmitting(false);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Alert active for ${selectedSneaker.name} (${size}) at $${Math.round(Number(targetPrice))}.`,
      });
    } else {
      setFeedback({ type: 'err', text: res.error ?? 'Unable to create alert.' });
    }
  };

  const handleSimulate = async () => {
    if (!selectedSneaker || simulating) return;
    setSimulating(true);
    setFeedback(null);
    const res = await onSimulateDrop(selectedSneaker.id);
    setSimulating(false);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text:
          res.triggeredCount && res.triggeredCount > 0
            ? `Simulated flash drop on ${selectedSneaker.name} — ${res.triggeredCount} alert${res.triggeredCount === 1 ? '' : 's'} triggered.`
            : `Simulated flash drop on ${selectedSneaker.name}. Live ask updated in the feed.`,
      });
    }
  };

  const activeCount = alerts.filter((a) => a.status === 'active').length;
  const triggeredCount = alerts.filter((a) => a.status === 'triggered').length;

  return (
    <section
      id="market"
      aria-labelledby="market-heading"
      className="border-t border-white/[0.07] bg-[#0D0D10]"
    >
      <div className="mx-auto max-w-[1280px] px-6 py-20 md:px-10 md:py-24">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 flex flex-col">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#9A9AA3]">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      streamConnected ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                    }`}
                  />
                  <span>{streamConnected ? 'Live feed connected' : 'Reconnecting to feed'}</span>
                </div>
                <h2
                  id="market-heading"
                  className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F4F4F6] [text-wrap:balance]"
                >
                  Live Market Activity
                </h2>
              </div>
              <span className="font-mono text-xs text-[#868690] tabular-nums shrink-0">
                {feed.length} recent events
              </span>
            </div>

            <div className="mt-6 flex-1 overflow-hidden rounded-lg border border-white/[0.07] bg-[#131316]">
              <div className="grid grid-cols-12 border-b border-white/[0.07] px-4 py-3 text-[11px] font-medium text-[#868690]">
                <span className="col-span-6">Sneaker & event</span>
                <span className="col-span-2 text-right">Size</span>
                <span className="col-span-2 text-right">Price</span>
                <span className="col-span-2 text-right">Time</span>
              </div>

              {feed.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm text-[#868690]">
                  Waiting for market activity...
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.05] max-h-[470px] overflow-y-auto">
                  {feed.slice(0, 12).map((item) => {
                    const meta = eventLabel(item.type);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onSelectSneaker(item.sneakerId, item.size)}
                          className="grid w-full grid-cols-12 items-center gap-2 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] cursor-pointer"
                        >
                          <div className="col-span-6 min-w-0">
                            <p className="truncate text-sm font-medium text-[#F4F4F6]">
                              {item.sneakerName}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#868690] truncate">
                              <span className={meta.className}>{meta.text}</span>
                              {typeof item.delta === 'number' && (
                                <span className="font-mono tabular-nums">
                                  ({item.delta > 0 ? `+$${item.delta}` : `-$${Math.abs(item.delta)}`})
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.city}</span>
                            </p>
                          </div>
                          <span className="col-span-2 text-right font-mono text-xs text-[#B4B4BE] tabular-nums">
                            {item.size}
                          </span>
                          <span className="col-span-2 text-right font-mono text-sm font-medium text-[#F4F4F6] tabular-nums">
                            ${item.price}
                          </span>
                          <span className="col-span-2 text-right font-mono text-[11px] text-[#7E7E88] tabular-nums">
                            {formatRelativeTime(item.timestamp, now)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div id="alerts" className="lg:col-span-6 flex flex-col scroll-mt-24">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#9A9AA3] tabular-nums">
                  {activeCount} watching · {triggeredCount} triggered
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F4F4F6] [text-wrap:balance]">
                  Automated Price Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSimulate}
                disabled={simulating || !selectedSneaker}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-[#131316] px-3.5 py-2 text-xs font-medium text-[#D4D4DC] transition-colors hover:border-white/25 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <TrendingDown className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                {simulating ? 'Dropping...' : 'Simulate Drop'}
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-6 rounded-lg border border-white/[0.07] bg-[#131316] p-5 space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="sm:col-span-2 block">
                  <span className="text-xs text-[#9A9AA3]">Sneaker</span>
                  <select
                    value={sneakerId}
                    onChange={(e) => handleSneakerChange(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#0D0D10] px-3 text-sm text-[#F4F4F6] focus:border-white/25 focus:outline-none cursor-pointer"
                  >
                    {sneakers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (${s.lowestAsk})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs text-[#9A9AA3]">US Size</span>
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#0D0D10] px-3 text-sm text-[#F4F4F6] focus:border-white/25 focus:outline-none cursor-pointer"
                  >
                    {SIZE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9A9AA3]">Target price (USD)</span>
                    {currentRefPrice > 0 && (
                      <span className="font-mono text-[#7E7E88] tabular-nums">
                        Now ${currentRefPrice}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={50}
                      max={5000}
                      required
                      value={targetPrice}
                      onChange={(e) => setTargetPrice(e.target.value)}
                      className="h-10 w-full rounded-md border border-white/10 bg-[#0D0D10] px-3 font-mono text-sm text-[#F4F4F6] tabular-nums focus:border-white/25 focus:outline-none"
                    />
                    {currentRefPrice > 0 && (
                      <button
                        type="button"
                        onClick={() => setTargetPrice(String(Math.max(50, Math.round(currentRefPrice * 0.92))))}
                        className="h-10 rounded-md border border-white/10 bg-[#1A1A20] px-2.5 font-mono text-xs text-[#C8C8D0] hover:border-white/25 hover:text-white shrink-0 cursor-pointer"
                      >
                        -8%
                      </button>
                    )}
                  </div>
                </label>

                <label className="block">
                  <span className="text-xs text-[#9A9AA3]">Email address</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#0D0D10] px-3 text-sm text-[#F4F4F6] placeholder:text-[#6E6E78] focus:border-white/25 focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
                <p className="text-xs text-[#868690]">
                  Triggers automatically the moment a verified ask hits or drops below your target.
                </p>
                <button
                  type="submit"
                  disabled={submitting || !selectedSneaker}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#E11D2E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C81625] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Creating...' : 'Create Alert'}
                </button>
              </div>

              {feedback && (
                <p
                  className={`text-xs ${
                    feedback.type === 'ok' ? 'text-[#22C55E]' : 'text-[#F87171]'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </form>

            <div className="mt-5 flex-1">
              {alerts.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/10 px-5 py-8 text-center text-sm text-[#868690]">
                  No active alerts yet. Set a target price above to monitor trending drops.
                </div>
              ) : (
                <ul className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#131316]">
                  {alerts.map((alert) => {
                    const isTriggered = alert.status === 'triggered';
                    return (
                      <li
                        key={alert.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-11 w-14 shrink-0 overflow-hidden rounded bg-[#0D0D10]">
                            <SneakerImage
                              src={alert.sneakerImage}
                              alt={alert.sneakerName}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#F4F4F6]">
                              {alert.sneakerName}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#8C8C96] tabular-nums">
                              <span>{alert.size}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">Target ${alert.targetPrice}</span>
                              <span aria-hidden="true">·</span>
                              <span className={isTriggered ? 'text-[#22C55E] font-medium' : 'text-[#B4B4BE]'}>
                                {isTriggered
                                  ? `Hit at $${alert.triggeredPrice ?? alert.targetPrice}`
                                  : 'Watching'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isTriggered && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectSneaker(
                                    alert.sneakerId,
                                    alert.size === 'Any' ? undefined : alert.size
                                  )
                                }
                                className="rounded bg-[#E11D2E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#C81625] transition-colors cursor-pointer"
                              >
                                Buy
                              </button>
                              <button
                                type="button"
                                onClick={() => onRearmAlert(alert.id)}
                                aria-label={`Rearm alert for ${alert.sneakerName}`}
                                className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#B4B4BE] hover:border-white/25 hover:text-white cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteAlert(alert.id)}
                            aria-label={`Delete alert for ${alert.sneakerName}`}
                            className="flex h-8 w-8 items-center justify-center rounded border border-white/10 text-[#9A9AA3] hover:border-[#F87171]/40 hover:text-[#F87171] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
