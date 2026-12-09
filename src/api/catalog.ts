import type { Perfume, ProductKind, Gender, PromoCode, PromoCodeType, PromoCodeValidationResult } from '../types';
import { safeGetItem } from '../utils/storage';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

export interface CatalogListItem {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  kind: ProductKind;
  kindLabel: string;
  category: string;
  categoryName: string;
  gender: Gender;
  genderLabel: string;
  analogOf?: string;
  minPrice: number;
  oldPrice?: number;
  discountPercent?: number;
  image: string;
  isHit?: boolean;
  isNew?: boolean;
  rating: number;
  reviewsCount: number;
  volumes: Perfume['volumes'];
  notes?: Perfume['notes'];
  allNotes?: string[];
}

export interface CatalogMeta {
  importedAt: string;
  sourceFile: string;
  count: number;
  kinds: string[];
  priceMax: number;
}

export interface ProductsResponse {
  items: CatalogListItem[];
  total: number;
  page: number;
  limit: number;
  meta: CatalogMeta;
}

export interface CollectionSummary {
  slug: string;
  id: string;
  title: string;
  shortTitle: string;
  badge: string;
  description: string;
  notesPill: string[];
  count: number;
  withPhotoCount: number;
  previewImages: string[];
}

export interface CollectionProductsResponse {
  ok: boolean;
  collection: CollectionSummary;
  items: CatalogListItem[];
  total: number;
  page: number;
  limit: number;
  meta: CatalogMeta;
}

export interface GiftCertificate {
  id: string;
  code: string;
  amount: number;
  recipientName: string;
  note: string;
  isActive: boolean;
  maxUses: number;
  usedCount: number;
  usedOrderNumber: string | null;
  usedAt: string | null;
  expiresAt: string | null;
  createdBy: string | null;
  createdAt: string;
  status: 'active' | 'used' | 'expired' | 'revoked';
}

export type ProductsQuery = {
  page?: number;
  limit?: number;
  q?: string;
  kind?: ProductKind | 'all';
  category?: string;
  collection?: string;
  gender?: Gender | 'all';
  brands?: string[];
  notes?: string[];
  maxPrice?: number;
  sort?: 'popular' | 'price_asc' | 'price_desc' | 'rating' | 'new';
  isHit?: boolean;
  isNew?: boolean;
  isSale?: boolean;
  isAnalog?: boolean;
};

function buildQuery(params: ProductsQuery): string {
  const sp = new URLSearchParams();
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.q) sp.set('q', params.q);
  if (params.kind && params.kind !== 'all') sp.set('kind', params.kind);
  if (params.category && params.category !== 'all') sp.set('category', params.category);
  if (params.collection) sp.set('collection', params.collection);
  if (params.gender && params.gender !== 'all') sp.set('gender', params.gender);
  if (params.brands?.length) sp.set('brands', params.brands.join(','));
  if (params.notes?.length) sp.set('notes', params.notes.join(','));
  if (params.maxPrice != null) sp.set('maxPrice', String(params.maxPrice));
  if (params.sort) sp.set('sort', params.sort);
  if (params.isHit) sp.set('isHit', '1');
  if (params.isNew) sp.set('isNew', '1');
  if (params.isSale) sp.set('isSale', '1');
  if (params.isAnalog) sp.set('isAnalog', '1');
  return sp.toString();
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function listItemToPerfume(item: CatalogListItem): Perfume {
  return {
    id: item.id,
    slug: item.slug,
    sku: item.sku,
    name: item.name,
    brand: item.brand,
    kind: item.kind,
    kindLabel: item.kindLabel,
    category: item.category as Perfume['category'],
    categoryName: item.categoryName,
    gender: item.gender,
    genderLabel: item.genderLabel,
    concentration: item.kind === 'perfume' ? 'Eau de Parfum' : '',
    analogOf: item.analogOf,
    description: '',
    images: [item.image || '/assets/placeholder-product.svg'],
    notes: item.notes || { top: [], heart: [], base: [] },
    allNotes: item.allNotes || [],
    longevity: item.kind === 'perfume' ? 4 : undefined,
    sillage: item.kind === 'perfume' ? 'Средний' : undefined,
    isHit: item.isHit,
    isNew: item.isNew,
    rating: Math.max(4.8, Math.min(5.0, Number((item.rating || 4.9).toFixed(1)))),
    reviewsCount: item.reviewsCount,
    minPrice: item.minPrice,
    oldPrice: item.oldPrice,
    discountPercent: item.discountPercent,
    volumes: item.volumes,
  };
}

