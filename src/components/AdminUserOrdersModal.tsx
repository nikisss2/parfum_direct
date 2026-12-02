import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  X,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Package,
  Truck,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  Tag,
  Send,
} from 'lucide-react';
import {
  AdminUserRecord,
  adminUpdateOrderStatusApi,
  fetchAdminUserOrders,
} from '../api/catalog';
import {
  ConfirmationChannel,
  CONFIRMATION_CHANNEL_LABELS,
  Order,
  OrderStatus,
} from '../types';
import { ChannelIcon } from './ChannelIcon';
import { formatOrderDateTime, getOrderTimestamp } from '../utils/confirmationChannels';

interface AdminUserOrdersModalProps {
  user: AdminUserRecord | null;
  adminToken: string;
  onClose: () => void;
  onOrderUpdated?: (updatedOrder: Order) => void;
  showToast?: (title: string, message: string, type?: 'success' | 'info' | 'error') => void;
}

interface UserOrdersSummary {
  ordersCount: number;
  totalSpent: number;
  averageCheck: number;
  lastOrderAt: string | null;
}

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'assembling', label: 'В сборке' },
  { value: 'paid', label: 'Оплачен' },
  { value: 'sent', label: 'Отправлен' },
  { value: 'delivered', label: 'Доставлен' },
  { value: 'cancelled', label: 'Отменён' },
];

