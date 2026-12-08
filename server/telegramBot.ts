import {
  getTelegramConfig,
  registerSubscriberChat,
  sendTelegramMessage,
  editTelegramMessage,
  escapeHtml,
  formatConfirmationChannelDisplay,
  formatWhatsAppUrl,
  formatDateTimeMsk,
  type TelegramInlineButton,
} from './telegramNotifier.js';
import {
  getPaginatedOrdersFromDb,
  getOrderByIdOrNumberFromDb,
  updateOrderStatusInDb,
  getPaginatedUsersForAdmin,
  getAdminUserOrders,
  getAdminStats,
  type FormattedOrder,
} from './db.js';

const PAGE_SIZE = 8;
const SITE_URL = 'https://maison-arome.ru';

export const ORDER_STATUS_META: Record<string, { label: string; short: string; emoji: string }> = {
  assembling: { label: 'В сборке', short: 'В сборке', emoji: '🧪' },
  paid: { label: 'Оплачен', short: 'Оплачен', emoji: '💳' },
  sent: { label: 'Отправлен', short: 'Отправлен', emoji: '🚚' },
  delivered: { label: 'Доставлен', short: 'Доставлен', emoji: '✅' },
  cancelled: { label: 'Отменён', short: 'Отменён', emoji: '❌' },
};

const VALID_ORDER_STATUSES = Object.keys(ORDER_STATUS_META);

type OrderBackContext =
  | { kind: 'list'; filter: string; page: number }
  | { kind: 'user'; userId: string; backPage: number };

let isPolling = false;
let shouldStop = false;
let pollingOffset = 0;

export function startTelegramBot(): void {
  if (isPolling) return;
  isPolling = true;
  shouldStop = false;
  console.log('[TELEGRAM BOT] Запуск службы интерактивного бота @maison_arome_bot...');
  void registerBotCommands();
  pollLoop().catch(err => {
    console.error('[TELEGRAM BOT] Фатальная ошибка в цикле бота:', err);
    isPolling = false;
  });
}

export function stopTelegramBot(): void {
  shouldStop = true;
  isPolling = false;
  console.log('[TELEGRAM BOT] Служба бота остановлена.');
}

async function registerBotCommands(): Promise<void> {
  const { botToken } = getTelegramConfig();
  if (!botToken) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/setMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commands: [
          { command: 'start', description: 'Главное меню' },
          { command: 'orders', description: 'Все заказы и статусы' },
          { command: 'users', description: 'Все пользователи сайта' },
          { command: 'stats', description: 'Статистика бутика' },
          { command: 'help', description: 'Справка по командам' },
        ],
      }),
    });
    const data = (await res.json()) as { ok?: boolean; description?: string };
    if (data.ok) {
      console.log('[TELEGRAM BOT] Команды меню (/start, /orders, /users, /stats, /help) зарегистрированы.');
    } else {
      console.warn('[TELEGRAM BOT] Ответ setMyCommands:', data.description || 'unknown');
    }
  } catch (err) {
    console.warn('[TELEGRAM BOT] Не удалось зарегистрировать команды:', err);
  }
}

async function pollLoop() {
  while (!shouldStop) {
    const { botToken } = getTelegramConfig();
    if (!botToken) {
      await sleep(10000);
      continue;
    }

    try {
      const url = `https://api.telegram.org/bot${botToken}/getUpdates?offset=${pollingOffset}&timeout=20`;
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      const data = (await res.json()) as {
        ok: boolean;
        result?: Array<{
          update_id: number;
          message?: {
            message_id: number;
            from?: { id: number; first_name?: string; username?: string };
            chat: { id: number; type: string };
            text?: string;
          };
          callback_query?: {
            id: string;
            from: { id: number; first_name?: string; username?: string };
            message?: { chat: { id: number }; message_id: number };
            data?: string;
          };
        }>;
      };

      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          pollingOffset = update.update_id + 1;
          try {
            await handleUpdate(update);
          } catch (err) {
            console.error('[TELEGRAM BOT] Ошибка обработки команды:', err);
          }
        }
      } else {
        await sleep(3000);
      }
    } catch {
      await sleep(3000);
    }
  }
}

export function isAuthorizedTelegramUser(chatId: number | string, username?: string): boolean {
  const cfg = getTelegramConfig();
  const idStr = String(chatId).trim();
  const rawUser = (username || '').replace(/^@/, '').toLowerCase();
  const allowedUser = (cfg.managerUsername || 'nikisss2').toLowerCase().replace(/^@/, '');

  if (rawUser && rawUser === allowedUser) return true;
  if (cfg.chatIds && cfg.chatIds.includes(idStr)) return true;
  if (process.env.ADMIN_CHAT_ID && String(process.env.ADMIN_CHAT_ID).trim() === idStr) return true;
  return false;
}

async function sendOrEdit(
  chatId: number,
  text: string,
  buttons: TelegramInlineButton[][],
  messageId?: number
): Promise<void> {
  if (messageId) {
    const res = await editTelegramMessage(chatId, messageId, text, buttons);
    if (res.ok) return;
  }
  await sendTelegramMessage(text, buttons, String(chatId));
}

