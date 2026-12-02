import { ConfirmationChannel, CONFIRMATION_CHANNEL_LABELS, Order } from '../types';

export const STORE_PHONE_RAW = '79122879486';
export const STORE_PHONE_E164 = '+79122879486';
export const STORE_PHONE_DISPLAY = '+7 (912) 287-94-86';
export const STORE_EMAIL = 'maison.arome.orders@gmail.com';
export const STORE_TELEGRAM = 'nikisss2';

export interface ChannelStep {
  title: string;
  description: string;
}

export interface ChannelMeta {
  id: ConfirmationChannel;
  label: string;
  shortHint: string;
  ctaLabel: string;
  checkoutCtaLabel: string;
  paymentMethodLabel: string;
  contactDisplay: string;
  checkoutHint: string;
  successHeading: string;
  successSubtitle: string;
  steps: [ChannelStep, ChannelStep, ChannelStep];
}

export const CONFIRMATION_CHANNELS: readonly ChannelMeta[] = [
  {
    id: 'telegram',
    label: 'Telegram',
    shortHint: 'Быстрый чат и фотоотчёт',
    ctaLabel: 'Перейти в Telegram',
    checkoutCtaLabel: 'Оформить и перейти в Telegram',
    paymentMethodLabel: 'Оплата после подтверждения в Telegram (СБП / перевод)',
    contactDisplay: `@${STORE_TELEGRAM}`,
    checkoutHint: `Текст заказа скопируется автоматически и откроется чат @${STORE_TELEGRAM} в Telegram с готовым сообщением.`,
    successHeading: 'Подтверждение в Telegram',
    successSubtitle: 'Откройте диалог: мы проверим наличие и пришлём фото флаконов перед отправкой.',
    steps: [
      {
        title: 'Откройте чат',
        description: `Нажмите кнопку выше для перехода к @${STORE_TELEGRAM} в Telegram.`,
      },
      {
        title: 'Отправьте сообщение',
        description: 'Текст уже подставлен в поле ввода и скопирован в буфер обмена.',
      },
      {
        title: 'Фотоконтроль',
        description: 'Пришлём реальные фото собранных флаконов и реквизиты оплаты.',
      },
    ],
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    shortHint: 'По номеру без VPN',
    ctaLabel: 'Перейти в WhatsApp',
    checkoutCtaLabel: 'Оформить и перейти в WhatsApp',
    paymentMethodLabel: 'Оплата после подтверждения в WhatsApp (СБП / перевод)',
    contactDisplay: STORE_PHONE_DISPLAY,
    checkoutHint: `Текст заказа скопируется и откроется чат WhatsApp на номер ${STORE_PHONE_DISPLAY} с готовым сообщением.`,
    successHeading: 'Подтверждение в WhatsApp',
    successSubtitle: `Откройте диалог на номер ${STORE_PHONE_DISPLAY}: состав заказа уже подставлен.`,
    steps: [
      {
        title: 'Откройте WhatsApp',
        description: `Нажмите кнопку выше, чтобы открыть чат с номером ${STORE_PHONE_DISPLAY}.`,
      },
      {
        title: 'Отправьте текст',
        description: 'Готовое сообщение уже в поле ввода, также оно скопировано в буфер.',
      },
      {
        title: 'Фотоконтроль',
        description: 'Ответим в чате, покажем фото флаконов и согласуем доставку.',
      },
    ],
  },
  {
    id: 'max',
    label: 'MAX',
    shortHint: 'Российский мессенджер',
    ctaLabel: 'Перейти в MAX',
    checkoutCtaLabel: 'Оформить и перейти в MAX',
    paymentMethodLabel: 'Оплата после подтверждения в MAX (СБП / перевод)',
    contactDisplay: STORE_PHONE_DISPLAY,
    checkoutHint: `Откроется MAX с готовым текстом заказа. Останется выбрать номер ${STORE_PHONE_DISPLAY} или вставить скопированный текст.`,
    successHeading: 'Подтверждение в MAX',
    successSubtitle: `Выберите наш контакт ${STORE_PHONE_DISPLAY} в MAX и отправьте готовое сообщение.`,
    steps: [
      {
        title: 'Откройте MAX',
        description: 'Нажмите кнопку выше: мессенджер откроется с готовым текстом заказа.',
      },
      {
        title: 'Выберите наш номер',
        description: `Найдите контакт ${STORE_PHONE_DISPLAY} (можно скопировать ниже) и отправьте текст.`,
      },
      {
        title: 'Фотоконтроль',
        description: 'Подтвердим наличие и пришлём фото собранного заказа в чат MAX.',
      },
    ],
  },
  {
    id: 'email',
    label: 'Почта',
    shortHint: 'Письмо с составом заказа',
    ctaLabel: 'Открыть почту',
    checkoutCtaLabel: 'Оформить и открыть почту',
    paymentMethodLabel: 'Оплата после подтверждения по Email (СБП / перевод)',
    contactDisplay: STORE_EMAIL,
    checkoutHint: `Откроется черновик письма на ${STORE_EMAIL} с готовым текстом заказа, а копия сохранится в буфере обмена.`,
    successHeading: 'Подтверждение по почте',
    successSubtitle: `Отправьте сформированное письмо на ${STORE_EMAIL}: ответим с фото флаконов.`,
    steps: [
      {
        title: 'Откройте почту',
        description: `Кнопка выше создаст письмо на ${STORE_EMAIL} с заполненным составом заказа.`,
      },
      {
        title: 'Проверьте и отправьте',
        description: 'Если почта открывается в браузере, скопируйте адрес и текст заказа ниже.',
      },
      {
        title: 'Ответ с фото',
        description: 'Пришлём фото флаконов, подтверждение наличия и реквизиты в ответном письме.',
      },
    ],
  },
  {
    id: 'sms',
    label: 'SMS',
    shortHint: 'Сообщение или звонок',
    ctaLabel: 'Отправить SMS',
    checkoutCtaLabel: 'Оформить и отправить SMS',
    paymentMethodLabel: 'Оплата после подтверждения по SMS / телефону (СБП / перевод)',
    contactDisplay: STORE_PHONE_DISPLAY,
    checkoutHint: `Текст заказа скопируется и откроется SMS на номер ${STORE_PHONE_DISPLAY} с готовым текстом. При необходимости мы перезвоним.`,
    successHeading: 'Подтверждение по SMS',
    successSubtitle: `Отправьте готовое сообщение на ${STORE_PHONE_DISPLAY} или дождитесь звонка менеджера.`,
    steps: [
      {
        title: 'Откройте сообщения',
        description: `Нажмите кнопку выше: откроется SMS на номер ${STORE_PHONE_DISPLAY}.`,
      },
      {
        title: 'Отправьте текст',
        description: 'Состав заказа уже вставлен в SMS и продублирован в буфере обмена.',
      },
      {
        title: 'Связь с менеджером',
        description: 'Подтвердим наличие по SMS или звонком и согласуем отправку.',
      },
    ],
  },
] as const;

