import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  CartItem,
  MarketEvent,
  Order,
  PriceAlert,
  SizeStock,
  Sneaker,
  StreamPayload,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const FREE_SHIPPING_THRESHOLD = 350;
const STANDARD_SHIPPING = 14;
const AUTH_FEE_RATE = 0.03;
const TAX_RATE = 0.07;

const CITIES = [
  'New York',
  'Los Angeles',
  'London',
  'Tokyo',
  'Chicago',
  'Toronto',
  'Paris',
  'Seoul',
  'Miami',
  'Berlin',
];

function buildHistory(base: number, trend: number): { label: string; price: number }[] {
  const labels = [
    '14d', '13d', '12d', '11d', '10d', '9d', '8d',
    '7d', '6d', '5d', '4d', '3d', '2d', 'Now',
  ];
  let current = Math.round(base * (1 - trend / 100));
  return labels.map((label, idx) => {
    if (idx === labels.length - 1) return { label, price: base };
    const wave = Math.sin(idx * 0.9) * (base * 0.018);
    const step = ((base - current) / (labels.length - idx)) * 0.85;
    current = Math.max(80, Math.round(current + step + wave * 0.35));
    return { label, price: current };
  });
}

function buildSizes(base: number, stocks: number[]): SizeStock[] {
  const labels = ['US 7', 'US 8', 'US 8.5', 'US 9', 'US 9.5', 'US 10', 'US 10.5', 'US 11', 'US 12', 'US 13'];
  const offsets = [20, 10, 5, 0, 0, -5, 5, 10, 25, 40];
  return labels.map((size, i) => ({
    size,
    price: Math.max(90, base + offsets[i]),
    stock: stocks[i] ?? 1,
  }));
}

function recomputeSneakerMetrics(sneaker: Sneaker, baselineAsk: number): void {
  const inStockSizes = sneaker.sizes.filter((s) => s.stock > 0);
  sneaker.totalStock = sneaker.sizes.reduce((sum, s) => sum + s.stock, 0);
  if (inStockSizes.length > 0) {
    sneaker.lowestAsk = Math.min(...inStockSizes.map((s) => s.price));
  }
  sneaker.highestBid = Math.max(70, Math.round(sneaker.lowestAsk * 0.93));
  const pct = ((sneaker.lowestAsk - baselineAsk) / baselineAsk) * 100;
  sneaker.change24h = Number(pct.toFixed(1));
  sneaker.updatedAt = Date.now();
}

const initialBaselines: Record<string, number> = {
  'aj1-chicago': 420,
  'aj4-bred': 312,
  'am97-silver': 218,
  'dunk-panda': 134,
  'aj1-olive': 246,
  'dunk-cobalt': 152,
};