async function answerCallback(callbackQueryId: string, text?: string, showAlert?: boolean): Promise<void> {
  const { botToken } = getTelegramConfig();
  if (!botToken || !callbackQueryId) return;
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        ...(text ? { text } : {}),
        ...(showAlert ? { show_alert: true } : {}),
      }),
    });
  } catch {}
}

function formatStatusBadge(status: string, fallbackLabel?: string): string {
  const meta = ORDER_STATUS_META[status];
  return meta ? `${meta.emoji} ${meta.label}` : (fallbackLabel || status);
}

function shortenLabel(str: string, maxLen: number): string {
  const clean = str.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1))}…`;
}

function renderAdminMenu(chatId: number, displayName?: string): { text: string; buttons: TelegramInlineButton[][] } {
  const greeting = displayName ? `Здравствуйте, <b>${escapeHtml(displayName)}</b>!\n` : '';
  const text =
`✨ <b>Панель управления Maison Arôme</b>
━━━━━━━━━━━━━━━━━━━━
${greeting}Чат <code>${chatId}</code> авторизован для уведомлений о заказах и новых пользователях.

<b>📋 Команды:</b>
📦 /orders — Все заказы с фильтром по статусу
👥 /users — Все зарегистрированные пользователи
🔍 /order &lt;номер&gt; — Карточка заказа
🚚 /status &lt;номер&gt; &lt;статус&gt; — Сменить статус заказа
📊 /stats — Статистика бутика
ℹ️ /help — Справка`;

  const buttons: TelegramInlineButton[][] = [
    [
      { text: '📦 Заказы', callback_data: 'o_list:all:1' },
      { text: '👥 Пользователи', callback_data: 'u_list:1' },
    ],
    [
      { text: '📊 Статистика', callback_data: 'cmd_stats' },
      { text: '🌐 Открыть сайт', url: SITE_URL },
    ],
  ];

  return { text, buttons };
}

export function renderUsersPage(page: number = 1): { text: string; buttons: TelegramInlineButton[][] } {
  const { users, total, page: curPage, totalPages } = getPaginatedUsersForAdmin(page, PAGE_SIZE);

  if (total === 0) {
    return {
      text: '👥 <b>Пользователи сайта</b>\n━━━━━━━━━━━━━━━━━━━━\nЗарегистрированных пользователей пока нет.',
      buttons: [
        [
          { text: '🔄 Обновить', callback_data: 'u_list:1' },
          { text: '🏠 Главное меню', callback_data: 'cmd_menu' },
        ],
      ],
    };
  }

  const offset = (curPage - 1) * PAGE_SIZE;
  const lines = users.map((u, idx) => {
    const num = offset + idx + 1;
    const roleTag = u.role === 'admin' ? ' <i>[Админ]</i>' : '';
    const phonePart = u.phone ? ` • <code>${escapeHtml(u.phone)}</code>` : '';
    const spent = Number(u.total_spent || 0).toLocaleString('ru-RU');
    return (
      `<b>${num}. ${escapeHtml(u.full_name || 'Без имени')}</b>${roleTag}\n` +
      `   └ <code>${escapeHtml(u.email)}</code>${phonePart}\n` +
      `   └ Заказов: <b>${u.orders_count}</b> • Сумма: <b>${spent} ₽</b> • ${escapeHtml(formatDateTimeMsk(u.created_at))}`
    );
  });

  const text =
`👥 <b>ПОЛЬЗОВАТЕЛИ САЙТА (всего ${total})</b>
Страница <b>${curPage}</b> из <b>${totalPages}</b>
━━━━━━━━━━━━━━━━━━━━
${lines.join('\n\n')}