export const CONFIRMATION_CHANNELS_MAP: Record<ConfirmationChannel, ChannelMeta> =
  CONFIRMATION_CHANNELS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<ConfirmationChannel, ChannelMeta>
  );

export function getChannelMeta(channel?: ConfirmationChannel | string | null): ChannelMeta {
  if (channel && channel in CONFIRMATION_CHANNELS_MAP) {
    return CONFIRMATION_CHANNELS_MAP[channel as ConfirmationChannel];
  }
  return CONFIRMATION_CHANNELS_MAP.telegram;
}

export function buildChannelDeepLink(
  channel: ConfirmationChannel,
  message: string,
  orderId?: string
): string {
  const encodedMessage = encodeURIComponent(message);
  switch (channel) {
    case 'telegram':
      return `https://t.me/${STORE_TELEGRAM}?text=${encodedMessage}`;
    case 'whatsapp':
      return `https://wa.me/${STORE_PHONE_RAW}?text=${encodedMessage}`;
    case 'max':
      return `https://max.ru/:share?text=${encodedMessage}`;
    case 'email': {
      const subject = orderId
        ? `Подтверждение заказа №${orderId} (Maison Arôme)`
        : 'Подтверждение заказа (Maison Arôme)';
      return `mailto:${STORE_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodedMessage}`;
    }
    case 'sms':
      return `sms:${STORE_PHONE_E164}?&body=${encodedMessage}`;
  }
}

