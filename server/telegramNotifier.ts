import dns from 'dns';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = process.env.MAISON_TELEGRAM_CONFIG_PATH || path.join(__dirname, '..', 'data', 'telegram.config.json');

export interface TelegramConfig {
  enabled: boolean;
  botToken: string;
  chatId: string;
  chatIds: string[];
  managerUsername: string;
}

export interface TelegramInlineButton {
  text: string;
  url?: string;
  callback_data?: string;
}

export interface NewUserNotificationPayload {
  id: string;
  fullName?: string;
  email: string;
  phone?: string;
  city?: string;
  role?: string;
  createdAt?: string;
}

const DEFAULT_CONFIG: TelegramConfig = {
  enabled: true,
  botToken: process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || '8913044342:AAEgWMP0LqUUIjRVj6C6S9q4MBrqarPOebg',
  chatId: process.env.ADMIN_CHAT_ID || '',
  chatIds: process.env.ADMIN_CHAT_ID ? [process.env.ADMIN_CHAT_ID] : [],
  managerUsername: 'nikisss2',
};

export function getTelegramConfig(): TelegramConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      const chatIds: string[] = Array.isArray(parsed.chatIds)
        ? parsed.chatIds.map(String)
        : (parsed.chatId ? [String(parsed.chatId)] : []);
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        chatIds,
        chatId: parsed.chatId || chatIds[0] || '',
      };
    }
  } catch (err) {
    console.error('Error reading telegram config:', err);
  }
  return { ...DEFAULT_CONFIG };
}

export function saveTelegramConfig(config: Partial<TelegramConfig>): TelegramConfig {
  const current = getTelegramConfig();
  const rawChatIds = config.chatIds || (config.chatId ? [config.chatId] : current.chatIds);
  const chatIds = Array.from(new Set(rawChatIds.map(s => String(s).trim()).filter(Boolean)));
  const primaryChatId = (config.chatId ?? chatIds[0] ?? current.chatId ?? '').trim();

  const updated: TelegramConfig = {
    ...current,
    ...config,
    botToken: (config.botToken ?? current.botToken).trim(),
    chatId: primaryChatId,
    chatIds,
    managerUsername: (config.managerUsername ?? current.managerUsername).trim() || 'nikisss2',
    enabled: config.enabled ?? current.enabled,
  };

  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}

export function registerSubscriberChat(chatId: string | number, authorized: boolean = false): boolean {
  const idStr = String(chatId).trim();
  if (!idStr) return false;
  const cfg = getTelegramConfig();
  const set = new Set(cfg.chatIds);
  if (authorized || set.has(idStr)) {
    set.add(idStr);
    saveTelegramConfig({
      enabled: true,
      chatId: cfg.chatId || idStr,
      chatIds: Array.from(set),
    });
    return true;
  }
  return false;
}

export function truncateTelegramHtml(text: string, maxLen: number = 3900): string {
  const src = String(text || '');
  if (src.length <= maxLen) return src;
  const suffix = '\n…';
  const budget = Math.max(100, maxLen - suffix.length);
  const lines = src.split('\n');
  let out = '';
  for (const line of lines) {
    const candidate = out ? `${out}\n${line}` : line;
    if (candidate.length > budget) break;
    out = candidate;
  }
  if (out) return `${out}${suffix}`;
  const raw = src.slice(0, budget).replace(/<[^>]*$/, '').replace(/&[^;\s]*$/, '');
  return `${raw}${suffix}`;
}

export function formatDateTimeMsk(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  try {
    const formatted = new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
    return `${formatted} МСК`;
  } catch {
    return date.toLocaleString('ru-RU');
  }
}

