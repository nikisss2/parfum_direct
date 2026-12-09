import React, { useState, useRef, useEffect } from 'react';
import { safeGetItem, safeSetItem } from '../utils/storage';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useShop } from '../context/ShopContext';
import { validatePromocodeApi } from '../api/catalog';
import { db } from '../services/db';
import {
  clearAppliedPromo,
  computePromoDiscount,
  readAppliedPromo,
  saveAppliedPromo,
  type AppliedPromoState,
} from '../utils/promoStorage';
import {
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  MapPin,
  Check,
  Building,
  Camera,
  Coins,
  Tag,
  X,
} from 'lucide-react';
import {
  ConfirmationChannel,
  SavedAddress,
} from '../types';
import { PvzPoint, INITIAL_PVZ_DATABASE } from '../data/pvzData';
import { ChannelIcon } from '../components/ChannelIcon';
import {
  CONFIRMATION_CHANNELS,
  CONFIRMATION_CHANNELS_MAP,
  STORE_TELEGRAM,
  buildChannelDeepLink,
  buildOrderConfirmationMessage,
  copyTextToClipboard,
  openChannelLink,
} from '../utils/confirmationChannels';

export const TELEGRAM_MANAGER_USERNAME = STORE_TELEGRAM;

interface CityData {
  name: string;
  region: string;
  deliveryDays: string;
  distanceKm: number;
}

const RUSSIAN_CITIES: CityData[] = [
  { name: 'Москва', region: 'г. Москва', deliveryDays: '1 день', distanceKm: 0 },
  { name: 'Балашиха', region: 'Московская область', deliveryDays: '1 день', distanceKm: 25 },
  { name: 'Подольск', region: 'Московская область', deliveryDays: '1 день', distanceKm: 40 },
  { name: 'Тверь', region: 'Тверская область', deliveryDays: '1–2 дня', distanceKm: 170 },
  { name: 'Владимир', region: 'Владимирская область', deliveryDays: '1–2 дня', distanceKm: 185 },
  { name: 'Калуга', region: 'Калужская область', deliveryDays: '1–2 дня', distanceKm: 180 },
  { name: 'Тула', region: 'Тульская область', deliveryDays: '1–2 дня', distanceKm: 185 },
  { name: 'Рязань', region: 'Рязанская область', deliveryDays: '1–2 дня', distanceKm: 195 },
  { name: 'Ярославль', region: 'Ярославская область', deliveryDays: '1–2 дня', distanceKm: 260 },
  { name: 'Иваново', region: 'Ивановская область', deliveryDays: '1–2 дня', distanceKm: 300 },
  { name: 'Смоленск', region: 'Смоленская область', deliveryDays: '1–2 дня', distanceKm: 390 },
  { name: 'Брянск', region: 'Брянская область', deliveryDays: '1–2 дня', distanceKm: 390 },
  { name: 'Нижний Новгород', region: 'Нижегородская область', deliveryDays: '1–2 дня', distanceKm: 420 },
  { name: 'Липецк', region: 'Липецкая область', deliveryDays: '1–2 дня', distanceKm: 440 },
  { name: 'Воронеж', region: 'Воронежская область', deliveryDays: '1–2 дня', distanceKm: 520 },
  { name: 'Курск', region: 'Курская область', deliveryDays: '1–2 дня', distanceKm: 530 },
  { name: 'Пенза', region: 'Пензенская область', deliveryDays: '2–3 дня', distanceKm: 640 },
  { name: 'Чебоксары', region: 'Чувашская Республика', deliveryDays: '2–3 дня', distanceKm: 650 },
  { name: 'Белгород', region: 'Белгородская область', deliveryDays: '1–2 дня', distanceKm: 660 },
  { name: 'Санкт-Петербург', region: 'г. Санкт-Петербург', deliveryDays: '1–2 дня', distanceKm: 700 },
  { name: 'Казань', region: 'Республика Татарстан', deliveryDays: '2–3 дня', distanceKm: 810 },
  { name: 'Саратов', region: 'Саратовская область', deliveryDays: '2–3 дня', distanceKm: 850 },
  { name: 'Ульяновск', region: 'Ульяновская область', deliveryDays: '2–3 дня', distanceKm: 870 },
  { name: 'Киров', region: 'Кировская область', deliveryDays: '2–3 дня', distanceKm: 950 },
  { name: 'Волгоград', region: 'Волгоградская область', deliveryDays: '2–3 дня', distanceKm: 970 },
  { name: 'Тольятти', region: 'Самарская область', deliveryDays: '2–3 дня', distanceKm: 990 },
  { name: 'Петрозаводск', region: 'Республика Карелия', deliveryDays: '2–3 дня', distanceKm: 1000 },
  { name: 'Самара', region: 'Самарская область', deliveryDays: '2–3 дня', distanceKm: 1050 },
  { name: 'Набережные Челны', region: 'Республика Татарстан', deliveryDays: '2–3 дня', distanceKm: 1050 },
  { name: 'Ростов-на-Дону', region: 'Ростовская область', deliveryDays: '2–3 дня', distanceKm: 1070 },
  { name: 'Ижевск', region: 'Удмуртская Республика', deliveryDays: '2–3 дня', distanceKm: 1200 },
  { name: 'Архангельск', region: 'Архангельская область', deliveryDays: '2–3 дня', distanceKm: 1230 },
  { name: 'Калининград', region: 'Калининградская область', deliveryDays: '2–4 дня', distanceKm: 1250 },
  { name: 'Краснодар', region: 'Краснодарский край', deliveryDays: '2–3 дня', distanceKm: 1340 },
  { name: 'Уфа', region: 'Республика Башкортостан', deliveryDays: '2–3 дня', distanceKm: 1350 },
  { name: 'Ставрополь', region: 'Ставропольский край', deliveryDays: '2–3 дня', distanceKm: 1400 },
  { name: 'Астрахань', region: 'Астраханская область', deliveryDays: '2–3 дня', distanceKm: 1400 },
  { name: 'Пермь', region: 'Пермский край', deliveryDays: '2–3 дня', distanceKm: 1430 },
  { name: 'Оренбург', region: 'Оренбургская область', deliveryDays: '2–3 дня', distanceKm: 1450 },
  { name: 'Сочи', region: 'Краснодарский край', deliveryDays: '2–3 дня', distanceKm: 1620 },
  { name: 'Магнитогорск', region: 'Челябинская область', deliveryDays: '2–3 дня', distanceKm: 1700 },
  { name: 'Симферополь', region: 'Республика Крым', deliveryDays: '3–4 дня', distanceKm: 1750 },
  { name: 'Севастополь', region: 'г. Севастополь', deliveryDays: '3–4 дня', distanceKm: 1800 },
  { name: 'Екатеринбург', region: 'Свердловская область', deliveryDays: '2–3 дня', distanceKm: 1780 },
  { name: 'Махачкала', region: 'Республика Дагестан', deliveryDays: '3–4 дня', distanceKm: 1800 },
  { name: 'Челябинск', region: 'Челябинская область', deliveryDays: '2–3 дня', distanceKm: 1910 },
  { name: 'Мурманск', region: 'Мурманская область', deliveryDays: '2–3 дня', distanceKm: 1930 },
  { name: 'Тюмень', region: 'Тюменская область', deliveryDays: '2–3 дня', distanceKm: 2140 },
  // Cities > 2500 km
  { name: 'Омск', region: 'Омская область', deliveryDays: '3–4 дня', distanceKm: 2700 },
  { name: 'Сургут', region: 'ХМАО — Югра', deliveryDays: '3–4 дня', distanceKm: 2900 },
  { name: 'Новосибирск', region: 'Новосибирская область', deliveryDays: '3–4 дня', distanceKm: 3350 },
  { name: 'Барнаул', region: 'Алтайский край', deliveryDays: '3–4 дня', distanceKm: 3600 },
  { name: 'Томск', region: 'Томская область', deliveryDays: '3–4 дня', distanceKm: 3600 },
  { name: 'Кемерово', region: 'Кемеровская область', deliveryDays: '3–4 дня', distanceKm: 3600 },
  { name: 'Новокузнецк', region: 'Кемеровская область', deliveryDays: '3–4 дня', distanceKm: 3750 },
  { name: 'Красноярск', region: 'Красноярский край', deliveryDays: '3–4 дня', distanceKm: 4150 },
  { name: 'Иркутск', region: 'Иркутская область', deliveryDays: '3–5 дней', distanceKm: 5200 },
  { name: 'Улан-Удэ', region: 'Республика Бурятия', deliveryDays: '4–5 дней', distanceKm: 5600 },
  { name: 'Хабаровск', region: 'Хабаровский край', deliveryDays: '4–6 дней', distanceKm: 8400 },
  { name: 'Владивосток', region: 'Приморский край', deliveryDays: '4–6 дней', distanceKm: 9100 },
];