export function openChannelLink(channel: ConfirmationChannel, url: string): void {
  if (channel === 'email' || channel === 'sms') {
    const link = document.createElement('a');
    link.href = url;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatOrderDateTime(isoOrDate?: string | null, fallbackDate?: string | null): string {
  const raw = isoOrDate || fallbackDate;
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime()) && (raw.includes('T') || raw.includes('-') || raw.includes(':'))) {
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = parsed.getFullYear();
    const hh = String(parsed.getHours()).padStart(2, '0');
    const min = String(parsed.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy}, ${hh}:${min}`;
  }
  return fallbackDate || raw;
}

export function getOrderTimestamp(order: Partial<Order>): number {
  const raw = order.createdAt || order.date;
  if (!raw) return 0;
  const direct = Date.parse(raw);
  if (!Number.isNaN(direct)) return direct;
  const m = /^(\d{2})\.(\d{2})\.(\d{4})(?:[,\s]+(\d{2}):(\d{2}))?/.exec(raw.trim());
  if (m) {
    const [, d, mo, y, h = '0', mi = '0'] = m;
    return new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi)).getTime();
  }
  return 0;
}

export function mergeAndSortOrders(primaryOrders: Order[], fallbackOrders: Order[]): Order[] {
  const map = new Map<string, Order>();
  const keyOf = (o: Order) => (o.orderNumber || o.id || '').trim().toUpperCase();

  for (const o of fallbackOrders) {
    const k = keyOf(o);
    if (k) map.set(k, o);
  }
  for (const o of primaryOrders) {
    const k = keyOf(o);
    if (!k) continue;
    const prev = map.get(k);
    map.set(k, prev ? { ...prev, ...o, recipient: { ...prev.recipient, ...o.recipient } } : o);
  }

  return Array.from(map.values()).sort((a, b) => getOrderTimestamp(b) - getOrderTimestamp(a));
}

export function buildOrderConfirmationMessage(
  order: Order,
  overrideChannel?: ConfirmationChannel
): string {
  const channel: ConfirmationChannel =
    overrideChannel || order.confirmationChannel || 'telegram';
  const orderNumber = order.orderNumber || order.id || '—';
  const formattedDate = formatOrderDateTime(order.createdAt, order.date);

  const recipient = order.recipient || ({} as Order['recipient']);
  const city = recipient.city || order.delivery?.city || '';
  const address = recipient.address || order.delivery?.address || '';
  const comment = recipient.comment || order.delivery?.comment || '';
  const deliveryMethod = order.delivery?.method || order.deliveryMethod || 'СДЭК Доставка';

  const items = Array.isArray(order.items) ? order.items : [];
  const itemsSubtotalCalc = items.reduce((sum, it) => {
    const qty = Number(it.quantity ?? (it as unknown as { qty?: number }).qty ?? 1) || 1;
    return sum + (Number(it.price) || 0) * qty;
  }, 0);

  const subtotal = Number(order.subtotal ?? itemsSubtotalCalc) || itemsSubtotalCalc;
  const total = Number(order.totalAmount ?? order.total ?? 0);
  const bonusUsed = Number(order.bonusUsed ?? 0);
  const rawDiscount = Number(order.discount ?? 0);
  const promoDiscount =
    bonusUsed > 0 && rawDiscount >= bonusUsed && subtotal - rawDiscount === total
      ? rawDiscount - bonusUsed
      : rawDiscount;
  const deliveryCost = Number(order.deliveryCost ?? order.deliveryPrice ?? 0);

  const contactLines = [
    ...(formattedDate !== '—' ? [`Дата: ${formattedDate}`] : []),
    `Покупатель: ${recipient.fullName || 'Покупатель'}`,
    ...(recipient.phone ? [`Телефон: ${recipient.phone}`] : []),
    ...(recipient.telegram ? [`Telegram: ${recipient.telegram}`] : []),
    ...(recipient.email ? [`Email: ${recipient.email}`] : []),
    `Способ подтверждения: ${CONFIRMATION_CHANNEL_LABELS[channel]}`,
    ...(city ? [`Город: ${city}`] : []),
    `Доставка: ${deliveryMethod}`,
    ...(address ? [`Адрес ПВЗ / доставки: ${address}`] : []),
    ...(comment ? [`Комментарий: ${comment}`] : []),
  ].join('\n');

  const itemsFormatted = items
    .map((it, idx) => {
      const qty = Number(it.quantity ?? (it as unknown as { qty?: number }).qty ?? 1) || 1;
      const vol = it.volumeLabel || it.volume || '';
      const lineTotal = (Number(it.price) || 0) * qty;
      const title = [it.brand, it.name].filter(Boolean).join(' ').trim();
      const volPart = vol ? ` — ${vol}` : '';
      return `${idx + 1}. ${title}${volPart} × ${qty} шт. = ${lineTotal.toLocaleString('ru-RU')} ₽`;
    })
    .join('\n');

  const deliveryLabel =
    deliveryCost > 0
      ? `${deliveryCost.toLocaleString('ru-RU')} ₽`
      : deliveryMethod.toLowerCase().includes('бесплатно')
      ? '0 ₽ (Бесплатно от 25 000 ₽)'
      : 'от 0 ₽ (по тарифам ТК, склад в Москве)';

  const summaryLines = [
    ...(subtotal > 0 ? [`Товары: ${subtotal.toLocaleString('ru-RU')} ₽`] : []),
    ...(promoDiscount > 0
      ? [
          order.promoCode
            ? `Промокод ${order.promoCode}: -${promoDiscount.toLocaleString('ru-RU')} ₽`
            : `Скидка: -${promoDiscount.toLocaleString('ru-RU')} ₽`,
        ]
      : order.promoCode
      ? [`Промокод: ${order.promoCode}`]
      : []),
    ...(bonusUsed > 0 ? [`Списание бонусов: -${bonusUsed.toLocaleString('ru-RU')} ₽`] : []),
    `Доставка: ${deliveryLabel}`,
    `ИТОГО К ОПЛАТЕ: ${total.toLocaleString('ru-RU')} ₽`,
  ].join('\n');

  return `ЗАКАЗ №${orderNumber}
MAISON ARÔME (maisonarome.ru)

${contactLines}

СОСТАВ ЗАКАЗА:
${itemsFormatted || 'Позиции уточняются'}

${summaryLines}

Прошу подтвердить наличие позиций, выслать фото флаконов перед отправкой и направить реквизиты для оплаты.`;
}