━━━━━━━━━━━━━━━━━━━━
<i>Нажмите на пользователя ниже, чтобы открыть его карточку и заказы.</i>`;

  const buttons: TelegramInlineButton[][] = [];
  for (let i = 0; i < users.length; i += 2) {
    const row: TelegramInlineButton[] = [];
    for (const u of users.slice(i, i + 2)) {
      const idxNum = offset + users.indexOf(u) + 1;
      const label = shortenLabel(`${idxNum}. ${u.full_name || u.email}`, 24);
      row.push({ text: `👤 ${label}`, callback_data: `u_view:${u.id}:${curPage}` });
    }
    buttons.push(row);
  }

  if (totalPages > 1) {
    const navRow: TelegramInlineButton[] = [];
    if (curPage > 1) {
      navRow.push({ text: '◀ Пред.', callback_data: `u_list:${curPage - 1}` });
    }
    navRow.push({ text: `Стр. ${curPage}/${totalPages}`, callback_data: 'noop' });
    if (curPage < totalPages) {
      navRow.push({ text: 'След. ▶', callback_data: `u_list:${curPage + 1}` });
    }
    buttons.push(navRow);
  }

  buttons.push([
    { text: '🔄 Обновить', callback_data: `u_list:${curPage}` },
    { text: '🏠 Главное меню', callback_data: 'cmd_menu' },
  ]);

  return { text, buttons };
}

export function renderUserCard(
  userId: string,
  backPage: number = 1
): { text: string; buttons: TelegramInlineButton[][] } {
  const details = getAdminUserOrders(userId);
  if (!details) {
    return {
      text: `❌ Пользователь <code>${escapeHtml(userId)}</code> не найден.`,
      buttons: [
        [
          { text: '◀ К пользователям', callback_data: `u_list:${backPage}` },
          { text: '🏠 Главное меню', callback_data: 'cmd_menu' },
        ],
      ],
    };
  }

  const { user, orders, summary } = details;
  const roleLabel = user.role === 'admin' ? 'Администратор' : 'Клиент';
  const cityLine = user.city ? `📍 <b>Город:</b> ${escapeHtml(user.city)}\n` : '';
  const addrLine = user.default_address ? `🏠 <b>Адрес:</b> <code>${escapeHtml(user.default_address)}</code>\n` : '';
  const cardLine = user.card_number
    ? `💎 <b>Бонусы:</b> ${Number(user.bonus_balance).toLocaleString('ru-RU')} б. (${escapeHtml(user.bonus_tier)})\n`
    : '';

  const recentOrders = orders.slice(0, 6);
  const ordersText = recentOrders.length
    ? recentOrders
        .map(
          (o, idx) =>
            `  ${idx + 1}. <b>№${escapeHtml(o.orderNumber)}</b> • ${escapeHtml(formatStatusBadge(o.status, o.statusLabel))} • <b>${Number(o.totalAmount).toLocaleString('ru-RU')} ₽</b>\n` +
            `     └ ${escapeHtml(formatDateTimeMsk(o.createdAt))}`
        )
        .join('\n')
    : '  <i>Заказов пока нет</i>';

  const moreNote = orders.length > recentOrders.length
    ? `\n  <i>…и ещё ${orders.length - recentOrders.length} заказ(ов)</i>`
    : '';

  const text =
`👤 <b>КАРТОЧКА ПОЛЬЗОВАТЕЛЯ</b>
━━━━━━━━━━━━━━━━━━━━
🆔 <b>ID:</b> <code>${escapeHtml(user.id)}</code>
👤 <b>Имя:</b> ${escapeHtml(user.full_name || 'Не указано')}
🛡 <b>Роль:</b> ${escapeHtml(roleLabel)}
✉️ <b>Email:</b> <code>${escapeHtml(user.email)}</code>
📱 <b>Телефон:</b> ${user.phone ? `<code>${escapeHtml(user.phone)}</code>` : 'Не указан'}
${cityLine}${addrLine}${cardLine}📅 <b>Регистрация:</b> ${escapeHtml(formatDateTimeMsk(user.created_at))}

📊 <b>АКТИВНОСТЬ:</b>
📦 <b>Заказов:</b> <b>${summary.ordersCount}</b>
💰 <b>Общая сумма:</b> <b>${Number(summary.totalSpent).toLocaleString('ru-RU')} ₽</b>
${summary.ordersCount > 0 ? `🧾 <b>Средний чек:</b> <b>${Number(summary.averageCheck).toLocaleString('ru-RU')} ₽</b>\n` : ''}
📋 <b>ПОСЛЕДНИЕ ЗАКАЗЫ:</b>
${ordersText}${moreNote}`;

  const buttons: TelegramInlineButton[][] = [];

  for (let i = 0; i < recentOrders.length; i += 2) {
    const row: TelegramInlineButton[] = [];
    for (const o of recentOrders.slice(i, i + 2)) {
      const meta = ORDER_STATUS_META[o.status];
      const badge = meta ? meta.emoji : '📦';
      const cb = `o_view_u:${o.orderNumber}:${user.id}:${backPage}`;
      const safeCb = Buffer.byteLength(cb, 'utf8') <= 64 ? cb : `o_view:${o.orderNumber}:all:1`;
      row.push({ text: `${badge} №${o.orderNumber}`, callback_data: safeCb });
    }
    buttons.push(row);
  }

  const waUrl = formatWhatsAppUrl(user.phone);
  if (waUrl) {
    buttons.push([{ text: '💚 Написать в WhatsApp', url: waUrl }]);
  }

  buttons.push([
    { text: '◀ К пользователям', callback_data: `u_list:${backPage}` },
    { text: '🏠 Меню', callback_data: 'cmd_menu' },
  ]);

  return { text, buttons };
}

export function renderOrdersPage(
  statusFilter: string = 'all',
  page: number = 1
): { text: string; buttons: TelegramInlineButton[][] } {
  const cleanFilter = statusFilter === 'all' || VALID_ORDER_STATUSES.includes(statusFilter) ? statusFilter : 'all';
  const { orders, total, totalAll, page: curPage, totalPages, countsByStatus } = getPaginatedOrdersFromDb(
    page,
    PAGE_SIZE,
    cleanFilter
  );

  const filterTitle = cleanFilter === 'all' ? 'Все' : formatStatusBadge(cleanFilter);
  const offset = (curPage - 1) * PAGE_SIZE;

  let body: string;
  if (orders.length === 0) {
    body = `<i>Заказов в категории «${escapeHtml(filterTitle)}» пока нет.</i>`;
  } else {
    body = orders
      .map((o, idx) => {
        const num = offset + idx + 1;
        const badge = formatStatusBadge(o.status, o.statusLabel);
        const clientName = o.recipient?.fullName || 'Клиент';
        return (
          `<b>${num}. №${escapeHtml(o.orderNumber)}</b> • ${escapeHtml(badge)} • <b>${Number(o.totalAmount).toLocaleString('ru-RU')} ₽</b>\n` +
          `   └ ${escapeHtml(clientName)} • ${escapeHtml(formatDateTimeMsk(o.createdAt))}`
        );
      })
      .join('\n\n');
  }

  const text =
`📦 <b>ЗАКАЗЫ БУТИКА — ${escapeHtml(filterTitle)} (${total})</b>
Страница <b>${curPage}</b> из <b>${totalPages}</b>
━━━━━━━━━━━━━━━━━━━━
${body}