export function fetchProducts(query: ProductsQuery) {
  const qs = buildQuery(query);
  return apiFetch<ProductsResponse>(`/api/products?${qs}`);
}

export function fetchCollections() {
  return apiFetch<{ ok: boolean; collections: CollectionSummary[] }>('/api/collections');
}

export function fetchCollectionProducts(slug: string, params: Omit<ProductsQuery, 'collection'> = {}) {
  const qs = buildQuery(params);
  return apiFetch<CollectionProductsResponse>(
    `/api/collections/${encodeURIComponent(slug)}${qs ? `?${qs}` : ''}`
  );
}

export function fetchBudgetHits() {
  return apiFetch<{ items: CatalogListItem[] }>('/api/products/budget-hits');
}

export function fetchArabicAnalogs(limit = 12) {
  return apiFetch<{ items: CatalogListItem[] }>(`/api/products/arabic-analogs?limit=${limit}`);
}

export function fetchRecommendations(slug: string) {
  return apiFetch<{ similarByNotes: CatalogListItem[]; frequentlyBought: CatalogListItem[] }>(
    `/api/products/recommendations/${encodeURIComponent(slug)}`
  );
}

export function fetchProductBySlug(slug: string) {
  return apiFetch<Perfume>(`/api/products/slug/${encodeURIComponent(slug)}`);
}

export function fetchProductById(id: string) {
  return apiFetch<Perfume>(`/api/products/item/${encodeURIComponent(id)}`);
}

export function fetchRelated(slug: string) {
  return apiFetch<CatalogListItem[]>(`/api/products/related/${encodeURIComponent(slug)}`);
}

export function fetchProductsByIds(ids: string[]) {
  if (!ids.length) return Promise.resolve([] as Perfume[]);
  return apiFetch<Perfume[]>('/api/products/by-ids', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
}

export function fetchBrands(opts?: { q?: string; kind?: ProductKind; limit?: number }) {
  const sp = new URLSearchParams();
  if (opts?.q) sp.set('q', opts.q);
  if (opts?.kind) sp.set('kind', opts.kind);
  if (opts?.limit) sp.set('limit', String(opts.limit));
  const qs = sp.toString();
  return apiFetch<{ brand: string; count: number }[]>(`/api/brands${qs ? `?${qs}` : ''}`);
}

export function fetchPopularNotes(opts?: { limit?: number }) {
  const sp = new URLSearchParams();
  if (opts?.limit) sp.set('limit', String(opts.limit));
  const qs = sp.toString();
  return apiFetch<{ note: string; count: number }[]>(`/api/notes${qs ? `?${qs}` : ''}`);
}

export function fetchMeta() {
  return apiFetch<CatalogMeta>('/api/meta');
}

function resolveAdminToken(token?: string): string {
  if (token && token.trim()) return token.trim();
  const t = safeGetItem('parfum_admin_token') || safeGetItem('maison_auth_token') || '';
  return t;
}

function buildAdminHeaders(token?: string, includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const authToken = safeGetItem('maison_auth_token') || safeGetItem('parfum_auth_token') || '';
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const adminToken = (token && token.trim()) || safeGetItem('parfum_admin_token') || '';
  if (adminToken) {
    headers['x-admin-token'] = adminToken;
  } else if (!authToken) {
    const fallback = resolveAdminToken(token);
    if (fallback) headers['x-admin-token'] = fallback;
  }
  return headers;
}

export function adminSaveProduct(token: string, product: Record<string, unknown>) {
  return apiFetch<Perfume>('/api/admin/products', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': resolveAdminToken(token),
    },
    body: JSON.stringify(product),
  });
}

export function adminUpdateProductImage(
  token: string,
  productId: string,
  payload: { imageUrl?: string; imageData?: string }
) {
  return apiFetch<{ ok: boolean; product: Perfume }>(
    `/api/admin/products/${encodeURIComponent(productId)}/image`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': resolveAdminToken(token),
      },
      body: JSON.stringify(payload),
    }
  );
}