interface DeliveryOption {
  id: string;
  name: string;
  description: string;
  time: string;
  priceNote: string;
  price: number;
}

const DELIVERY_OPTIONS: DeliveryOption[] = [
  {
    id: 'cdek',
    name: 'СДЭК Доставка',
    description: 'До пункта выдачи заказов (ПВЗ) или постамата',
    time: '2–4 дня',
    priceNote: 'от 0 ₽ (по тарифам ТК)',
    price: 0,
  },
  {
    id: 'yandex',
    name: 'Яндекс Доставка',
    description: 'В пункт выдачи Яндекс Маркет или курьером',
    time: '1–2 дня',
    priceNote: 'от 0 ₽ (по тарифам ТК)',
    price: 0,
  },
  {
    id: 'ozon',
    name: 'Ozon Доставка',
    description: 'В удобный пункт выдачи заказов Ozon рядом с домом',
    time: '2–3 дня',
    priceNote: 'от 0 ₽ (по тарифам ТК)',
    price: 0,
  },
  {
    id: 'fivepost',
    name: '5POST (Пятёрочка / Перекрёсток)',
    description: 'Выдача на кассе или в постамате у дома',
    time: '2–4 дня',
    priceNote: 'от 0 ₽ (по тарифам ТК)',
    price: 0,
  },
  {
    id: 'post',
    name: 'Почта России (1 класс)',
    description: 'Ускоренное авиа-отправление по РФ и СНГ',
    time: '3–6 дней',
    priceNote: 'от 0 ₽ (по тарифам ТК)',
    price: 0,
  },
];