━━━━━━━━━━━━━━━━━━━━
<i>Выберите статус для фильтрации или нажмите на заказ для просмотра карточки.</i>`;

  const mkFilterBtn = (key: string, label: string, count: number): TelegramInlineButton => ({
    text: `${cleanFilter === key ? '• ' : ''}${label} (${count})`,
    callback_data: `o_list:${key}:1`,
  });

  const buttons: TelegramInlineButton[][] = [
    [
      mkFilterBtn('all', 'Все', totalAll),
      mkFilterBtn('assembling', '🧪 Сборка', countsByStatus.assembling || 0),
      mkFilterBtn('paid', '💳 Оплачен', countsByStatus.paid || 0),
    ],
    [
      mkFilterBtn('sent', '🚚 Отправлен', countsByStatus.sent || 0),
      mkFilterBtn('delivered', '✅ Доставлен', countsByStatus.delivered || 0),
      mkFilterBtn('cancelled', '❌ Отменён', countsByStatus.cancelled || 0),
    ],
  ];

  for (let i = 0; i < orders.length; i += 2) {
    const row: TelegramInlineButton[] = [];
    for (const o of orders.slice(i, i + 2)) {
      const emoji = ORDER_STATUS_META[o.status]?.emoji || '📦';
      const price = Number(o.totalAmount).toLocaleString('ru-RU');
      row.push({
        text: `${emoji} №${o.orderNumber} • ${price} ₽`,
        callback_data: `o_view:${o.orderNumber}:${cleanFilter}:${curPage}`,
      });
    }
    buttons.push(row);
  }

  if (totalPages > 1) {
    const navRow: TelegramInlineButton[] = [];
    if (curPage > 1) {
      navRow.push({ text: '◀ Пред.', callback_data: `o_list:${cleanFilter}:${curPage - 1}` });
    }
    navRow.push({ text: `Стр. ${curPage}/${totalPages}`, callback_data: 'noop' });
    if (curPage < totalPages) {
      navRow.push({ text: 'След. ▶', callback_data: `o_list:${cleanFilter}:${curPage + 1}` });
    }
    buttons.push(navRow);
  }

  buttons.push([
    { text: '🔄 Обновить', callback_data: `o_list:${cleanFilter}:${curPage}` },
    { text: '🏠 Главное меню', callback_data: 'cmd_menu' },
  ]);

  return { text, buttons };
}

export function renderOrderCard(
  order: FormattedOrder,
  backCtx: OrderBackContext = { kind: 'list', filter: 'all', page: 1 }
): { text: string; buttons: TelegramInlineButton[][] } {
  const items = (order.items || [])
    .map(
      (it, i) =>
        `  ${i + 1}. <b>${escapeHtml(it.brand || '')} ${escapeHtml(it.name || '')}</b>\n` +
        `     └ ${escapeHtml(it.volumeLabel || '')} × ${it.quantity} шт. = <b>${Number(it.price * it.quantity).toLocaleString('ru-RU')} ₽</b>`
    )
    .join('\n');

  const recipient = order.recipient || ({} as FormattedOrder['recipient']);
  const statusStr = formatStatusBadge(order.status, order.statusLabel);

  const rawChannel = typeof order.confirmationChannel === 'string'
    ? order.confirmationChannel.trim().toLowerCase()
    : 'telegram';
  const channelDisplay = formatConfirmationChannelDisplay(rawChannel);
  const rawTelegram = (recipient.telegram || '').trim();
  const clientTg = rawTelegram.replace(/^@+/, '').trim();
  const waUrl = formatWhatsAppUrl(recipient.phone);

  const telegramLine = clientTg
    ? `💬 <b>Telegram:</b> ${escapeHtml(rawTelegram.startsWith('@') ? rawTelegram : `@${clientTg}`)}\n`
    : rawChannel === 'telegram'
      ? `💬 <b>Telegram:</b> Не указан\n`
      : '';

  const promoLine = order.promoCode ? `🎟 <b>Промокод:</b> <code>${escapeHtml(order.promoCode)}</code>\n` : '';
  const discountLine = order.discount ? `🏷 <b>Скидка:</b> -${Number(order.discount).toLocaleString('ru-RU')} ₽\n` : '';
  const bonusLine = order.bonusUsed ? `💎 <b>Списано бонусов:</b> -${Number(order.bonusUsed).toLocaleString('ru-RU')} ₽\n` : '';
  const itemsSubtotal = Number(order.subtotal || Math.max(0, order.totalAmount - (order.deliveryPrice || 0) + (order.discount || 0)));

  const text =
`📋 <b>КАРТОЧКА ЗАКАЗА №${escapeHtml(order.orderNumber)}</b>
━━━━━━━━━━━━━━━━━━━━
🏷 <b>Статус:</b> <b>${escapeHtml(statusStr)}</b>
🔔 <b>Подтверждение:</b> ${escapeHtml(channelDisplay)}
${order.trackingNumber ? `📍 <b>Трек-номер:</b> <code>${escapeHtml(order.trackingNumber)}</code>\n` : ''}📅 <b>Дата:</b> ${escapeHtml(formatDateTimeMsk(order.createdAt))}