export function adminUpdateProduct(
  token: string,
  productId: string,
  payload: Record<string, unknown>
) {
  return apiFetch<{ ok: boolean; product: Perfume }>(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': resolveAdminToken(token),
      },
      body: JSON.stringify(payload),
    }
  );
}

export function adminDeleteProduct(token: string, productId: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'DELETE',
      headers: {
        'x-admin-token': resolveAdminToken(token),
      },
    }
  );
}

export function fetchTelegramConfig(token: string) {
  return apiFetch<{ ok: boolean; config: { enabled: boolean; botToken: string; chatId: string; managerUsername: string } }>(
    '/api/admin/telegram-config',
    {
      headers: {
        'x-admin-token': token,
      },
    }
  );
}

export function saveTelegramConfigApi(
  token: string,
  config: { enabled: boolean; botToken: string; chatId: string; managerUsername?: string }
) {
  return apiFetch<{ ok: boolean; config: any }>('/api/admin/telegram-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
    },
    body: JSON.stringify(config),
  });
}

export function sendTelegramTestApi(token: string) {
  return apiFetch<{ ok: boolean }>('/api/admin/telegram-test', {
    method: 'POST',
    headers: {
      'x-admin-token': token,
    },
  });
}

export function fetchAdminStats(token: string) {
  return apiFetch<{
    ok: boolean;
    stats: {
      totalOrders: number;
      totalRevenue: number;
      totalUsers: number;
      activeOrders: number;
    };
  }>('/api/admin/stats', {
    headers: {
      'x-admin-token': token,
    },
  });
}

export interface AdminUserRecord {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  city: string;
  default_address?: string;
  role: string;
  created_at: string;
  orders_count: number;
  total_spent: number;
  last_order_at?: string | null;
  card_number?: string;
  bonus_balance?: number;
  bonus_tier?: string;
}

export function fetchAdminUsers(token: string) {
  return apiFetch<{
    ok: boolean;
    users: AdminUserRecord[];
  }>('/api/admin/users', {
    headers: {
      'x-admin-token': token,
    },
  });
}

export function fetchAdminUserOrders(token: string, userId: string) {
  return apiFetch<{
    ok: boolean;
    user: AdminUserRecord;
    orders: import('../types').Order[];
    summary: {
      ordersCount: number;
      totalSpent: number;
      averageCheck: number;
      lastOrderAt: string | null;
    };
  }>(`/api/admin/users/${encodeURIComponent(userId)}/orders`, {
    headers: {
      'x-admin-token': token,
    },
  });
}

export function fetchUserOrdersApi(token: string) {
  return apiFetch<{ ok: boolean; orders: import('../types').Order[] }>('/api/user/orders', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function fetchUserOrderByRefApi(token: string, orderRef: string) {
  return apiFetch<{ ok: boolean; order: import('../types').Order }>(
    `/api/user/orders/${encodeURIComponent(orderRef)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
}

export function fetchTrackedOrderApi(query: string, token?: string | null) {
  return apiFetch<{
    ok: boolean;
    order: import('../types').Order & {
      itemsCount: number;
      city: string;
      address: string;
      recipientName: string;
      isMasked: boolean;
      isOwner: boolean;
    };
  }>(`/api/orders/track?q=${encodeURIComponent(query.trim())}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
}

export function adminAwardLoyaltyPointsApi(
  token: string,
  userIds: string[],
  amount: number,
  reason: string
) {
  return apiFetch<{
    ok: boolean;
    awardedPoints: number;
    count: number;
    results: Array<{ userId: string; balance: number; tier: string; cardNumber: string }>;
  }>('/api/admin/loyalty/award', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
    },
    body: JSON.stringify({ userIds, amount, reason }),
  });
}

export function fetchAdminOrders(token: string, status?: string) {
  const url = status && status !== 'all' ? `/api/admin/orders?status=${encodeURIComponent(status)}` : '/api/admin/orders';
  return apiFetch<{ ok: boolean; orders: any[] }>(url, {
    headers: {
      'x-admin-token': token,
    },
  });
}

export function adminUpdateOrderStatusApi(token: string, orderId: string, status: string, trackingNumber?: string) {
  return apiFetch<{ ok: boolean; order: any }>(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
    },
    body: JSON.stringify({ status, trackingNumber }),
  });
}