export const AdminUserOrdersModal: React.FC<AdminUserOrdersModalProps> = ({
  user,
  adminToken,
  onClose,
  onOrderUpdated,
  showToast,
}) => {
  const [clientRecord, setClientRecord] = useState<AdminUserRecord | null>(user);
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<UserOrdersSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadOrders = useCallback(async () => {
    if (!user || !adminToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminUserOrders(adminToken, user.id);
      if (!res.ok) throw new Error('Не удалось загрузить заказы клиента');
      const sorted = [...(res.orders || [])].sort(
        (a, b) => getOrderTimestamp(b) - getOrderTimestamp(a)
      );
      setClientRecord(res.user || user);
      setOrders(sorted);
      setSummary(res.summary || null);
      const initialExpanded: Record<string, boolean> = {};
      sorted.forEach((o, idx) => {
        initialExpanded[o.id] = sorted.length <= 3 || idx < 2;
      });
      setExpandedIds(initialExpanded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки заказов клиента');
    } finally {
      setLoading(false);
    }
  }, [user, adminToken]);

  useEffect(() => {
    if (!user) return;
    setClientRecord(user);
    setOrders([]);
    setSummary(null);
    loadOrders();
  }, [user, loadOrders]);

  useEffect(() => {
    if (!user) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [user, onClose]);

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setUpdatingOrderId(order.id);
    try {
      const res = await adminUpdateOrderStatusApi(
        adminToken,
        order.id,
        nextStatus,
        order.trackingNumber
      );
      if (res.ok) {
        const merged: Order = { ...order, ...(res.order || {}), status: nextStatus };
        setOrders(prev => prev.map(item => (item.id === order.id ? merged : item)));
        onOrderUpdated?.(merged);
        showToast?.(
          'Статус обновлён',
          `Заказ №${order.orderNumber} переведён в статус «${
            ORDER_STATUS_OPTIONS.find(o => o.value === nextStatus)?.label || nextStatus
          }»`,
          'success'
        );
      }
    } catch (err) {
      showToast?.(
        'Ошибка обновления',
        err instanceof Error ? err.message : 'Не удалось изменить статус заказа',
        'error'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const toggleExpand = (orderId: string) => {
    setExpandedIds(prev => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const activeClient = clientRecord || user;
  const telegramFromOrders = useMemo(
    () => orders.find(o => o.recipient?.telegram)?.recipient?.telegram || '',
    [orders]
  );
  const addressFromOrders = useMemo(
    () =>
      activeClient?.default_address ||
      orders.find(o => o.recipient?.address || o.delivery?.address)?.recipient?.address ||
      orders.find(o => o.delivery?.address)?.delivery?.address ||
      '',
    [activeClient?.default_address, orders]
  );

  const computedSummary: UserOrdersSummary = useMemo(() => {
    if (summary) return summary;
    const active = orders.filter(o => o.status !== 'cancelled');
    const totalSpent = active.reduce((s, o) => s + Number(o.totalAmount ?? o.total ?? 0), 0);
    return {
      ordersCount: orders.length || Number(activeClient?.orders_count || 0),
      totalSpent: orders.length ? totalSpent : Number(activeClient?.total_spent || 0),
      averageCheck: active.length ? Math.round(totalSpent / active.length) : 0,
      lastOrderAt: orders[0]?.createdAt || orders[0]?.date || activeClient?.last_order_at || null,
    };
  }, [summary, orders, activeClient]);

  const phoneDigits = (activeClient?.phone || '').replace(/\D/g, '');

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {user && activeClient && (
          <motion.div
            key="admin-user-orders-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex justify-end"
          >
            <motion.aside
              key="admin-user-orders-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={e => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`Заказы клиента ${activeClient.full_name || activeClient.email}`}
              className="w-full max-w-3xl h-full bg-[#F7F7F8] shadow-2xl border-l border-zinc-200/80 flex flex-col overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="bg-white border-b border-zinc-200/80 px-5 sm:px-7 py-5 space-y-4 shrink-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-full bg-zinc-950 text-white flex items-center justify-center text-base font-medium shrink-0">
                      {(activeClient.full_name || activeClient.email || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-medium text-zinc-950 tracking-tight truncate">
                        {activeClient.full_name || 'Покупатель'}
                      </h2>
                      <div className="text-xs text-zinc-500 font-light flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span>{activeClient.role === 'admin' ? 'Администратор' : 'Клиент'}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          В базе с {formatOrderDateTime(activeClient.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={loadOrders}
                      disabled={loading}
                      className="p-2 rounded-full border border-zinc-200 hover:border-zinc-950 text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer disabled:opacity-40"
                      title="Обновить заказы клиента"
                      aria-label="Обновить заказы клиента"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="p-2 rounded-full border border-zinc-200 hover:border-zinc-950 text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
                      aria-label="Закрыть панель"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Contacts & Loyalty */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {activeClient.phone && (
                    <a
                      href={`tel:${activeClient.phone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-900 tabular-nums transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-zinc-600" />
                      <span>{activeClient.phone}</span>
                    </a>
                  )}
                  {phoneDigits.length >= 10 && (
                    <a
                      href={`https://wa.me/${phoneDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-900 font-medium transition-colors"
                    >
                      <ChannelIcon channel="whatsapp" className="w-4 h-4" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {activeClient.email && (
                    <a
                      href={`mailto:${activeClient.email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{activeClient.email}</span>
                    </a>
                  )}
                  {telegramFromOrders && (
                    <a
                      href={`https://t.me/${telegramFromOrders.replace(/^@/, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-900 transition-colors"
                    >
                      <ChannelIcon channel="telegram" className="w-4 h-4" />
                      <span>{telegramFromOrders}</span>
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 pt-1">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {(activeClient.city || addressFromOrders) && (
                      <span className="inline-flex items-center gap-1.5 font-light">
                        <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>
                          {[activeClient.city, addressFromOrders].filter(Boolean).join(', ')}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50/90 border border-amber-200/70 text-amber-950 tabular-nums">
                    <CreditCard className="w-3.5 h-3.5 text-amber-700" />
                    <span className="font-medium">
                      {Number(activeClient.bonus_balance ?? 0).toLocaleString('ru-RU')} ₽
                    </span>
                    {activeClient.card_number && (
                      <span className="text-amber-800/80 text-[11px] font-mono">
                        {activeClient.card_number}
                      </span>
                    )}
                    {activeClient.bonus_tier && (
                      <span className="text-[10px] font-medium text-amber-900">
                        · {activeClient.bonus_tier}
                      </span>
                    )}
                  </div>
                </div>

                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  <div className="p-3 rounded-2xl bg-[#F7F7F8] border border-zinc-200/70">
                    <div className="text-[11px] text-zinc-500 font-light">Всего заказов</div>
                    <div className="text-base font-medium text-zinc-950 tabular-nums mt-0.5">
                      {computedSummary.ordersCount}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F7F7F8] border border-zinc-200/70">
                    <div className="text-[11px] text-zinc-500 font-light">Общая сумма</div>
                    <div className="text-base font-medium text-zinc-950 tabular-nums mt-0.5">
                      {computedSummary.totalSpent.toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F7F7F8] border border-zinc-200/70">
                    <div className="text-[11px] text-zinc-500 font-light">Средний чек</div>
                    <div className="text-base font-medium text-zinc-950 tabular-nums mt-0.5">
                      {computedSummary.averageCheck.toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F7F7F8] border border-zinc-200/70">
                    <div className="text-[11px] text-zinc-500 font-light">Последний заказ</div>
                    <div className="text-xs font-medium text-zinc-950 tabular-nums mt-1 truncate">
                      {computedSummary.lastOrderAt
                        ? formatOrderDateTime(computedSummary.lastOrderAt)
                        : 'Нет заказов'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Drawer Body: Orders List */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-4">
                {loading && (
                  <div className="space-y-4" aria-busy="true" aria-live="polite">
                    <div className="flex items-center gap-2 text-xs text-zinc-500 font-light">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-400" />
                      <span>Загрузка заказов клиента...</span>
                    </div>
                    {[0, 1].map(i => (
                      <div
                        key={i}
                        className="h-48 rounded-[24px] bg-white/80 border border-zinc-200/70 p-5 space-y-3"
                      >
                        <div className="h-4 w-40 rounded-full bg-zinc-100" />
                        <div className="h-3 w-64 rounded-full bg-zinc-100" />
                        <div className="h-20 rounded-2xl bg-zinc-50 border border-zinc-100" />
                      </div>
                    ))}
                  </div>
                )}

                {!loading && error && (
                  <div className="p-6 rounded-[24px] bg-white border border-rose-200 text-center space-y-3">
                    <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                    <div className="text-sm font-medium text-zinc-950">
                      Не удалось загрузить заказы
                    </div>
                    <p className="text-xs text-zinc-500 font-light">{error}</p>
                    <button
                      type="button"
                      onClick={loadOrders}
                      className="pill-btn-black px-5 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Повторить загрузку</span>
                    </button>
                  </div>
                )}

                {!loading && !error && orders.length === 0 && (
                  <div className="p-10 rounded-[24px] bg-white border border-zinc-200/70 text-center space-y-3">
                    <Package className="w-9 h-9 text-zinc-400 mx-auto stroke-[1.5]" />
                    <div className="text-base font-medium text-zinc-950">
                      У клиента пока нет заказов
                    </div>
                    <p className="text-xs text-zinc-500 font-light max-w-xs mx-auto">
                      Как только покупатель оформит заказ на сайте или через CRM, он появится в этом списке.
                    </p>
                    <button
                      type="button"
                      onClick={onClose}
                      className="pill-btn-outline px-5 py-2.5 text-xs cursor-pointer"
                    >
                      Вернуться к списку клиентов
                    </button>
                  </div>
                )}

                {!loading &&
                  !error &&
                  orders.map(order => {
                    const isExpanded = expandedIds[order.id] ?? true;
                    const ch: ConfirmationChannel = order.confirmationChannel || 'telegram';
                    const items = Array.isArray(order.items) ? order.items : [];
                    const computedSubtotal = items.reduce((sum, it) => {
                      const qty = Number(it.quantity ?? (it as unknown as { qty?: number }).qty ?? 1) || 1;
                      return sum + (Number(it.price) || 0) * qty;
                    }, 0);
                    const subtotal = Number(order.subtotal ?? computedSubtotal) || computedSubtotal;
                    const total = Number(order.totalAmount ?? order.total ?? 0);
                    const bonusUsed = Number(order.bonusUsed ?? 0);
                    const rawDiscount = Number(order.discount ?? 0);
                    const promoDiscount =
                      bonusUsed > 0 && rawDiscount >= bonusUsed && subtotal - rawDiscount === total
                        ? rawDiscount - bonusUsed
                        : rawDiscount;
                    const deliveryCost = Number(order.deliveryCost ?? order.deliveryPrice ?? 0);
                    const deliveryMethod = order.delivery?.method || order.deliveryMethod || 'СДЭК Доставка';
                    const deliveryCity = order.delivery?.city || order.recipient?.city || '';
                    const deliveryAddress = order.delivery?.address || order.recipient?.address || '';
                    const comment = order.recipient?.comment || order.delivery?.comment || '';
                    const orderRef = order.orderNumber || order.id;

                    return (
                      <div
                        key={order.id}
                        className="rounded-[24px] bg-white border border-zinc-200/80 shadow-2xs overflow-hidden"
                      >
                        {/* Order Card Header */}
                        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-base font-medium text-zinc-950 tabular-nums">
                                №{orderRef}
                              </span>
                              <span className="text-xs text-zinc-500 tabular-nums font-light">
                                {formatOrderDateTime(order.createdAt, order.date)}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                  order.isPaid
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                                    : 'bg-zinc-100 text-zinc-600 border border-zinc-200/80'
                                }`}
                              >
                                {order.isPaid ? 'Оплачен' : 'Ожидает оплаты'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
                              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-900">
                                <ChannelIcon channel={ch} className="w-4 h-4" />
                                <span>{CONFIRMATION_CHANNEL_LABELS[ch]}</span>
                              </span>
                              {order.paymentMethod && (
                                <span className="text-zinc-500 font-light truncate max-w-xs">
                                  {order.paymentMethod}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <select
                              value={order.status}
                              disabled={updatingOrderId === order.id}
                              onChange={e => handleStatusChange(order, e.target.value as OrderStatus)}
                              aria-label={`Статус заказа ${orderRef}`}
                              className="text-xs font-medium px-3 py-2 rounded-full border border-zinc-300 bg-white hover:border-zinc-950 outline-none text-zinc-900 cursor-pointer transition-colors disabled:opacity-50"
                            >
                              {ORDER_STATUS_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            <Link
                              to={`/order-success/${encodeURIComponent(orderRef)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-zinc-200 hover:border-zinc-950 text-xs text-zinc-800 hover:text-zinc-950 transition-colors"
                              title="Открыть страницу заказа"
                            >
                              <span>Страница заказа</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>

                            <button
                              type="button"
                              onClick={() => toggleExpand(order.id)}
                              className="p-2 rounded-full border border-zinc-200 hover:border-zinc-950 text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
                              aria-label={isExpanded ? 'Свернуть детали заказа' : 'Развернуть детали заказа'}
                            >
                              <ChevronDown
                                className={`w-4 h-4 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          </div>
                        </div>

                        {/* Compact summary strip when collapsed */}
                        {!isExpanded && (
                          <div className="px-5 py-3 flex items-center justify-between text-xs text-zinc-600 bg-zinc-50/50">
                            <span>{items.length} поз. · {deliveryMethod}</span>
                            <span className="font-medium text-zinc-950 tabular-nums">
                              {total.toLocaleString('ru-RU')} ₽
                            </span>
                          </div>
                        )}

                        {/* Expanded Full Details */}
                        {isExpanded && (
                          <div className="p-4 sm:p-5 space-y-4">
                            {/* Items Table */}
                            <div className="space-y-2">
                              <div className="text-xs font-medium text-zinc-900">
                                Состав заказа ({items.length})
                              </div>
                              <div className="rounded-2xl border border-zinc-200/70 divide-y divide-zinc-100 overflow-hidden bg-zinc-50/40">
                                {items.map((it, idx) => {
                                  const qty =
                                    Number(it.quantity ?? (it as unknown as { qty?: number }).qty ?? 1) ||
                                    1;
                                  const vol = it.volumeLabel || it.volume || '';
                                  const unitPrice = Number(it.price) || 0;
                                  return (
                                    <div
                                      key={idx}
                                      className="p-3 flex items-center justify-between gap-3 text-xs bg-white"
                                    >
                                      <div className="flex items-center gap-3 min-w-0">
                                        <img
                                          src={it.image || '/assets/placeholder-product.svg'}
                                          alt=""
                                          className="w-11 h-11 object-contain bg-zinc-50 rounded-xl border border-zinc-200/70 p-1 shrink-0"
                                          onError={e => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = '/assets/placeholder-product.svg';
                                          }}
                                        />
                                        <div className="min-w-0">
                                          <div className="font-medium text-zinc-950 truncate">
                                            {it.brand && (
                                              <span className="text-[11px] font-semibold uppercase tracking-tight text-zinc-500 mr-1.5">
                                                {it.brand}
                                              </span>
                                            )}
                                            <span>{it.name}</span>
                                          </div>
                                          <div className="text-[11px] text-zinc-500 tabular-nums mt-0.5">
                                            {vol ? `${vol} · ` : ''}
                                            {qty} шт. × {unitPrice.toLocaleString('ru-RU')} ₽
                                          </div>
                                        </div>
                                      </div>
                                      <div className="font-medium text-zinc-950 tabular-nums shrink-0">
                                        {(unitPrice * qty).toLocaleString('ru-RU')} ₽
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Financial Summary + Delivery & Recipient */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              <div className="p-4 rounded-2xl bg-[#F7F7F8] border border-zinc-200/70 space-y-2">
                                <div className="font-medium text-zinc-900">Финансовая сводка</div>
                                <div className="space-y-1.5 text-zinc-600 font-light">
                                  <div className="flex justify-between">
                                    <span>Сумма товаров</span>
                                    <span className="tabular-nums text-zinc-900">
                                      {subtotal.toLocaleString('ru-RU')} ₽
                                    </span>
                                  </div>
                                  {(promoDiscount > 0 || order.promoCode) && (
                                    <div className="flex justify-between text-emerald-700 font-normal">
                                      <span className="inline-flex items-center gap-1">
                                        <Tag className="w-3 h-3" />
                                        <span>
                                          {order.promoCode
                                            ? `Промокод ${order.promoCode}`
                                            : 'Скидка'}
                                        </span>
                                      </span>
                                      <span className="tabular-nums">
                                        {promoDiscount > 0
                                          ? `−${promoDiscount.toLocaleString('ru-RU')} ₽`
                                          : 'Применён'}
                                      </span>
                                    </div>
                                  )}
                                  {bonusUsed > 0 && (
                                    <div className="flex justify-between text-amber-800 font-normal">
                                      <span>Списано бонусов</span>
                                      <span className="tabular-nums">
                                        −{bonusUsed.toLocaleString('ru-RU')} ₽
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between">
                                    <span>Доставка</span>
                                    <span className="tabular-nums text-zinc-900">
                                      {deliveryCost > 0
                                        ? `${deliveryCost.toLocaleString('ru-RU')} ₽`
                                        : '0 ₽'}
                                    </span>
                                  </div>
                                  <div className="pt-2 border-t border-zinc-200/80 flex justify-between text-sm font-medium text-zinc-950">
                                    <span>Итого</span>
                                    <span className="tabular-nums">
                                      {total.toLocaleString('ru-RU')} ₽
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="p-4 rounded-2xl bg-[#F7F7F8] border border-zinc-200/70 space-y-2">
                                <div className="font-medium text-zinc-900">Доставка и получатель</div>
                                <div className="space-y-1.5 text-zinc-600 font-light">
                                  <div className="flex items-start gap-1.5 text-zinc-900 font-normal">
                                    <Truck className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                                    <span>{deliveryMethod}</span>
                                  </div>
                                  {(deliveryCity || deliveryAddress) && (
                                    <div className="flex items-start gap-1.5">
                                      <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                                      <span>
                                        {[deliveryCity, deliveryAddress].filter(Boolean).join(', ')}
                                      </span>
                                    </div>
                                  )}
                                  {order.trackingNumber && (
                                    <div className="text-zinc-800 tabular-nums">
                                      <span className="text-zinc-400">Трек: </span>
                                      <span className="font-medium">{order.trackingNumber}</span>
                                    </div>
                                  )}
                                  <div className="pt-1 border-t border-zinc-200/70 space-y-0.5">
                                    <div className="text-zinc-900 font-normal">
                                      {order.recipient?.fullName || activeClient.full_name || 'Получатель'}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
                                      {order.recipient?.phone && <span>{order.recipient.phone}</span>}
                                      {order.recipient?.telegram && (
                                        <span className="inline-flex items-center gap-1 text-zinc-800">
                                          <Send className="w-3 h-3 text-zinc-400" />
                                          {order.recipient.telegram}
                                        </span>
                                      )}
                                      {order.recipient?.email && <span>{order.recipient.email}</span>}
                                    </div>
                                  </div>
                                  {comment && (
                                    <div className="p-2.5 rounded-xl bg-white border border-zinc-200/70 text-zinc-700 mt-1">
                                      <span className="text-zinc-400 block text-[11px]">Комментарий:</span>
                                      {comment}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};