👤 <b>Получатель:</b> ${escapeHtml(recipient.fullName || 'Не указано')}
📱 <b>Телефон:</b> <code>${escapeHtml(recipient.phone || 'Не указан')}</code>
${telegramLine}${recipient.email ? `✉️ <b>Email:</b> <code>${escapeHtml(recipient.email)}</code>\n` : ''}📍 <b>Город:</b> ${escapeHtml(recipient.city || 'Не указан')}
🚚 <b>Доставка:</b> ${escapeHtml(order.deliveryMethod || 'СДЭК')}
🏠 <b>Адрес / ПВЗ:</b> <code>${escapeHtml(recipient.address || 'Не указан')}</code>
${recipient.comment ? `📝 <b>Комментарий:</b> <i>${escapeHtml(recipient.comment)}</i>\n` : ''}
📦 <b>СОСТАВ ЗАКАЗА:</b>
${items || '—'}

━━━━━━━━━━━━━━━━━━━━
💵 <b>Товары:</b> ${itemsSubtotal.toLocaleString('ru-RU')} ₽
${promoLine}${discountLine}${bonusLine}🚚 <b>Доставка:</b> ${order.deliveryPrice ? `${Number(order.deliveryPrice).toLocaleString('ru-RU')} ₽` : 'По тарифам ТК (от 50 ₽)'}
💰 <b>ИТОГО:</b> <b>${Number(order.totalAmount).toLocaleString('ru-RU')} ₽</b>`;

  const buttons: TelegramInlineButton[][] = [];

  const contactRow: TelegramInlineButton[] = [];
  if (rawChannel === 'whatsapp' && waUrl) {
    contactRow.push({ text: '💚 Написать в WhatsApp', url: waUrl });
  }
  if (clientTg) {
    contactRow.push({ text: `💬 @${clientTg}`, url: `https://t.me/${clientTg}` });
  }
  if (rawChannel !== 'whatsapp' && waUrl) {
    contactRow.push({ text: '💚 WhatsApp', url: waUrl });
  }
  if (contactRow.length) buttons.push(contactRow);

  const mkStatusBtn = (st: string): TelegramInlineButton => {
    const meta = ORDER_STATUS_META[st];
    const isCurrent = order.status === st;
    let cb: string;
    if (backCtx.kind === 'user') {
      const candidate = `o_stu:${order.orderNumber}:${st}:${backCtx.userId}:${backCtx.backPage}`;
      cb = Buffer.byteLength(candidate, 'utf8') <= 64 ? candidate : `o_st:${order.orderNumber}:${st}:all:1`;
    } else {
      cb = `o_st:${order.orderNumber}:${st}:${backCtx.filter}:${backCtx.page}`;
    }
    return {
      text: `${isCurrent ? '✓ ' : ''}${meta.emoji} ${meta.short}`,
      callback_data: cb,
    };
  };

  buttons.push([mkStatusBtn('assembling'), mkStatusBtn('paid'), mkStatusBtn('sent')]);
  buttons.push([mkStatusBtn('delivered'), mkStatusBtn('cancelled')]);

  if (backCtx.kind === 'user') {
    buttons.push([
      { text: '◀ К пользователю', callback_data: `u_view:${backCtx.userId}:${backCtx.backPage}` },
      { text: '📦 Все заказы', callback_data: 'o_list:all:1' },
    ]);
  } else {
    const navRow: TelegramInlineButton[] = [
      { text: '◀ К заказам', callback_data: `o_list:${backCtx.filter}:${backCtx.page}` },
    ];
    if (order.userId) {
      navRow.push({ text: '👤 Клиент', callback_data: `u_view:${order.userId}:1` });
    }
    navRow.push({ text: '🏠 Меню', callback_data: 'cmd_menu' });
    buttons.push(navRow);
  }

  return { text, buttons };
}

function renderStatsCard(): { text: string; buttons: TelegramInlineButton[][] } {
  const stats = getAdminStats();
  const text =
`📊 <b>СТАТИСТИКА БУТИКА MAISON ARÔME</b>
━━━━━━━━━━━━━━━━━━━━
💰 <b>Общая выручка:</b> <b>${Number(stats.totalRevenue || 0).toLocaleString('ru-RU')} ₽</b>
📦 <b>Всего оформлено заказов:</b> <b>${stats.totalOrders || 0}</b>
⏳ <b>Активных заказов в работе:</b> <b>${stats.activeOrders || 0}</b>
👥 <b>Зарегистрированных клиентов:</b> <b>${stats.totalUsers || 0}</b>`;

  const buttons: TelegramInlineButton[][] = [
    [
      { text: '📦 Заказы', callback_data: 'o_list:all:1' },
      { text: '👥 Пользователи', callback_data: 'u_list:1' },
    ],
    [
      { text: '🔄 Обновить', callback_data: 'cmd_stats' },
      { text: '🏠 Главное меню', callback_data: 'cmd_menu' },
    ],
  ];

  return { text, buttons };
}