export function adminDeleteOrderApi(token: string, orderId: string) {
  return apiFetch<{ ok: boolean }>(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    headers: {
      'x-admin-token': token,
    },
  });
}

export function fetchAdminAudit(token: string) {
  return apiFetch<{ ok: boolean; audit: any }>('/api/admin/audit', {
    headers: {
      'x-admin-token': token,
    },
  });
}

export function adminCreateOrderApi(token: string, orderData: any) {
  return apiFetch<{ ok: boolean; order: any }>('/api/admin/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
    },
    body: JSON.stringify(orderData),
  });
}

// ============================================================================
// ПРОМОКОДЫ: API КЛИЕНТ ДЛЯ КОРЗИНЫ И АДМИН-ПАНЕЛИ
// ============================================================================

export function validatePromocodeApi(code: string, cartTotal: number): Promise<PromoCodeValidationResult> {
  return apiFetch<PromoCodeValidationResult>('/api/promocodes/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, cartTotal }),
  });
}

export function fetchAdminPromocodes(token: string): Promise<{ ok: boolean; promocodes: PromoCode[] }> {
  return apiFetch<{ ok: boolean; promocodes: PromoCode[] }>('/api/admin/promocodes', {
    headers: { 'x-admin-token': token },
  });
}

export function createAdminPromocode(
  token: string,
  data: {
    code: string;
    type: PromoCodeType;
    value: number;
    minOrderAmount?: number;
    maxDiscountAmount?: number | null;
    usageLimit?: number | null;
    startsAt?: string | null;
    expiresAt?: string | null;
    description?: string | null;
    isActive?: boolean;
  }
): Promise<{ ok: boolean; promocode: PromoCode }> {
  return apiFetch<{ ok: boolean; promocode: PromoCode }>('/api/admin/promocodes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
    },
    body: JSON.stringify(data),
  });
}

export function updateAdminPromocode(
  token: string,
  id: string,
  data: Partial<{
    code: string;
    type: PromoCodeType;
    value: number;
    minOrderAmount: number;
    maxDiscountAmount: number | null;
    usageLimit: number | null;
    startsAt: string | null;
    expiresAt: string | null;
    description: string | null;
    isActive: boolean;
  }>
): Promise<{ ok: boolean; promocode: PromoCode }> {
  return apiFetch<{ ok: boolean; promocode: PromoCode }>(`/api/admin/promocodes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-token': token,
    },
    body: JSON.stringify(data),
  });
}

export function deleteAdminPromocode(token: string, id: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/admin/promocodes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-admin-token': token },
  });
}

export function fetchAdminCertificates(token?: string): Promise<{ ok: boolean; certificates: GiftCertificate[] }> {
  return apiFetch<{ ok: boolean; certificates: GiftCertificate[] }>('/api/admin/certificates', {
    headers: buildAdminHeaders(token),
  });
}

export function createAdminCertificate(
  payload: {
    amount: number;
    recipientName?: string;
    note?: string;
    expiresAt?: string | null;
    customCode?: string | null;
  },
  token?: string
): Promise<{ ok: boolean; certificate: GiftCertificate }> {
  return apiFetch<{ ok: boolean; certificate: GiftCertificate }>('/api/admin/certificates', {
    method: 'POST',
    headers: buildAdminHeaders(token, true),
    body: JSON.stringify(payload),
  });
}

export function toggleAdminCertificate(
  id: string,
  isActive?: boolean,
  token?: string
): Promise<{ ok: boolean; certificate: GiftCertificate }> {
  const hasBody = typeof isActive === 'boolean';
  return apiFetch<{ ok: boolean; certificate: GiftCertificate }>(
    `/api/admin/certificates/${encodeURIComponent(id)}/toggle`,
    {
      method: 'PATCH',
      headers: buildAdminHeaders(token, hasBody),
      ...(hasBody ? { body: JSON.stringify({ isActive }) } : {}),
    }
  );
}

export function deleteAdminCertificate(id: string, token?: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/admin/certificates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: buildAdminHeaders(token),
  });
}