const sneakers: Sneaker[] = [
  {
    id: 'aj1-chicago',
    sku: 'DZ5485-612',
    brand: 'Jordan',
    silhouette: 'High Top',
    name: "Air Jordan 1 High 'Chicago'",
    colorway: 'Varsity Red / Black / White',
    releaseYear: 2022,
    retailPrice: 180,
    lowestAsk: 435,
    highestBid: 405,
    lastSale: 438,
    change24h: 3.6,
    totalStock: 0,
    image: '/src/assets/images/hero_jordan1_chicago_1798321610318.jpg',
    isHeroFeature: true,
    heroCaption: 'Tumbled leather panels, crisp white midsoles, and 1985 court proportions. Verified deadstock ready to ship.',
    heroAngle: 'wide',
    description: 'The unmistakable Varsity Red, white, and black high-top returns with full-grain tumbled leather, clean contrast stitching, and classic woven nylon tongue tagging.',
    materials: 'Full-grain leather upper, nylon tongue, encapsulated Air-Sole unit, rubber cupsole.',
    sizes: buildSizes(440, [2, 1, 3, 2, 0, 4, 2, 2, 1, 1]),
    priceHistory: buildHistory(435, 3.6),
    updatedAt: Date.now(),
  },
  {
    id: 'aj4-bred',
    sku: 'FV5029-006',
    brand: 'Jordan',
    silhouette: 'Mid Top',
    name: "Air Jordan 4 'Bred Reimagined'",
    colorway: 'Black / Fire Red / Cement Grey',
    releaseYear: 2024,
    retailPrice: 215,
    lowestAsk: 305,
    highestBid: 284,
    lastSale: 308,
    change24h: -2.2,
    totalStock: 0,
    image: '/src/assets/images/shoe_jordan4_bred_1798321610664.jpg',
    isHeroFeature: true,
    heroCaption: 'Supple black tumbled leather replaces classic nubuck, paired with speckled cement wings and Fire Red mesh depth.',
    heroAngle: 'dolly',
    description: 'An enduring 1989 silhouette reworked in durable tumbled black leather with signature grey eyelets, crimson quarter netting accents, and a visible heel Air window.',
    materials: 'Tumbled leather upper, TPU lace wings, polyurethane midsole with visible Air.',
    sizes: buildSizes(310, [1, 2, 2, 3, 2, 1, 0, 2, 1, 0]),
    priceHistory: buildHistory(305, -2.2),
    updatedAt: Date.now(),
  },
  {
    id: 'am97-silver',
    sku: 'DM0028-002',
    brand: 'Nike',
    silhouette: 'Runner',
    name: "Air Max 97 'Silver Bullet'",
    colorway: 'Metallic Silver / Varsity Red',
    releaseYear: 2022,
    retailPrice: 185,
    lowestAsk: 224,
    highestBid: 208,
    lastSale: 222,
    change24h: 2.8,
    totalStock: 0,
    image: '/src/assets/images/shoe_airmax_silver_1798321611476.jpg',
    isHeroFeature: true,
    heroCaption: 'Reflective ripple-line overlays modeled after high-speed rail above a full-length visible Air cushioning unit.',
    heroAngle: 'macro',
    description: 'Sleek metallic silver synthetic overlays wrap breathable mesh with crisp varsity red embroidery and uninterrupted full-length Air cushioning from heel to toe.',
    materials: 'Synthetic metallic leather, breathable mesh, reflective piping, full-length Air unit.',
    sizes: buildSizes(229, [2, 3, 1, 2, 2, 3, 1, 1, 2, 1]),
    priceHistory: buildHistory(224, 2.8),
    updatedAt: Date.now(),
  },
  {
    id: 'dunk-panda',
    sku: 'DD1391-100',
    brand: 'Nike',
    silhouette: 'Low Top',
    name: "Nike Dunk Low 'Panda'",
    colorway: 'White / Black',
    releaseYear: 2021,
    retailPrice: 115,
    lowestAsk: 128,
    highestBid: 119,
    lastSale: 130,
    change24h: -4.5,
    totalStock: 0,
    image: '/src/assets/images/shoe_dunk_panda_1798321610271.jpg',
    description: 'Everyday two-tone court classic pairing a clean white leather base with sharp pebbled black overlays, padded low-cut collar, and durable traction tread.',
    materials: 'Pebbled leather upper, perforated toe box, foam midsole, rubber pivot-circle outsole.',
    sizes: buildSizes(133, [4, 5, 3, 6, 4, 5, 3, 4, 2, 1]),
    priceHistory: buildHistory(128, -4.5),
    updatedAt: Date.now(),
  },
  {
    id: 'aj1-olive',
    sku: 'DZ4137-106',
    brand: 'Jordan',
    silhouette: 'Low Top',
    name: "Air Jordan 1 Low 'Medium Olive'",
    colorway: 'Medium Olive / Sail / Black',
    releaseYear: 2024,
    retailPrice: 150,
    lowestAsk: 258,
    highestBid: 240,
    lastSale: 255,
    change24h: 4.9,
    totalStock: 0,
    image: '/src/assets/images/shoe_jordan1_olive_1798321611368.jpg',
    description: 'Muted olive brushed suede wraps the upper with a crisp sail leather swoosh and stitched cream midsole for an understated low-profile rotation staple.',
    materials: 'Brushed suede upper, smooth leather swoosh, stitched rubber cupsole.',
    sizes: buildSizes(263, [1, 1, 2, 1, 0, 2, 1, 1, 1, 0]),
    priceHistory: buildHistory(258, 4.9),
    updatedAt: Date.now(),
  },
  {
    id: 'dunk-cobalt',
    sku: 'DD1391-001',
    brand: 'Nike',
    silhouette: 'Low Top',
    name: "Nike Dunk Low 'Hyper Cobalt'",
    colorway: 'Cobalt / Black / White',
    releaseYear: 2024,
    retailPrice: 120,
    lowestAsk: 156,
    highestBid: 145,
    lastSale: 154,
    change24h: 2.6,
    totalStock: 0,
    image: '/src/assets/images/shoe_dunk_cobalt_1798321611907.jpg',
    description: 'Archival basketball low-top dressed in deep cobalt blue and matte black leather overlays over a crisp white toe box with outlined swoosh piping.',
    materials: 'Smooth leather upper, perforated toe box, foam midsole, cobalt rubber outsole.',
    sizes: buildSizes(161, [2, 2, 1, 3, 2, 2, 2, 1, 0, 1]),
    priceHistory: buildHistory(156, 2.6),
    updatedAt: Date.now(),
  },
];