export const CheckoutPage: React.FC = () => {
  const { cart, cartTotalPrice, createOrder, user, addSavedAddress } = useShop();
  const navigate = useNavigate();
  const location = useLocation();

  const [appliedPromo, setAppliedPromo] = useState<AppliedPromoState | null>(() => {
    const state = location.state as {
      appliedPromo?: AppliedPromoState | null;
      discountAmount?: number;
      promoCode?: string;
    } | null;
    if (state?.appliedPromo?.code) {
      saveAppliedPromo(state.appliedPromo);
      return state.appliedPromo;
    }
    const stored = readAppliedPromo();
    if (stored) return stored;
    if (state?.promoCode && state.discountAmount && state.discountAmount > 0) {
      const clean = state.promoCode.trim().toUpperCase();
      const restored: AppliedPromoState = {
        code: clean,
        type: 'fixed',
        value: state.discountAmount,
        discount: state.discountAmount,
        minOrderAmount: 0,
        description: null,
        isCertificate: clean.startsWith('MA-'),
      };
      saveAppliedPromo(restored);
      return restored;
    }
    return null;
  });
  const [promoInput, setPromoInput] = useState(() => appliedPromo?.code || '');
  const [promoError, setPromoError] = useState('');
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  const discountAmount = computePromoDiscount(appliedPromo, cartTotalPrice);
  const appliedPromoCode = appliedPromo?.code || '';

  useEffect(() => {
    if (appliedPromo && appliedPromo.minOrderAmount > 0 && cartTotalPrice < appliedPromo.minOrderAmount) {
      setPromoError(`Минимальная сумма для кода ${appliedPromo.code}: ${appliedPromo.minOrderAmount.toLocaleString('ru-RU')} ₽`);
      setAppliedPromo(null);
      clearAppliedPromo();
    }
  }, [cartTotalPrice, appliedPromo]);

  const handleApplyPromo = async () => {
    const cleanCode = promoInput.trim().toUpperCase();
    if (!cleanCode) {
      setPromoError('Введите промокод или ключ сертификата');
      return;
    }
    setPromoError('');
    setIsApplyingPromo(true);
    try {
      const res = await validatePromocodeApi(cleanCode, cartTotalPrice);
      if (res.valid && (res.promocode || typeof res.value === 'number')) {
        const type = res.type ?? res.promocode?.type ?? 'fixed';
        const value = res.value ?? res.promocode?.value ?? 0;
        const nextPromo: AppliedPromoState = {
          code: res.promocode?.code || cleanCode,
          type,
          value,
          discount: res.discountAmount ?? res.promocode?.discount ?? computePromoDiscount({ type, value }, cartTotalPrice),
          minOrderAmount: res.promocode?.minOrderAmount ?? 0,
          description: res.promocode?.description ?? null,
          isCertificate: Boolean(res.isCertificate ?? res.promocode?.isCertificate),
          label: res.label ?? res.promocode?.label,
        };
        setAppliedPromo(nextPromo);
        setPromoInput(nextPromo.code);
        saveAppliedPromo(nextPromo);
        setPromoError('');
      } else {
        setPromoError(res.error || 'Неверный промокод или ключ сертификата');
      }
    } catch {
      const localRes = await db.validatePromocode(cleanCode, cartTotalPrice);
      if (localRes.valid && localRes.promocode) {
        const nextPromo: AppliedPromoState = {
          code: localRes.promocode.code,
          type: localRes.promocode.type,
          value: localRes.promocode.value,
          discount: localRes.promocode.discount,
          minOrderAmount: localRes.promocode.minOrderAmount,
          description: localRes.promocode.description,
          isCertificate: Boolean(localRes.isCertificate ?? localRes.promocode.isCertificate),
          label: localRes.label ?? localRes.promocode.label,
        };
        setAppliedPromo(nextPromo);
        setPromoInput(nextPromo.code);
        saveAppliedPromo(nextPromo);
        setPromoError('');
      } else {
        setPromoError(localRes.error || 'Неверный промокод или ключ сертификата');
      }
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError('');
    clearAppliedPromo();
  };

  // Form states
  const [confirmationChannel, setConfirmationChannel] = useState<ConfirmationChannel>('telegram');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [telegram, setTelegram] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const selectedChannelMeta = CONFIRMATION_CHANNELS_MAP[confirmationChannel];
  const [city, setCity] = useState(() => {
    return safeGetItem('user_city') || user?.city || 'Москва';
  });
  const [cityDeliveryDays, setCityDeliveryDays] = useState(() => {
    const saved = safeGetItem('user_city') || user?.city || 'Москва';
    const found = RUSSIAN_CITIES.find(c => c.name.toLowerCase() === saved.toLowerCase());
    return found ? found.deliveryDays : '1–2 дня';
  });
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [address, setAddress] = useState(user?.defaultAddress || '');
  const [saveAddressToProfile, setSaveAddressToProfile] = useState(false);
  const [comment, setComment] = useState('');
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryOption>(DELIVERY_OPTIONS[0]);
  const [selectedPvz, setSelectedPvz] = useState<PvzPoint | null>(null);
  const [pvzDropdownOpen, setPvzDropdownOpen] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  // Бесплатная доставка от 25 000 ₽ и до 2 500 км от склада в Москве
  const matchedCity = RUSSIAN_CITIES.find(c => c.name.toLowerCase() === city.trim().toLowerCase());
  const cityDistanceKm = matchedCity?.distanceKm ?? 0;
  const isWithinDistance = cityDistanceKm <= 2500;
  const isFreeShipping = cartTotalPrice >= 25000 && isWithinDistance;

  // Loyalty bonus points (default: false - unchecked by default)
  const [bonusPoints, setBonusPoints] = useState<number>(() => {
    return user ? 500 : 0;
  });
  const [useBonusPoints, setUseBonusPoints] = useState<boolean>(false);

  useEffect(() => {
    if (user?.id) {
      const token = safeGetItem('maison_auth_token') || '';
      fetch(`/api/loyalty/card?userId=${encodeURIComponent(user.id)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
        .then(r => r.json())
        .then(data => {
          if (data && data.card && data.card.balance !== undefined) {
            setBonusPoints(Number(data.card.balance));
          } else if (data && data.points !== undefined) {
            setBonusPoints(Number(data.points));
          } else if (data && data.balance !== undefined) {
            setBonusPoints(Number(data.balance));
          } else {
            setBonusPoints(500);
          }
        })
        .catch(() => {
          setBonusPoints(500);
        });
    } else {
      setBonusPoints(0);
    }
  }, [user?.id]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const cityRef = useRef<HTMLDivElement>(null);
  const pvzInputRef = useRef<HTMLDivElement>(null);

  // Sync city selection dynamically from Header or storage events
  useEffect(() => {
    const syncCity = (e: any) => {
      const saved = e?.detail || safeGetItem('user_city');
      if (saved && saved !== city) {
        setCity(saved);
        const found = RUSSIAN_CITIES.find(c => c.name.toLowerCase() === saved.toLowerCase());
        if (found) setCityDeliveryDays(found.deliveryDays);
      }
    };
    window.addEventListener('storage', syncCity);
    window.addEventListener('city-change', syncCity);
    return () => {
      window.removeEventListener('storage', syncCity);
      window.removeEventListener('city-change', syncCity);
    };
  }, [city]);

  // Filter city autocomplete
  const filteredCities = RUSSIAN_CITIES.filter(c =>
    c.name.toLowerCase().includes(city.trim().toLowerCase()) ||
    c.region.toLowerCase().includes(city.trim().toLowerCase())
  ).slice(0, 6);

  // Instant zero-latency PVZ autocomplete across all networks
  const pvzSuggestions = React.useMemo(() => {
    const q = address.trim().toLowerCase();
    const cityNorm = city.trim().toLowerCase();

    // 1. Matches for current city
    let list = INITIAL_PVZ_DATABASE.filter(p =>
      p.city.toLowerCase() === cityNorm ||
      p.city.toLowerCase().includes(cityNorm) ||
      cityNorm.includes(p.city.toLowerCase())
    );

    if (list.length === 0) {
      list = INITIAL_PVZ_DATABASE;
    }

    if (q) {
      list = list.filter(p =>
        p.address.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.networkName.toLowerCase().includes(q) ||
        (p.metro && p.metro.toLowerCase().includes(q))
      );
    }

    return list.slice(0, 10);
  }, [city, address]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (cityRef.current && !cityRef.current.contains(event.target as Node)) {
        setCityDropdownOpen(false);
      }
      if (pvzInputRef.current && !pvzInputRef.current.contains(event.target as Node)) {
        setPvzDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectCity = (c: CityData) => {
    setCity(c.name);
    setCityDeliveryDays(c.deliveryDays);
    setCityDropdownOpen(false);
    safeSetItem('user_city', c.name);
    window.dispatchEvent(new CustomEvent('city-change', { detail: c.name }));
  };

  const handleSelectPvzPoint = (p: PvzPoint) => {
    setSelectedPvz(p);
    setCity(p.city);
    setAddress(`${p.networkName} — ${p.address} [${p.workTime}]`);
    setCityDeliveryDays(p.deliveryDays);
    setPvzDropdownOpen(false);

    // Auto-select corresponding delivery option
    const matchOpt = DELIVERY_OPTIONS.find(o =>
      o.id === p.network ||
      (p.network === 'boxberry' && o.id === 'cdek') ||
      (p.network === 'post' && o.id === 'post') ||
      (p.network === 'fivepost' && o.id === 'fivepost')
    );
    if (matchOpt) {
      setSelectedDelivery(matchOpt);
    }
  };

  const handleSelectSavedAddress = (saved: SavedAddress) => {
    setCity(saved.city);
    setAddress(saved.address);
    if (saved.type === 'cdek_pvz') {
      const opt = DELIVERY_OPTIONS.find(o => o.id === 'cdek');
      if (opt) setSelectedDelivery(opt);
    } else if (saved.type === 'yandex_pvz') {
      const opt = DELIVERY_OPTIONS.find(o => o.id === 'yandex');
      if (opt) setSelectedDelivery(opt);
    } else if (saved.type === 'ozon_pvz') {
      const opt = DELIVERY_OPTIONS.find(o => o.id === 'ozon');
      if (opt) setSelectedDelivery(opt);
    }
  };

  if (cart.length === 0) {
    navigate('/cart');
    return null;
  }

  const effectiveDeliveryPrice = 0;
  const maxBonusRedeemable = Math.min(bonusPoints, Math.floor((cartTotalPrice - discountAmount) * 0.3));
  const appliedBonusPoints = useBonusPoints ? maxBonusRedeemable : 0;
  const finalTotal = Math.max(0, cartTotalPrice - discountAmount - appliedBonusPoints);

  const handleSelectChannel = (channel: ConfirmationChannel) => {
    setConfirmationChannel(channel);
    setErrors(prev => {
      if (!prev.telegram && !prev.email) return prev;
      const next = { ...prev };
      if (channel !== 'telegram') delete next.telegram;
      if (channel !== 'email') delete next.email;
      return next;
    });
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = 'Укажите ваше имя и фамилию';
    if (!phone.trim() || phone.replace(/\D/g, '').length < 8) {
      errs.phone = 'Укажите действующий номер телефона';
    }
    if (confirmationChannel === 'telegram' && !telegram.trim()) {
      errs.telegram = 'Укажите ник в Telegram (@username или номер)';
    }
    if (confirmationChannel === 'email') {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        errs.email = 'Укажите корректный Email для подтверждения заказа';
      }
    }
    if (!city.trim()) errs.city = 'Укажите ваш город';
    if (!address.trim()) errs.address = 'Укажите адрес ПВЗ или улицу и дом';
    if (!agreeTerms) {
      errs.terms = 'Подтвердите согласие с Пользовательским соглашением и Офертой';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);

    const rawTelegram = telegram.trim();
    const cleanTelegram = rawTelegram
      ? rawTelegram.startsWith('@')
        ? rawTelegram
        : `@${rawTelegram}`
      : undefined;

    const orderItems = cart.map(item => ({
      name: item.name,
      brand: item.brand,
      volumeLabel: item.volumeLabel,
      price: item.price,
      quantity: item.quantity,
      image: item.image,
    }));

    if (user && saveAddressToProfile) {
      addSavedAddress({
        label: `${selectedDelivery.name} (${city})`,
        type:
          selectedDelivery.id === 'cdek'
            ? 'cdek_pvz'
            : selectedDelivery.id === 'yandex'
            ? 'yandex_pvz'
            : 'ozon_pvz',
        city,
        address,
        isDefault: false,
      });
    }

    const newOrder = createOrder({
      items: orderItems,
      totalAmount: finalTotal,
      discount: discountAmount + appliedBonusPoints,
      promoCode: appliedPromoCode || undefined,
      deliveryMethod: `${selectedDelivery.name}${isFreeShipping ? ' (Бесплатно от 25 000 ₽)' : ''}`,
      deliveryPrice: 0,
      paymentMethod: selectedChannelMeta.paymentMethodLabel,
      confirmationChannel,
      isPaid: false,
      recipient: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        ...(cleanTelegram ? { telegram: cleanTelegram } : {}),
        email: email.trim(),
        city: `${city.trim()} (${cityDeliveryDays})`,
        address: address.trim(),
        comment: comment.trim(),
      },
    });

    clearAppliedPromo();

    if (appliedBonusPoints > 0 && user?.id) {
      const token = safeGetItem('maison_auth_token') || '';
      fetch('/api/loyalty/use', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: user.id, amount: appliedBonusPoints, orderId: newOrder.id }),
      }).catch(err => console.warn('Bonus redemption error:', err));
    }

    fetch('/api/orders/notify-telegram', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newOrder),
    }).catch(err => console.warn('Telegram notification error:', err));

    const enrichedOrder = {
      ...newOrder,
      subtotal: cartTotalPrice,
      discount: discountAmount,
      bonusUsed: appliedBonusPoints,
    };

    const formattedOrderText = buildOrderConfirmationMessage(enrichedOrder, confirmationChannel);

    const copied = await copyTextToClipboard(formattedOrderText);

    const channelUrl = buildChannelDeepLink(
      confirmationChannel,
      formattedOrderText,
      newOrder.orderNumber
    );
    openChannelLink(confirmationChannel, channelUrl);

    navigate(`/order-success/${newOrder.orderNumber}`, {
      state: {
        order: enrichedOrder,
        orderId: newOrder.orderNumber,
        orderText: formattedOrderText,
        confirmationChannel,
        total: finalTotal,
        recipient: newOrder.recipient,
        copied,
      },
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-black transition-colors mb-3 font-light"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Вернуться в корзину</span>
          </Link>
          <h1 className="text-2xl sm:text-4xl font-light text-zinc-950 tracking-tight">
            Оформление заказа
          </h1>
        </div>

        <form onSubmit={handleOrderSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6 sm:space-y-8">
            <div className="p-5 sm:p-8 rounded-[28px] sm:rounded-[32px] bg-white border border-zinc-200/70 space-y-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                <h2 className="text-sm sm:text-base font-medium text-zinc-950 tracking-tight">
                  Способ подтверждения заказа
                </h2>
                <span className="text-xs text-zinc-400 font-light">
                  Выберите удобный канал связи
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Способ подтверждения заказа"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3"
              >
                {CONFIRMATION_CHANNELS.map((ch, idx) => {
                  const isSelected = confirmationChannel === ch.id;
                  const isLastOddMobile = idx === CONFIRMATION_CHANNELS.length - 1;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectChannel(ch.id)}
                      className={`group relative text-left p-3.5 sm:p-4 rounded-[20px] border cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-2 ${
                        isLastOddMobile ? 'col-span-2 sm:col-span-1' : ''
                      } ${
                        isSelected
                          ? 'bg-zinc-950 text-white border-zinc-950 shadow-sm'
                          : 'bg-white text-zinc-900 border-zinc-200/80 hover:border-zinc-400 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <ChannelIcon channel={ch.id} className="w-9 h-9" />

                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all duration-300 shrink-0 ${
                            isSelected
                              ? 'bg-white text-zinc-950 border-white scale-100 opacity-100'
                              : 'border-zinc-200 bg-transparent scale-90 opacity-60'
                          }`}
                        >
                          <AnimatePresence initial={false}>
                            {isSelected && (
                              <motion.span
                                key="check"
                                initial={{ scale: 0.4, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.4, opacity: 0 }}
                                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                className="flex items-center justify-center"
                              >
                                <Check className="w-3 h-3 stroke-[2.5]" />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                      </div>

                      <div className="mt-3 space-y-0.5 min-w-0">
                        <div
                          className={`text-sm font-medium tracking-tight ${
                            isSelected ? 'text-white' : 'text-zinc-950'
                          }`}
                        >
                          {ch.label}
                        </div>
                        <div
                          className={`text-xs leading-snug font-light ${
                            isSelected ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          {ch.shortHint}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-[20px] bg-[#F7F7F8] border border-zinc-200/70 p-4 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={confirmationChannel}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-start gap-3"
                  >
                    <ChannelIcon channel={confirmationChannel} className="w-8 h-8 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-medium text-zinc-950 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{selectedChannelMeta.label}</span>
                        <span className="text-zinc-400 font-light tabular-nums">
                          {selectedChannelMeta.contactDisplay}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 leading-relaxed font-light text-delicate">
                        {selectedChannelMeta.checkoutHint}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="p-5 sm:p-8 rounded-[28px] sm:rounded-[32px] bg-white border border-zinc-200/70 space-y-5 shadow-2xs">
              <h2 className="text-sm sm:text-base font-medium text-zinc-950 tracking-tight">
                Данные получателя
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="checkout-fullname"
                    className="block text-xs font-normal text-zinc-500 mb-1.5"
                  >
                    Имя и фамилия *
                  </label>
                  <input
                    id="checkout-fullname"
                    type="text"
                    placeholder="Иван Иванов"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    className={`w-full text-base sm:text-sm px-4 py-3 rounded-full border outline-none font-light transition-all ${
                      errors.fullName
                        ? 'border-rose-500 bg-rose-50/50'
                        : 'border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900'
                    }`}
                  />
                  {errors.fullName && (
                    <div className="text-xs text-rose-600 mt-1 pl-3">{errors.fullName}</div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs font-normal text-zinc-500 mb-1.5"
                  >
                    Номер телефона *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    placeholder="+7 (999) 000-00-00"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className={`w-full text-base sm:text-sm px-4 py-3 rounded-full border outline-none font-light tabular-nums transition-all ${
                      errors.phone
                        ? 'border-rose-500 bg-rose-50/50'
                        : 'border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900'
                    }`}
                  />
                  {errors.phone ? (
                    <div className="text-xs text-rose-600 mt-1 pl-3">{errors.phone}</div>
                  ) : (
                    (confirmationChannel === 'whatsapp' ||
                      confirmationChannel === 'max' ||
                      confirmationChannel === 'sms') && (
                      <div className="text-[11px] text-zinc-400 mt-1 pl-3 font-light">
                        Для связи в {selectedChannelMeta.label} и уведомлений доставки
                      </div>
                    )
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {confirmationChannel === 'telegram' && (
                    <motion.div
                      key="telegram-field"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <label
                        htmlFor="checkout-telegram"
                        className="block text-xs font-normal text-zinc-500 mb-1.5"
                      >
                        Telegram ник (@username) *
                      </label>
                      <input
                        id="checkout-telegram"
                        type="text"
                        placeholder="@ivanov или номер"
                        value={telegram}
                        onChange={e => setTelegram(e.target.value)}
                        className={`w-full text-base sm:text-sm px-4 py-3 rounded-full border outline-none font-light transition-all ${
                          errors.telegram
                            ? 'border-rose-500 bg-rose-50/50'
                            : 'border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900'
                        }`}
                      />
                      {errors.telegram && (
                        <div className="text-xs text-rose-600 mt-1 pl-3">{errors.telegram}</div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className={confirmationChannel !== 'telegram' ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs font-normal text-zinc-500 mb-1.5"
                  >
                    Электронная почта{confirmationChannel === 'email' ? ' *' : ''}
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    placeholder={
                      confirmationChannel === 'email'
                        ? 'ivan@example.com — для подтверждения и фото заказа'
                        : 'ivan@example.com (необязательно)'
                    }
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className={`w-full text-base sm:text-sm px-4 py-3 rounded-full border outline-none font-light transition-all ${
                      errors.email
                        ? 'border-rose-500 bg-rose-50/50'
                        : 'border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900'
                    }`}
                  />
                  {errors.email && (
                    <div className="text-xs text-rose-600 mt-1 pl-3">{errors.email}</div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-8 rounded-[28px] sm:rounded-[32px] bg-white border border-zinc-200/70 space-y-6 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-medium text-zinc-950 tracking-tight">
                  Доставка и пункт выдачи
                </h2>

                {isFreeShipping && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-normal">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Бесплатная доставка от 25 000 ₽
                  </span>
                )}
              </div>

            {/* Quick Saved Addresses if logged in */}
            {user && user.savedAddresses && user.savedAddresses.length > 0 && (
              <div className="p-4 bg-zinc-50 rounded-[20px] border border-zinc-200/60 space-y-2">
                <div className="text-[10px] font-normal text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-zinc-700" />
                  <span>Сохранённые адреса:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {user.savedAddresses.map(saved => (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(saved)}
                      className="px-3.5 py-1.5 rounded-full bg-white hover:border-black border border-zinc-200/80 text-left text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <MapPin className="w-3 h-3 text-zinc-700 shrink-0" />
                      <span className="font-medium text-zinc-900">{saved.label}:</span>
                      <span className="truncate max-w-[200px] text-zinc-500 font-light">{saved.address}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Dynamic City Search with Autocomplete */}
              <div ref={cityRef} className="relative">
                <label className="block text-[11px] font-normal uppercase tracking-[0.14em] text-zinc-400 mb-1.5">
                  Город доставки *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Введите город (напр. Москва)..."
                    value={city}
                    onFocus={() => setCityDropdownOpen(true)}
                    onChange={e => {
                      setCity(e.target.value);
                      setCityDropdownOpen(true);
                    }}
                    className={`w-full text-xs px-4 py-3 rounded-full border outline-none pr-9 font-light transition-all ${
                      errors.city ? 'border-rose-500 bg-rose-50/50' : 'border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900'
                    }`}
                  />
                  <MapPin className="w-4 h-4 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {errors.city && <div className="text-[11px] text-rose-600 mt-1 pl-3">{errors.city}</div>}

                {/* Autocomplete Dropdown */}
                {cityDropdownOpen && filteredCities.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-zinc-200/80 shadow-xl z-20 max-h-48 overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-200 rounded-2xl">
                    {filteredCities.map(c => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => handleSelectCity(c)}
                        className="w-full text-left px-4 py-2.5 hover:bg-zinc-50 flex items-center justify-between text-xs border-b border-zinc-100 last:border-b-0 cursor-pointer transition-colors"
                      >
                        <div>
                          <span className="font-normal text-zinc-950">{c.name}</span>
                          <span className="text-[10px] text-zinc-400 ml-1.5 font-light">{c.region}</span>
                        </div>
                        <span className="text-[10px] text-zinc-400 tabular-nums font-light">{c.deliveryDays}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-normal uppercase tracking-[0.14em] text-zinc-400 mb-1.5">
                  Срок доставки до вашего города:
                </label>
                <div className="text-xs px-4 py-3 bg-zinc-50 rounded-full border border-zinc-200/70 text-zinc-900 font-light tabular-nums flex items-center justify-between">
                  <span>{city}</span>
                  <span className="font-medium text-black">{cityDeliveryDays}</span>
                </div>
              </div>
            </div>

            {/* Delivery Methods Grid */}
            <div className="pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                <label className="block text-xs font-normal uppercase tracking-[0.14em] text-zinc-400">
                  Служба доставки
                </label>
                <span className="text-[11px] font-light text-zinc-500">
                  Склад в Москве · Доставка от 0 ₽
                </span>
              </div>
              <div className="space-y-2.5">
                {DELIVERY_OPTIONS.map(opt => {
                  const isSelected = selectedDelivery.id === opt.id;
                  return (
                    <label
                      key={opt.id}
                      onClick={() => setSelectedDelivery(opt)}
                      className={`flex items-start justify-between p-4 rounded-[20px] border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-black bg-zinc-50/80 shadow-2xs'
                          : 'border-zinc-200/80 hover:border-zinc-300 bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="deliveryOption"
                          checked={isSelected}
                          onChange={() => setSelectedDelivery(opt)}
                          className="mt-1 accent-black rounded-full"
                        />
                        <div>
                          <div className="text-xs font-normal text-zinc-950 flex items-center gap-2">
                            <span>{opt.name}</span>
                            <span className="text-[10px] text-zinc-400 font-light">({opt.time})</span>
                          </div>
                          <div className="text-[11px] text-zinc-500 mt-0.5 font-light text-delicate">{opt.description}</div>
                        </div>
                      </div>

                      <div className="text-xs font-medium tabular-nums text-zinc-950 shrink-0 ml-4">
                        {isFreeShipping ? (
                          <span className="text-emerald-700">Бесплатно</span>
                        ) : (
                          <span className="text-zinc-600 font-light">{opt.priceNote}</span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Address / PVZ Input */}
            <div ref={pvzInputRef} className="pt-2 relative space-y-2">
              <label className="block text-[11px] font-normal uppercase tracking-[0.14em] text-zinc-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-zinc-700" />
                <span>Адрес пункта выдачи (ПВЗ всех компаний) или адрес доставки *</span>
              </label>

              <div className="relative">
                <input
                  type="text"
                  placeholder={`Начните вводить улицу или ПВЗ в г. ${city}...`}
                  value={address}
                  onFocus={() => setPvzDropdownOpen(true)}
                  onChange={e => {
                    setAddress(e.target.value);
                    setPvzDropdownOpen(true);
                  }}
                  className={`w-full text-xs px-4 py-3 rounded-full border outline-none pr-9 font-light transition-all ${
                    errors.address ? 'border-rose-500 bg-rose-50/50' : 'border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900 shadow-2xs'
                  }`}
                />
                <MapPin className="w-4 h-4 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              {errors.address && <div className="text-[11px] text-rose-600 mt-1 pl-3">{errors.address}</div>}

              {/* Instant PVZ Suggestions Dropdown */}
              {pvzDropdownOpen && pvzSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-zinc-200/80 shadow-2xl z-30 max-h-72 overflow-y-auto divide-y divide-zinc-100 animate-in fade-in slide-in-from-top-1 duration-200 rounded-2xl">
                  <div className="px-4 py-2.5 bg-zinc-50 text-[10px] font-normal uppercase text-zinc-500 tracking-wider flex items-center justify-between sticky top-0 z-10 border-b border-zinc-200/70">
                    <span>Пункты выдачи в г. {city}</span>
                    <span className="text-zinc-400 tabular-nums">{pvzSuggestions.length} адресов</span>
                  </div>
                  {pvzSuggestions.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPvzPoint(p)}
                      className="w-full text-left px-4 py-2.5 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-800 font-medium">
                            {p.networkName}
                          </span>
                          <span className="text-xs font-medium text-zinc-900 group-hover:text-black">
                            {p.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 truncate font-light">
                          {p.address}
                        </div>
                      </div>
                      <span className="text-[10px] uppercase font-light text-black shrink-0 border border-zinc-200 group-hover:border-black rounded-full px-2.5 py-1 transition-colors self-center">
                        Выбрать
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selected PVZ Card Highlight */}
            {selectedPvz && (
              <div className="p-4 rounded-[20px] bg-zinc-950 text-white flex items-center justify-between gap-3 shadow-sm">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[9px] rounded-full bg-white/20 text-white font-medium">
                      {selectedPvz.networkName}
                    </span>
                    <span className="text-xs font-medium truncate">{selectedPvz.name}</span>
                  </div>
                  <div className="text-[11px] text-zinc-300 mt-0.5 truncate font-light">{selectedPvz.address}</div>
                </div>
                <div className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[10px] uppercase font-medium shrink-0 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  Выбрано
                </div>
              </div>
            )}

            {/* Comment */}
            <div>
              <label className="block text-[11px] font-normal uppercase tracking-[0.14em] text-zinc-400 mb-1.5">
                Комментарий к заказу (пожелания к упаковке, блоттерам)
              </label>
              <textarea
                rows={2}
                placeholder="Положите, пожалуйста, блоттер или пробник свежего аромата..."
                value={comment}
                onChange={e => setComment(e.target.value)}
                className="w-full text-xs px-4 py-3 rounded-2xl border border-zinc-200/80 focus:border-black bg-zinc-50/60 focus:bg-white text-zinc-900 outline-none font-light transition-all"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary & Checkout Button */}
        <div className="space-y-6">
          <div className="p-6 sm:p-8 rounded-[28px] sm:rounded-[32px] bg-[#F7F7F8] border border-zinc-200/70 space-y-6 shadow-2xs">
            <h2 className="text-sm font-normal uppercase tracking-[0.16em] text-zinc-950">
              Состав заказа
            </h2>

            {/* Items list preview */}
            <div className="divide-y divide-zinc-200/60 max-h-60 overflow-y-auto pr-1 no-scrollbar">
              {cart.map(item => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={item.image}
                      alt=""
                      className="w-10 h-10 object-contain bg-white border border-zinc-200/70 rounded-full shrink-0 p-1"
                    />
                    <div className="truncate">
                      <div className="font-semibold text-zinc-950 truncate text-[11px] uppercase tracking-wider">
                        {item.brand}
                      </div>
                      <div className="text-zinc-600 text-xs truncate font-light text-delicate">{item.name}</div>
                      <div className="text-[10px] text-zinc-400 tabular-nums font-light">
                        {item.volumeLabel} × {item.quantity}
                      </div>
                    </div>
                  </div>
                  <div className="font-medium tabular-nums text-zinc-950 shrink-0">
                    {(item.price * item.quantity).toLocaleString('ru-RU')} ₽
                  </div>
                </div>
              ))}
            </div>

            {/* Promo Code or Gift Certificate */}
            <div className="p-4 rounded-[20px] bg-white border border-zinc-200/80 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-zinc-900 shrink-0" />
                  <span className="text-xs font-medium text-zinc-900">Промокод или ключ сертификата</span>
                </div>
                {appliedPromo && (
                  <button
                    type="button"
                    onClick={handleRemovePromo}
                    className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Снять</span>
                  </button>
                )}
              </div>

              {appliedPromo ? (
                <div className="text-xs text-emerald-700 flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    {appliedPromo.isCertificate ? (
                      <>
                        Сертификат <b>{appliedPromo.code}</b> применён: −{discountAmount.toLocaleString('ru-RU')} ₽
                      </>
                    ) : (
                      <>
                        Промокод <b>{appliedPromo.code}</b> применён: −{discountAmount.toLocaleString('ru-RU')} ₽
                      </>
                    )}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    placeholder="MA-XXXX-XXXX"
                    value={promoInput}
                    onChange={e => setPromoInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleApplyPromo();
                      }
                    }}
                    className="w-full uppercase bg-zinc-50 border border-zinc-200 rounded-full px-4 py-2.5 text-base sm:text-sm font-mono tracking-wider text-zinc-900 outline-none focus:border-black focus:bg-white transition-colors placeholder:text-zinc-400"
                  />
                  <button
                    type="button"
                    disabled={isApplyingPromo}
                    onClick={() => void handleApplyPromo()}
                    className="pill-btn-black w-full py-2.5 px-4 text-xs text-center flex items-center justify-center cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                  >
                    {isApplyingPromo ? '...' : 'Применить'}
                  </button>
                </div>
              )}

              {promoError && <div className="text-xs text-rose-600">{promoError}</div>}
            </div>

            {/* Loyalty bonus redemption */}
            {user ? (
              <div className="p-4 rounded-[20px] bg-white border border-zinc-200/80 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Coins className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-medium text-zinc-900">Баллы лояльности</span>
                  </div>
                  <span className="text-xs tabular-nums text-zinc-950 font-medium">{bonusPoints} баллов</span>
                </div>
                {bonusPoints > 0 ? (
                  <label className="flex items-start gap-2.5 pt-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useBonusPoints}
                      onChange={e => setUseBonusPoints(e.target.checked)}
                      className="mt-0.5 accent-black rounded-full w-4 h-4 shrink-0"
                    />
                    <div className="text-[11px] leading-snug">
                      <span className="text-zinc-800 font-light block">Списать баллы на этот заказ</span>
                      <span className="text-zinc-400 text-[10px] font-light">
                        Доступно: <strong className="text-zinc-900 tabular-nums">{maxBonusRedeemable} ₽</strong>
                      </span>
                    </div>
                  </label>
                ) : (
                  <p className="text-[10px] text-zinc-400 font-light">
                    Баллы начисляются за каждый выполненный заказ (до 10%).
                  </p>
                )}
              </div>
            ) : null}

            {/* Price Calculations */}
            <div className="space-y-2 pt-4 border-t border-zinc-200/70 text-xs">
              <div className="flex justify-between text-zinc-500 font-light">
                <span>Товары ({cart.reduce((a, b) => a + b.quantity, 0)} шт.)</span>
                <span className="tabular-nums text-zinc-950 font-medium">{cartTotalPrice.toLocaleString('ru-RU')} ₽</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-zinc-900 font-medium">
                  <span>
                    {appliedPromo?.isCertificate
                      ? `Сертификат (${appliedPromo.code})`
                      : appliedPromoCode
                      ? `Скидка (${appliedPromoCode})`
                      : 'Скидка'}
                  </span>
                  <span className="tabular-nums text-emerald-700">−{discountAmount.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}

              {appliedBonusPoints > 0 && (
                <div className="flex justify-between text-zinc-900 font-medium">
                  <span className="flex items-center gap-1 text-amber-700">
                    <Coins className="w-3.5 h-3.5" />
                    Оплата бонусами
                  </span>
                  <span className="tabular-nums text-amber-700">−{appliedBonusPoints.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}

              <div className="flex justify-between items-center text-zinc-500 font-light">
                <span>Доставка ({selectedDelivery.name})</span>
                <span className="tabular-nums text-zinc-950 font-medium">
                  {isFreeShipping ? 'Бесплатно' : 'от 0 ₽'}
                </span>
              </div>

              <div className="pt-4 border-t border-zinc-200/70 flex justify-between items-baseline text-base font-normal text-zinc-950">
                <span className="text-sm uppercase tracking-wider text-zinc-500 font-light">К оплате</span>
                <span className="tabular-nums text-xl font-medium">{finalTotal.toLocaleString('ru-RU')} ₽</span>
              </div>
            </div>

            {/* Legal Consent Checkbox */}
            <div className="space-y-1 pt-1">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-500 select-none font-light">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={e => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 accent-black rounded-full w-4 h-4 shrink-0"
                />
                <span className="leading-tight text-[11px]">
                  Я принимаю условия{' '}
                  <Link to="/offer" target="_blank" className="text-zinc-900 underline hover:text-black">
                    Оферты
                  </Link>{' '}
                  и даю согласие на{' '}
                  <Link to="/privacy" target="_blank" className="text-zinc-900 underline hover:text-black">
                    обработку данных
                  </Link>
                  .
                </span>
              </label>
              {errors.terms && <div className="text-[11px] text-rose-600 pl-6">{errors.terms}</div>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !agreeTerms}
              className="pill-btn-black py-4 px-6 rounded-full text-xs font-medium w-full text-center flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-40"
            >
              <ChannelIcon channel={confirmationChannel} className="w-[18px] h-[18px]" />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isSubmitting ? 'submitting' : confirmationChannel}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {isSubmitting ? 'Формирование заказа...' : selectedChannelMeta.checkoutCtaLabel}
                </motion.span>
              </AnimatePresence>
            </button>

            <div className="text-xs text-zinc-500 text-center leading-relaxed font-light text-delicate">
              Текст заказа скопируется и откроется {selectedChannelMeta.label} ({selectedChannelMeta.contactDisplay}).
            </div>

            <div className="p-4 rounded-[20px] bg-white border border-zinc-200/70 text-xs text-zinc-600 space-y-2.5 shadow-2xs">
              <div className="flex items-center gap-2 text-zinc-900 font-normal text-xs">
                <ShieldCheck className="w-4 h-4 stroke-[1.5] shrink-0" />
                <span>100% оригинал с батч-кодом</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-900 font-normal text-xs">
                <Camera className="w-4 h-4 stroke-[1.5] shrink-0" />
                <span>Фотоотчёт флакона перед отправкой</span>
              </div>
              <div className="flex items-center gap-2 text-zinc-900 font-normal text-xs">
                <CheckCircle2 className="w-4 h-4 stroke-[1.5] shrink-0" />
                <span>Оплата после подтверждения наличия</span>
              </div>
            </div>
          </div>
        </div>
      </form>
      </div>
    </MotionConfig>
  );
};