export async function sendTelegramMessage(
  text: string,
  inlineButtons?: TelegramInlineButton[][],
  targetChatId?: string
): Promise<{ ok: boolean; error?: string }> {
  const config = getTelegramConfig();

  if (!config.botToken) {
    return { ok: false, error: 'Не указан Bot Token' };
  }

  const recipients = targetChatId
    ? [String(targetChatId)]
    : (config.chatIds.length ? config.chatIds : (config.chatId ? [config.chatId] : []));

  if (!recipients.length) {
    return { ok: false, error: 'Нет зарегистрированных получателей (отправьте /start в боте)' };
  }

  const safeText = truncateTelegramHtml(text, 3900);
  let lastError: string | undefined;
  let sentAtLeastOne = false;

  for (const cid of recipients) {
    const payload: Record<string, unknown> = {
      chat_id: cid,
      text: safeText,
      parse_mode: 'HTML',
    };

    if (inlineButtons && inlineButtons.length > 0) {
      payload.reply_markup = {
        inline_keyboard: inlineButtons,
      };
    }

    try {
      const res = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { ok: boolean; description?: string };
      if (data.ok) {
        sentAtLeastOne = true;
      } else {
        lastError = data.description;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Сетевая ошибка';
    }
  }

  return { ok: sentAtLeastOne, error: sentAtLeastOne ? undefined : lastError };
}

export async function editTelegramMessage(
  chatId: string | number,
  messageId: number,
  text: string,
  inlineButtons?: TelegramInlineButton[][]
): Promise<{ ok: boolean; notModified?: boolean; error?: string }> {
  const config = getTelegramConfig();
  if (!config.botToken) {
    return { ok: false, error: 'Не указан Bot Token' };
  }

  const payload: Record<string, unknown> = {
    chat_id: String(chatId),
    message_id: messageId,
    text: truncateTelegramHtml(text, 3900),
    parse_mode: 'HTML',
  };

  if (inlineButtons && inlineButtons.length > 0) {
    payload.reply_markup = { inline_keyboard: inlineButtons };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${config.botToken}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok: boolean; description?: string };
    if (data.ok) return { ok: true };
    if (data.description && /message is not modified/i.test(data.description)) {
      return { ok: true, notModified: true };
    }
    return { ok: false, error: data.description || 'Ошибка editMessageText' };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Сетевая ошибка' };
  }
}

const CHANNEL_DISPLAY: Record<string, string> = {
  telegram: '✈️ Telegram',
  whatsapp: '💚 WhatsApp',
  max: '💬 MAX',
  email: '✉️ Почта (Email)',
  sms: '📱 SMS / Телефон',
};

export function formatConfirmationChannelDisplay(channel?: unknown): string {
  const key = typeof channel === 'string' ? channel.trim().toLowerCase() : 'telegram';
  return CHANNEL_DISPLAY[key] || CHANNEL_DISPLAY.telegram;
}

export function formatWhatsAppUrl(phone?: string): string | null {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  let normalized = digits;
  if (digits.length === 11 && digits.startsWith('8')) {
    normalized = `7${digits.slice(1)}`;
  } else if (digits.length === 10 && digits.startsWith('9')) {
    normalized = `7${digits}`;
  }
  if (normalized.length < 10 || normalized.length > 15) return null;
  return `https://wa.me/${normalized}`;
}

