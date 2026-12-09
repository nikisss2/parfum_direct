import React, { useEffect, useMemo, useState } from 'react';
import { safeGetItem, safeSetItem } from '../utils/storage';
import { Link } from 'react-router-dom';
import {
  adminSaveProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminUpdateProductImage,
  fetchMeta,
  fetchProducts,
  fetchProductById,
  fetchTelegramConfig,
  saveTelegramConfigApi,
  sendTelegramTestApi,
  fetchAdminStats,
  fetchAdminUsers,
  fetchAdminOrders,
  adminUpdateOrderStatusApi,
  adminDeleteOrderApi,
  adminAwardLoyaltyPointsApi,
  fetchAdminPromocodes,
  createAdminPromocode,
  updateAdminPromocode,
  deleteAdminPromocode,
  AdminUserRecord,
  CatalogListItem,
} from '../api/catalog';
import {
  PRODUCT_KIND_OPTIONS,
  ProductKind,
  Gender,
  Perfume,
  Order,
  OrderStatus,
  VolumeOption,
  PromoCode,
  PromoCodeType,
  ConfirmationChannel,
  CONFIRMATION_CHANNEL_LABELS,
} from '../types';
import { ChannelIcon } from '../components/ChannelIcon';
import { AdminUserOrdersModal } from '../components/AdminUserOrdersModal';
import { CertificatesManager } from '../components/CertificatesManager';
import {
  formatOrderDateTime,
  mergeAndSortOrders,
} from '../utils/confirmationChannels';
import {
  Lock,
  PackagePlus,
  ArrowLeft,
  Image as ImageIcon,
  Upload,
  Search,
  Check,
  RefreshCw,
  ShoppingBag,
  Truck,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  Trash2,
  CreditCard,
  AlertCircle,
  TrendingUp,
  PackageCheck,
  MessageCircle,
  Edit3,
  Plus,
  Save,
  Percent,
  X,
  Bot,
  Send,
  Bell,
  Settings,
  Users,
  ShieldCheck,
  KeyRound,
  Gift,
  Sparkles,
  CheckSquare,
  Square,
  Tag,
  Copy,
  Calendar,
  ToggleLeft,
  ToggleRight,
  CheckCheck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';

const TOKEN_KEY = 'parfum_admin_token';

export const AdminPage: React.FC = () => {
  const { allOrders, updateOrderStatus, deleteOrder, user, login, showToast } = useShop();
  const [token, setToken] = useState(() => safeGetItem(TOKEN_KEY) || '');
  const [authed, setAuthed] = useState(() => user?.role === 'admin');
  const [metaCount, setMetaCount] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [activeTab, setActiveTab] = useState<'orders' | 'users' | 'promocodes' | 'certificates' | 'edit' | 'create'>('orders');
  const [certificatesCount, setCertificatesCount] = useState<number | null>(null);

  // Promocodes Management state
  const [adminPromocodes, setAdminPromocodes] = useState<PromoCode[]>([]);
  const [isPromocodesLoading, setIsPromocodesLoading] = useState(false);
  const [promocodeSearch, setPromocodeSearch] = useState('');
  const [promocodeFilter, setPromocodeFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [promoActionLoadingId, setPromoActionLoadingId] = useState<string | null>(null);

  // New Promocode Form state (default: fixed sum in ₽)
  const [newPromoCode, setNewPromoCode] = useState<{
    code: string;
    type: PromoCodeType;
    value: number | '';
    minOrderAmount: number | '';
    maxDiscountAmount: number | '';
    usageLimit: number | '';
    expiresAt: string;
    description: string;
    isActive: boolean;
  }>({
    code: '',
    type: 'fixed',
    value: '',
    minOrderAmount: '',
    maxDiscountAmount: '',
    usageLimit: '',
    expiresAt: '',
    description: '',
    isActive: true,
  });
  const [isCreatingPromo, setIsCreatingPromo] = useState(false);

  // SQLite Database Users & Analytics state
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [serverOrders, setServerOrders] = useState<Order[]>([]);
  const [viewingUserOrders, setViewingUserOrders] = useState<AdminUserRecord | null>(null);
  const [adminStats, setAdminStats] = useState<{
    totalOrders: number;
    totalRevenue: number;
    totalUsers: number;
    activeOrders: number;
  } | null>(null);
  const [userSearch, setUserSearch] = useState('');

  // Loyalty Points Awarding State
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [awardPointsAmount, setAwardPointsAmount] = useState<number>(500);
  const [awardReason, setAwardReason] = useState('Подарочные баллы от бутика');
  const [isAwardingPoints, setIsAwardingPoints] = useState(false);
  const [targetSingleUser, setTargetSingleUser] = useState<any | null>(null);

  const handleAwardPoints = async () => {
    const ids = targetSingleUser ? [targetSingleUser.id] : selectedUserIds;
    if (!ids.length) {
      showToast('Ошибка', 'Выберите клиентов для начисления баллов', 'error');
      return;
    }
    if (!awardPointsAmount || awardPointsAmount <= 0) {
      showToast('Ошибка', 'Укажите положительное количество баллов', 'error');
      return;
    }

    setIsAwardingPoints(true);
    try {
      const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
      const res = await adminAwardLoyaltyPointsApi(activeToken, ids, awardPointsAmount, awardReason);
      if (res.ok) {
        showToast(
          'Баллы успешно начислены!',
          `Начислено ${res.awardedPoints.toLocaleString('ru-RU')} бонусов для ${res.count} ${res.count === 1 ? 'клиента' : 'клиентов'}`,
          'success'
        );
        // Instant local state update
        setAdminUsers(prev =>
          prev.map(u => {
            const updated = res.results.find(r => r.userId === u.id);
            if (updated) {
              return {
                ...u,
                bonus_balance: updated.balance,
                bonus_tier: updated.tier,
                card_number: updated.cardNumber,
              };
            }
            return u;
          })
        );
        setIsAwardModalOpen(false);
        setTargetSingleUser(null);
        setSelectedUserIds([]);
      }
    } catch (err: any) {
      showToast('Ошибка', err.message || 'Не удалось начислить баллы', 'error');
    } finally {
      setIsAwardingPoints(false);
    }
  };

  // Login form modes
  const [loginEmail, setLoginEmail] = useState('admin_laptev');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginMode, setLoginMode] = useState<'password' | 'token'>('password');
  const [loginLoading, setLoginLoading] = useState(false);

  // Telegram bot notification settings
  const [telegramConfig, setTelegramConfig] = useState({
    enabled: true,
    botToken: '8913044342:AAEgWMP0LqUUIjRVj6C6S9q4MBrqarPOebg',
    chatId: '',
    managerUsername: 'nikisss2',
  });
  const [isSavingTg, setIsSavingTg] = useState(false);
  const [isTestingTg, setIsTestingTg] = useState(false);
  const [tgStatus, setTgStatus] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [showTgSettings, setShowTgSettings] = useState(false);

  // Orders tab states
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [editingTracking, setEditingTracking] = useState<Record<string, string>>({});

  // Product Edit & Photo management state
  const [searchEditQuery, setSearchEditQuery] = useState('');
  const [editSearchResults, setEditSearchResults] = useState<CatalogListItem[]>([]);
  const [isSearchingEdit, setIsSearchingEdit] = useState(false);
  const [editSearchStatus, setEditSearchStatus] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<CatalogListItem | null>(null);
  const [editingProduct, setEditingProduct] = useState<Perfume | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editStatus, setEditStatus] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Edit form state
  const [editForm, setEditForm] = useState({
    sku: '',
    brand: '',
    name: '',
    kind: 'perfume' as ProductKind,
    gender: 'unisex' as Gender,
    category: 'niche',
    minPrice: '',
    oldPrice: '',
    discountPercent: '',
    description: '',
    imageUrl: '',
    imageData: null as string | null,
    volumes: [] as VolumeOption[],
    topNotes: '',
    heartNotes: '',
    baseNotes: '',
    isHit: false,
    isNew: false,
  });

  const [form, setForm] = useState({
    sku: '',
    brand: '',
    name: '',
    kind: 'perfume' as ProductKind,
    gender: 'unisex' as Gender,
    volumeMl: '50',
    volumeLabel: '50 мл',
    price: '',
    description: '',
    category: 'niche',
    imageUrl: '',
    imageData: '' as string | null,
    isHit: false,
    isNew: false,
  });

  const verifyToken = async (t: string) => {
    const res = await fetch('/api/admin/reload', {
      method: 'POST',
      headers: { 'x-admin-token': t },
    });
    if (!res.ok) throw new Error('invalid');
    const m = await fetchMeta();
    setMetaCount(m.count);
    setAuthed(true);
  };

  const loadAdminPromocodes = async (activeToken?: string) => {
    const t = activeToken || token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
    if (!t) return;
    setIsPromocodesLoading(true);
    try {
      const res = await fetchAdminPromocodes(t);
      if (res.ok && Array.isArray(res.promocodes)) {
        setAdminPromocodes(res.promocodes);
      }
    } catch (err) {
      console.error('Failed to load promocodes:', err);
    } finally {
      setIsPromocodesLoading(false);
    }
  };

  const handleCopyCode = (code: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
      showToast('Скопировано', `Промокод ${code} скопирован в буфер обмена`, 'info');
    }
  };

  const generateRandomPromoCode = (amount?: number) => {
    const prefixes = ['MAISON', 'AROME', 'LUXE', 'VIP', 'GIFT', 'SPRING', 'SPECIAL'];
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const val = amount || (typeof newPromoCode.value === 'number' && newPromoCode.value > 0 ? newPromoCode.value : 1000);
    const code = `${prefix}${val}`;
    setNewPromoCode(prev => ({
      ...prev,
      code,
      value: prev.value === '' ? val : prev.value,
    }));
  };

  const handleCreatePromocode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newPromoCode.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) {
      showToast('Ошибка', 'Введите код промокода', 'error');
      return;
    }

    const val = Number(newPromoCode.value);
    if (!val || val <= 0) {
      showToast('Ошибка', 'Укажите положительную сумму скидки', 'error');
      return;
    }

    if (newPromoCode.type === 'percent' && val > 100) {
      showToast('Ошибка', 'Процент скидки не может превышать 100%', 'error');
      return;
    }

    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
    if (!activeToken) {
      showToast('Ошибка', 'Не авторизован как администратор', 'error');
      return;
    }

    setIsCreatingPromo(true);
    try {
      const res = await createAdminPromocode(activeToken, {
        code: cleanCode,
        type: newPromoCode.type,
        value: val,
        minOrderAmount: newPromoCode.minOrderAmount === '' ? 0 : Number(newPromoCode.minOrderAmount),
        maxDiscountAmount: newPromoCode.maxDiscountAmount === '' ? null : Number(newPromoCode.maxDiscountAmount),
        usageLimit: newPromoCode.usageLimit === '' ? null : Number(newPromoCode.usageLimit),
        expiresAt: newPromoCode.expiresAt.trim() ? newPromoCode.expiresAt.trim() : null,
        description: newPromoCode.description.trim() ? newPromoCode.description.trim() : null,
        isActive: newPromoCode.isActive,
      });

      if (res.ok && res.promocode) {
        showToast(
          'Промокод создан!',
          `Промокод ${res.promocode.code} (${res.promocode.type === 'fixed' ? `${res.promocode.value.toLocaleString('ru-RU')} ₽` : `${res.promocode.value}%`}) успешно добавлен`,
          'success'
        );
        setAdminPromocodes(prev => [res.promocode, ...prev.filter(p => p.id !== res.promocode.id)]);
        setNewPromoCode({
          code: '',
          type: 'fixed',
          value: '',
          minOrderAmount: '',
          maxDiscountAmount: '',
          usageLimit: '',
          expiresAt: '',
          description: '',
          isActive: true,
        });
      } else {
        showToast('Ошибка', 'Не удалось сохранить промокод', 'error');
      }
    } catch (err: any) {
      const msg = err?.message || 'Не удалось создать промокод (возможно, такой код уже существует)';
      showToast('Ошибка сохранения', msg, 'error');
    } finally {
      setIsCreatingPromo(false);
    }
  };

  const handleTogglePromoActive = async (promo: PromoCode) => {
    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
    if (!activeToken) return;

    const nextState = !promo.isActive;
    setPromoActionLoadingId(promo.id);
    try {
      const res = await updateAdminPromocode(activeToken, promo.id, { isActive: nextState });
      if (res.ok && res.promocode) {
        setAdminPromocodes(prev => prev.map(p => (p.id === promo.id ? res.promocode : p)));
        showToast('Статус изменен', `Промокод ${promo.code} ${nextState ? 'активирован' : 'приостановлен'}`, 'info');
      }
    } catch (err: any) {
      showToast('Ошибка', err?.message || 'Не удалось изменить статус промокода', 'error');
    } finally {
      setPromoActionLoadingId(null);
    }
  };

  const handleDeletePromocode = async (promo: PromoCode) => {
    const confirmed = window.confirm(`Вы действительно хотите удалить промокод «${promo.code}»? Это действие необратимо.`);
    if (!confirmed) return;

    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
    if (!activeToken) return;

    setPromoActionLoadingId(promo.id);
    try {
      const res = await deleteAdminPromocode(activeToken, promo.id);
      if (res.ok) {
        setAdminPromocodes(prev => prev.filter(p => p.id !== promo.id));
        showToast('Удалено', `Промокод ${promo.code} удален`, 'info');
      }
    } catch (err: any) {
      showToast('Ошибка', err?.message || 'Не удалось удалить промокод', 'error');
    } finally {
      setPromoActionLoadingId(null);
    }
  };

  const loadAdminData = async (activeToken: string) => {
    try {
      const statsRes = await fetchAdminStats(activeToken);
      if (statsRes.ok && statsRes.stats) setAdminStats(statsRes.stats);
    } catch {}
    try {
      const usersRes = await fetchAdminUsers(activeToken);
      if (usersRes.ok && usersRes.users) setAdminUsers(usersRes.users);
    } catch {}
    try {
      const ordersRes = await fetchAdminOrders(activeToken);
      if (ordersRes.ok && Array.isArray(ordersRes.orders)) {
        setServerOrders(ordersRes.orders as Order[]);
      }
    } catch {}
    try {
      await loadAdminPromocodes(activeToken);
    } catch {}
  };

  const handleAdminOrderStatusUpdate = async (
    order: Order,
    newStatus: OrderStatus,
    newTracking?: string
  ) => {
    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
    if (activeToken) {
      try {
        const res = await adminUpdateOrderStatusApi(activeToken, order.id, newStatus, newTracking);
        if (res.ok) {
          const updated = { ...order, ...(res.order || {}), status: newStatus, trackingNumber: newTracking ?? order.trackingNumber };
          setServerOrders(prev => prev.map(item => (item.id === order.id ? updated : item)));
        }
      } catch {
        // Fallback to local sync below
      }
    }
    updateOrderStatus(order.id, newStatus, newTracking);
  };

  const handleAdminOrderDelete = async (order: Order) => {
    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
    if (activeToken) {
      try {
        await adminDeleteOrderApi(activeToken, order.id);
        setServerOrders(prev => prev.filter(item => item.id !== order.id));
      } catch {
        // Fallback to local delete below
      }
    }
    deleteOrder(order.id);
  };

  useEffect(() => {
    const saved = safeGetItem(TOKEN_KEY) || safeGetItem('maison_auth_token') || '';
    if (saved && !token) {
      setToken(saved);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      setAuthed(true);
      fetchMeta().then(m => setMetaCount(m.count)).catch(() => {});
      const activeToken = token || safeGetItem(TOKEN_KEY) || safeGetItem('maison_auth_token') || '';
      if (!token && activeToken) {
        setToken(activeToken);
      }
      loadAdminData(activeToken);
    } else if (token) {
      verifyToken(token).then(() => {
        loadAdminData(token);
      }).catch(() => setAuthed(false));
    }
  }, [user, token]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    safeSetItem(TOKEN_KEY, token);
    verifyToken(token)
      .then(() => loadAdminData(token))
      .catch(() =>
        setStatus('Неверный токен или API не запущен (npm run api / npm run dev:all)')
      );
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setStatus(null);
    try {
      const loggedUser = await login(loginEmail, loginPassword);
      if (loggedUser.role !== 'admin') {
        throw new Error('Этот аккаунт не обладает правами администратора магазина');
      }
      setAuthed(true);
      const authToken = safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
      setToken(authToken);
      safeSetItem(TOKEN_KEY, authToken);
      loadAdminData(authToken);
      showToast('Вход выполнен', `Добро пожаловать, ${loggedUser.fullName}!`, 'success');
    } catch (err: any) {
      setStatus(err.message || 'Ошибка авторизации');
    } finally {
      setLoginLoading(false);
    }
  };

  useEffect(() => {
    if (authed && token) {
      fetchTelegramConfig(token)
        .then(res => {
          if (res.ok && res.config) setTelegramConfig(res.config);
        })
        .catch(() => {});
    }
  }, [authed, token]);

  const handleSaveTgConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSavingTg(true);
    setTgStatus(null);
    try {
      const res = await saveTelegramConfigApi(token, telegramConfig);
      if (res.ok) {
        setTelegramConfig(res.config);
        setTgStatus({ text: 'Настройки Telegram-бота успешно сохранены!', type: 'success' });
        showToast('Telegram настроен', 'Параметры бота сохранены', 'success');
      }
    } catch (err) {
      setTgStatus({ text: err instanceof Error ? err.message : 'Ошибка сохранения настроек', type: 'error' });
    } finally {
      setIsSavingTg(false);
    }
  };

  const handleTestTg = async () => {
    setIsTestingTg(true);
    setTgStatus(null);
    try {
      const res = await sendTelegramTestApi(token);
      if (res.ok) {
        setTgStatus({ text: 'Тестовое сообщение успешно доставлено в Telegram! Бот работает отлично.', type: 'success' });
        showToast('Тест доставлен', 'Проверьте ваш Telegram', 'success');
      } else {
        setTgStatus({ text: 'Не удалось отправить тест. Убедитесь, что вы нажали /start в боте и верно ввели Chat ID.', type: 'error' });
      }
    } catch (err) {
      setTgStatus({ text: err instanceof Error ? err.message : 'Ошибка отправки теста', type: 'error' });
    } finally {
      setIsTestingTg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const price = Number(form.price);
    const volumeMl = Number(form.volumeMl) || 1;
    const genderLabels: Record<Gender, string> = {
      unisex: 'Унисекс',
      female: 'Женский',
      male: 'Мужской',
    };
    const kindLabel = PRODUCT_KIND_OPTIONS.find(k => k.id === form.kind)?.label || form.kind;

    const payload: Partial<Perfume> & { minPrice?: number } = {
      sku: form.sku.trim(),
      brand: form.brand.trim(),
      name: form.name.trim(),
      kind: form.kind,
      kindLabel,
      gender: form.gender,
      genderLabel: genderLabels[form.gender],
      description: form.description.trim() || form.name,
      category: form.kind === 'perfume' ? form.category : form.kind,
      categoryName: form.kind === 'perfume' ? 'Парфюмерия' : kindLabel,
      minPrice: price,
      isHit: form.isHit,
      isNew: form.isNew,
      images: form.imageData || form.imageUrl ? [form.imageData || form.imageUrl] : undefined,
      volumes: [
        {
          type: `vol_${volumeMl}_ml`,
          label: form.volumeLabel || `${volumeMl} мл`,
          volumeMl,
          price,
          inStock: true,
        },
      ],
    };

    try {
      const activeToken = token || safeGetItem(TOKEN_KEY) || safeGetItem('maison_auth_token') || '';
      await adminSaveProduct(activeToken, payload as Record<string, unknown>);
      setStatus('Товар сохранён в catalog.custom.json');
      showToast('Товар создан', `Товар «${form.name}» успешно добавлен в каталог`, 'success');
      setForm(f => ({ ...f, sku: '', name: '', price: '', imageUrl: '', imageData: null }));
      fetchMeta().then(m => setMetaCount(m.count));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка сохранения (проверьте ADMIN_TOKEN на сервере)';
      setStatus(msg);
      showToast('Ошибка создания', msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSearchEdit = async (queryToSearch?: string) => {
    const q = (queryToSearch ?? searchEditQuery).trim();
    if (!q) return;
    setIsSearchingEdit(true);
    setEditSearchStatus(null);
    try {
      const res = await fetchProducts({ q, limit: 18 });
      setEditSearchResults(res.items);
      if (res.items.length === 0) {
        setEditSearchStatus('Товары по данному запросу не найдены');
      }
    } catch {
      setEditSearchStatus('Ошибка поиска товаров');
    } finally {
      setIsSearchingEdit(false);
    }
  };

  const handleSelectProductToEdit = async (item: CatalogListItem) => {
    setSelectedProduct(item);
    setIsLoadingProduct(true);
    setEditStatus(null);
    try {
      const full = await fetchProductById(item.id);
      setEditingProduct(full);
      setEditForm({
        sku: full.sku || '',
        brand: full.brand || item.brand,
        name: full.name || item.name,
        kind: (full.kind as ProductKind) || 'perfume',
        gender: (full.gender as Gender) || 'unisex',
        category: full.category || 'niche',
        minPrice: String(full.minPrice || item.minPrice || 0),
        oldPrice: full.oldPrice ? String(full.oldPrice) : '',
        discountPercent: full.discountPercent ? String(full.discountPercent) : '',
        description: full.description || '',
        imageUrl: full.images?.[0] || item.image || '',
        imageData: null,
        volumes: Array.isArray(full.volumes) && full.volumes.length ? [...full.volumes] : [
          {
            type: 'vol_50_ml',
            label: '50 мл (флакон)',
            volumeMl: 50,
            price: full.minPrice || item.minPrice || 0,
            inStock: true,
          },
        ],
        topNotes: (full.notes?.top || []).join(', '),
        heartNotes: (full.notes?.heart || []).join(', '),
        baseNotes: (full.notes?.base || []).join(', '),
        isHit: Boolean(full.isHit),
        isNew: Boolean(full.isNew),
      });
    } catch (err) {
      setEditStatus({
        text: 'Не удалось загрузить детальные данные товара',
        type: 'error',
      });
    } finally {
      setIsLoadingProduct(false);
    }
  };

  const handleUpdateVolume = (index: number, patch: Partial<VolumeOption>) => {
    setEditForm(prev => {
      const nextVols = [...prev.volumes];
      nextVols[index] = { ...nextVols[index], ...patch };
      return { ...prev, volumes: nextVols };
    });
  };

  const handleRemoveVolume = (index: number) => {
    setEditForm(prev => ({
      ...prev,
      volumes: prev.volumes.filter((_, i) => i !== index),
    }));
  };

  const handleAddVolumePreset = (preset: { label: string; volumeMl: number }) => {
    setEditForm(prev => {
      const basePrice = Number(prev.minPrice) || 5000;
      let estPrice = basePrice;
      if (preset.volumeMl === 5) estPrice = Math.max(890, Math.round((basePrice * 0.18) / 10) * 10);
      else if (preset.volumeMl === 10) estPrice = Math.max(1490, Math.round((basePrice * 0.32) / 10) * 10);
      else if (preset.volumeMl === 100) estPrice = Math.round((basePrice * 1.5) / 10) * 10;

      const newVol: VolumeOption = {
        type: `vol_${preset.volumeMl}_ml_${Date.now()}`,
        label: preset.label,
        volumeMl: preset.volumeMl,
        price: estPrice,
        inStock: true,
      };
      return {
        ...prev,
        volumes: [...prev.volumes, newVol],
      };
    });
  };

  const handleApplyDiscountPreset = (percent: number) => {
    const minP = Number(editForm.minPrice) || 0;
    if (minP <= 0) return;
    const oldP = Math.round((minP * (1 + percent / 100)) / 10) * 10;
    setEditForm(prev => ({
      ...prev,
      oldPrice: String(oldP),
      discountPercent: String(percent),
    }));
  };

  const handleClearDiscount = () => {
    setEditForm(prev => ({
      ...prev,
      oldPrice: '',
      discountPercent: '',
    }));
  };

  const handleEditFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const res = ev.target?.result as string;
      setEditForm(f => ({ ...f, imageData: res, imageUrl: '' }));
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isCreateForm = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const res = ev.target?.result as string;
      if (isCreateForm) {
        setForm(f => ({ ...f, imageData: res, imageUrl: '' }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProductEdit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingProduct) return;

    setEditSaving(true);
    setEditStatus(null);

    const minPrice = Number(editForm.minPrice) || (editForm.volumes[0]?.price ?? 0);
    const oldPrice = editForm.oldPrice ? Number(editForm.oldPrice) : undefined;
    const discountPercent = editForm.discountPercent ? Number(editForm.discountPercent) : undefined;

    const top = editForm.topNotes.split(',').map(s => s.trim()).filter(Boolean);
    const heart = editForm.heartNotes.split(',').map(s => s.trim()).filter(Boolean);
    const base = editForm.baseNotes.split(',').map(s => s.trim()).filter(Boolean);
    const allNotes = Array.from(new Set([...top, ...heart, ...base]));

    const genderLabels: Record<Gender, string> = {
      unisex: 'Унисекс',
      female: 'Женский',
      male: 'Мужской',
    };
    const kindLabel = PRODUCT_KIND_OPTIONS.find(k => k.id === editForm.kind)?.label || editForm.kind;

    const payload: Record<string, unknown> = {
      name: editForm.name.trim(),
      brand: editForm.brand.trim(),
      sku: editForm.sku.trim(),
      kind: editForm.kind,
      kindLabel,
      gender: editForm.gender,
      genderLabel: genderLabels[editForm.gender],
      category: editForm.kind === 'perfume' ? editForm.category : editForm.kind,
      categoryName: editForm.kind === 'perfume'
        ? (editForm.category === 'arabian' ? 'Арабская парфюмерия' : editForm.category === 'luxury' ? 'Люксовая парфюмерия' : 'Нишевая парфюмерия')
        : kindLabel,
      description: editForm.description.trim() || editForm.name.trim(),
      minPrice,
      oldPrice,
      discountPercent,
      volumes: editForm.volumes,
      notes: { top, heart, base },
      allNotes,
      isHit: editForm.isHit,
      isNew: editForm.isNew,
      imageUrl: editForm.imageUrl.trim() || undefined,
      imageData: editForm.imageData || undefined,
    };

    try {
      const activeToken = token || safeGetItem(TOKEN_KEY) || safeGetItem('maison_auth_token') || '';
      const res = await adminUpdateProduct(activeToken, editingProduct.id, payload);
      setEditingProduct(res.product);
      setEditStatus({
        text: `Товар «${res.product.name}» успешно сохранён! Изменения применены в каталоге.`,
        type: 'success',
      });
      showToast('Товар сохранён', `Изменения для «${res.product.name}» сохранены`, 'success');

      // Update in search results
      const resolvedImg = res.product.images?.[0] || editForm.imageUrl || editingProduct.images?.[0];
      setEditSearchResults(prev =>
        prev.map(item =>
          item.id === editingProduct.id
            ? {
                ...item,
                name: res.product.name,
                brand: res.product.brand,
                minPrice: res.product.minPrice ?? item.minPrice,
                oldPrice: res.product.oldPrice,
                discountPercent: res.product.discountPercent,
                image: resolvedImg,
                isHit: res.product.isHit,
                isNew: res.product.isNew,
              }
            : item
        )
      );

      // Refresh meta count
      fetchMeta().then(m => setMetaCount(m.count)).catch(() => {});
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Ошибка при сохранении изменений товара';
      setEditStatus({
        text: errorMsg,
        type: 'error',
      });
      showToast('Ошибка сохранения', errorMsg, 'error');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!editingProduct) return;
    if (!window.confirm(`Вы уверены, что хотите удалить товар «${editingProduct.name}»?`)) return;
    try {
      const activeToken = token || safeGetItem(TOKEN_KEY) || safeGetItem('maison_auth_token') || '';
      await adminDeleteProduct(activeToken, editingProduct.id);
      showToast('Удалено', `Товар «${editingProduct.name}» удалён`, 'info');
      setEditingProduct(null);
      setSelectedProduct(null);
      setEditSearchResults(prev => prev.filter(p => p.id !== editingProduct.id));
      fetchMeta().then(m => setMetaCount(m.count)).catch(() => {});
    } catch (err) {
      showToast('Ошибка', err instanceof Error ? err.message : 'Не удалось удалить товар', 'error');
    }
  };

  const combinedOrders = useMemo(
    () => mergeAndSortOrders(serverOrders, allOrders),
    [serverOrders, allOrders]
  );

  // Orders calculations
  const totalRevenue = combinedOrders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.totalAmount ?? o.total ?? 0), 0);

  const filteredOrders = combinedOrders.filter(o => {
    if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.toLowerCase().trim();
      const matchNum = (o.orderNumber || '').toLowerCase().includes(q);
      const matchName = (o.recipient?.fullName || '').toLowerCase().includes(q);
      const matchPhone = (o.recipient?.phone || '').toLowerCase().includes(q);
      const matchCity = (o.recipient?.city || o.delivery?.city || '').toLowerCase().includes(q);
      const matchPromo = (o.promoCode || '').toLowerCase().includes(q);
      return matchNum || matchName || matchPhone || matchCity || matchPromo;
    }
    return true;
  });

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CreditCard className="w-3 h-3" />
            Оплачен онлайн
          </span>
        );
      case 'assembling':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200">
            <Clock className="w-3 h-3" />
            В сборке
          </span>
        );
      case 'sent':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-900 border border-zinc-300">
            <Truck className="w-3 h-3" />
            Отправлен
          </span>
        );
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-950 border border-emerald-300">
            <CheckCircle2 className="w-3 h-3" />
            Доставлен
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200">
            <AlertCircle className="w-3 h-3" />
            Отменен
          </span>
        );
      default:
        return null;
    }
  };

  if (user && user.role !== 'admin') {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-zinc-950 text-white">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 p-8 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 mx-auto bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-light text-zinc-950 tracking-tight">
              Доступ ограничен
            </h1>
            <p className="text-xs text-zinc-400 font-light leading-relaxed">
              У вашей учетной записи ({user.email}) нет прав администратора для управления каталогом и заказами Maison Arôme.
            </p>
          </div>
          <div className="pt-4 border-t border-zinc-800 space-y-3">
            <Link
              to="/account"
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <KeyRound className="w-4 h-4" />
              <span>Сменить аккаунт</span>
            </Link>
            <Link
              to="/"
              className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold uppercase tracking-wider block transition-colors"
            >
              На главную
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white p-6 sm:p-8 rounded-[28px] border border-zinc-200/70 shadow-2xs space-y-5">
          <div className="text-center space-y-1 pb-2 border-b border-zinc-200">
            <div className="w-12 h-12 bg-black text-white flex items-center justify-center mx-auto mb-3">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-light text-zinc-950 tracking-tight">
              Панель администратора
            </h1>
            <p className="text-xs text-zinc-500 font-light">
              Maison Arôme — защищенное управление магазином
            </p>
          </div>

          <div className="flex border-b border-zinc-200 text-xs font-bold uppercase tracking-wider">
            <button
              type="button"
              onClick={() => { setLoginMode('password'); setStatus(null); }}
              className={`flex-1 pb-2.5 text-center border-b-2 transition-colors ${
                loginMode === 'password'
                  ? 'border-black text-black'
                  : 'border-transparent text-zinc-400 hover:text-black'
              }`}
            >
              Вход по паролю
            </button>
            <button
              type="button"
              onClick={() => { setLoginMode('token'); setStatus(null); }}
              className={`flex-1 pb-2.5 text-center border-b-2 transition-colors ${
                loginMode === 'token'
                  ? 'border-black text-black'
                  : 'border-transparent text-zinc-400 hover:text-black'
              }`}
            >
              Токен API
            </button>
          </div>

          {loginMode === 'password' ? (
            <form onSubmit={handlePasswordLogin} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1">
                  Email администратора
                </label>
                <input
                  type="text"
                  value={loginEmail}
                  onChange={e => setLoginEmail(e.target.value)}
                  placeholder="admin_laptev@maisonarome.ru"
                  className="w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs outline-none focus:border-black font-light transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1">
                  Пароль администратора
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={e => setLoginPassword(e.target.value)}
                  placeholder="Введите пароль"
                  className="w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs outline-none focus:border-black font-light transition-colors"
                  required
                />
              </div>

              {status && (
                <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-2xl font-light">
                  {status}
                </p>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="pill-btn-black w-full py-3.5 text-xs disabled:opacity-50"
              >
                {loginLoading ? 'Проверка доступа...' : 'Войти в панель управления'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 mb-1">
                  Секретный сервисный токен
                </label>
                <input
                  type="password"
                  value={token}
                  onChange={e => setToken(e.target.value)}
                  placeholder="Секретный токен администратора"
                  className="w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs outline-none focus:border-black font-sans tabular-nums transition-colors"
                />
              </div>

              {status && (
                <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-2xl font-light">
                  {status}
                </p>
              )}

              <button
                type="submit"
                className="pill-btn-black w-full py-3.5 text-xs"
              >
                Войти по токену API
              </button>
            </form>
          )}

          <div className="pt-2 flex justify-between text-xs text-zinc-500 uppercase tracking-wider text-[11px]">
            <Link to="/account" className="text-black hover:underline font-bold">
              В личный кабинет
            </Link>
            <Link to="/" className="hover:text-black flex items-center gap-1">
              <ArrowLeft className="w-3 h-3" /> На сайт
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-light flex items-center gap-2 text-zinc-950 tracking-tight">
            <ShieldCheck className="w-6 h-6 text-zinc-900" />
            Панель управления магазином
          </h1>
          <p className="text-xs text-zinc-500 mt-1 uppercase tracking-[0.16em] text-[11px]">
            Защищенная SQLite база данных • Каталог ({metaCount != null ? `${metaCount.toLocaleString('ru-RU')} позиций` : 'активен'})
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/catalog"
            className="pill-btn-outline py-2.5 px-5 text-xs"
          >
            В каталог
          </Link>
          <Link
            to="/account"
            className="pill-btn-black py-2.5 px-5 text-xs"
          >
            Мой аккаунт
          </Link>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="p-5 bg-white rounded-3xl border border-zinc-200/70 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-zinc-700" /> Выручка заказов
          </p>
          <p className="text-xl sm:text-2xl font-semibold text-zinc-950 tracking-tight mt-1">
            {(adminStats?.totalRevenue || totalRevenue).toLocaleString('ru-RU')} ₽
          </p>
        </div>
        <div className="p-5 bg-white rounded-3xl border border-zinc-200/70 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-zinc-700" /> Всего заказов
          </p>
          <p className="text-xl sm:text-2xl font-semibold text-zinc-950 tracking-tight mt-1">
            {adminStats?.totalOrders ?? allOrders.length}
          </p>
        </div>
        <div className="p-5 bg-white rounded-3xl border border-zinc-200/70 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-700" /> В обработке / сборке
          </p>
          <p className="text-xl sm:text-2xl font-semibold text-zinc-950 tracking-tight mt-1">
            {adminStats?.activeOrders ?? allOrders.filter(o => o.status === 'assembling' || o.status === 'paid').length}
          </p>
        </div>
        <div className="p-5 bg-white rounded-3xl border border-zinc-200/70 shadow-xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-700" /> Клиенты в БД (SQLite)
          </p>
          <p className="text-xl sm:text-2xl font-semibold text-zinc-950 tracking-tight mt-1">
            {adminStats?.totalUsers ?? adminUsers.length}
          </p>
        </div>
      </div>

      {/* Primary Tabs */}
      <div className="flex border-b border-zinc-200 mb-6 gap-2 overflow-x-auto text-xs uppercase tracking-wider font-bold">
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'orders'
              ? 'border-black text-black'
              : 'border-transparent text-zinc-500 hover:text-black'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Поступающие заказы ({allOrders.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'users'
              ? 'border-black text-black'
              : 'border-transparent text-zinc-500 hover:text-black'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>База пользователей ({adminUsers.length})</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('promocodes');
            loadAdminPromocodes();
          }}
          className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'promocodes'
              ? 'border-black text-black'
              : 'border-transparent text-zinc-500 hover:text-black'
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>Промокоды ({adminPromocodes.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('certificates')}
          className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'certificates'
              ? 'border-black text-black'
              : 'border-transparent text-zinc-500 hover:text-black'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>
            Сертификаты{certificatesCount !== null ? ` (${certificatesCount})` : ''}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('edit')}
          className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'edit'
              ? 'border-black text-black'
              : 'border-transparent text-zinc-500 hover:text-black'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>Редактировать товар (фото, цена, объемы)</span>
        </button>
        <button
          onClick={() => setActiveTab('create')}
          className={`pb-3 px-4 flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'create'
              ? 'border-black text-black'
              : 'border-transparent text-zinc-500 hover:text-black'
          }`}
        >
          <PackagePlus className="w-4 h-4" />
          <span>Добавить новый товар</span>
        </button>
      </div>

      {/* Tab 1: Orders Management */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          {/* Telegram Notification Integration Banner */}
          <div className="p-5 sm:p-6 rounded-[24px] border border-zinc-200/70 bg-white shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-900 border border-zinc-200 shrink-0">
                  <Bot className="w-5 h-5 text-black" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-950">
                      Уведомления о заказах в Telegram в ЛС
                    </span>
                    {telegramConfig.enabled && telegramConfig.botToken && telegramConfig.chatId ? (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-300">
                        Подключено ✓
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-zinc-100 text-zinc-600 border border-zinc-300">
                        Не настроено
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 font-light mt-0.5">
                    Каждый новый заказ с сайта мгновенно приходит вам в личные сообщения Telegram со всеми данными и кнопками связи.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setShowTgSettings(prev => !prev)}
                  className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider border border-zinc-300 hover:border-black bg-white text-zinc-900 transition-colors flex items-center gap-1.5"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{showTgSettings ? 'Скрыть настройки' : 'Настроить бота'}</span>
                </button>
              </div>
            </div>

            {/* Collapsible Settings Form */}
            {showTgSettings && (
              <form onSubmit={handleSaveTgConfig} className="mt-4 pt-4 border-t border-zinc-100 space-y-4 animate-in fade-in">
                <div className="p-3.5 bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 space-y-1.5 font-light">
                  <div className="font-bold uppercase tracking-wider text-zinc-900 text-[11px]">
                    Инструкция по настройке за 2 минуты:
                  </div>
                  <div>1. Откройте в Telegram официального бота <b>@BotFather</b> и отправьте команду <code>/newbot</code>. Введите имя и юзернейм бота и скопируйте полученный <b>HTTP API Token</b>.</div>
                  <div>2. Нажмите <code>/start</code> в диалоге с вашим созданным ботом, чтобы разрешить ему писать вам в лс.</div>
                  <div>3. Откройте бота <b>@userinfobot</b> и скопируйте ваш <b>Id</b> (это ваш числовой Chat ID, например: <code>987654321</code>).</div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Bot Token (от @BotFather) *
                    <input
                      type="text"
                      placeholder="1234567890:ABCdefGHIjklMNOpqrSTUvwxYZ"
                      value={telegramConfig.botToken}
                      onChange={e => setTelegramConfig({ ...telegramConfig, botToken: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-3.5 py-1.5 text-xs font-sans tabular-nums outline-none focus:border-black"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Ваш Chat ID (от @userinfobot) *
                    <input
                      type="text"
                      placeholder="Например: 987654321"
                      value={telegramConfig.chatId}
                      onChange={e => setTelegramConfig({ ...telegramConfig, chatId: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-3.5 py-1.5 text-xs font-sans tabular-nums outline-none focus:border-black"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold uppercase tracking-wider text-zinc-900">
                    <input
                      type="checkbox"
                      checked={telegramConfig.enabled}
                      onChange={e => setTelegramConfig({ ...telegramConfig, enabled: e.target.checked })}
                      className="rounded-2xl accent-black w-4 h-4"
                    />
                    <span>Включить автоматическую отправку заказов в Telegram</span>
                  </label>
                </div>

                {tgStatus && (
                  <div
                    className={`p-3 text-xs font-medium border ${
                      tgStatus.type === 'success'
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                        : 'bg-rose-50 text-rose-900 border-rose-300'
                    }`}
                  >
                    {tgStatus.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isSavingTg}
                    className="px-5 py-2.5 rounded-full bg-black hover:bg-zinc-800 text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    {isSavingTg ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Сохранить настройки</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTestTg}
                    disabled={isTestingTg || !telegramConfig.botToken || !telegramConfig.chatId}
                    className="px-5 py-2.5 rounded-full border border-zinc-300 hover:border-black bg-white text-zinc-900 text-xs font-bold uppercase tracking-wider disabled:opacity-50 transition-colors flex items-center gap-1.5"
                  >
                    {isTestingTg ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Проверить отправку теста в TG</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* KPI Dashboard */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-zinc-200/70 shadow-2xs">
              <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Всего заказов</div>
              <div className="text-xl font-medium text-zinc-950 mt-1 tracking-tight tabular-nums">{combinedOrders.length}</div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200">
              <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest">Оплачено онлайн</div>
              <div className="text-xl font-medium text-emerald-950 mt-1 tracking-tight tabular-nums">
                {combinedOrders.filter(o => o.status === 'paid').length}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200">
              <div className="text-[10px] font-bold text-amber-800 uppercase tracking-widest">В сборке</div>
              <div className="text-xl font-medium text-amber-950 mt-1 tracking-tight tabular-nums">
                {combinedOrders.filter(o => o.status === 'assembling').length}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200">
              <div className="text-[10px] font-bold text-zinc-800 uppercase tracking-widest">Отправлено</div>
              <div className="text-xl font-medium text-zinc-950 mt-1 tracking-tight tabular-nums">
                {combinedOrders.filter(o => o.status === 'sent').length}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-200">
              <div className="text-[10px] font-bold text-teal-800 uppercase tracking-widest">Доставлено</div>
              <div className="text-xl font-medium text-teal-950 mt-1 tracking-tight tabular-nums">
                {combinedOrders.filter(o => o.status === 'delivered').length}
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-950 text-white border border-zinc-900">
              <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-emerald-400" />
                Выручка
              </div>
              <div className="text-base sm:text-lg font-medium mt-1 text-emerald-400 tracking-tight truncate tabular-nums">
                {totalRevenue.toLocaleString('ru-RU')} ₽
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-4 sm:p-5 rounded-[24px] border border-zinc-200/70 shadow-2xs">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                placeholder="Поиск по номеру, имени, телефону, промокоду..."
                value={orderSearch}
                onChange={e => setOrderSearch(e.target.value)}
                className="w-full text-xs pl-9 pr-3.5 py-2.5 rounded-full bg-zinc-50 border border-zinc-200 outline-none focus:border-black transition-colors"
              />
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>

            <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
              {[
                { id: 'all', label: 'Все' },
                { id: 'paid', label: 'Оплачены' },
                { id: 'assembling', label: 'В сборке' },
                { id: 'sent', label: 'Отправлены' },
                { id: 'delivered', label: 'Доставлены' },
                { id: 'cancelled', label: 'Отменены' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOrderStatusFilter(tab.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium tracking-wider transition-colors border ${
                    orderStatusFilter === tab.id
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:border-black hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Orders List */}
          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-zinc-200/70 space-y-3">
              <ShoppingBag className="w-10 h-10 text-zinc-300 mx-auto" />
              <div className="text-sm font-bold text-zinc-800">
                {combinedOrders.length === 0
                  ? 'Входящих заказов пока нет'
                  : 'Заказов с выбранными параметрами не найдено'}
              </div>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Оформите тестовый заказ на сайте, и он моментально появится в этой панели.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map(order => {
                const currentTracking =
                  editingTracking[order.id] !== undefined
                    ? editingTracking[order.id]
                    : (order.trackingNumber || '');
                const ch: ConfirmationChannel = order.confirmationChannel || 'telegram';
                const orderItems = Array.isArray(order.items) ? order.items : [];
                const itemsSubtotal = orderItems.reduce((sum, it) => {
                  const qty = Number(it.quantity ?? (it as unknown as { qty?: number }).qty ?? 1) || 1;
                  return sum + (Number(it.price) || 0) * qty;
                }, 0);
                const subtotal = Number(order.subtotal ?? itemsSubtotal) || itemsSubtotal;
                const total = Number(order.totalAmount ?? order.total ?? 0);
                const bonusUsed = Number(order.bonusUsed ?? 0);
                const rawDiscount = Number(order.discount ?? 0);
                const promoDiscount =
                  bonusUsed > 0 && rawDiscount >= bonusUsed && subtotal - rawDiscount === total
                    ? rawDiscount - bonusUsed
                    : rawDiscount;
                const deliveryCost = Number(order.deliveryCost ?? order.deliveryPrice ?? 0);
                const deliveryMethod = order.delivery?.method || order.deliveryMethod || 'СДЭК Доставка';
                const deliveryCity = order.recipient?.city || order.delivery?.city || '';
                const deliveryAddress = order.recipient?.address || order.delivery?.address || '';
                const comment = order.recipient?.comment || order.delivery?.comment || '';
                const orderRef = order.orderNumber || order.id;

                return (
                  <div
                    key={order.id}
                    className="p-6 bg-white rounded-2xl border border-zinc-200/70 shadow-none space-y-4 transition-all hover:border-black"
                  >
                    {/* Header: Number, Date, Status */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-base font-medium text-zinc-950 tracking-tight tabular-nums">
                          №{orderRef}
                        </span>
                        <span className="text-xs text-zinc-500 tabular-nums">
                          {formatOrderDateTime(order.createdAt, order.date)}
                        </span>
                        {getStatusBadge(order.status)}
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

                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          to={`/order-success/${encodeURIComponent(orderRef)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-2xl border border-zinc-200 hover:border-black text-xs text-zinc-700 hover:text-black inline-flex items-center gap-1.5 transition-colors"
                          title="Открыть страницу заказа"
                        >
                          <span>Страница заказа</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>

                        {/* Status Change Dropdown */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 hidden sm:inline">Статус:</span>
                          <select
                            value={order.status}
                            onChange={e => {
                              const newStatus = e.target.value as OrderStatus;
                              handleAdminOrderStatusUpdate(order, newStatus, order.trackingNumber);
                              showToast('Статус обновлен', `Заказ ${orderRef} обновлен`, 'success');
                            }}
                            className="text-xs font-bold uppercase tracking-wider px-3 py-2 rounded-2xl border border-zinc-300 bg-white hover:border-black outline-none text-zinc-900 cursor-pointer transition-colors"
                          >
                            <option value="paid">Оплачен онлайн</option>
                            <option value="assembling">В сборке (отлив атомайзеров)</option>
                            <option value="sent">Отправлен в доставку</option>
                            <option value="delivered">Доставлен покупателю</option>
                            <option value="cancelled">Отменен</option>
                          </select>
                        </div>

                        {/* Delete button */}
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Удалить заказ №${orderRef}?`)) {
                              handleAdminOrderDelete(order);
                              showToast('Заказ удален', `Заказ №${orderRef} удален`, 'info');
                            }
                          }}
                          className="p-2 rounded-2xl text-zinc-400 hover:text-black border border-transparent hover:border-zinc-300 transition-colors cursor-pointer"
                          title="Удалить заказ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Middle: Recipient & Tracking */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Recipient Details */}
                      <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                            Получатель и контакты
                          </div>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-zinc-200/90 text-zinc-900 text-[11px] font-medium">
                            <ChannelIcon channel={ch} className="w-4 h-4" />
                            <span>{CONFIRMATION_CHANNEL_LABELS[ch]}</span>
                          </span>
                        </div>
                        <div className="font-bold text-zinc-900 uppercase tracking-wide">
                          {order.recipient?.fullName || 'Покупатель'}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-zinc-700">
                          {order.recipient?.phone && (
                            <>
                              <a href={`tel:${order.recipient.phone}`} className="flex items-center gap-1 hover:text-black font-sans tabular-nums">
                                <Phone className="w-3.5 h-3.5 text-zinc-500" />
                                <span>{order.recipient.phone}</span>
                              </a>
                              <a
                                href={`https://wa.me/${order.recipient.phone.replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-medium hover:bg-emerald-100 transition-colors"
                              >
                                <ChannelIcon channel="whatsapp" className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            </>
                          )}
                          {order.recipient?.telegram && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-700 font-medium">
                              <ChannelIcon channel="telegram" className="w-3.5 h-3.5" />
                              <span>{order.recipient.telegram}</span>
                            </span>
                          )}
                        </div>
                        {order.recipient?.email && (
                          <div className="flex items-center gap-1 text-zinc-500 font-sans tabular-nums text-[11px]">
                            <Mail className="w-3.5 h-3.5 text-zinc-400" />
                            <span>{order.recipient.email}</span>
                          </div>
                        )}
                      </div>

                      {/* Delivery & Tracking */}
                      <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-2">
                        <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                          Доставка и трек-номер
                        </div>
                        <div className="font-bold text-zinc-900 uppercase tracking-wider flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-black" />
                          <span>{deliveryMethod}</span>
                        </div>
                        <div className="flex items-start gap-1.5 text-zinc-600 font-light">
                          <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                          <span>{[deliveryCity, deliveryAddress].filter(Boolean).join(', ') || 'Адрес не указан'}</span>
                        </div>

                        {/* Tracking editor */}
                        <div className="pt-1.5 flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Трек-номер отправления..."
                            value={currentTracking}
                            onChange={e =>
                              setEditingTracking(prev => ({ ...prev, [order.id]: e.target.value }))
                            }
                            className="px-3 py-2 text-xs rounded-2xl border border-zinc-300 bg-white font-sans tabular-nums flex-1 outline-none focus:border-black transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              handleAdminOrderStatusUpdate(order, order.status, currentTracking);
                              showToast('Трек-номер сохранен', `Трек ${currentTracking} сохранен`, 'success');
                            }}
                            className="px-4 py-2 bg-black hover:bg-zinc-800 text-white text-[10px] font-bold uppercase tracking-widest rounded-2xl transition-colors shrink-0 cursor-pointer"
                          >
                            Сохранить
                          </button>
                        </div>
                      </div>
                    </div>

                    {comment && (
                      <div className="text-xs text-zinc-700 bg-zinc-50 p-3 rounded-2xl border border-zinc-200/70 font-light">
                        <strong className="font-bold uppercase tracking-wider text-[10px] block mb-0.5">Комментарий клиента:</strong> {comment}
                      </div>
                    )}

                    {/* Order Items */}
                    <div className="pt-2 border-t border-zinc-100">
                      <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">
                        Товары в заказе ({orderItems.length} поз.)
                      </div>
                      <div className="divide-y divide-zinc-100">
                        {orderItems.map((item, idx) => {
                          const qty = Number(item.quantity ?? (item as unknown as { qty?: number }).qty ?? 1) || 1;
                          const vol = item.volumeLabel || item.volume || '';
                          const unitPrice = Number(item.price) || 0;
                          return (
                            <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={item.image || '/assets/placeholder-product.svg'}
                                  alt=""
                                  className="w-10 h-12 object-contain bg-zinc-50 rounded-xl border border-zinc-200/70 p-1 shrink-0"
                                  onError={e => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = '/assets/placeholder-product.svg';
                                  }}
                                />
                                <div className="truncate">
                                  <div className="font-bold text-zinc-900 truncate uppercase tracking-tight">
                                    {item.brand ? `${item.brand} — ` : ''}{item.name}
                                  </div>
                                  <div className="text-[11px] text-zinc-500 tabular-nums">
                                    {vol ? `${vol} · ` : ''}{qty} шт. × {unitPrice.toLocaleString('ru-RU')} ₽
                                  </div>
                                </div>
                              </div>
                              <div className="font-bold text-zinc-900 shrink-0 tabular-nums">
                                {(unitPrice * qty).toLocaleString('ru-RU')} ₽
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-3 mt-2 border-t border-zinc-100 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-zinc-500 font-light">Способ оплаты:</span>
                          <span className="text-zinc-900 font-medium bg-zinc-100 px-2.5 py-1 rounded-full border border-zinc-200/70">
                            {order.paymentMethod || 'СБП / Онлайн'}
                          </span>
                          {order.promoCode && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                              <Tag className="w-3 h-3" />
                              <span>{order.promoCode}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-right space-y-0.5 tabular-nums">
                          {(promoDiscount > 0 || bonusUsed > 0 || deliveryCost > 0) && (
                            <div className="text-[11px] text-zinc-500 font-light flex flex-wrap justify-end gap-x-3">
                              <span>Товары: {subtotal.toLocaleString('ru-RU')} ₽</span>
                              {promoDiscount > 0 && (
                                <span className="text-emerald-700">Скидка: −{promoDiscount.toLocaleString('ru-RU')} ₽</span>
                              )}
                              {bonusUsed > 0 && (
                                <span className="text-amber-700">Бонусы: −{bonusUsed.toLocaleString('ru-RU')} ₽</span>
                              )}
                              {deliveryCost > 0 && (
                                <span>Доставка: {deliveryCost.toLocaleString('ru-RU')} ₽</span>
                              )}
                            </div>
                          )}
                          <div className="text-base sm:text-lg font-medium text-zinc-950 tracking-tight">
                            Итого: {total.toLocaleString('ru-RU')} ₽
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: Users Management (SQLite Database & Loyalty Rewards) */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl border border-zinc-200/70 bg-white space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-medium text-zinc-950 tracking-tight flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  База клиентов и бонусная программа
                </h2>
                <p className="text-xs text-zinc-500 mt-1 font-light">
                  Зарегистрированные покупатели, виртуальные бонусные карты, баланс баллов и история покупок.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
                    loadAdminData(activeToken);
                    showToast('Обновлено', 'Список пользователей обновлен из базы', 'success');
                  }}
                  className="px-4 py-2 border border-zinc-200 hover:border-black rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Обновить</span>
                </button>
              </div>
            </div>

            {/* Selection Action Bar */}
            {selectedUserIds.length > 0 && (
              <div className="p-4 bg-zinc-950 text-white rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md animate-in fade-in">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-medium tracking-wide">
                    Выбрано клиентов для начисления баллов: <strong>{selectedUserIds.length}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setTargetSingleUser(null);
                      setIsAwardModalOpen(true);
                    }}
                    className="px-4 py-2 bg-white text-zinc-950 hover:bg-zinc-100 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Начислить баллы на карту</span>
                  </button>
                  <button
                    onClick={() => setSelectedUserIds([])}
                    className="px-3 py-2 text-zinc-400 hover:text-white text-xs transition-colors cursor-pointer"
                  >
                    Снять выбор
                  </button>
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                placeholder="Поиск по имени, email, телефону или номеру карты..."
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-zinc-200 rounded-full outline-none focus:border-zinc-400 bg-zinc-50/50 font-light transition-colors"
              />
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white border border-zinc-200/80 rounded-3xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50/80 border-b border-zinc-200/80 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="py-3.5 px-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          adminUsers.length > 0 &&
                          adminUsers
                            .filter(u => {
                              if (!userSearch.trim()) return true;
                              const q = userSearch.toLowerCase().trim();
                              return (
                                u.full_name?.toLowerCase().includes(q) ||
                                u.email?.toLowerCase().includes(q) ||
                                (u.phone && u.phone.includes(q)) ||
                                (u.card_number && u.card_number.includes(q))
                              );
                            })
                            .every(u => selectedUserIds.includes(u.id))
                        }
                        onChange={e => {
                          const currentFiltered = adminUsers.filter(u => {
                            if (!userSearch.trim()) return true;
                            const q = userSearch.toLowerCase().trim();
                            return (
                              u.full_name?.toLowerCase().includes(q) ||
                              u.email?.toLowerCase().includes(q) ||
                              (u.phone && u.phone.includes(q)) ||
                              (u.card_number && u.card_number.includes(q))
                            );
                          });
                          if (e.target.checked) {
                            setSelectedUserIds(Array.from(new Set([...selectedUserIds, ...currentFiltered.map(u => u.id)])));
                          } else {
                            const filteredIds = new Set(currentFiltered.map(u => u.id));
                            setSelectedUserIds(selectedUserIds.filter(id => !filteredIds.has(id)));
                          }
                        }}
                        className="w-4 h-4 rounded border-zinc-300 text-zinc-950 focus:ring-0 cursor-pointer"
                        title="Выбрать всех отображаемых клиентов"
                      />
                    </th>
                    <th className="py-3.5 px-4">Клиент</th>
                    <th className="py-3.5 px-4">Контакты</th>
                    <th className="py-3.5 px-4">Город</th>
                    <th className="py-3.5 px-4">Роль</th>
                    <th className="py-3.5 px-4">Бонусная карта & Баланс</th>
                    <th className="py-3.5 px-4 text-right">Заказов</th>
                    <th className="py-3.5 px-4 text-right">Сумма (₽)</th>
                    <th className="py-3.5 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 font-light">
                  {adminUsers
                    .filter(u => {
                      if (!userSearch.trim()) return true;
                      const q = userSearch.toLowerCase().trim();
                      return (
                        u.full_name?.toLowerCase().includes(q) ||
                        u.email?.toLowerCase().includes(q) ||
                        (u.phone && u.phone.includes(q)) ||
                        (u.city && u.city.toLowerCase().includes(q)) ||
                        (u.card_number && u.card_number.includes(q))
                      );
                    })
                    .map(u => {
                      const isSelected = selectedUserIds.includes(u.id);
                      return (
                        <tr
                          key={u.id}
                          onClick={() => setViewingUserOrders(u)}
                          className={`hover:bg-zinc-50/90 transition-colors cursor-pointer ${isSelected ? 'bg-zinc-50/60' : ''}`}
                        >
                          <td className="py-3.5 px-4 text-center" onClick={e => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={e => {
                                if (e.target.checked) {
                                  setSelectedUserIds(prev => [...prev, u.id]);
                                } else {
                                  setSelectedUserIds(prev => prev.filter(id => id !== u.id));
                                }
                              }}
                              className="w-4 h-4 rounded border-zinc-300 text-zinc-950 focus:ring-0 cursor-pointer"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-zinc-950">{u.full_name || 'Покупатель'}</div>
                            <div className="text-[10px] text-zinc-400 mt-0.5">ID: {u.id}</div>
                          </td>
                          <td className="py-3.5 px-4 font-sans tabular-nums text-xs">
                            <div className="text-zinc-800">{u.email}</div>
                            <div className="text-zinc-500 text-[11px]">{u.phone || '—'}</div>
                          </td>
                          <td className="py-3.5 px-4 text-zinc-700">{u.city || '—'}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-medium tracking-wide ${
                                u.role === 'admin'
                                  ? 'bg-zinc-900 text-white'
                                  : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                              }`}
                            >
                              {u.role === 'admin' ? 'Администратор' : 'Клиент'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5 font-medium text-zinc-950 font-sans tabular-nums">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>{(u.bonus_balance ?? 500).toLocaleString('ru-RU')} ₽</span>
                            </div>
                            <div className="text-[10px] text-zinc-400 font-sans tabular-nums flex items-center gap-1.5 mt-0.5">
                              <span>{u.card_number || 'Карта активна'}</span>
                              <span className="px-1.5 py-0.2 rounded-full bg-amber-50 text-amber-900 border border-amber-200/60 text-[9px] font-medium">
                                {u.bonus_tier || 'Silver'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-medium text-zinc-900 tabular-nums">{u.orders_count || 0}</td>
                          <td className="py-3.5 px-4 text-right font-medium text-zinc-950 font-sans tabular-nums">
                            {(u.total_spent || 0).toLocaleString('ru-RU')} ₽
                          </td>
                          <td className="py-3.5 px-4 text-right" onClick={e => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingUserOrders(u)}
                                className="px-3 py-1.5 rounded-full bg-zinc-950 text-white hover:bg-zinc-800 text-[11px] font-medium transition-all inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                                title="Открыть все заказы клиента"
                              >
                                <ShoppingBag className="w-3 h-3" />
                                <span>Заказы ({u.orders_count || 0})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetSingleUser(u);
                                  setIsAwardModalOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-full border border-zinc-200 hover:border-black hover:bg-black hover:text-white text-[11px] font-medium transition-all inline-flex items-center gap-1 cursor-pointer"
                                title="Начислить баллы этому клиенту"
                              >
                                <Gift className="w-3 h-3" />
                                <span>+ Баллы</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {adminUsers.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-zinc-400 font-light text-xs">
                        Пока нет зарегистрированных пользователей в базе данных
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal for Awarding Loyalty Points */}
          {isAwardModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
              <div
                onClick={e => e.stopPropagation()}
                className="w-full max-w-lg bg-white rounded-3xl border border-zinc-200 shadow-2xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center">
                      <Gift className="w-5 h-5 text-amber-700" />
                    </div>
                    <div>
                      <h3 className="text-base font-medium text-zinc-950 tracking-tight">
                        Начисление бонусных баллов
                      </h3>
                      <p className="text-[11px] text-zinc-500 font-light">
                        1 балл = 1 рубль для оплаты заказов в Maison Arôme
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setIsAwardModalOpen(false);
                      setTargetSingleUser(null);
                    }}
                    className="p-2 rounded-full text-zinc-400 hover:text-black hover:bg-zinc-100 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Recipient(s) info */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider block">
                    Получатели бонусов:
                  </label>
                  <div className="p-3 bg-zinc-50 border border-zinc-200/70 rounded-2xl max-h-32 overflow-y-auto space-y-1 text-xs">
                    {targetSingleUser ? (
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-950">{targetSingleUser.full_name || targetSingleUser.email}</span>
                        <span className="text-[11px] text-zinc-500 font-sans tabular-nums">
                          Текущий баланс: {(targetSingleUser.bonus_balance ?? 500).toLocaleString('ru-RU')} ₽
                        </span>
                      </div>
                    ) : (
                      selectedUserIds.map(uid => {
                        const u = adminUsers.find(item => item.id === uid);
                        return (
                          <div key={uid} className="flex items-center justify-between text-xs py-0.5">
                            <span className="text-zinc-800">{u?.full_name || u?.email || uid}</span>
                            <span className="text-[11px] text-zinc-500 font-sans tabular-nums">
                              {(u?.bonus_balance ?? 500).toLocaleString('ru-RU')} ₽
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Points Amount */}
                <div className="space-y-2">
                  <label className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider block">
                    Количество баллов для начисления:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[300, 500, 1000, 3000, 5000].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAwardPointsAmount(amt)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                          awardPointsAmount === amt
                            ? 'bg-black text-white shadow-xs'
                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        +{amt.toLocaleString('ru-RU')} ₽
                      </button>
                    ))}
                  </div>
                  <div className="relative pt-1">
                    <input
                      type="number"
                      min={1}
                      step={50}
                      value={awardPointsAmount || ''}
                      onChange={e => setAwardPointsAmount(Math.max(1, Number(e.target.value)))}
                      className="w-full px-4 py-2.5 text-xs rounded-xl border border-zinc-200 bg-zinc-50/50 outline-none focus:border-black font-sans tabular-nums"
                      placeholder="Или введите свою сумму баллов..."
                    />
                  </div>
                </div>

                {/* Reason / Comment */}
                <div className="space-y-2">
                  <label className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider block">
                    Основание начисления (причина):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Подарочные баллы от бутика',
                      'Компенсация за задержку доставки',
                      'Бонус постоянного клиента',
                      'Бонус за отзыв об аромате',
                    ].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAwardReason(preset)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-light transition-all cursor-pointer ${
                          awardReason === preset
                            ? 'bg-zinc-900 text-white'
                            : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={awardReason}
                    onChange={e => setAwardReason(e.target.value)}
                    placeholder="Например: Подарочные баллы от бутика"
                    className="w-full px-4 py-2.5 text-xs rounded-xl border border-zinc-200 bg-zinc-50/50 outline-none focus:border-black font-light"
                  />
                </div>

                {/* Actions */}
                <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAwardModalOpen(false);
                      setTargetSingleUser(null);
                    }}
                    className="px-4 py-2 rounded-full text-xs text-zinc-500 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    disabled={isAwardingPoints}
                    onClick={handleAwardPoints}
                    className="px-6 py-2.5 rounded-full bg-black text-white hover:bg-zinc-800 text-xs font-medium flex items-center gap-1.5 transition-all shadow-md cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {isAwardingPoints
                        ? 'Начисляем...'
                        : `Начислить ${awardPointsAmount.toLocaleString('ru-RU')} баллов`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab: Promocodes Management */}
      {activeTab === 'promocodes' && (
        <div className="space-y-6">
          {/* Header & Stats Banner */}
          <div className="p-6 rounded-3xl border border-zinc-200/70 bg-white space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-medium text-zinc-950 tracking-tight flex items-center gap-2">
                  <Tag className="w-5 h-5 text-zinc-900" />
                  Управление промокодами
                </h2>
                <p className="text-xs text-zinc-500 mt-1 font-light">
                  Создание промокодов на определенную фиксированную сумму или процент от чека, лимиты и сроки действия.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const activeToken = token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || '';
                    loadAdminPromocodes(activeToken);
                    showToast('Обновлено', 'Список промокодов обновлен', 'info');
                  }}
                  className="px-4 py-2 border border-zinc-200 hover:border-black rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isPromocodesLoading ? 'animate-spin' : ''}`} />
                  <span>Обновить</span>
                </button>
              </div>
            </div>

            {/* Quick KPI Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-zinc-100">
              <div className="p-3.5 bg-zinc-50 rounded-2xl border border-zinc-200/60">
                <p className="text-[10px] uppercase font-semibold text-zinc-500 tracking-wider">Всего кодов</p>
                <p className="text-lg font-bold text-zinc-950 mt-0.5">{adminPromocodes.length}</p>
              </div>
              <div className="p-3.5 bg-zinc-50 rounded-2xl border border-zinc-200/60">
                <p className="text-[10px] uppercase font-semibold text-emerald-700 tracking-wider">Активны</p>
                <p className="text-lg font-bold text-emerald-700 mt-0.5">
                  {adminPromocodes.filter(p => p.isActive).length}
                </p>
              </div>
              <div className="p-3.5 bg-zinc-50 rounded-2xl border border-zinc-200/60">
                <p className="text-[10px] uppercase font-semibold text-zinc-600 tracking-wider">Фикс. сумма (₽)</p>
                <p className="text-lg font-bold text-zinc-950 mt-0.5">
                  {adminPromocodes.filter(p => p.type === 'fixed').length}
                </p>
              </div>
              <div className="p-3.5 bg-zinc-50 rounded-2xl border border-zinc-200/60">
                <p className="text-[10px] uppercase font-semibold text-zinc-600 tracking-wider">Использований</p>
                <p className="text-lg font-bold text-zinc-950 mt-0.5">
                  {adminPromocodes.reduce((acc, p) => acc + (p.usedCount || 0), 0)}
                </p>
              </div>
            </div>
          </div>

          {/* Form: Create New Promocode */}
          <div className="p-6 rounded-3xl border border-zinc-200/70 bg-white shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 tracking-tight flex items-center gap-2">
                  <Plus className="w-4 h-4 text-zinc-900" />
                  Создать новый промокод
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5 font-light">
                  По умолчанию настроен на фиксированную сумму скидки в рублях.
                </p>
              </div>

              {/* Discount Type Selector */}
              <div className="inline-flex p-1 bg-zinc-100 rounded-full border border-zinc-200 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setNewPromoCode(prev => ({ ...prev, type: 'fixed' }))}
                  className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                    newPromoCode.type === 'fixed'
                      ? 'bg-black text-white shadow-xs'
                      : 'text-zinc-600 hover:text-black'
                  }`}
                >
                  Фиксированная сумма (₽)
                </button>
                <button
                  type="button"
                  onClick={() => setNewPromoCode(prev => ({ ...prev, type: 'percent' }))}
                  className={`px-3.5 py-1.5 rounded-full transition-all cursor-pointer ${
                    newPromoCode.type === 'percent'
                      ? 'bg-black text-white shadow-xs'
                      : 'text-zinc-600 hover:text-black'
                  }`}
                >
                  Процент (%)
                </button>
              </div>
            </div>

            <form onSubmit={handleCreatePromocode} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Promo Code Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-900">
                      Код промокода <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => generateRandomPromoCode()}
                      className="text-[11px] text-zinc-500 hover:text-black font-medium transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      Сгенерировать код
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Например: MAISON1000"
                    value={newPromoCode.code}
                    onChange={e =>
                      setNewPromoCode(prev => ({
                        ...prev,
                        code: e.target.value.toUpperCase().replace(/\s+/g, ''),
                      }))
                    }
                    className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-xs font-mono font-semibold tracking-wider text-zinc-900 outline-none focus:border-black focus:bg-white transition-all uppercase placeholder:normal-case placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400"
                  />
                  <p className="text-[11px] text-zinc-400 font-light">
                    Автоматически переводится в верхний регистр. Буквы латиницы и цифры.
                  </p>
                </div>

                {/* Promo Value Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-900">
                    {newPromoCode.type === 'fixed' ? 'Сумма скидки в рублях (₽)' : 'Размер скидки в процентах (%)'}{' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min={1}
                      max={newPromoCode.type === 'percent' ? 100 : 1000000}
                      step={newPromoCode.type === 'percent' ? 1 : 50}
                      placeholder={newPromoCode.type === 'fixed' ? '1000' : '15'}
                      value={newPromoCode.value}
                      onChange={e =>
                        setNewPromoCode(prev => ({
                          ...prev,
                          value: e.target.value === '' ? '' : Number(e.target.value),
                        }))
                      }
                      className="w-full pl-4 pr-10 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-xs font-semibold text-zinc-900 outline-none focus:border-black focus:bg-white transition-all"
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                      {newPromoCode.type === 'fixed' ? '₽' : '%'}
                    </span>
                  </div>

                  {/* Quick Presets */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-zinc-400 font-medium mr-1">Быстрый выбор:</span>
                    {newPromoCode.type === 'fixed'
                      ? [500, 1000, 1500, 2000, 3000, 5000].map(val => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => {
                              setNewPromoCode(prev => ({
                                ...prev,
                                value: val,
                                code: prev.code ? prev.code : `MAISON${val}`,
                              }));
                            }}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                              newPromoCode.value === val
                                ? 'bg-zinc-950 text-white border-zinc-950'
                                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                            }`}
                          >
                            {val.toLocaleString('ru-RU')} ₽
                          </button>
                        ))
                      : [5, 10, 15, 20, 25].map(pct => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => {
                              setNewPromoCode(prev => ({
                                ...prev,
                                value: pct,
                                code: prev.code ? prev.code : `SALE${pct}`,
                              }));
                            }}
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                              newPromoCode.value === pct
                                ? 'bg-zinc-950 text-white border-zinc-950'
                                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                  </div>
                </div>
              </div>

              {/* Secondary Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                {/* Min Order Amount */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-800">
                    Мин. сумма заказа (₽)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    placeholder="0 (без ограничений)"
                    value={newPromoCode.minOrderAmount}
                    onChange={e =>
                      setNewPromoCode(prev => ({
                        ...prev,
                        minOrderAmount: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-900 outline-none focus:border-black focus:bg-white transition-all placeholder:text-zinc-400"
                  />
                  <p className="text-[10px] text-zinc-400">Минимальный чек корзины</p>
                </div>

                {/* Usage Limit */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-800">
                    Лимит активаций
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Безлимитно"
                    value={newPromoCode.usageLimit}
                    onChange={e =>
                      setNewPromoCode(prev => ({
                        ...prev,
                        usageLimit: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-900 outline-none focus:border-black focus:bg-white transition-all placeholder:text-zinc-400"
                  />
                  <p className="text-[10px] text-zinc-400">Всего использований</p>
                </div>

                {/* Max Discount (for percent) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-800">
                    Макс. скидка (₽)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={100}
                    placeholder="Не ограничена"
                    value={newPromoCode.maxDiscountAmount}
                    onChange={e =>
                      setNewPromoCode(prev => ({
                        ...prev,
                        maxDiscountAmount: e.target.value === '' ? '' : Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-900 outline-none focus:border-black focus:bg-white transition-all placeholder:text-zinc-400"
                  />
                  <p className="text-[10px] text-zinc-400">Потолок суммы скидки</p>
                </div>

                {/* Expiration Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-800">
                    Действует до
                  </label>
                  <input
                    type="date"
                    value={newPromoCode.expiresAt}
                    onChange={e => setNewPromoCode(prev => ({ ...prev, expiresAt: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-900 outline-none focus:border-black focus:bg-white transition-all"
                  />
                  <p className="text-[10px] text-zinc-400">Бессрочно (если пусто)</p>
                </div>
              </div>

              {/* Description & Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs font-medium text-zinc-800">
                    Назначение / Описание промокода
                  </label>
                  <input
                    type="text"
                    placeholder="Например: Скидка 1 000 ₽ на заказ от 5 000 ₽ для подписчиков Telegram"
                    value={newPromoCode.description}
                    onChange={e => setNewPromoCode(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs text-zinc-900 outline-none focus:border-black focus:bg-white transition-all placeholder:text-zinc-400"
                  />
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 text-xs text-zinc-800 cursor-pointer select-none py-2">
                    <input
                      type="checkbox"
                      checked={newPromoCode.isActive}
                      onChange={e => setNewPromoCode(prev => ({ ...prev, isActive: e.target.checked }))}
                      className="w-4 h-4 rounded border-zinc-300 text-black focus:ring-black cursor-pointer"
                    />
                    <span className="font-medium">Активировать сразу</span>
                  </label>
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end pt-2 border-t border-zinc-100">
                <button
                  type="submit"
                  disabled={isCreatingPromo}
                  className="px-6 py-2.5 rounded-full bg-black text-white hover:bg-zinc-800 text-xs font-medium flex items-center gap-2 transition-all shadow-xs active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isCreatingPromo ? 'Создание...' : 'Создать промокод'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Promocodes List Table */}
          <div className="p-6 rounded-3xl border border-zinc-200/70 bg-white space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 tracking-tight">
                  Список промокодов ({adminPromocodes.length})
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5 font-light">
                  Действующие и архивные купоны с возможностью включения, выключения и удаления.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                  <input
                    type="text"
                    value={promocodeSearch}
                    onChange={e => setPromocodeSearch(e.target.value)}
                    placeholder="Поиск по коду или описанию..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-zinc-200 rounded-full outline-none focus:border-zinc-400 bg-zinc-50/50 font-light transition-colors w-48 sm:w-64"
                  />
                </div>

                {/* Filter */}
                <div className="inline-flex p-0.5 bg-zinc-100 rounded-full border border-zinc-200 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setPromocodeFilter('all')}
                    className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                      promocodeFilter === 'all' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'
                    }`}
                  >
                    Все
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromocodeFilter('active')}
                    className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                      promocodeFilter === 'active' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'
                    }`}
                  >
                    Активные
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromocodeFilter('inactive')}
                    className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                      promocodeFilter === 'inactive' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-500 hover:text-zinc-950'
                    }`}
                  >
                    Отключенные
                  </button>
                </div>
              </div>
            </div>

            {/* List Table Content */}
            {(() => {
              const filtered = adminPromocodes.filter(p => {
                if (promocodeFilter === 'active' && !p.isActive) return false;
                if (promocodeFilter === 'inactive' && p.isActive) return false;
                if (promocodeSearch.trim()) {
                  const q = promocodeSearch.toLowerCase().trim();
                  const matchCode = p.code.toLowerCase().includes(q);
                  const matchDesc = (p.description || '').toLowerCase().includes(q);
                  return matchCode || matchDesc;
                }
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div className="py-12 px-4 text-center rounded-2xl bg-zinc-50/60 border border-dashed border-zinc-200 space-y-2">
                    <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center mx-auto text-zinc-400">
                      <Tag className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-zinc-900">
                      {adminPromocodes.length === 0 ? 'Промокодов пока нет' : 'Промокоды по заданным условиям не найдены'}
                    </p>
                    <p className="text-[11px] text-zinc-500 font-light max-w-sm mx-auto">
                      {adminPromocodes.length === 0
                        ? 'Создайте первый промокод в форме выше, чтобы давать покупателям фиксированные скидки.'
                        : 'Попробуйте сбросить фильтры или изменить поисковый запрос.'}
                    </p>
                    {promocodeSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromocodeSearch('');
                          setPromocodeFilter('all');
                        }}
                        className="mt-2 px-3.5 py-1.5 bg-white border border-zinc-200 hover:border-black rounded-full text-xs font-medium transition-colors cursor-pointer"
                      >
                        Сбросить фильтры
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-zinc-200/80">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-50/80 border-b border-zinc-200/80 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        <tr>
                          <th className="py-3 px-4">Код промокода</th>
                          <th className="py-3 px-4">Скидка</th>
                          <th className="py-3 px-4">Мин. заказ</th>
                          <th className="py-3 px-4">Использований</th>
                          <th className="py-3 px-4">Срок действия</th>
                          <th className="py-3 px-4 text-center">Статус</th>
                          <th className="py-3 px-4 text-right">Действия</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filtered.map(promo => {
                          const isExpired = promo.expiresAt && new Date(promo.expiresAt) < new Date();
                          return (
                            <tr key={promo.id} className="hover:bg-zinc-50/60 transition-colors">
                              {/* Code */}
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold tracking-wider text-zinc-950 bg-zinc-100 px-2.5 py-1 rounded-lg border border-zinc-200 text-xs">
                                    {promo.code}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCode(promo.code)}
                                    title="Скопировать промокод"
                                    className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors cursor-pointer"
                                  >
                                    {copiedCode === promo.code ? (
                                      <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                                {promo.description && (
                                  <p className="text-[11px] text-zinc-500 font-light mt-1 max-w-xs truncate">
                                    {promo.description}
                                  </p>
                                )}
                              </td>

                              {/* Discount */}
                              <td className="py-3 px-4 font-semibold text-zinc-950 whitespace-nowrap">
                                {promo.type === 'fixed' ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/60">
                                    -{promo.value.toLocaleString('ru-RU')} ₽
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200/60">
                                    -{promo.value}%
                                  </span>
                                )}
                              </td>

                              {/* Min Order */}
                              <td className="py-3 px-4 text-zinc-600 whitespace-nowrap">
                                {promo.minOrderAmount > 0 ? (
                                  <span>от {promo.minOrderAmount.toLocaleString('ru-RU')} ₽</span>
                                ) : (
                                  <span className="text-zinc-400 font-light">Любая сумма</span>
                                )}
                              </td>

                              {/* Usage */}
                              <td className="py-3 px-4 text-zinc-600 whitespace-nowrap">
                                <span className="font-medium text-zinc-950">{promo.usedCount || 0}</span>
                                {promo.usageLimit !== null && promo.usageLimit !== undefined ? (
                                  <span className="text-zinc-400"> / {promo.usageLimit}</span>
                                ) : (
                                  <span className="text-zinc-400 font-light"> (безлимит)</span>
                                )}
                              </td>

                              {/* Expiration */}
                              <td className="py-3 px-4 whitespace-nowrap">
                                {promo.expiresAt ? (
                                  <span className={isExpired ? 'text-red-600 font-medium' : 'text-zinc-600'}>
                                    до {new Date(promo.expiresAt).toLocaleDateString('ru-RU')}
                                    {isExpired && ' (истек)'}
                                  </span>
                                ) : (
                                  <span className="text-zinc-400 font-light">Бессрочно</span>
                                )}
                              </td>

                              {/* Status Toggle */}
                              <td className="py-3 px-4 text-center whitespace-nowrap">
                                <button
                                  type="button"
                                  disabled={promoActionLoadingId === promo.id}
                                  onClick={() => handleTogglePromoActive(promo)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                                    promo.isActive
                                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70 hover:bg-emerald-100'
                                      : 'bg-zinc-100 text-zinc-500 border border-zinc-200 hover:bg-zinc-200'
                                  }`}
                                >
                                  {promo.isActive ? (
                                    <>
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                      <span>Активен</span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                                      <span>Отключен</span>
                                    </>
                                  )}
                                </button>
                              </td>

                              {/* Actions */}
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  disabled={promoActionLoadingId === promo.id}
                                  onClick={() => handleDeletePromocode(promo)}
                                  title="Удалить промокод"
                                  className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards View */}
                  <div className="md:hidden space-y-3">
                    {filtered.map(promo => {
                      const isExpired = promo.expiresAt && new Date(promo.expiresAt) < new Date();
                      return (
                        <div
                          key={promo.id}
                          className="p-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold tracking-wider text-zinc-950 bg-white px-2.5 py-1 rounded-lg border border-zinc-200 text-xs">
                                {promo.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyCode(promo.code)}
                                className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                              >
                                {copiedCode === promo.code ? (
                                  <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={promoActionLoadingId === promo.id}
                              onClick={() => handleTogglePromoActive(promo)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
                                promo.isActive
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-zinc-200 text-zinc-600'
                              }`}
                            >
                              {promo.isActive ? 'Активен' : 'Отключен'}
                            </button>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500 font-light">Размер скидки:</span>
                            <span className="font-semibold text-zinc-950">
                              {promo.type === 'fixed'
                                ? `-${promo.value.toLocaleString('ru-RU')} ₽`
                                : `-${promo.value}%`}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500 font-light">Мин. заказ:</span>
                            <span className="text-zinc-700">
                              {promo.minOrderAmount > 0
                                ? `от ${promo.minOrderAmount.toLocaleString('ru-RU')} ₽`
                                : 'Любая сумма'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500 font-light">Использовано:</span>
                            <span className="text-zinc-700">
                              {promo.usedCount || 0}
                              {promo.usageLimit !== null && promo.usageLimit !== undefined
                                ? ` / ${promo.usageLimit}`
                                : ' (безлимит)'}
                            </span>
                          </div>

                          {promo.expiresAt && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-500 font-light">Срок:</span>
                              <span className={isExpired ? 'text-red-600 font-medium' : 'text-zinc-700'}>
                                до {new Date(promo.expiresAt).toLocaleDateString('ru-RU')}
                              </span>
                            </div>
                          )}

                          {promo.description && (
                            <p className="text-[11px] text-zinc-500 font-light pt-1 border-t border-zinc-200/60">
                              {promo.description}
                            </p>
                          )}

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              disabled={promoActionLoadingId === promo.id}
                              onClick={() => handleDeletePromocode(promo)}
                              className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Удалить</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {activeTab === 'certificates' && (
        <CertificatesManager adminToken={token} onCountChange={setCertificatesCount} />
      )}

      {/* Tab 2: Edit Existing Product */}
      {activeTab === 'edit' && (
        <div className="space-y-6">
          {/* Search product for editing */}
          <div className="p-6 rounded-2xl border border-zinc-200/70 bg-white space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-medium text-zinc-900 tracking-tight flex items-center gap-2">
                <Search className="w-4 h-4 text-black" />
                Найти товар для редактирования
              </h2>
              <p className="text-xs text-zinc-500 font-light">
                Введите название аромата, бренд или артикул (например: Creed, Lost Cherry, Angels Share, Ganymede, Khamrah).
              </p>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                handleSearchEdit();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                placeholder="Поиск по 45 000+ товаров..."
                value={searchEditQuery}
                onChange={e => setSearchEditQuery(e.target.value)}
                className="flex-1 text-xs border border-zinc-300 rounded-2xl px-3.5 py-3 outline-none focus:border-black bg-zinc-50 transition-colors"
              />
              <button
                type="submit"
                disabled={isSearchingEdit}
                className="px-6 py-3 bg-black hover:bg-zinc-800 text-white rounded-2xl text-xs font-bold uppercase tracking-widest disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {isSearchingEdit ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Поиск…</span>
                  </>
                ) : (
                  <span>Найти</span>
                )}
              </button>
            </form>

            {/* Quick chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1">Быстрый выбор:</span>
              {['Creed', 'Lost Cherry', 'Angels Share', 'Ganymede', 'Baccarat', 'Khamrah', 'Amouage'].map(chip => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setSearchEditQuery(chip);
                    handleSearchEdit(chip);
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 text-zinc-700 transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            {editSearchStatus && (
              <p className="text-xs text-zinc-900 bg-zinc-50 border border-zinc-200 p-3 rounded-2xl font-medium">
                {editSearchStatus}
              </p>
            )}

            {/* Results Grid */}
            {editSearchResults.length > 0 && !selectedProduct && (
              <div className="pt-2">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2.5">
                  Результаты поиска ({editSearchResults.length}):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
                  {editSearchResults.map(prod => (
                    <div
                      key={prod.id}
                      className="p-3 rounded-2xl border border-zinc-200/70 hover:border-black bg-white flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={prod.image}
                          alt=""
                          className="w-12 h-14 object-cover rounded-2xl border border-zinc-200/70 shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <div className="text-[10px] uppercase font-bold text-zinc-400 truncate">
                            {prod.brand}
                          </div>
                          <div className="font-bold text-zinc-900 truncate uppercase tracking-tight">{prod.name}</div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-zinc-900 font-sans tabular-nums font-bold">
                              {(prod.minPrice || 0).toLocaleString('ru-RU')} ₽
                            </span>
                            {prod.oldPrice && prod.oldPrice > (prod.minPrice || 0) && (
                              <span className="text-[10px] text-zinc-400 font-sans tabular-nums line-through">
                                {prod.oldPrice.toLocaleString('ru-RU')} ₽
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectProductToEdit(prod)}
                        className="px-3 py-2 bg-zinc-900 hover:bg-black text-white text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors shrink-0 flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Править</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Loading indicator when loading full product */}
          {isLoadingProduct && (
            <div className="p-8 border border-zinc-200 bg-white text-center space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-zinc-600" />
              <div className="text-xs uppercase tracking-wider font-bold text-zinc-700">
                Загрузка полных параметров товара…
              </div>
            </div>
          )}

          {/* Comprehensive Product Editor */}
          {editingProduct && !isLoadingProduct && (
            <form onSubmit={handleSaveProductEdit} className="p-6 sm:p-8 rounded-[28px] border border-zinc-200/80 shadow-2xl bg-white space-y-8 animate-in fade-in">
              {/* Header with Title and Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200">
                <div className="flex items-center gap-3">
                  <img
                    src={editForm.imageData || editForm.imageUrl || editingProduct.images?.[0]}
                    alt=""
                    className="w-14 h-16 object-cover border border-zinc-200 shrink-0"
                  />
                  <div>
                    <span className="text-[10px] uppercase font-black text-olive-dark tracking-widest block">
                      Редактирование карточки товара
                    </span>
                    <h3 className="text-lg font-bold text-zinc-950 uppercase tracking-tight">
                      {editingProduct.brand} — {editingProduct.name}
                    </h3>
                    <div className="text-[11px] text-zinc-500 font-sans tabular-nums">
                      ID: {editingProduct.id} {editingProduct.sku ? `• Артикул: ${editingProduct.sku}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/product/${editingProduct.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider border border-zinc-200 hover:border-black text-zinc-700 hover:text-black transition-colors flex items-center gap-1.5"
                    title="Открыть карточку товара на сайте"
                  >
                    <span>На сайте</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setSelectedProduct(null);
                    }}
                    className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider border border-zinc-200 hover:border-black text-zinc-700 hover:text-black transition-colors"
                  >
                    Выбрать другой
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteProduct}
                    className="px-3.5 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider border border-rose-200 hover:border-rose-400 text-rose-700 hover:bg-rose-50 transition-colors flex items-center gap-1"
                    title="Удалить товар"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Удалить</span>
                  </button>
                </div>
              </div>

              {/* Status banner */}
              {editStatus && (
                <div
                  className={`p-4 rounded-2xl text-xs font-bold uppercase tracking-wider border ${
                    editStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-rose-50 text-rose-900 border-rose-300'
                  }`}
                >
                  {editStatus.text}
                </div>
              )}

              {/* SECTION 1: Основные параметры */}
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-100 pb-2 flex items-center gap-2">
                  <span>1. Основные параметры</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Бренд *
                    <input
                      required
                      value={editForm.brand}
                      onChange={e => setEditForm({ ...editForm, brand: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Название модели *
                    <input
                      required
                      value={editForm.name}
                      onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Артикул / SKU
                    <input
                      value={editForm.sku}
                      onChange={e => setEditForm({ ...editForm, sku: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                      placeholder="SKU-12345"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Вид товара
                    <select
                      value={editForm.kind}
                      onChange={e => setEditForm({ ...editForm, kind: e.target.value as ProductKind })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal bg-white outline-none focus:border-black transition-colors"
                    >
                      {PRODUCT_KIND_OPTIONS.map(k => (
                        <option key={k.id} value={k.id}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Пол
                    <select
                      value={editForm.gender}
                      onChange={e => setEditForm({ ...editForm, gender: e.target.value as Gender })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal bg-white outline-none focus:border-black transition-colors"
                    >
                      <option value="unisex">Унисекс</option>
                      <option value="female">Женский</option>
                      <option value="male">Мужской</option>
                    </select>
                  </label>
                  {editForm.kind === 'perfume' && (
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                      Категория парфюмерии
                      <select
                        value={editForm.category}
                        onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                        className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal bg-white outline-none focus:border-black transition-colors"
                      >
                        <option value="niche">Нишевая</option>
                        <option value="arabian">Арабская</option>
                        <option value="luxury">Люксовая</option>
                      </select>
                    </label>
                  )}
                </div>
              </div>

              {/* SECTION 2: Цены и скидки */}
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-100 pb-2 flex items-center justify-between">
                  <span>2. Базовая цена и Скидка</span>
                  <span className="text-[10px] text-zinc-400 font-normal">Зачёркнутая цена создаёт плашку скидки</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Базовая цена (₽) *
                    <input
                      required
                      type="number"
                      value={editForm.minPrice}
                      onChange={e => setEditForm({ ...editForm, minPrice: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Старая цена (зачёркнутая ₽)
                    <input
                      type="number"
                      value={editForm.oldPrice}
                      onChange={e => {
                        const oldP = Number(e.target.value);
                        const minP = Number(editForm.minPrice);
                        let disc = '';
                        if (oldP > minP && minP > 0) {
                          disc = String(Math.round(((oldP - minP) / oldP) * 100));
                        }
                        setEditForm({ ...editForm, oldPrice: e.target.value, discountPercent: disc });
                      }}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                      placeholder="Например: 24000"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Процент скидки (%)
                    <input
                      type="number"
                      value={editForm.discountPercent}
                      onChange={e => setEditForm({ ...editForm, discountPercent: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                      placeholder="Например: 10"
                    />
                  </label>
                </div>

                {/* Discount Presets */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Пресеты скидки:</span>
                  <button
                    type="button"
                    onClick={() => handleApplyDiscountPreset(7)}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 font-bold transition-colors"
                  >
                    +7% скидка
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyDiscountPreset(10)}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 font-bold transition-colors"
                  >
                    +10% скидка
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyDiscountPreset(15)}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 font-bold transition-colors"
                  >
                    +15% скидка
                  </button>
                  {editForm.oldPrice && (
                    <button
                      type="button"
                      onClick={handleClearDiscount}
                      className="px-2.5 py-1 rounded-full text-[11px] border border-zinc-200 text-rose-700 hover:border-rose-400 font-bold transition-colors"
                    >
                      Сбросить скидку
                    </button>
                  )}
                </div>
              </div>

              {/* SECTION 3: Фотография товара */}
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-100 pb-2">
                  <span>3. Фотография товара</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {/* Current Preview */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 block">
                      Текущее / Выбранное фото:
                    </span>
                    <div className="w-36 h-44 rounded-2xl border border-zinc-200/70 overflow-hidden bg-zinc-50 flex items-center justify-center">
                      <img
                        src={editForm.imageData || editForm.imageUrl || editingProduct.images?.[0]}
                        alt="preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* URL or Upload */}
                  <div className="sm:col-span-2 space-y-4">
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 block mb-1.5">
                        Прямой URL изображения (с ЗЯ, Fragrantica или др.)
                      </label>
                      <input
                        type="url"
                        value={editForm.imageUrl}
                        onChange={e => setEditForm({ ...editForm, imageUrl: e.target.value, imageData: null })}
                        className="w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                        placeholder="https://..."
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 block mb-1.5">
                        Или загрузить новый файл с компьютера:
                      </label>
                      <label className="flex items-center gap-2 px-3.5 py-3 border border-dashed border-zinc-300 rounded-2xl cursor-pointer hover:border-black text-xs text-zinc-600 transition-colors">
                        <Upload className="w-4 h-4 text-black" />
                        <span className="uppercase tracking-wider text-[11px] font-bold">
                          {editForm.imageData ? 'Файл выбран ✓' : 'Выбрать JPEG / PNG / WebP'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleEditFileChange}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 4: Описание товара */}
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-100 pb-2">
                  <span>4. Описание аромата</span>
                </div>
                <textarea
                  rows={4}
                  value={editForm.description}
                  onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                  placeholder="Опишите характер аромата, шлейф, стойкость и ключевые ноты..."
                />
              </div>

              {/* SECTION 5: Объёмы и цены (Volumes Manager) */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 pb-2">
                  <div className="text-xs font-bold uppercase tracking-widest text-zinc-900">
                    5. Варианты объёма (Отливанты / Флаконы / Тестеры)
                  </div>
                  <span className="text-[10px] text-zinc-400">
                    Управляйте форматами и ценами для карточки
                  </span>
                </div>

                {/* Volumes list */}
                <div className="space-y-2.5">
                  {editForm.volumes.map((vol, idx) => (
                    <div
                      key={vol.type || idx}
                      className="p-3 border border-zinc-200 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-zinc-500 block mb-1">
                            Подпись кнопки
                          </label>
                          <input
                            type="text"
                            value={vol.label}
                            onChange={e => handleUpdateVolume(idx, { label: e.target.value })}
                            className="w-full text-xs border border-zinc-300 rounded-2xl px-2.5 py-1.5 bg-white outline-none focus:border-black"
                            placeholder="50 мл (флакон)"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-zinc-500 block mb-1">
                            Объём (мл)
                          </label>
                          <input
                            type="number"
                            value={vol.volumeMl}
                            onChange={e => handleUpdateVolume(idx, { volumeMl: Number(e.target.value) })}
                            className="w-full text-xs border border-zinc-300 rounded-2xl px-2.5 py-1.5 bg-white outline-none focus:border-black"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-zinc-500 block mb-1">
                            Цена (₽)
                          </label>
                          <input
                            type="number"
                            value={vol.price}
                            onChange={e => handleUpdateVolume(idx, { price: Number(e.target.value) })}
                            className="w-full text-xs border border-zinc-300 rounded-2xl px-2.5 py-1.5 bg-white outline-none focus:border-black font-sans tabular-nums font-bold"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-3 justify-end shrink-0 pt-2 sm:pt-4">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={vol.inStock}
                            onChange={e => handleUpdateVolume(idx, { inStock: e.target.checked })}
                            className="rounded-2xl accent-black"
                          />
                          <span>В наличии</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveVolume(idx)}
                          className="p-1.5 text-zinc-400 hover:text-rose-600 transition-colors"
                          title="Удалить этот объём"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Quick Add Volume Presets */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    + Добавить объём:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddVolumePreset({ label: '5 мл (отливант)', volumeMl: 5 })}
                    className="px-2.5 py-1.5 text-[11px] font-bold border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 transition-colors"
                  >
                    + 5 мл (отливант)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddVolumePreset({ label: '10 мл (отливант)', volumeMl: 10 })}
                    className="px-2.5 py-1.5 text-[11px] font-bold border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 transition-colors"
                  >
                    + 10 мл (отливант)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddVolumePreset({ label: '50 мл (флакон)', volumeMl: 50 })}
                    className="px-2.5 py-1.5 text-[11px] font-bold border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 transition-colors"
                  >
                    + 50 мл (флакон)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddVolumePreset({ label: '100 мл (флакон)', volumeMl: 100 })}
                    className="px-2.5 py-1.5 text-[11px] font-bold border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 transition-colors"
                  >
                    + 100 мл (флакон)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddVolumePreset({ label: '100 мл (тестер)', volumeMl: 100 })}
                    className="px-2.5 py-1.5 text-[11px] font-bold border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 transition-colors"
                  >
                    + 100 мл (тестер)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddVolumePreset({ label: '30 мл (флакон)', volumeMl: 30 })}
                    className="px-2.5 py-1.5 text-[11px] font-bold border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 transition-colors"
                  >
                    + Свой объём
                  </button>
                </div>
              </div>

              {/* SECTION 6: Ноты аромата */}
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-100 pb-2">
                  <span>6. Пирамида нот аромата</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Верхние ноты (через запятую)
                    <input
                      value={editForm.topNotes}
                      onChange={e => setEditForm({ ...editForm, topNotes: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                      placeholder="Бергамот, Ананас, Яблоко"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Ноты сердца (через запятую)
                    <input
                      value={editForm.heartNotes}
                      onChange={e => setEditForm({ ...editForm, heartNotes: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                      placeholder="Береза, Пачули, Жасмин"
                    />
                  </label>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                    Базовые ноты (через запятую)
                    <input
                      value={editForm.baseNotes}
                      onChange={e => setEditForm({ ...editForm, baseNotes: e.target.value })}
                      className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                      placeholder="Мускус, Дубовый мох, Серая амбра"
                    />
                  </label>
                </div>
              </div>

              {/* SECTION 7: Маркетинговые бейджи */}
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-widest text-zinc-900 border-b border-zinc-100 pb-2">
                  <span>7. Маркетинговые бейджи</span>
                </div>
                <div className="flex flex-wrap gap-6 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer uppercase tracking-wider text-[11px] font-bold">
                    <input
                      type="checkbox"
                      checked={editForm.isHit}
                      onChange={e => setEditForm({ ...editForm, isHit: e.target.checked })}
                      className="rounded-2xl accent-[#5A6B32] w-4 h-4"
                    />
                    <span className="inline-flex items-center gap-1.5">
                      Хит продаж <span className="text-[10px] bg-[#5A6B32] text-white px-1.5 py-0.5">ХИТ</span>
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer uppercase tracking-wider text-[11px] font-bold">
                    <input
                      type="checkbox"
                      checked={editForm.isNew}
                      onChange={e => setEditForm({ ...editForm, isNew: e.target.checked })}
                      className="rounded-2xl accent-black w-4 h-4"
                    />
                    <span>Новинка</span>
                  </label>
                </div>
              </div>

              {/* Status banner above submit button */}
              {editStatus && (
                <div
                  className={`p-4 rounded-2xl text-xs font-bold uppercase tracking-wider border ${
                    editStatus.type === 'success'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-rose-50 text-rose-900 border-rose-300'
                  }`}
                >
                  {editStatus.text}
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-4 border-t border-zinc-200">
                <button
                  type="submit"
                  disabled={editSaving}
                  className="pill-btn-black w-full py-4 text-xs disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {editSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Сохранение изменений…</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Сохранить изменения в товаре</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 3: Create Product */}
      {activeTab === 'create' && (
        <form onSubmit={handleSubmit} className="space-y-4 p-6 sm:p-8 rounded-[28px] border border-zinc-200/70 bg-white shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-900 mb-2">
            Заполните параметры нового товара для каталога:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              Артикул / SKU (необязательно)
              <input
                value={form.sku}
                onChange={e => setForm({ ...form, sku: e.target.value })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                placeholder="CUSTOM-001"
              />
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              Бренд *
              <input
                required
                value={form.brand}
                onChange={e => setForm({ ...form, brand: e.target.value })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                placeholder="Creed"
              />
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 sm:col-span-2">
              Название товара *
              <input
                required
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                placeholder="Aventus Absolu"
              />
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              Вид товара
              <select
                value={form.kind}
                onChange={e => setForm({ ...form, kind: e.target.value as ProductKind })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal bg-white outline-none focus:border-black transition-colors"
              >
                {PRODUCT_KIND_OPTIONS.map(k => (
                  <option key={k.id} value={k.id}>{k.label}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              Пол
              <select
                value={form.gender}
                onChange={e => setForm({ ...form, gender: e.target.value as Gender })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal bg-white outline-none focus:border-black transition-colors"
              >
                <option value="unisex">Унисекс</option>
                <option value="female">Женский</option>
                <option value="male">Мужской</option>
              </select>
            </label>
            {form.kind === 'perfume' && (
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                Категория парфюмерии
                <select
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal bg-white outline-none focus:border-black transition-colors"
                >
                  <option value="niche">Нишевая</option>
                  <option value="arabian">Арабская</option>
                  <option value="luxury">Люксовая</option>
                </select>
              </label>
            )}
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              Объём (мл)
              <input
                value={form.volumeMl}
                onChange={e => setForm({ ...form, volumeMl: e.target.value, volumeLabel: `${e.target.value} мл` })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                placeholder="50"
              />
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              Цена (₽) *
              <input
                required
                type="number"
                value={form.price}
                onChange={e => setForm({ ...form, price: e.target.value })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                placeholder="15000"
              />
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 sm:col-span-2">
              URL картинки
              <input
                type="url"
                value={form.imageUrl}
                onChange={e => setForm({ ...form, imageUrl: e.target.value, imageData: null })}
                className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
                placeholder="https://..."
              />
            </label>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 block mb-1.5">
                Или загрузить картинку с устройства
              </label>
              <label className="flex items-center gap-2 px-3.5 py-3 border border-dashed border-zinc-300 rounded-2xl cursor-pointer hover:border-black text-xs text-zinc-600 transition-colors">
                <Upload className="w-4 h-4 text-black" />
                <span className="uppercase tracking-wider text-[11px] font-bold">{form.imageData ? 'Файл выбран ✓' : 'Выбрать JPEG / PNG / WebP'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => handleFileChange(e, true)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 block">
            Описание
            <textarea
              rows={3}
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              className="mt-1.5 w-full border border-zinc-300 rounded-full px-4 py-2.5 text-xs font-normal outline-none focus:border-black transition-colors"
              placeholder="Ноты аромата, характер, стойкость..."
            />
          </label>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer uppercase tracking-wider text-[11px] font-bold">
              <input type="checkbox" checked={form.isHit} onChange={e => setForm({ ...form, isHit: e.target.checked })} className="rounded-2xl accent-black" />
              Хит продаж
            </label>
            <label className="flex items-center gap-2 cursor-pointer uppercase tracking-wider text-[11px] font-bold">
              <input type="checkbox" checked={form.isNew} onChange={e => setForm({ ...form, isNew: e.target.checked })} className="rounded-2xl accent-black" />
              Новинка
            </label>
          </div>

          {status && <p className="text-xs text-zinc-900 bg-zinc-50 border border-zinc-300 p-3 rounded-2xl font-medium">{status}</p>}

          <button
            type="submit"
            disabled={saving}
            className="pill-btn-black w-full py-4 text-xs disabled:opacity-50"
          >
            {saving ? 'Сохранение…' : 'Добавить в каталог'}
          </button>
        </form>
      )}

      <p className="text-[11px] text-zinc-400 mt-6 leading-relaxed">
        Импорт прайса: положите CSV в <code>data/source/price-list.csv</code> и выполните{' '}
        <code>npm run import:catalog</code>. Перезапуск API подхватит новый файл.
      </p>

      <AdminUserOrdersModal
        user={viewingUserOrders}
        adminToken={token || safeGetItem('maison_auth_token') || safeGetItem(TOKEN_KEY) || ''}
        onClose={() => setViewingUserOrders(null)}
        onOrderUpdated={updatedOrder => {
          setServerOrders(prev => {
            const exists = prev.some(item => item.id === updatedOrder.id);
            return exists
              ? prev.map(item => (item.id === updatedOrder.id ? { ...item, ...updatedOrder } : item))
              : [updatedOrder, ...prev];
          });
          updateOrderStatus(updatedOrder.id, updatedOrder.status, updatedOrder.trackingNumber);
        }}
        showToast={showToast}
      />
    </div>
  );
};
