export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type DiscountType = 'percentage' | 'fixed';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string | null;
  categoryName?: string;
  price: number;
  compareAtPrice: number | null;
  description: string;
  notesTop: string;
  notesHeart: string;
  notesBase: string;
  volumeMl: number;
  concentration: string;
  stock: number;
  imageUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Offer {
  id: string;
  title: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  description: string;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface PublicOffer {
  id: string;
  title: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount: number;
  description: string;
  expiresAt: string | null;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string | null;
  productName: string;
  productImage: string;
  volumeMl: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  city: string;
  address: string;
  notes: string;
  offerCode: string;
  subtotal: number;
  discountAmount: number;
  shippingAmount: number;
  total: number;
  status: OrderStatus;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  volumeMl: number;
  concentration: string;
  imageUrl: string;
  stock: number;
  quantity: number;
}

export interface StorefrontPayload {
  categories: Category[];
  products: Product[];
  featuredOffers: PublicOffer[];
  shippingFee: number;
  freeShippingThreshold: number;
}

export interface AdminAuthStatus {
  setupRequired: boolean;
  envPasswordActive: boolean;
  authenticated: boolean;
}

export interface AdminDashboardSummary {
  totalProducts: number;
  totalCategories: number;
  totalOrders: number;
  pendingOrders: number;
  totalRevenue: number;
  activeOffers: number;
  unreadMessages: number;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'قيد الانتظار',
  confirmed: 'مؤكد',
  processing: 'قيد التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي',
};

export const FREE_SHIPPING_THRESHOLD = 500;
export const STANDARD_SHIPPING_FEE = 25;