export function formatOrderHtml(order: any): { text: string; buttons: { text: string; url?: string; callback_data?: string }[][] } {
  const items = (order.items || [])
    .map(
      (it: any, i: number) =>
        `<b>${i + 1}.</b> ${escapeHtml(it.brand || '')} — ${escapeHtml(it.name || '')}\n` +
        `   └ <i>${escapeHtml(it.volumeLabel || '')}</i> × ${it.quantity} шт. = <b>${Number(it.price * it.quantity).toLocaleString('ru-RU')} ₽</b>`
    )
    .join('\n');

  const rawChannel = typeof order.confirmationChannel === 'string'
    ? order.confirmationChannel.trim().toLowerCase()
    : 'telegram';
  const channelDisplay = formatConfirmationChannelDisplay(rawChannel);
  const rawTelegram = (order.recipient?.telegram || '').trim();
  const clientTg = rawTelegram.replace(/^@+/, '').trim();
  const waUrl = formatWhatsAppUrl(order.recipient?.phone);

  const telegramLine = clientTg
    ? `💬 <b>Telegram:</b> ${escapeHtml(rawTelegram.startsWith('@') ? rawTelegram : `@${clientTg}`)}\n`
    : rawChannel === 'telegram'
      ? `💬 <b>Telegram:</b> Не указан\n`
      : '';

  const text =
`🛍 <b>НОВЫЙ ЗАКАЗ №${escapeHtml(order.orderNumber || '')}</b>
━━━━━━━━━━━━━━━━━━━━
🔔 <b>Канал подтверждения:</b> ${escapeHtml(channelDisplay)}
👤 <b>Покупатель:</b> ${escapeHtml(order.recipient?.fullName || 'Не указано')}
📱 <b>Телефон:</b> <code>${escapeHtml(order.recipient?.phone || 'Не указан')}</code>
${telegramLine}${order.recipient?.email ? `✉️ <b>Email:</b> <code>${escapeHtml(order.recipient.email)}</code>\n` : ''}📍 <b>Город:</b> ${escapeHtml(order.recipient?.city || 'Не указан')}
🚚 <b>Доставка:</b> ${escapeHtml(order.deliveryMethod || 'СДЭК')}
🏠 <b>Адрес / ПВЗ:</b> <code>${escapeHtml(order.recipient?.address || '')}</code>
${order.recipient?.comment ? `📝 <b>Комментарий:</b> <i>${escapeHtml(order.recipient.comment)}</i>\n` : ''}
📦 <b>СОСТАВ ЗАКАЗА:</b>
${items || '—'}

━━━━━━━━━━━━━━━━━━━━
💵 <b>Товары:</b> ${Number(order.totalAmount - (order.deliveryPrice || 0) + (order.discount || 0)).toLocaleString('ru-RU')} ₽
${order.discount ? `🏷 <b>Скидка:</b> -${Number(order.discount).toLocaleString('ru-RU')} ₽\n` : ''}🚚 <b>Доставка:</b> ${order.deliveryPrice ? `${Number(order.deliveryPrice).toLocaleString('ru-RU')} ₽` : 'По тарифам ТК (от 50 ₽)'}
💰 <b>ИТОГО К ОПЛАТЕ:</b> <b>${Number(order.totalAmount).toLocaleString('ru-RU')} ₽</b>
💳 <b>Предоплата:</b> 30% согласовывается менеджером`;

  const buttons: { text: string; url?: string; callback_data?: string }[][] = [];
  const row1: { text: string; url: string }[] = [];

  if (rawChannel === 'whatsapp' && waUrl) {
    row1.push({ text: '💚 Написать в WhatsApp', url: waUrl });
  }
  if (clientTg) {
    row1.push({ text: `💬 Клиент @${clientTg}`, url: `https://t.me/${clientTg}` });
  }
  if (rawChannel !== 'whatsapp' && waUrl) {
    row1.push({ text: '💚 WhatsApp', url: waUrl });
  }
  if (row1.length) {
    buttons.push(row1);
  }

  buttons.push([
    { text: '🔍 Подробнее', callback_data: `o_view:${order.orderNumber}:all:1` },
    { text: '💳 Оплачен', callback_data: `o_st:${order.orderNumber}:paid:all:1` },
  ]);

  return { text, buttons };
}

export function formatNewUserHtml(
  user: NewUserNotificationPayload
): { text: string; buttons: TelegramInlineButton[][] } {
  const fullName = escapeHtml(user.fullName?.trim() || 'Не указано');
  const email = escapeHtml(user.email?.trim() || 'Не указан');
  const phone = user.phone?.trim() ? `<code>${escapeHtml(user.phone.trim())}</code>` : 'Не указан';
  const cityLine = user.city?.trim() ? `📍 <b>Город:</b> ${escapeHtml(user.city.trim())}\n` : '';
  const registeredAt = escapeHtml(formatDateTimeMsk(user.createdAt || new Date().toISOString()));

  const text =
`🆕 <b>Новый пользователь на сайте</b>
━━━━━━━━━━━━━━━━━━━━
👤 <b>Имя:</b> ${fullName}
✉️ <b>Email:</b> <code>${email}</code>
📱 <b>Телефон:</b> ${phone}
${cityLine}🆔 <b>ID:</b> <code>${escapeHtml(user.id)}</code>
📅 <b>Регистрация:</b> ${registeredAt}`;

  const buttons: TelegramInlineButton[][] = [
    [
      { text: '👤 Открыть карточку', callback_data: `u_view:${user.id}:1` },
      { text: '👥 Все пользователи', callback_data: 'u_list:1' },
    ],
  ];

  return { text, buttons };
}

export async function sendNewUserNotification(
  user: NewUserNotificationPayload
): Promise<{ ok: boolean; error?: string }> {
  try {
    const config = getTelegramConfig();
    if (!config.enabled || !config.botToken) {
      return { ok: false, error: 'Telegram-уведомления отключены' };
    }
    const { text, buttons } = formatNewUserHtml(user);
    return await sendTelegramMessage(text, buttons);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Ошибка отправки уведомления' };
  }
}

export async function sendOrderNotification(order: any): Promise<{ ok: boolean; error?: string }> {
  const config = getTelegramConfig();
  if (!config.enabled || !config.botToken) {
    return { ok: false, error: 'Telegram-уведомления отключены' };
  }

  const { text, buttons } = formatOrderHtml(order);
  return sendTelegramMessage(text, buttons);
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
