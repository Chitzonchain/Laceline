export interface SizeStock {
  size: string;
  price: number;
  stock: number;
}

export interface PricePoint {
  label: string;
  price: number;
}

export interface Sneaker {
  id: string;
  sku: string;
  brand: 'Jordan' | 'Nike';
  silhouette: string;
  name: string;
  colorway: string;
  releaseYear: number;
  retailPrice: number;
  lowestAsk: number;
  highestBid: number;
  lastSale: number;
  change24h: number;
  totalStock: number;
  image: string;
  isHeroFeature?: boolean;
  heroCaption?: string;
  heroAngle?: 'wide' | 'macro' | 'dolly';
  description: string;
  materials: string;
  sizes: SizeStock[];
  priceHistory: PricePoint[];
  updatedAt: number;
}

export interface MarketEvent {
  id: string;
  type: 'sale' | 'price_drop' | 'price_rise' | 'restock';
  sneakerId: string;
  sneakerName: string;
  size: string;
  price: number;
  delta?: number;
  city: string;
  timestamp: number;
}

export interface PriceAlert {
  id: string;
  sneakerId: string;
  sneakerName: string;
  sneakerImage: string;
  size: string;
  targetPrice: number;
  email: string;
  status: 'active' | 'triggered';
  createdAt: number;
  triggeredAt?: number;
  triggeredPrice?: number;
}

export interface CartItem {
  sneakerId: string;
  name: string;
  brand: string;
  sku: string;
  image: string;
  size: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderItem {
  sneakerId: string;
  name: string;
  image: string;
  size: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  orderNumber: string;
  transactionId: string;
  status: 'Confirmed' | 'Authenticating' | 'Shipped' | 'Delivered';
  paymentMethod: 'card' | 'express' | 'cod';
  paymentSummary: string;
  customer: {
    fullName: string;
    email: string;
    address: string;
    city: string;
    postalCode: string;
    country: string;
  };
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  authFee: number;
  tax: number;
  total: number;
  estimatedDelivery: string;
  createdAt: number;
}

export type StreamPayload =
  | { kind: 'connected'; timestamp: number }
  | { kind: 'market_tick'; sneaker: Sneaker; event: MarketEvent }
  | { kind: 'inventory_update'; sneaker: Sneaker; event: MarketEvent }
  | { kind: 'alert_triggered'; alert: PriceAlert };
