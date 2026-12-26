import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CreditCard,
  Lock,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { CartItem, Order, Sneaker } from '../types';
import { SneakerImage } from './SneakerImage';

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  sneakers: Sneaker[];
  orders: Order[];
  onClose: () => void;
  onUpdateQty: (sneakerId: string, size: string, delta: number) => void;
  onRemoveItem: (sneakerId: string, size: string) => void;
  onOrderComplete: (order: Order, updatedSneakers: Sneaker[]) => void;
}

type DrawerTab = 'bag' | 'orders';
type CheckoutStep = 'cart' | 'checkout' | 'confirmed';
type PaymentMethod = 'card' | 'express' | 'cod';

const FREE_SHIPPING_THRESHOLD = 350;
const STANDARD_SHIPPING = 14;
const AUTH_FEE_RATE = 0.03;
const TAX_RATE = 0.07;

function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) return `${digits.slice(0, 2)} / ${digits.slice(2)}`;
  return digits;
}

export function CartCheckoutDrawer({
  open,
  items,
  sneakers,
  orders,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderComplete,
}: CartCheckoutDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('bag');
  const [step, setStep] = useState<CheckoutStep>('cart');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');

  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open && items.length > 0 && step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
  }, [open, items.length, step]);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING;
  const authFee = Number((subtotal * AUTH_FEE_RATE).toFixed(2));
  const tax = Number((subtotal * TAX_RATE).toFixed(2));
  const total = Number((subtotal + shipping + authFee + tax).toFixed(2));
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  const getMaxStock = (sneakerId: string, size: string): number => {
    const s = sneakers.find((sn) => sn.id === sneakerId);
    const sz = s?.sizes.find((entry) => entry.size === size);
    return sz?.stock ?? 0;
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          paymentMethod,
          customer: { fullName, email, address, city, postalCode, country },
          cardNumber,
          cardExpiry,
          cardCvc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Payment could not be processed.');
        setSubmitting(false);
        return;
      }
      setConfirmedOrder(data.order);
      setStep('confirmed');
      onOrderComplete(data.order, data.sneakers);
      setCardNumber('');
      setCardExpiry('');
      setCardCvc('');
    } catch {
      setError('Network error while completing payment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalItemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and checkout"
      className="fixed inset-0 z-50 flex justify-end animate-fade-in"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-white/[0.09] bg-[#111114] shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-4">
            {tab === 'bag' && step === 'checkout' ? (
              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4D4DC] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to bag
              </button>
            ) : (
              <div className="flex items-center gap-1 rounded-md bg-[#18181D] p-1">
                <button
                  type="button"
                  onClick={() => setTab('bag')}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'bag' ? 'bg-[#26262E] text-[#F4F4F6]' : 'text-[#9A9AA3] hover:text-white'
                  }`}
                >
                  Bag ({totalItemCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    tab === 'orders' ? 'bg-[#26262E] text-[#F4F4F6]' : 'text-[#9A9AA3] hover:text-white'
                  }`}
                >
                  Orders ({orders.length})
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-10 w-10 items-center justify-center rounded-md text-[#B4B4BE] hover:bg-white/[0.06] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {tab === 'orders' ? (
            orders.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center py-16">
                <Package className="h-8 w-8 text-[#6E6E78]" aria-hidden="true" />
                <p className="mt-4 text-sm font-medium text-[#F4F4F6]">No orders yet</p>
                <p className="mt-1 max-w-xs text-xs text-[#8C8C96]">
                  Completed purchases appear here with verification status and receipt details.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div
                    key={order.orderNumber}
                    className="rounded-lg border border-white/[0.08] bg-[#16161B] p-4 space-y-3"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-medium text-[#F4F4F6]">
                          Order #{order.orderNumber}
                        </p>
                        <p className="text-xs text-[#8C8C96]">
                          {order.status} · Est. {order.estimatedDelivery}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-medium text-[#F4F4F6] tabular-nums">
                        ${order.total.toFixed(2)}
                      </span>
                    </div>
                    <ul className="space-y-2 border-t border-white/[0.06] pt-3">
                      {order.items.map((item) => (
                        <li
                          key={`${order.orderNumber}-${item.sneakerId}-${item.size}`}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-9 w-11 shrink-0 overflow-hidden rounded bg-[#0D0D10]">
                              <SneakerImage
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[#E4E4E8]">{item.name}</p>
                              <p className="text-[#868690]">
                                {item.size} · Qty {item.quantity}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-[#D4D4DC] tabular-nums shrink-0">
                            ${item.unitPrice * item.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )
          ) : step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-6">
              <div className="flex flex-col items-start">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#22C55E]/15 text-[#22C55E]">
                  <Check className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-display text-3xl font-bold text-[#F4F4F6]">
                  Order Confirmed
                </h2>
                <p className="mt-1 text-sm text-[#B4B4BE]">
                  Order <span className="font-mono text-[#F4F4F6]">#{confirmedOrder.orderNumber}</span> is confirmed and queued for authentication.
                </p>
                <p className="mt-1 text-xs text-[#868690]">
                  Receipt recorded for {confirmedOrder.customer.email} · Ref {confirmedOrder.transactionId}
                </p>
              </div>

              <div className="rounded-lg border border-white/[0.08] bg-[#16161B] p-4">
                <p className="text-xs font-medium text-[#E4E4E8]">Fulfillment progress</p>
                <div className="mt-4 grid grid-cols-4 gap-2 text-[11px]">
                  {['Confirmed', 'Authenticating', 'Shipped', 'Delivered'].map((label, idx) => (
                    <div key={label}>
                      <div
                        className={`h-1 rounded-full ${
                          idx === 0 ? 'bg-[#22C55E]' : 'bg-white/10'
                        }`}
                      />
                      <span
                        className={`mt-2 block truncate ${
                          idx === 0 ? 'text-[#F4F4F6] font-medium' : 'text-[#7A7A85]'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[#9A9AA3]">
                  Estimated delivery: <span className="text-[#E4E4E8]">{confirmedOrder.estimatedDelivery}</span>
                </p>
              </div>

              <div className="space-y-3 border-t border-white/[0.08] pt-4 text-xs">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={`${item.sneakerId}-${item.size}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-[#D4D4DC] truncate">
                      {item.name} ({item.size}) × {item.quantity}
                    </span>
                    <span className="font-mono text-[#F4F4F6] tabular-nums shrink-0">
                      ${item.unitPrice * item.quantity}
                    </span>
                  </div>
                ))}
                <div className="border-t border-white/[0.06] pt-3 space-y-1.5 text-[#9A9AA3]">
                  <div className="flex justify-between">
                    <span>Payment method</span>
                    <span className="text-[#E4E4E8]">{confirmedOrder.paymentSummary}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping to</span>
                    <span className="text-[#E4E4E8] text-right">
                      {confirmedOrder.customer.city}, {confirmedOrder.customer.postalCode}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 text-sm font-semibold text-[#F4F4F6]">
                    <span>Total paid</span>
                    <span className="font-mono tabular-nums">${confirmedOrder.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep('cart');
                    onClose();
                  }}
                  className="flex-1 rounded-md bg-[#E11D2E] py-3 text-sm font-semibold text-white hover:bg-[#C81625] transition-colors cursor-pointer"
                >
                  Continue Shopping
                </button>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="rounded-md border border-white/15 px-4 py-3 text-sm font-medium text-[#E4E4E8] hover:border-white/30 transition-colors cursor-pointer"
                >
                  View Orders
                </button>
              </div>
            </div>
          ) : step === 'checkout' ? (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-[#F4F4F6]">Shipping details</h2>
                <div className="mt-3 space-y-3">
                  <label className="block">
                    <span className="text-xs text-[#9A9AA3]">Full name</span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jordan Mercer"
                      className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#9A9AA3]">Email address</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jordan@example.com"
                      className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#9A9AA3]">Street address</span>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="412 Crosby St, Apt 4B"
                      className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs text-[#9A9AA3]">City</span>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="New York"
                        className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs text-[#9A9AA3]">Postal code</span>
                      <input
                        type="text"
                        required
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="10012"
                        className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="text-xs text-[#9A9AA3]">Country</span>
                    <input
                      type="text"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 text-sm text-[#F4F4F6] focus:border-white/25 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#F4F4F6]">Payment</h2>
                  <span className="text-[11px] text-[#8C8C96]">Test mode · Simulated charge</span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[
                    { id: 'card', label: 'Card', icon: CreditCard },
                    { id: 'express', label: 'Express Pay', icon: Lock },
                    { id: 'cod', label: 'On Delivery', icon: Truck },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id as PaymentMethod)}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-md border py-2.5 px-2 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#E11D2E] bg-[#E11D2E]/10 text-[#F4F4F6]'
                            : 'border-white/10 bg-[#16161B] text-[#9A9AA3] hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span className="whitespace-nowrap">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === 'card' && (
                  <div className="mt-4 space-y-3">
                    <label className="block">
                      <span className="text-xs text-[#9A9AA3]">Card number</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={cardNumber}
                        onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                        placeholder="4242 4242 4242 4242"
                        className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 font-mono text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs text-[#9A9AA3]">Expiry</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                          placeholder="08 / 29"
                          className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 font-mono text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs text-[#9A9AA3]">Security code</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="424"
                          className="mt-1 h-10 w-full rounded-md border border-white/10 bg-[#16161B] px-3 font-mono text-sm text-[#F4F4F6] placeholder:text-[#666670] focus:border-white/25 focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {paymentMethod === 'express' && (
                  <p className="mt-3 rounded-md border border-white/[0.07] bg-[#16161B] p-3 text-xs text-[#B4B4BE]">
                    Simulated one-tap wallet authorization. No external account or real funds will be charged.
                  </p>
                )}

                {paymentMethod === 'cod' && (
                  <p className="mt-3 rounded-md border border-white/[0.07] bg-[#16161B] p-3 text-xs text-[#B4B4BE]">
                    Pay the full verified total of <span className="font-mono text-[#F4F4F6]">${total.toFixed(2)}</span> upon courier delivery after authentication completes.
                  </p>
                )}
              </div>

              {error && (
                <p role="alert" className="rounded-md border border-[#F87171]/30 bg-[#F87171]/10 px-3 py-2.5 text-xs text-[#FCA5A5]">
                  {error}
                </p>
              )}
            </form>
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-16">
              <ShoppingBag className="h-8 w-8 text-[#6E6E78]" aria-hidden="true" />
              <p className="mt-4 text-sm font-medium text-[#F4F4F6]">Your bag is empty</p>
              <p className="mt-1 max-w-xs text-xs text-[#8C8C96]">
                Select any drop from the catalog, pick your US size, and add it to your bag to check out.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-md border border-white/[0.07] bg-[#16161B] px-3.5 py-2.5 text-xs text-[#B4B4BE]">
                {remainingForFreeShipping === 0 ? (
                  <span className="text-[#22C55E]">Complimentary insured shipping unlocked.</span>
                ) : (
                  <span className="tabular-nums">
                    Add <span className="font-mono text-[#F4F4F6]">${remainingForFreeShipping}</span> more for free insured shipping.
                  </span>
                )}
              </div>

              <ul className="divide-y divide-white/[0.07]">
                {items.map((item) => {
                  const maxStock = getMaxStock(item.sneakerId, item.size);
                  const overStock = item.quantity > maxStock;
                  return (
                    <li
                      key={`${item.sneakerId}-${item.size}`}
                      className="flex gap-4 py-4 first:pt-0"
                    >
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md bg-[#16161B]">
                        <SneakerImage
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col justify-between min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#F4F4F6]">
                              {item.name}
                            </p>
                            <p className="mt-0.5 text-xs text-[#8C8C96]">
                              {item.size} · {item.sku}
                            </p>
                            {overStock && (
                              <p className="mt-1 text-[11px] text-[#F59E0B]">
                                Only {maxStock} left in stock
                              </p>
                            )}
                          </div>
                          <span className="font-mono text-sm font-medium text-[#F4F4F6] tabular-nums shrink-0">
                            ${item.unitPrice * item.quantity}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded border border-white/10 bg-[#16161B]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.sneakerId, item.size, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="flex h-8 w-8 items-center justify-center text-[#B4B4BE] hover:text-white cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs text-[#F4F4F6] tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= maxStock}
                              onClick={() => onUpdateQty(item.sneakerId, item.size, 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="flex h-8 w-8 items-center justify-center text-[#B4B4BE] hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.sneakerId, item.size)}
                            aria-label={`Remove ${item.name}`}
                            className="inline-flex items-center gap-1 text-xs text-[#8C8C96] hover:text-[#F87171] transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {tab === 'bag' && items.length > 0 && step !== 'confirmed' && (
          <div className="border-t border-white/[0.08] bg-[#0D0D10] px-6 py-5 space-y-4">
            <div className="space-y-1.5 text-xs text-[#9A9AA3] tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-[#E4E4E8]">${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Insured shipping</span>
                <span className="font-mono text-[#E4E4E8]">
                  {shipping === 0 ? 'Free' : `$${shipping.toFixed(2)}`}
                </span>
              </div>
              {step === 'checkout' && (
                <>
                  <div className="flex justify-between">
                    <span>Authentication fee (3%)</span>
                    <span className="font-mono text-[#E4E4E8]">${authFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated tax (7%)</span>
                    <span className="font-mono text-[#E4E4E8]">${tax.toFixed(2)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between border-t border-white/[0.07] pt-2.5 text-sm font-semibold text-[#F4F4F6]">
                <span>{step === 'checkout' ? 'Total due' : 'Estimated total'}</span>
                <span className="font-mono">
                  ${(step === 'checkout' ? total : subtotal + shipping).toFixed(2)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => {
                  setStep('checkout');
                  setError(null);
                }}
                className="w-full rounded-md bg-[#E11D2E] py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#C81625] cursor-pointer"
              >
                Proceed to Checkout
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#E11D2E] py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#C81625] disabled:opacity-60 cursor-pointer"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                {submitting
                  ? 'Processing Payment...'
                  : paymentMethod === 'cod'
                    ? `Place Order — $${total.toFixed(2)}`
                    : `Pay $${total.toFixed(2)}`}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