for (const s of sneakers) {
  recomputeSneakerMetrics(s, initialBaselines[s.id]);
}

const now = Date.now();
const marketFeed: MarketEvent[] = [
  {
    id: crypto.randomUUID(),
    type: 'sale',
    sneakerId: 'aj1-chicago',
    sneakerName: "Air Jordan 1 High 'Chicago'",
    size: 'US 10',
    price: 438,
    city: 'New York',
    timestamp: now - 42_000,
  },
  {
    id: crypto.randomUUID(),
    type: 'price_drop',
    sneakerId: 'aj4-bred',
    sneakerName: "Air Jordan 4 'Bred Reimagined'",
    size: 'US 9.5',
    price: 305,
    delta: -8,
    city: 'Tokyo',
    timestamp: now - 118_000,
  },
  {
    id: crypto.randomUUID(),
    type: 'sale',
    sneakerId: 'aj1-olive',
    sneakerName: "Air Jordan 1 Low 'Medium Olive'",
    size: 'US 9',
    price: 263,
    city: 'London',
    timestamp: now - 210_000,
  },
  {
    id: crypto.randomUUID(),
    type: 'restock',
    sneakerId: 'am97-silver',
    sneakerName: "Air Max 97 'Silver Bullet'",
    size: 'US 10',
    price: 224,
    city: 'Los Angeles',
    timestamp: now - 340_000,
  },
  {
    id: crypto.randomUUID(),
    type: 'sale',
    sneakerId: 'dunk-panda',
    sneakerName: "Nike Dunk Low 'Panda'",
    size: 'US 8.5',
    price: 130,
    city: 'Chicago',
    timestamp: now - 460_000,
  },
];

const alerts: PriceAlert[] = [
  {
    id: crypto.randomUUID(),
    sneakerId: 'aj1-chicago',
    sneakerName: "Air Jordan 1 High 'Chicago'",
    sneakerImage: sneakers[0].image,
    size: 'US 10',
    targetPrice: 410,
    email: 'collector@hypekicks.store',
    status: 'active',
    createdAt: now - 3_600_000,
  },
  {
    id: crypto.randomUUID(),
    sneakerId: 'aj4-bred',
    sneakerName: "Air Jordan 4 'Bred Reimagined'",
    sneakerImage: sneakers[1].image,
    size: 'Any',
    targetPrice: 290,
    email: 'collector@hypekicks.store',
    status: 'active',
    createdAt: now - 1_800_000,
  },
];

const orders: Order[] = [];
const sseClients = new Set<Response>();

