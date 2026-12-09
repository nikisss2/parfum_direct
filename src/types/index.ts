export type Category = 'niche' | 'arabian' | 'luxury' | string;
export type Gender = 'unisex' | 'female' | 'male';

export type ProductKind = 'perfume' | 'skincare' | 'haircare' | 'makeup' | 'bodycare';

export interface VolumeOption {
  type: string;
  label: string;
  volumeMl: number;
  price: number;
  costPrice?: number;
  inStock: boolean;
}

export interface PerfumeNotes {
  top: string[];
  heart: string[];
  base: string[];
}

export interface Perfume {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  brand: string;
  kind: ProductKind;
  kindLabel: string;
  category: Category;
  categoryName: string;
  gender: Gender;
  genderLabel: string;
  concentration: string;
  analogOf?: string;
  description: string;
  images: string[];
  notes: PerfumeNotes;
  allNotes: string[];
  longevity?: number;
  sillage?: 'Интимный' | 'Средний' | 'Заметный' | 'Шлейфовый';
  isHit?: boolean;
  isNew?: boolean;
  rating: number;
  reviewsCount: number;
  minPrice?: number;
  oldPrice?: number;
  discountPercent?: number;
  volumes: VolumeOption[];
}

export interface CartItem {
  id: string;
  perfumeId: string;
  name: string;
  brand: string;
  image: string;
  volumeType: string;
  volumeLabel: string;
  volumeMl: number;
  price: number;
  quantity: number;
}

export interface OrderItem {
  name: string;
  brand: string;
  volumeLabel: string;
  volume?: string;
  price: number;
  quantity: number;
  image: string;
}

export type OrderStatus = 'paid' | 'assembling' | 'sent' | 'delivered' | 'cancelled';

export type ConfirmationChannel = 'telegram' | 'whatsapp' | 'max' | 'email' | 'sms';

export const CONFIRMATION_CHANNEL_LABELS: Record<ConfirmationChannel, string> = {
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  max: 'MAX',
  email: 'Почта (Email)',
  sms: 'SMS / Телефон',
};

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string;
  date: string;
  createdAt?: string;
  updatedAt?: string;
  items: OrderItem[];
  subtotal?: number;
  totalAmount: number;
  total?: number;
  discount: number;
  bonusUsed?: number;
  promoCode?: string;
  deliveryMethod: string;
  deliveryPrice: number;
  deliveryCost?: number;
  status: OrderStatus;
  statusLabel: string;
  trackingNumber?: string;
  paymentMethod: string;
  confirmationChannel?: ConfirmationChannel;
  isPaid: boolean;
  paidAt?: string;
  recipient: {
    fullName: string;
    phone: string;
    telegram?: string;
    email: string;
    city: string;
    address: string;
    comment?: string;
  };
  delivery?: {
    method: string;
    city: string;
    address: string;
    comment?: string;
  };
  isMasked?: boolean;
  isOwner?: boolean;
}

export interface SavedAddress {
  id: string;
  label: string;
  type: 'cdek_pvz' | 'yandex_pvz' | 'ozon_pvz' | 'courier';
  city: string;
  address: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  defaultAddress: string;
  savedAddresses: SavedAddress[];
  role?: 'client' | 'admin';
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'error';
  title: string;
  message: string;
  image?: string;
}

export const PRODUCT_KIND_OPTIONS: { id: ProductKind; label: string }[] = [
  { id: 'perfume', label: 'Парфюмерия' },
  { id: 'skincare', label: 'Уход за кожей' },
  { id: 'haircare', label: 'Уход за волосами' },
  { id: 'makeup', label: 'Макияж' },
  { id: 'bodycare', label: 'Уход за телом' },
];

export type PromoCodeType = 'fixed' | 'percent';

export interface PromoCode {
  id: string;
  code: string;
  type: PromoCodeType;
  value: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromoCodeValidationResult {
  ok: boolean;
  valid: boolean;
  error?: string;
  type?: PromoCodeType;
  value?: number;
  discountAmount?: number;
  isCertificate?: boolean;
  label?: string;
  promocode?: {
    id: string;
    code: string;
    type: PromoCodeType;
    value: number;
    discount: number;
    finalTotal: number;
    minOrderAmount: number;
    description: string | null;
    isCertificate?: boolean;
    label?: string;
  };
}
