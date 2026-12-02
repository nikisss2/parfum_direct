import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useShop } from '../context/ShopContext';
import {
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  User,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { ConfirmationChannel, CONFIRMATION_CHANNEL_LABELS, Order } from '../types';
import { ChannelIcon } from '../components/ChannelIcon';
import {
  CONFIRMATION_CHANNELS,
  STORE_EMAIL,
  STORE_PHONE_DISPLAY,
  buildChannelDeepLink,
  buildOrderConfirmationMessage,
  copyTextToClipboard,
  formatOrderDateTime,
  getChannelMeta,
  openChannelLink,
} from '../utils/confirmationChannels';
import { fetchTrackedOrderApi, fetchUserOrderByRefApi } from '../api/catalog';
import { safeGetItem } from '../utils/storage';

interface OrderSuccessLocationState {
  order?: Order;
  orderId?: string;
  orderText?: string;
  confirmationChannel?: ConfirmationChannel;
  copied?: boolean;
  fromAccount?: boolean;
}

export const OrderSuccessPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const location = useLocation();
  const { orders, allOrders, user } = useShop();

  const navState = (location.state as OrderSuccessLocationState | null) ?? {};

  const localOrder = useMemo(() => {
    if (navState.order) return navState.order;
    if (!orderNumber) return undefined;
    const norm = orderNumber.trim().toLowerCase();
    return (
      orders.find(o => o.orderNumber?.toLowerCase() === norm || o.id?.toLowerCase() === norm) ||
      allOrders.find(o => o.orderNumber?.toLowerCase() === norm || o.id?.toLowerCase() === norm)
    );
  }, [navState.order, orderNumber, orders, allOrders]);

  const [fetchedOrder, setFetchedOrder] = useState<Order | null>(null);
  const [isLoadingOrder, setIsLoadingOrder] = useState<boolean>(!localOrder && Boolean(orderNumber));
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (localOrder || !orderNumber) {
      setIsLoadingOrder(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    setIsLoadingOrder(true);
    setLoadError(null);

    const token =
      safeGetItem('maison_auth_token') ||
      safeGetItem('parfum_auth_token') ||
      safeGetItem('parfum_admin_token');

    const loadOrder = async () => {
      try {
        const res = await fetchTrackedOrderApi(orderNumber, token);
        if (!cancelled && res.ok && res.order) {
          setFetchedOrder(res.order);
          return;
        }
      } catch {
        // Try authenticated user endpoint if token is available
      }

      if (token) {
        try {
          const userRes = await fetchUserOrderByRefApi(token, orderNumber);
          if (!cancelled && userRes.ok && userRes.order) {
            setFetchedOrder(userRes.order);
            return;
          }
        } catch {
          // Fall through to not found state
        }
      }

      if (!cancelled) {
        setFetchedOrder(null);
        setLoadError('Проверьте номер заказа или войдите в личный кабинет, чтобы открыть историю покупок.');
      }
    };

    loadOrder().finally(() => {
      if (!cancelled) setIsLoadingOrder(false);
    });

    return () => {
      cancelled = true;
    };
  }, [localOrder, orderNumber]);

  const order = localOrder || fetchedOrder || undefined;

  const initialChannel: ConfirmationChannel =
    navState.confirmationChannel || order?.confirmationChannel || 'telegram';

  const [activeChannel, setActiveChannel] = useState<ConfirmationChannel>(initialChannel);
  const [channelSwitched, setChannelSwitched] = useState(false);
  const [copiedOrderText, setCopiedOrderText] = useState<boolean>(Boolean(navState.copied));
  const [copiedContact, setCopiedContact] = useState<boolean>(false);

  useEffect(() => {
    if (!channelSwitched && !navState.confirmationChannel && order?.confirmationChannel) {
      setActiveChannel(order.confirmationChannel);
    }
  }, [order?.confirmationChannel, navState.confirmationChannel, channelSwitched]);

  const channelMeta = getChannelMeta(activeChannel);
  const resolvedOrderNumber = order?.orderNumber || orderNumber || navState.orderId || '';

  const orderText = useMemo(() => {
    if (!channelSwitched && navState.orderText) return navState.orderText;
    if (!order) return '';
    return buildOrderConfirmationMessage(order, activeChannel);
  }, [channelSwitched, navState.orderText, order, activeChannel]);

  const channelDeepLink = useMemo(
    () =>
      buildChannelDeepLink(
        activeChannel,
        orderText || `Здравствуйте! Подтверждаю заказ №${resolvedOrderNumber}.`,
        resolvedOrderNumber
      ),
    [activeChannel, orderText, resolvedOrderNumber]
  );

  const handlePrimaryChannelClick = async () => {
    if (orderText) {
      const ok = await copyTextToClipboard(orderText);
      if (ok) {
        setCopiedOrderText(true);
        window.setTimeout(() => setCopiedOrderText(false), 3000);
      }
    }
    openChannelLink(activeChannel, channelDeepLink);
  };

  const handleCopyOrderText = async () => {
    if (!orderText) return;
    const ok = await copyTextToClipboard(orderText);
    if (ok) {
      setCopiedOrderText(true);
      window.setTimeout(() => setCopiedOrderText(false), 3000);
    }
  };

  const handleCopyDirectContact = async (value: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      setCopiedContact(true);
      window.setTimeout(() => setCopiedContact(false), 2600);
    }
  };

  const handleSwitchChannel = (nextChannel: ConfirmationChannel) => {
    setActiveChannel(nextChannel);
    setChannelSwitched(true);
    setCopiedContact(false);
  };

  const otherChannels = CONFIRMATION_CHANNELS.filter(ch => ch.id !== activeChannel);
  const showBackToAccount = Boolean(navState.fromAccount || user);

  if (isLoadingOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-zinc-100 animate-pulse" />
          <div className="h-8 w-56 rounded-full bg-zinc-100 animate-pulse" />
          <div className="h-4 w-72 rounded-full bg-zinc-100 animate-pulse" />
        </div>
        <div className="h-64 rounded-[32px] bg-zinc-100 animate-pulse" />
        <div className="h-52 rounded-[28px] bg-zinc-100 animate-pulse" />
      </div>
    );
  }

  if (!order && loadError) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="p-8 sm:p-10 rounded-[32px] bg-[#F7F7F8] border border-zinc-200/70 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-white border border-zinc-200/80 text-zinc-900 mx-auto flex items-center justify-center">
            <AlertCircle className="w-7 h-7 stroke-[1.5]" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-light text-zinc-950 tracking-tight">
              Заказ {orderNumber ? `№${orderNumber} ` : ''}не найден
            </h1>
            <p className="text-sm text-zinc-500 font-light leading-relaxed text-delicate">
              {loadError}
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/account?tab=orders"
              className="pill-btn-black py-3 px-6 rounded-full text-xs font-normal inline-flex items-center gap-2"
            >
              <User className="w-3.5 h-3.5" />
              <span>Личный кабинет</span>
            </Link>
            <Link
              to="/track"
              className="pill-btn-outline py-3 px-6 rounded-full text-xs font-normal inline-flex items-center gap-2 bg-white"
            >
              <span>Отследить заказ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const resolvedTotal = Number(order?.totalAmount ?? order?.total ?? 0);
  const resolvedItems = order?.items || [];
  const computedSubtotal = resolvedItems.reduce((sum, item) => {
    const qty = Number(item.quantity ?? (item as unknown as { qty?: number }).qty ?? 1) || 1;
    return sum + (Number(item.price) || 0) * qty;
  }, 0);
  const resolvedSubtotal = Number(order?.subtotal ?? computedSubtotal) || computedSubtotal;
  const resolvedBonusUsed = Number(order?.bonusUsed ?? 0);
  const rawDiscount = Number(order?.discount ?? 0);
  const resolvedPromoDiscount =
    resolvedBonusUsed > 0 && rawDiscount >= resolvedBonusUsed && resolvedSubtotal - rawDiscount === resolvedTotal
      ? rawDiscount - resolvedBonusUsed
      : rawDiscount;
  const resolvedDeliveryCost = Number(order?.deliveryCost ?? order?.deliveryPrice ?? 0);
  const resolvedDeliveryMethod = order?.delivery?.method || order?.deliveryMethod || 'СДЭК Доставка';
  const resolvedCity = order?.recipient?.city || order?.delivery?.city || '';
  const resolvedAddress = order?.recipient?.address || order?.delivery?.address || '';
  const resolvedDate = formatOrderDateTime(order?.createdAt, order?.date);

  return (
    <MotionConfig reducedMotion="user">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        {showBackToAccount && (
          <div className="mb-6">
            <Link
              to="/account?tab=orders"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-950 transition-colors font-light"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Вернуться в личный кабинет</span>
            </Link>
          </div>
        )}

        <div className="text-center space-y-3.5">
          <div className="w-16 h-16 rounded-full bg-zinc-100 text-zinc-950 mx-auto flex items-center justify-center shadow-2xs">
            <CheckCircle2 className="w-8 h-8 stroke-[1.5]" />
          </div>

          <h1 className="text-2xl sm:text-4xl font-light text-zinc-950 tracking-tight">
            Заказ №{resolvedOrderNumber}
          </h1>

          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={activeChannel}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="text-sm text-zinc-500 max-w-lg mx-auto font-light leading-relaxed text-delicate"
            >
              {channelMeta.successSubtitle}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="mt-8 p-5 sm:p-8 rounded-[28px] sm:rounded-[32px] bg-zinc-950 text-white space-y-6 shadow-md overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeChannel}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row items-center gap-3.5 text-center sm:text-left min-w-0">
                  <ChannelIcon channel={activeChannel} className="w-10 h-10" />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-normal text-zinc-400">
                      {channelMeta.successHeading}
                    </div>
                    <div className="text-sm sm:text-base font-medium text-white tabular-nums break-all sm:break-normal">
                      {channelMeta.contactDisplay}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePrimaryChannelClick}
                  className="w-full sm:w-auto px-7 py-3.5 bg-white text-zinc-950 hover:bg-zinc-100 rounded-full text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-[background-color,transform] duration-200 active:scale-[0.98] shrink-0 shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                >
                  <ChannelIcon channel={activeChannel} className="w-[18px] h-[18px]" />
                  <span>{channelMeta.ctaLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                </button>
              </div>

              {activeChannel === 'max' && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="text-xs text-zinc-300 font-light">
                    <span>Контакт Maison Arôme в MAX: </span>
                    <strong className="text-white font-medium tabular-nums">
                      {STORE_PHONE_DISPLAY}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyDirectContact(STORE_PHONE_DISPLAY)}
                    className="w-full sm:w-auto px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-normal flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer shrink-0"
                  >
                    {copiedContact ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Номер скопирован</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Скопировать номер</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {activeChannel === 'email' && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/[0.06] border border-white/[0.1] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="text-xs text-zinc-300 font-light min-w-0">
                    <span>Для отправки через браузерную почту: </span>
                    <strong className="text-white font-medium break-all">
                      {STORE_EMAIL}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyDirectContact(STORE_EMAIL)}
                    className="w-full sm:w-auto px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-normal flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer shrink-0"
                  >
                    {copiedContact ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Адрес скопирован</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Скопировать адрес</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                {channelMeta.steps.map((step, idx) => (
                  <div key={step.title} className="space-y-1">
                    <div className="font-medium text-zinc-200">
                      {idx + 1}. {step.title}
                    </div>
                    <div className="text-zinc-400 leading-relaxed font-light text-delicate">
                      {step.description}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-6 p-5 rounded-[24px] bg-white border border-zinc-200/70 space-y-3 shadow-2xs">
          <div className="text-xs font-medium text-zinc-900">
            Не открывается? Выберите другой способ
          </div>
          <div className="flex flex-wrap gap-2">
            {otherChannels.map(ch => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSwitchChannel(ch.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-zinc-200/90 bg-zinc-50/70 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 text-zinc-800 text-xs font-normal transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2"
              >
                <ChannelIcon channel={ch.id} className="w-4 h-4" />
                <span>{ch.label}</span>
              </button>
            ))}
          </div>
        </div>

        {orderText && (
          <div className="mt-6 p-5 rounded-[24px] bg-[#F7F7F8] border border-zinc-200/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-700">
                Текст заказа для отправки
              </span>
              <button
                type="button"
                onClick={handleCopyOrderText}
                className="pill-btn-outline py-1.5 px-3.5 rounded-full text-xs font-normal normal-case tracking-normal flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {copiedOrderText ? (
                    <motion.span
                      key="copied"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-1.5 text-emerald-700"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Скопировано</span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Скопировать текст заказа</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>

            <pre className="p-4 bg-white rounded-2xl border border-zinc-200/70 text-xs font-mono tabular-nums text-zinc-800 whitespace-pre-wrap break-words max-h-56 overflow-y-auto leading-relaxed no-scrollbar">
              {orderText}
            </pre>
          </div>
        )}

        {order && (
          <div className="mt-6 p-5 sm:p-8 rounded-[28px] sm:rounded-[32px] bg-white border border-zinc-200/70 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <span className="text-xs font-medium text-zinc-900">
                Состав заказа
              </span>
              <span className="text-xs text-zinc-500 tabular-nums font-light">
                {resolvedDate}
              </span>
            </div>

            <div className="divide-y divide-zinc-100">
              {resolvedItems.map((item, idx) => {
                const qty = Number(item.quantity ?? (item as unknown as { qty?: number }).qty ?? 1) || 1;
                const vol = item.volumeLabel || item.volume || '';
                return (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image && (
                        <img
                          src={item.image}
                          alt=""
                          className="w-10 h-10 object-contain bg-zinc-50 rounded-full border border-zinc-200/70 shrink-0 p-1"
                        />
                      )}
                      <div className="min-w-0 truncate">
                        <span className="font-semibold text-zinc-900 uppercase tracking-tight text-[11px]">
                          {item.brand}
                        </span>{' '}
                        <span className="text-zinc-700 font-light text-delicate">{item.name}</span>
                        <span className="text-zinc-400 text-[11px] tabular-nums">
                          {vol ? ` · ${vol}` : ''} × {qty}
                        </span>
                      </div>
                    </div>
                    <div className="font-medium text-zinc-900 shrink-0 tabular-nums">
                      {((Number(item.price) || 0) * qty).toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-zinc-100 space-y-1.5 text-xs">
              {resolvedSubtotal > 0 && (resolvedPromoDiscount > 0 || resolvedBonusUsed > 0 || resolvedDeliveryCost > 0) && (
                <div className="flex items-center justify-between text-zinc-500 font-light">
                  <span>Товары</span>
                  <span className="tabular-nums text-zinc-900">{resolvedSubtotal.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}
              {resolvedPromoDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>{order.promoCode ? `Промокод ${order.promoCode}` : 'Скидка'}</span>
                  <span className="tabular-nums">−{resolvedPromoDiscount.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}
              {resolvedBonusUsed > 0 && (
                <div className="flex items-center justify-between text-amber-700">
                  <span>Списано бонусов</span>
                  <span className="tabular-nums">−{resolvedBonusUsed.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}
              {resolvedDeliveryCost > 0 && (
                <div className="flex items-center justify-between text-zinc-500 font-light">
                  <span>Доставка</span>
                  <span className="tabular-nums text-zinc-900">{resolvedDeliveryCost.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}
              <div className="pt-2 flex items-center justify-between text-sm font-normal text-zinc-950">
                <span className="text-zinc-500 font-light">Итого к оплате</span>
                <span className="text-base font-medium tabular-nums">
                  {resolvedTotal.toLocaleString('ru-RU')} ₽
                </span>
              </div>
            </div>

            <div className="pt-3 text-xs text-zinc-600 space-y-1.5 font-light border-t border-zinc-100 text-delicate">
              <div className="flex items-center gap-2">
                <span className="text-zinc-400">Способ подтверждения:</span>
                <span className="inline-flex items-center gap-1.5 text-zinc-900 font-normal">
                  <ChannelIcon channel={activeChannel} className="w-4 h-4" />
                  <span>{CONFIRMATION_CHANNEL_LABELS[activeChannel]}</span>
                </span>
              </div>
              {order.recipient?.fullName && (
                <div>
                  <span className="text-zinc-400">Получатель:</span>{' '}
                  {order.recipient.fullName}
                  {order.recipient.phone ? ` (${order.recipient.phone})` : ''}
                </div>
              )}
              {order.recipient?.telegram && (
                <div>
                  <span className="text-zinc-400">Telegram:</span> {order.recipient.telegram}
                </div>
              )}
              {order.recipient?.email && (
                <div>
                  <span className="text-zinc-400">Email:</span> {order.recipient.email}
                </div>
              )}
              <div>
                <span className="text-zinc-400">Доставка:</span>{' '}
                {[resolvedDeliveryMethod, resolvedCity, resolvedAddress].filter(Boolean).join(', ')}
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/account?tab=orders"
            className="pill-btn-black py-3 px-6 rounded-full text-xs font-light flex items-center gap-2"
          >
            <User className="w-3.5 h-3.5" />
            <span>Личный кабинет</span>
          </Link>
          <Link
            to="/catalog"
            className="pill-btn-outline py-3 px-6 rounded-full text-xs font-light flex items-center gap-2"
          >
            <span>В каталог</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </MotionConfig>
  );
};