function broadcast(payload: StreamPayload): void {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

function pushFeedEvent(event: MarketEvent): void {
  marketFeed.unshift(event);
  if (marketFeed.length > 30) {
    marketFeed.pop();
  }
}

function evaluateAlertsForSneaker(sneaker: Sneaker): PriceAlert[] {
  const triggered: PriceAlert[] = [];
  for (const alert of alerts) {
    if (alert.status !== 'active' || alert.sneakerId !== sneaker.id) continue;
    let relevantPrice: number | null = null;
    if (alert.size === 'Any') {
      if (sneaker.totalStock > 0) relevantPrice = sneaker.lowestAsk;
    } else {
      const sz = sneaker.sizes.find((s) => s.size === alert.size);
      if (sz && sz.stock > 0) relevantPrice = sz.price;
    }
    if (relevantPrice !== null && relevantPrice <= alert.targetPrice) {
      alert.status = 'triggered';
      alert.triggeredAt = Date.now();
      alert.triggeredPrice = relevantPrice;
      triggered.push(alert);
      broadcast({ kind: 'alert_triggered', alert: { ...alert } });
    }
  }
  return triggered;
}

function updatePriceHistory(sneaker: Sneaker): void {
  const last = sneaker.priceHistory[sneaker.priceHistory.length - 1];
  if (last) {
    last.price = sneaker.lowestAsk;
  }
}

setInterval(() => {
  if (sseClients.size === 0) return;

  const sneaker = sneakers[Math.floor(Math.random() * sneakers.length)];
  const inStock = sneaker.sizes.filter((s) => s.stock > 0);
  if (inStock.length === 0) return;

  const chosenSize = inStock[Math.floor(Math.random() * inStock.length)];
  const roll = Math.random();
  const city = CITIES[Math.floor(Math.random() * CITIES.length)];

  let event: MarketEvent;

  if (roll < 0.42) {
    const drop = Math.max(2, Math.round(chosenSize.price * (0.008 + Math.random() * 0.014)));
    chosenSize.price = Math.max(Math.round(sneaker.retailPrice * 0.9), chosenSize.price - drop);
    recomputeSneakerMetrics(sneaker, initialBaselines[sneaker.id]);
    updatePriceHistory(sneaker);
    event = {
      id: crypto.randomUUID(),
      type: 'price_drop',
      sneakerId: sneaker.id,
      sneakerName: sneaker.name,
      size: chosenSize.size,
      price: chosenSize.price,
      delta: -drop,
      city,
      timestamp: Date.now(),
    };
  } else if (roll < 0.78) {
    const rise = Math.max(2, Math.round(chosenSize.price * (0.006 + Math.random() * 0.012)));
    chosenSize.price = Math.min(Math.round(initialBaselines[sneaker.id] * 1.45), chosenSize.price + rise);
    sneaker.lastSale = chosenSize.price;
    recomputeSneakerMetrics(sneaker, initialBaselines[sneaker.id]);
    updatePriceHistory(sneaker);
    event = {
      id: crypto.randomUUID(),
      type: Math.random() < 0.55 ? 'sale' : 'price_rise',
      sneakerId: sneaker.id,
      sneakerName: sneaker.name,
      size: chosenSize.size,
      price: chosenSize.price,
      delta: rise,
      city,
      timestamp: Date.now(),
    };
  } else if (roll < 0.9 && chosenSize.stock > 1) {
    chosenSize.stock -= 1;
    sneaker.lastSale = chosenSize.price;
    recomputeSneakerMetrics(sneaker, initialBaselines[sneaker.id]);
    event = {
      id: crypto.randomUUID(),
      type: 'sale',
      sneakerId: sneaker.id,
      sneakerName: sneaker.name,
      size: chosenSize.size,
      price: chosenSize.price,
      city,
      timestamp: Date.now(),
    };
  } else {
    const targetSize = sneaker.sizes[Math.floor(Math.random() * sneaker.sizes.length)];
    targetSize.stock = Math.min(8, targetSize.stock + 1);
    recomputeSneakerMetrics(sneaker, initialBaselines[sneaker.id]);
    event = {
      id: crypto.randomUUID(),
      type: 'restock',
      sneakerId: sneaker.id,
      sneakerName: sneaker.name,
      size: targetSize.size,
      price: targetSize.price,
      city,
      timestamp: Date.now(),
    };
  }

  pushFeedEvent(event);
  broadcast({ kind: 'market_tick', sneaker: { ...sneaker, sizes: sneaker.sizes.map((s) => ({ ...s })) }, event });
  evaluateAlertsForSneaker(sneaker);
}, 5200);

function calculateTotals(items: { sneaker: Sneaker; size: SizeStock; quantity: number }[]) {
  const subtotal = items.reduce((sum, i) => sum + i.size.price * i.quantity, 0);
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : STANDARD_SHIPPING;
  const authFee = Number((subtotal * AUTH_FEE_RATE).toFixed(2));
  const tax = Number((subtotal * TAX_RATE).toFixed(2));
  const total = Number((subtotal + shipping + authFee + tax).toFixed(2));
  return { subtotal, shipping, authFee, tax, total, freeShippingThreshold: FREE_SHIPPING_THRESHOLD };
}

function validateCart(rawItems: unknown):
  | { ok: true; resolved: { sneaker: Sneaker; size: SizeStock; quantity: number }[] }
  | { ok: false; error: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Your bag is empty.' };
  }
  const resolved: { sneaker: Sneaker; size: SizeStock; quantity: number }[] = [];
  for (const item of rawItems as CartItem[]) {
    if (!item || typeof item.sneakerId !== 'string' || typeof item.size !== 'string') {
      return { ok: false, error: 'Invalid bag item.' };
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      return { ok: false, error: 'Invalid item quantity.' };
    }
    const sneaker = sneakers.find((s) => s.id === item.sneakerId);
    if (!sneaker) {
      return { ok: false, error: 'One or more sneakers are no longer available.' };
    }
    const size = sneaker.sizes.find((s) => s.size === item.size);
    if (!size) {
      return { ok: false, error: `Selected size ${item.size} is unavailable.` };
    }
    if (size.stock < qty) {
      return {
        ok: false,
        error: `Only ${size.stock} pair${size.stock === 1 ? '' : 's'} of ${sneaker.name} (${size.size}) left in stock.`,
      };
    }
    resolved.push({ sneaker, size, quantity: qty });
  }
  return { ok: true, resolved };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/sneakers', (_req: Request, res: Response) => {
    res.json({ sneakers });
  });

  app.get('/api/market/feed', (_req: Request, res: Response) => {
    res.json({ feed: marketFeed.slice(0, 14) });
  });

  app.get('/api/market/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    const connected: StreamPayload = { kind: 'connected', timestamp: Date.now() };
    res.write(`data: ${JSON.stringify(connected)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 20_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  app.post('/api/market/simulate-drop', (req: Request, res: Response) => {
    const sneakerId = typeof req.body?.sneakerId === 'string' ? req.body.sneakerId : sneakers[0].id;
    const sneaker = sneakers.find((s) => s.id === sneakerId);
    if (!sneaker) {
      res.status(404).json({ error: 'Sneaker not found.' });
      return;
    }

    let minDelta = 0;
    for (const sz of sneaker.sizes) {
      const drop = Math.max(8, Math.round(sz.price * 0.085));
      sz.price = Math.max(Math.round(sneaker.retailPrice * 0.8), sz.price - drop);
      if (minDelta === 0 || drop < minDelta) minDelta = drop;
      if (sz.stock === 0 && Math.random() < 0.35) sz.stock = 1;
    }
    recomputeSneakerMetrics(sneaker, initialBaselines[sneaker.id]);
    updatePriceHistory(sneaker);

    const event: MarketEvent = {
      id: crypto.randomUUID(),
      type: 'price_drop',
      sneakerId: sneaker.id,
      sneakerName: sneaker.name,
      size: 'US 10',
      price: sneaker.lowestAsk,
      delta: -minDelta,
      city: 'Flash Ask',
      timestamp: Date.now(),
    };
    pushFeedEvent(event);
    broadcast({ kind: 'market_tick', sneaker: { ...sneaker, sizes: sneaker.sizes.map((s) => ({ ...s })) }, event });
    const triggered = evaluateAlertsForSneaker(sneaker);

    res.json({ sneaker, event, triggeredCount: triggered.length });
  });

  app.get('/api/alerts', (_req: Request, res: Response) => {
    res.json({ alerts });
  });

  app.post('/api/alerts', (req: Request, res: Response) => {
    const sneakerId = typeof req.body?.sneakerId === 'string' ? req.body.sneakerId : '';
    const size = typeof req.body?.size === 'string' && req.body.size.trim() ? req.body.size.trim() : 'Any';
    const targetPrice = Number(req.body?.targetPrice);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';

    const sneaker = sneakers.find((s) => s.id === sneakerId);
    if (!sneaker) {
      res.status(400).json({ error: 'Please choose a valid sneaker.' });
      return;
    }
    if (!Number.isFinite(targetPrice) || targetPrice < 50 || targetPrice > 5000) {
      res.status(400).json({ error: 'Enter a target price between $50 and $5,000.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const alert: PriceAlert = {
      id: crypto.randomUUID(),
      sneakerId: sneaker.id,
      sneakerName: sneaker.name,
      sneakerImage: sneaker.image,
      size,
      targetPrice: Math.round(targetPrice),
      email,
      status: 'active',
      createdAt: Date.now(),
    };
    alerts.unshift(alert);
    evaluateAlertsForSneaker(sneaker);

    res.status(201).json({ alert });
  });

  app.delete('/api/alerts/:id', (req: Request, res: Response) => {
    const idx = alerts.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    alerts.splice(idx, 1);
    res.json({ deleted: true });
  });

  app.post('/api/alerts/:id/rearm', (req: Request, res: Response) => {
    const alert = alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const sneaker = sneakers.find((s) => s.id === alert.sneakerId);
    alert.status = 'active';
    alert.triggeredAt = undefined;
    alert.triggeredPrice = undefined;
    if (sneaker && alert.targetPrice >= sneaker.lowestAsk) {
      alert.targetPrice = Math.max(50, sneaker.lowestAsk - 15);
    }
    res.json({ alert });
  });

  app.post('/api/checkout/intent', (req: Request, res: Response) => {
    const check = validateCart(req.body?.items);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const totals = calculateTotals(check.resolved);
    res.json({
      intentId: `pi_hk_${crypto.randomBytes(8).toString('hex')}`,
      ...totals,
    });
  });

  app.post('/api/checkout/confirm', (req: Request, res: Response) => {
    const check = validateCart(req.body?.items);
    if (!check.ok) {
      res.status(409).json({ error: check.error });
      return;
    }

    const customer = req.body?.customer;
    if (
      !customer ||
      typeof customer.fullName !== 'string' ||
      customer.fullName.trim().length < 2 ||
      typeof customer.email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim()) ||
      typeof customer.address !== 'string' ||
      customer.address.trim().length < 4 ||
      typeof customer.city !== 'string' ||
      customer.city.trim().length < 2 ||
      typeof customer.postalCode !== 'string' ||
      customer.postalCode.trim().length < 3
    ) {
      res.status(400).json({ error: 'Please complete all required shipping fields.' });
      return;
    }

    const paymentMethod = req.body?.paymentMethod;
    if (paymentMethod !== 'card' && paymentMethod !== 'express' && paymentMethod !== 'cod') {
      res.status(400).json({ error: 'Select a valid payment method.' });
      return;
    }

    let paymentSummary = 'Cash on Delivery';
    if (paymentMethod === 'card') {
      const digits = String(req.body?.cardNumber ?? '').replace(/\D/g, '');
      const expiry = String(req.body?.cardExpiry ?? '').trim();
      const cvc = String(req.body?.cardCvc ?? '').replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19) {
        res.status(400).json({ error: 'Enter a valid 16-digit card number.' });
        return;
      }
      if (!/^\d{2}\s*\/\s*\d{2}$/.test(expiry)) {
        res.status(400).json({ error: 'Enter card expiry as MM / YY.' });
        return;
      }
      if (cvc.length < 3 || cvc.length > 4) {
        res.status(400).json({ error: 'Enter a valid 3 or 4 digit security code.' });
        return;
      }
      paymentSummary = `Card ending in ${digits.slice(-4)}`;
    } else if (paymentMethod === 'express') {
      paymentSummary = 'Express Pay (Simulated)';
    }

    const totals = calculateTotals(check.resolved);

    for (const entry of check.resolved) {
      entry.size.stock -= entry.quantity;
      entry.sneaker.lastSale = entry.size.price;
      recomputeSneakerMetrics(entry.sneaker, initialBaselines[entry.sneaker.id]);
      const event: MarketEvent = {
        id: crypto.randomUUID(),
        type: 'sale',
        sneakerId: entry.sneaker.id,
        sneakerName: entry.sneaker.name,
        size: entry.size.size,
        price: entry.size.price,
        city: customer.city.trim(),
        timestamp: Date.now(),
      };
      pushFeedEvent(event);
      broadcast({
        kind: 'inventory_update',
        sneaker: { ...entry.sneaker, sizes: entry.sneaker.sizes.map((s) => ({ ...s })) },
        event,
      });
    }

    const deliveryStart = new Date(Date.now() + 4 * 86_400_000);
    const deliveryEnd = new Date(Date.now() + 6 * 86_400_000);
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const order: Order = {
      orderNumber: `HK-${Math.floor(10000 + Math.random() * 90000)}`,
      transactionId: `ch_${crypto.randomBytes(6).toString('hex')}`,
      status: 'Confirmed',
      paymentMethod,
      paymentSummary,
      customer: {
        fullName: customer.fullName.trim(),
        email: customer.email.trim(),
        address: customer.address.trim(),
        city: customer.city.trim(),
        postalCode: customer.postalCode.trim(),
        country: typeof customer.country === 'string' && customer.country.trim() ? customer.country.trim() : 'United States',
      },
      items: check.resolved.map((r) => ({
        sneakerId: r.sneaker.id,
        name: r.sneaker.name,
        image: r.sneaker.image,
        size: r.size.size,
        unitPrice: r.size.price,
        quantity: r.quantity,
      })),
      subtotal: totals.subtotal,
      shipping: totals.shipping,
      authFee: totals.authFee,
      tax: totals.tax,
      total: totals.total,
      estimatedDelivery: `${fmt(deliveryStart)} – ${fmt(deliveryEnd)}`,
      createdAt: Date.now(),
    };

    orders.unshift(order);
    res.status(201).json({ order, sneakers });
  });

  app.get('/api/orders', (_req: Request, res: Response) => {
    res.json({ orders });
  });

  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HypeKicks server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