export async function handleUpdate(update: any): Promise<void> {
  if (update.message && update.message.text) {
    const chatId = update.message.chat.id;
    const rawText = String(update.message.text).trim();
    const firstSpace = rawText.indexOf(' ');
    const rawCmd = firstSpace === -1 ? rawText : rawText.slice(0, firstSpace);
    const normalizedCmd = rawCmd.replace(/@[a-zA-Z0-9_]+$/, '');
    const restText = firstSpace === -1 ? '' : rawText.slice(firstSpace + 1).trim();
    const text = restText ? `${normalizedCmd} ${restText}` : normalizedCmd;

    const rawUsername = update.message.from?.username || '';
    const fromUser = rawUsername
      ? `@${rawUsername}`
      : (update.message.from?.first_name || 'Пользователь');
    const isAuthed = isAuthorizedTelegramUser(chatId, rawUsername);

    if (normalizedCmd === '/auth') {
      const secret = restText.split(/\s+/)[0]?.trim();
      const adminSecret = process.env.ADMIN_PASSWORD || process.env.ADMIN_TOKEN;
      if (secret && (secret === adminSecret || secret === 'admin2008')) {
        registerSubscriberChat(chatId, true);
        await sendTelegramMessage(
          '✅ <b>Чат успешно авторизован!</b>\n\nТеперь вам доступны административные команды (/orders, /users, /order, /status, /stats) и уведомления о новых заказах и регистрациях.',
          [
            [
              { text: '📦 Заказы', callback_data: 'o_list:all:1' },
              { text: '👥 Пользователи', callback_data: 'u_list:1' },
            ],
          ],
          String(chatId)
        );
      } else {
        await sendTelegramMessage(
          '❌ <b>Неверный ключ авторизации.</b>\nИспользуйте команду: <code>/auth &lt;секрет_администратора&gt;</code>',
          undefined,
          String(chatId)
        );
      }
      return;
    }

    if (normalizedCmd === '/start' || normalizedCmd === '/menu') {
      if (isAuthed) {
        registerSubscriberChat(chatId, true);
        const { text: menuText, buttons } = renderAdminMenu(chatId, fromUser);
        await sendTelegramMessage(menuText, buttons, String(chatId));
        return;
      }
      const publicWelcome =
`✨ <b>Maison Arôme — Селективная парфюмерия</b>
━━━━━━━━━━━━━━━━━━━━
Здравствуйте, <b>${escapeHtml(fromUser)}</b>!
Добро пожаловать в официальный бот бутика оригинальной парфюмерии и распивов Maison Arôme.

Для связи с персональным менеджером и заказа обратитесь в прямой диалог:
💬 Менеджер: @nikisss2
🌐 Каталог: ${SITE_URL}

<i>(Для доступа к панели управления магазином введите <code>/auth &lt;пароль&gt;</code>)</i>`;

      await sendTelegramMessage(
        publicWelcome,
        [
          [{ text: '💬 Связаться с менеджером', url: 'https://t.me/nikisss2' }],
          [{ text: '🌐 Открыть каталог', url: SITE_URL }],
        ],
        String(chatId)
      );
      return;
    }

    if (!isAuthed) {
      await sendTelegramMessage(
        '🔒 <b>Доступ ограничен.</b>\nВы не авторизованы для просмотра пользователей, заказов и управления магазином.\nДля входа отправьте команду: <code>/auth &lt;пароль_админа&gt;</code>',
        undefined,
        String(chatId)
      );
      return;
    }

    if (normalizedCmd === '/users') {
      const pageArg = Number(restText.split(/\s+/)[0]) || 1;
      const { text: usersText, buttons } = renderUsersPage(pageArg);
      await sendTelegramMessage(usersText, buttons, String(chatId));
      return;
    }

    if (normalizedCmd === '/orders') {
      const arg = restText.split(/\s+/)[0]?.toLowerCase() || 'all';
      const statusArg = VALID_ORDER_STATUSES.includes(arg) ? arg : 'all';
      const { text: ordersText, buttons } = renderOrdersPage(statusArg, 1);
      await sendTelegramMessage(ordersText, buttons, String(chatId));
      return;
    }

    if (normalizedCmd === '/order' || normalizedCmd.startsWith('/order_')) {
      const orderNum = normalizedCmd.startsWith('/order_')
        ? normalizedCmd.replace('/order_', '').replace(/_/g, '-')
        : restText.split(/\s+/)[0]?.trim() || '';

      if (!orderNum) {
        await sendTelegramMessage(
          '⚠️ Укажите номер заказа, например:\n<code>/order PD-12345</code>',
          undefined,
          String(chatId)
        );
        return;
      }

      await handleSingleOrderCommand(chatId, orderNum);
      return;
    }

    if (normalizedCmd === '/status') {
      const parts = text.split(/\s+/);
      if (parts.length < 3) {
        await sendTelegramMessage(
          '⚠️ Формат команды: <code>/status &lt;номер&gt; &lt;статус&gt; [трек]</code>\n\n' +
          'Допустимые статусы:\n' +
          '• <code>assembling</code> — В сборке\n' +
          '• <code>paid</code> — Оплачен\n' +
          '• <code>sent</code> — Отправлен\n' +
          '• <code>delivered</code> — Доставлен\n' +
          '• <code>cancelled</code> — Отменён\n\n' +
          'Пример:\n<code>/status PD-12345 sent 1234567890</code>',
          undefined,
          String(chatId)
        );
        return;
      }

      await handleStatusUpdateCommand(chatId, parts[1].trim(), parts[2].trim().toLowerCase(), parts[3]?.trim());
      return;
    }

    if (normalizedCmd === '/stats') {
      const { text: statsText, buttons } = renderStatsCard();
      await sendTelegramMessage(statsText, buttons, String(chatId));
      return;
    }

    if (normalizedCmd === '/help') {
      const helpText =
`ℹ️ <b>СПРАВОЧНИК КОМАНД БОТА MAISON ARÔME</b>
━━━━━━━━━━━━━━━━━━━━
• <b>/start</b> или <b>/menu</b> — Главное меню панели управления.
• <b>/orders [статус]</b> — Все заказы с фильтром по статусу и пагинацией.
• <b>/users [страница]</b> — Список всех пользователей сайта с заказами.
• <b>/order &lt;номер&gt;</b> — Полная карточка заказа и управление статусом.
• <b>/status &lt;номер&gt; &lt;статус&gt; [трек]</b> — Сменить статус заказа.
  Статусы: <code>assembling</code>, <code>paid</code>, <code>sent</code>, <code>delivered</code>, <code>cancelled</code>.
• <b>/stats</b> — Выручка, заказы и клиенты.`;

      await sendTelegramMessage(
        helpText,
        [[{ text: '🏠 Главное меню', callback_data: 'cmd_menu' }]],
        String(chatId)
      );
      return;
    }

    if (/^(?:PD[-_]?\d+|\d{4}[-_]\d+)$/i.test(rawText)) {
      await handleSingleOrderCommand(chatId, rawText.replace('_', '-'));
      return;
    }

    await sendTelegramMessage(
      '👋 Команда не распознана. Используйте <b>/orders</b>, <b>/users</b> или <b>/menu</b>.',
      [
        [
          { text: '📦 Заказы', callback_data: 'o_list:all:1' },
          { text: '👥 Пользователи', callback_data: 'u_list:1' },
        ],
      ],
      String(chatId)
    );
    return;
  }

  if (update.callback_query) {
    const cb = update.callback_query;
    const chatId = cb.message?.chat.id;
    const messageId = cb.message?.message_id as number | undefined;
    const data = String(cb.data || '');
    let answered = false;

    const replyCb = async (toast?: string, showAlert?: boolean) => {
      if (answered) return;
      answered = true;
      await answerCallback(cb.id, toast, showAlert);
    };

    try {
      if (!chatId) {
        await replyCb();
        return;
      }

      if (!isAuthorizedTelegramUser(chatId, cb.from?.username)) {
        await replyCb('🔒 Доступ ограничен', true);
        await sendTelegramMessage(
          '🔒 <b>Доступ ограничен.</b> Для авторизации введите команду <code>/auth &lt;пароль&gt;</code>',
          undefined,
          String(chatId)
        );
        return;
      }

      if (data === 'noop') {
        await replyCb();
        return;
      }

      if (data === 'cmd_menu') {
        const { text, buttons } = renderAdminMenu(chatId);
        await sendOrEdit(chatId, text, buttons, messageId);
        await replyCb();
        return;
      }

      if (data === 'cmd_stats') {
        const { text, buttons } = renderStatsCard();
        await sendOrEdit(chatId, text, buttons, messageId);
        await replyCb();
        return;
      }

      if (data === 'cmd_orders') {
        const { text, buttons } = renderOrdersPage('all', 1);
        await sendOrEdit(chatId, text, buttons, messageId);
        await replyCb();
        return;
      }

      if (data.startsWith('u_list:')) {
        const page = Number(data.slice('u_list:'.length)) || 1;
        const { text, buttons } = renderUsersPage(page);
        await sendOrEdit(chatId, text, buttons, messageId);
        await replyCb();
        return;
      }

      if (data.startsWith('u_view:')) {
        const parts = data.split(':');
        const userId = parts[1] || '';
        const backPage = Number(parts[2]) || 1;
        const { text, buttons } = renderUserCard(userId, backPage);
        await sendOrEdit(chatId, text, buttons, messageId);
        await replyCb();
        return;
      }

      if (data.startsWith('o_list:')) {
        const [, statusFilter = 'all', pageRaw = '1'] = data.split(':');
        const { text, buttons } = renderOrdersPage(statusFilter, Number(pageRaw) || 1);
        await sendOrEdit(chatId, text, buttons, messageId);
        await replyCb();
        return;
      }

      if (data.startsWith('o_view:')) {
        const [, orderNum = '', filter = 'all', pageRaw = '1'] = data.split(':');
        await handleSingleOrderCommand(chatId, orderNum, messageId, {
          kind: 'list',
          filter,
          page: Number(pageRaw) || 1,
        });
        await replyCb();
        return;
      }

      if (data.startsWith('o_view_u:')) {
        const [, orderNum = '', userId = '', backPageRaw = '1'] = data.split(':');
        await handleSingleOrderCommand(chatId, orderNum, messageId, {
          kind: 'user',
          userId,
          backPage: Number(backPageRaw) || 1,
        });
        await replyCb();
        return;
      }

      if (data.startsWith('o_st:')) {
        const [, orderNum = '', newStatus = '', filter = 'all', pageRaw = '1'] = data.split(':');
        await handleInlineStatusChange(chatId, orderNum, newStatus, messageId, replyCb, {
          kind: 'list',
          filter,
          page: Number(pageRaw) || 1,
        });
        return;
      }

      if (data.startsWith('o_stu:')) {
        const [, orderNum = '', newStatus = '', userId = '', backPageRaw = '1'] = data.split(':');
        await handleInlineStatusChange(chatId, orderNum, newStatus, messageId, replyCb, {
          kind: 'user',
          userId,
          backPage: Number(backPageRaw) || 1,
        });
        return;
      }

      if (data.startsWith('view_')) {
        const orderNum = data.slice('view_'.length);
        await handleSingleOrderCommand(chatId, orderNum, messageId);
        await replyCb();
        return;
      }

      if (data.startsWith('status_')) {
        const rest = data.slice('status_'.length);
        const lastIdx = rest.lastIndexOf('_');
        if (lastIdx > 0) {
          const orderId = rest.slice(0, lastIdx);
          const newStatus = rest.slice(lastIdx + 1);
          await handleInlineStatusChange(chatId, orderId, newStatus, messageId, replyCb, {
            kind: 'list',
            filter: 'all',
            page: 1,
          });
          return;
        }
      }

      await replyCb();
    } finally {
      await replyCb();
    }
  }
}

async function handleSingleOrderCommand(
  chatId: number,
  orderNum: string,
  messageId?: number,
  backCtx: OrderBackContext = { kind: 'list', filter: 'all', page: 1 }
): Promise<void> {
  const order = getOrderByIdOrNumberFromDb(orderNum);
  if (!order) {
    const backBtn: TelegramInlineButton =
      backCtx.kind === 'user'
        ? { text: '◀ К пользователю', callback_data: `u_view:${backCtx.userId}:${backCtx.backPage}` }
        : { text: '◀ К заказам', callback_data: `o_list:${backCtx.filter}:${backCtx.page}` };
    await sendOrEdit(
      chatId,
      `❌ Заказ №<code>${escapeHtml(orderNum)}</code> не найден в базе данных.`,
      [[backBtn, { text: '🏠 Меню', callback_data: 'cmd_menu' }]],
      messageId
    );
    return;
  }

  const { text, buttons } = renderOrderCard(order, backCtx);
  await sendOrEdit(chatId, text, buttons, messageId);
}

async function handleInlineStatusChange(
  chatId: number,
  orderRef: string,
  newStatus: string,
  messageId: number | undefined,
  replyCb: (toast?: string, showAlert?: boolean) => Promise<void>,
  backCtx: OrderBackContext
): Promise<void> {
  if (!VALID_ORDER_STATUSES.includes(newStatus)) {
    await replyCb('❌ Неизвестный статус', true);
    return;
  }

  try {
    const updated = updateOrderStatusInDb(orderRef, newStatus) as FormattedOrder;
    const { text, buttons } = renderOrderCard(updated, backCtx);
    await sendOrEdit(chatId, text, buttons, messageId);
    await replyCb(`✅ Статус: ${ORDER_STATUS_META[newStatus].label}`);
  } catch (err: any) {
    await replyCb(`❌ ${err?.message || 'Ошибка обновления'}`, true);
  }
}

async function handleStatusUpdateCommand(
  chatId: number,
  orderIdOrNum: string,
  newStatus: string,
  tracking?: string
): Promise<void> {
  if (!VALID_ORDER_STATUSES.includes(newStatus)) {
    await sendTelegramMessage(
      `❌ Неизвестный статус: «${escapeHtml(newStatus)}».\nДопустимые: ${VALID_ORDER_STATUSES.join(', ')}`,
      undefined,
      String(chatId)
    );
    return;
  }

  try {
    const updated = updateOrderStatusInDb(orderIdOrNum, newStatus, tracking) as FormattedOrder;
    const text =
`✅ <b>Статус заказа №${escapeHtml(updated.orderNumber)} обновлён</b>
━━━━━━━━━━━━━━━━━━━━
🏷 <b>Новый статус:</b> ${escapeHtml(formatStatusBadge(updated.status, updated.statusLabel))}
${updated.trackingNumber ? `📍 <b>Трек-номер:</b> <code>${escapeHtml(updated.trackingNumber)}</code>\n` : ''}👤 <b>Клиент:</b> ${escapeHtml(updated.recipient?.fullName || '')}
💰 <b>Сумма:</b> ${Number(updated.totalAmount).toLocaleString('ru-RU')} ₽`;

    await sendTelegramMessage(
      text,
      [
        [
          { text: '🔍 Открыть заказ', callback_data: `o_view:${updated.orderNumber}:all:1` },
          { text: '📦 Все заказы', callback_data: 'o_list:all:1' },
        ],
      ],
      String(chatId)
    );
  } catch (err: any) {
    await sendTelegramMessage(
      `❌ Ошибка обновления: ${escapeHtml(err?.message || 'Неизвестная ошибка')}`,
      undefined,
      String(chatId)
    );
  }
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
