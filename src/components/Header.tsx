import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { fetchProducts, listItemToPerfume } from '../api/catalog';
import { POPULAR_BRANDS, UNIQUE_PURE_BRANDS, isPureBrand } from '../data/brandsData';
import type { Perfume } from '../types';
import {
  Search,
  ShoppingBag,
  Heart,
  User as UserIcon,
  Menu,
  X,
  Package,
  Gift,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Camera,
  Truck,
  Star,
  ArrowRight,
  Check,
  CreditCard,
  HelpCircle,
  History,
  Clock,
} from 'lucide-react';

export const Header: React.FC = () => {
  const { cartTotalCount, cartTotalPrice, wishlist, user } = useShop();
  const navigate = useNavigate();
  const location = useLocation();

  const headerRef = useRef<HTMLElement>(null);
  const [headerBottom, setHeaderBottom] = useState<number>(132);

  // Navigation drawer state ('catalog' | 'brands' | null)
  const [navDrawerTab, setNavDrawerTab] = useState<'catalog' | 'brands' | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<string>('perfume');
  const [brandSearchQuery, setBrandSearchQuery] = useState('');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');

  const toggleNavDrawer = (tab: 'catalog' | 'brands' | null) => {
    const next = tab === null ? null : navDrawerTab === tab ? null : tab;
    if (next !== null) {
      setMoreMenuOpen(false);
      setSearchOpen(false);
    }
    setNavDrawerTab(next);
  };

  // "Клиентам" dropdown menu state
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Search autocomplete & history state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [searchResults, setSearchResults] = useState<Perfume[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);

  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('maison_search_history');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const addToHistory = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchHistory(prev => {
      const next = [trimmed, ...prev.filter(item => item.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem('maison_search_history', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearHistory = () => {
    setSearchHistory([]);
    try {
      localStorage.removeItem('maison_search_history');
    } catch {}
  };

  const removeFromHistory = (queryToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchHistory(prev => {
      const next = prev.filter(item => item !== queryToRemove);
      try {
        localStorage.setItem('maison_search_history', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Check if current search query matches any brand (e.g. "lacoste" -> Lacoste brand card)
  const matchedBrand = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    if (!q || q.length < 2) return null;
    return (
      POPULAR_BRANDS.find(b => b.name.toLowerCase().includes(q) || b.searchQuery.toLowerCase().includes(q)) ||
      UNIQUE_PURE_BRANDS.find(b => b.name.toLowerCase().includes(q) || b.searchQuery.toLowerCase().includes(q)) ||
      null
    );
  }, [searchValue]);

  useLayoutEffect(() => {
    const updateHeaderBottom = () => {
      if (!headerRef.current) return;
      const rect = headerRef.current.getBoundingClientRect();
      setHeaderBottom(Math.max(0, Math.round(rect.bottom * 2) / 2));
    };

    updateHeaderBottom();

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeaderBottom) : null;
    if (observer && headerRef.current) {
      observer.observe(headerRef.current);
    }

    window.addEventListener('resize', updateHeaderBottom, { passive: true });
    if (navDrawerTab) {
      window.addEventListener('scroll', updateHeaderBottom, { passive: true });
    }

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateHeaderBottom);
      window.removeEventListener('scroll', updateHeaderBottom);
    };
  }, [navDrawerTab]);

  // Close menus on route change or Escape
  useEffect(() => {
    setNavDrawerTab(null);
    setSearchOpen(false);
    setMoreMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNavDrawerTab(null);
        setSearchOpen(false);
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside to close search, city, and client dropdowns
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Autocomplete fetch
  useEffect(() => {
    const q = searchValue.trim();
    if (!q || q.length < 2) {
      setSearchResults([]);
      return;
    }
    const t = window.setTimeout(() => {
      fetchProducts({ q, limit: 5, sort: 'popular' })
        .then(r => setSearchResults(r.items.map(listItemToPerfume)))
        .catch(() => setSearchResults([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchValue]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (searchValue.trim()) {
      addToHistory(searchValue.trim());
      setSearchOpen(false);
      navigate(`/catalog?q=${encodeURIComponent(searchValue.trim())}`);
    }
  };

  // Filter pure brands by search query and letter
  const filteredBrands = useMemo(() => {
    const q = brandSearchQuery.trim().toLowerCase();
    return UNIQUE_PURE_BRANDS.filter(b => {
      if (!isPureBrand(b.name)) return false;
      if (q) {
        const bName = b.name.toLowerCase();
        const bQuery = b.searchQuery.toLowerCase();
        const isLvSearch = q.includes('vitton') || q.includes('vuitton') || q.includes('виттон') || q.includes('витон') || q.includes('луи');
        const isLvBrand = bName.includes('vuitton') || bName.includes('vitton');
        const matches = bName.includes(q) || bQuery.includes(q) || (isLvSearch && isLvBrand);
        if (!matches) return false;
      }
      if (selectedLetter !== 'ALL') {
        const first = b.name[0]?.toUpperCase();
        if (selectedLetter === '#') {
          if (/[A-ZА-Я]/.test(first)) return false;
        } else if (first !== selectedLetter) {
          return false;
        }
      }
      return true;
    });
  }, [brandSearchQuery, selectedLetter]);

  // Available alphabet letters
  const alphabet = useMemo(() => {
    return [
      'ALL',
      'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
      'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
      '#'
    ];
  }, []);

  const handleBrandClick = (searchQuery: string) => {
    setNavDrawerTab(null);
    navigate(`/catalog?brands=${encodeURIComponent(searchQuery)}`);
  };

  return (
    <>
      <header
        ref={headerRef}
        className={`sticky top-0 z-[45] border-b border-zinc-200/70 shadow-2xs transition-colors ${
          navDrawerTab ? 'bg-white' : 'bg-white/95 backdrop-blur-md'
        }`}
      >
        {/* Row 1: Logo & Nav Actions */}
        <div className="max-w-7xl mx-auto px-3 min-[380px]:px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between gap-2 min-[380px]:gap-4 relative">
          {/* Left section: Hamburger (Mobile) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-[36px] min-[380px]:min-w-[40px] sm:min-w-[170px]">
            <button
              type="button"
              onClick={() => toggleNavDrawer(navDrawerTab ? null : 'catalog')}
              className="md:hidden p-2 rounded-full text-zinc-800 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer"
              aria-label="Меню навигации"
              aria-expanded={Boolean(navDrawerTab)}
            >
              {navDrawerTab ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Center section: Logo Centered prominently */}
          <div className="flex-1 min-w-0 flex justify-center items-center">
            <Link
              to="/"
              onClick={() => setNavDrawerTab(null)}
              className="flex items-center justify-center select-none group py-1 shrink-0"
              aria-label="Maison Arôme — На главную"
            >
              <img
                src="/assets/branding/логотип_2.png"
                alt="Maison Arôme"
                className="h-7 min-[380px]:h-8 sm:h-10 md:h-11 w-auto max-w-none object-contain transition-opacity duration-200"
              />
            </Link>
          </div>

          {/* Right section: Clean Rounded Pill Actions: Search, Wishlist, Account, Cart */}
          <div className="flex items-center gap-0.5 min-[380px]:gap-1.5 sm:gap-2 shrink-0 min-w-0 min-[380px]:min-w-[120px] sm:min-w-[170px] justify-end">
            {/* 1. Search Icon Button */}
            <button
              type="button"
              onClick={() => {
                setNavDrawerTab(null);
                setMoreMenuOpen(false);
                setSearchOpen(true);
              }}
              className="p-2 min-[380px]:p-2.5 rounded-full text-zinc-700 hover:text-black hover:bg-zinc-100 transition-colors cursor-pointer"
              aria-label="Поиск по ароматам"
              title="Поиск"
            >
              <Search className="w-4 h-4 stroke-[1.8]" />
            </button>

            {/* 2. Wishlist Button */}
            <Link
              to="/wishlist"
              onClick={() => setNavDrawerTab(null)}
              className="p-2 min-[380px]:p-2.5 rounded-full text-zinc-700 hover:text-black hover:bg-zinc-100 transition-colors relative"
              aria-label="Избранное"
              title="Избранное"
            >
              <Heart className="w-4 h-4 stroke-[1.8]" />
              {wishlist.length > 0 && (
                <span className="absolute top-0 right-0 min-w-[17px] h-[17px] px-1 bg-black text-[9px] text-white font-medium flex items-center justify-center rounded-full shadow-2xs">
                  {wishlist.length}
                </span>
              )}
            </Link>

            {/* 3. Account / Profile Button */}
            <Link
              to="/account"
              onClick={() => setNavDrawerTab(null)}
              className="p-2 min-[380px]:p-2.5 rounded-full text-zinc-700 hover:text-black hover:bg-zinc-100 transition-colors flex items-center gap-1.5"
              aria-label="Личный кабинет"
              title="Профиль"
            >
              <UserIcon className="w-4 h-4 stroke-[1.8]" />
              {user && (
                <span className="hidden xl:inline text-xs font-light text-zinc-800 max-w-[80px] truncate">
                  {user.fullName.split(' ')[0]}
                </span>
              )}
            </Link>

            {/* 4. Cart Button - Rounded Pill Accent Button (The Act style) */}
            <Link
              to="/cart"
              onClick={() => setNavDrawerTab(null)}
              className="pill-btn-black py-2 px-3 min-[380px]:px-4 sm:px-5 rounded-full text-xs font-medium flex items-center gap-2 cursor-pointer shadow-xs ml-0.5 min-[380px]:ml-1"
              aria-label="Корзина"
              title="Корзина"
            >
              <div className="relative">
                <ShoppingBag className="w-3.5 h-3.5" />
                {cartTotalCount > 0 && (
                  <span className="absolute -top-2.5 -right-2.5 min-w-[16px] h-[16px] px-0.5 bg-white text-black text-[9px] font-bold flex items-center justify-center rounded-full">
                    {cartTotalCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline text-xs font-medium tracking-wider">
                {cartTotalPrice > 0 ? `${cartTotalPrice.toLocaleString('ru-RU')} ₽` : 'Корзина'}
              </span>
            </Link>
          </div>
        </div>

        {/* Row 2: Clean Golden Apple Style Navigation Bar - Centered & Compact, NO horizontal scrolling */}
        <div className="hidden md:block border-t border-zinc-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <nav className="flex items-center justify-center gap-7 lg:gap-10 py-2.5 text-sm lg:text-[15px] tracking-wide select-none">
              {/* 1. КАТАЛОГ */}
              <button
                type="button"
                onClick={() => toggleNavDrawer('catalog')}
                aria-expanded={navDrawerTab === 'catalog'}
                className={`transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 lowercase py-1 ${
                  navDrawerTab === 'catalog' ? 'text-black font-bold' : 'text-zinc-800 hover:text-black font-medium'
                }`}
              >
                <span>каталог</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${navDrawerTab === 'catalog' ? 'rotate-180' : ''}`} />
              </button>

              {/* 2. БРЕНДЫ */}
              <button
                type="button"
                onClick={() => toggleNavDrawer('brands')}
                aria-expanded={navDrawerTab === 'brands'}
                className={`transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 lowercase py-1 ${
                  navDrawerTab === 'brands' ? 'text-black font-bold' : 'text-zinc-800 hover:text-black font-medium'
                }`}
              >
                <span>бренды</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${navDrawerTab === 'brands' ? 'rotate-180' : ''}`} />
              </button>

              {/* 3. АКЦИИ */}
              <Link
                to="/catalog?filter=sale"
                onClick={() => setNavDrawerTab(null)}
                className="text-zinc-800 hover:text-black transition-colors whitespace-nowrap lowercase font-medium py-1"
              >
                акции
              </Link>

              {/* 5. РАСПИВЫ */}
              <Link
                to="/catalog?category=decants"
                onClick={() => setNavDrawerTab(null)}
                className="text-zinc-800 hover:text-black transition-colors whitespace-nowrap lowercase font-medium py-1"
              >
                распивы
              </Link>

              {/* 6. ГРУППА: КЛИЕНТАМ (Сертификаты, карта лояльности, почему дешевле, отзывы, галерея, доставка) */}
              <div ref={moreMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNavDrawerTab(null);
                    setMoreMenuOpen(prev => !prev);
                  }}
                  onMouseEnter={() => {
                    setNavDrawerTab(null);
                    setMoreMenuOpen(true);
                  }}
                  aria-expanded={moreMenuOpen}
                  className={`transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 lowercase font-medium py-1 ${
                    moreMenuOpen ? 'text-black font-bold' : 'text-zinc-800 hover:text-black'
                  }`}
                >
                  <span>клиентам</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${moreMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {/* Dropdown Popover */}
                {moreMenuOpen && (
                  <div
                    onMouseLeave={() => setMoreMenuOpen(false)}
                    className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-72 bg-white border border-zinc-200 shadow-2xl py-2 z-50 anim-popover"
                  >
                    <div className="px-4 py-2 border-b border-zinc-100 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Сервисы и привилегии
                    </div>

                    <Link
                      to="/certificates"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <Gift className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Подарочные сертификаты</div>
                        <div className="text-[11px] text-zinc-500">Электронные от 3 000 ₽</div>
                      </div>
                    </Link>

                    <Link
                      to="/loyalty"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <CreditCard className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Бонусная карта</div>
                        <div className="text-[11px] text-zinc-500">Кэшбэк до 10% за заказы</div>
                      </div>
                    </Link>

                    <Link
                      to="/why-cheaper"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Почему дешевле?</div>
                        <div className="text-[11px] text-zinc-500">Прямой импорт без наценок</div>
                      </div>
                    </Link>

                    <div className="my-1 border-t border-zinc-100"></div>

                    <Link
                      to="/reviews"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <Star className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Отзывы покупателей</div>
                        <div className="text-[11px] text-zinc-500 inline-flex items-center gap-1">
                          Рейтинг 5.0
                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400 inline" />
                          от клиентов
                        </div>
                      </div>
                    </Link>

                    <Link
                      to="/gallery"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <Camera className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Галерея заказов</div>
                        <div className="text-[11px] text-zinc-500">Фото готовых посылок</div>
                      </div>
                    </Link>

                    <Link
                      to="/delivery"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <Truck className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Доставка и оплата</div>
                        <div className="text-[11px] text-zinc-500">СДЭК и Яндекс по всей РФ</div>
                      </div>
                    </Link>

                    <Link
                      to="/faq"
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-xs hover:bg-zinc-50 transition-colors text-zinc-800 hover:text-black group"
                    >
                      <div className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                        <HelpCircle className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="font-semibold text-zinc-950">Ответы на вопросы (FAQ)</div>
                        <div className="text-[11px] text-zinc-500">Оригиналы, доставка, гарантии</div>
                      </div>
                    </Link>
                  </div>
                )}
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* GOLDEN APPLE (ЗЯ) SEARCH OVERLAY (DESKTOP & MOBILE WITH FULL AUTOCOMPLETE) */}
      {/* ========================================================================= */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs anim-backdrop flex flex-col justify-start">
          <div
            ref={searchRef}
            className="bg-white border-b border-black shadow-2xl w-full max-h-[85vh] flex flex-col overflow-hidden anim-dropdown-menu"
          >
            {/* Search Input Bar */}
            <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-4 pb-3 flex items-center gap-3">
              <form onSubmit={handleSearchSubmit} className="relative flex-1">
                <Search className="w-5 h-5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Поиск по аромату, бренду или нотам..."
                  value={searchValue}
                  onChange={e => setSearchValue(e.target.value)}
                  className="w-full pl-11 pr-10 py-3 bg-zinc-100 border border-zinc-300 focus:border-black text-sm text-zinc-950 outline-none rounded-full"
                />
                {searchValue && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchValue('');
                      setSearchResults([]);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-black cursor-pointer"
                    title="Очистить"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="px-5 py-2.5 bg-black hover:bg-zinc-800 text-white text-xs font-medium uppercase tracking-wider rounded-full transition-all cursor-pointer shrink-0 active:scale-95"
              >
                Закрыть
              </button>
            </div>

            {/* Results, Brand Suggestion or Search History & Popular Queries */}
            <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 pb-6 overflow-y-auto">
              {searchValue.trim() ? (
                <div className="pt-2">
                  {/* Brand Suggestion Card if matched */}
                  {matchedBrand && (
                    <div className="mb-3 p-4 rounded-2xl bg-zinc-50 border border-zinc-200/90 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-black text-white flex items-center justify-center text-xs font-semibold uppercase tracking-wider shrink-0 shadow-2xs">
                          {matchedBrand.name.slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider">
                            Парфюмерный дом
                          </div>
                          <div className="text-sm font-semibold text-zinc-950 truncate">
                            {matchedBrand.name}
                          </div>
                          <div className="text-xs text-zinc-500 font-light truncate">
                            Смотреть всю коллекцию бренда
                          </div>
                        </div>
                      </div>

                      <Link
                        to={`/catalog?brands=${encodeURIComponent(matchedBrand.name)}`}
                        onClick={() => {
                          addToHistory(matchedBrand.name);
                          setSearchOpen(false);
                        }}
                        className="px-4 py-2 rounded-full bg-black hover:bg-zinc-800 text-white text-xs font-medium uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-all cursor-pointer shadow-xs active:scale-95"
                      >
                        <span>Каталог {matchedBrand.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}

                  {searchResults.length > 0 ? (
                    <div className="divide-y divide-zinc-100">
                      <div className="py-2 text-[10px] uppercase font-bold text-zinc-400 tracking-wider flex justify-between">
                        <span>Найдено ароматов ({searchResults.length})</span>
                        <button
                          type="button"
                          onClick={() => handleSearchSubmit()}
                          className="text-black hover:underline cursor-pointer font-bold"
                        >
                          Смотреть все в каталоге →
                        </button>
                      </div>
                      {searchResults.map(perf => (
                        <Link
                          key={perf.id}
                          to={`/product/${perf.slug}`}
                          onClick={() => {
                            addToHistory(perf.name);
                            setSearchOpen(false);
                          }}
                          className="py-3 px-3 rounded-2xl flex items-center gap-3 hover:bg-zinc-50 transition-colors group"
                        >
                          <img
                            src={perf.images[0] || '/assets/placeholder-product.svg'}
                            alt=""
                            className="w-12 h-12 object-contain bg-zinc-50 border border-zinc-100 rounded-xl shrink-0 p-1"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider truncate">
                              {perf.brand}
                            </div>
                            <div className="text-sm font-semibold text-zinc-950 truncate group-hover:text-black">
                              {perf.name}
                            </div>
                            <div className="text-xs text-zinc-600 mt-0.5">
                              {perf.volumes?.[0]?.label} · от {(perf.minPrice || 0).toLocaleString('ru-RU')} ₽
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-zinc-400 group-hover:text-black shrink-0" />
                        </Link>
                      ))}
                      <div className="pt-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleSearchSubmit()}
                          className="w-full py-3 bg-zinc-100 hover:bg-zinc-200 text-xs font-medium uppercase tracking-wider text-black rounded-full transition-colors cursor-pointer"
                        >
                          Показать все результаты для «{searchValue}»
                        </button>
                      </div>
                    </div>
                  ) : !matchedBrand ? (
                    <div className="py-12 text-center text-sm text-zinc-500">
                      По запросу «{searchValue}» ничего не найдено.
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="pt-2 space-y-5">
                  {/* Search History */}
                  {searchHistory.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Недавние поиски</span>
                        </div>
                        <button
                          type="button"
                          onClick={clearHistory}
                          className="text-[11px] text-zinc-400 hover:text-black transition-colors font-light cursor-pointer"
                        >
                          Очистить
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {searchHistory.map(item => (
                          <div
                            key={item}
                            onClick={() => {
                              setSearchValue(item);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-zinc-200 hover:border-black bg-zinc-50 hover:bg-zinc-100 text-xs text-zinc-800 transition-all cursor-pointer group"
                          >
                            <span>{item}</span>
                            <button
                              type="button"
                              onClick={(e) => removeFromHistory(item, e)}
                              className="text-zinc-400 hover:text-black p-0.5 cursor-pointer"
                              title="Удалить"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Popular Queries */}
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                      Популярные запросы
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        'Baccarat Rouge 540',
                        'Creed Aventus',
                        'Tom Ford Tobacco Vanille',
                        'Ganymede',
                        'Lattafa Khamrah',
                        'Delina',
                        'Fleur Narcotique',
                        'Lost Cherry',
                        'Angels Share',
                        'Le Labo Santal 33'
                      ].map(chip => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setSearchValue(chip);
                          }}
                          className="px-4 py-2 rounded-full border border-zinc-200 hover:border-black bg-white hover:bg-zinc-50 text-xs text-zinc-900 font-light transition-all cursor-pointer active:scale-95"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* FULL GOLDEN APPLE (ЗЯ) NAVIGATION MEGA-MENU DRAWER (Screenshot 2 style)   */}
      {/* ========================================================================= */}
      {navDrawerTab && (
        <div
          onClick={() => setNavDrawerTab(null)}
          style={{ top: `${headerBottom}px` }}
          className="fixed inset-x-0 bottom-0 z-[44] bg-black/50 backdrop-blur-xs flex flex-col justify-start anim-backdrop"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={navDrawerTab === 'catalog' ? 'Меню каталога' : 'Меню брендов'}
            className="w-full bg-white border-b border-zinc-200 shadow-2xl max-h-full lg:max-h-[min(85vh,100%)] flex flex-col overflow-hidden anim-dropdown-menu"
            onClick={e => e.stopPropagation()}
          >
            {/* Top Navigation Tabs Header (каталог | бренды | акции) */}
            <div className="shrink-0 border-b border-zinc-200 bg-white">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between">
                <div className="flex items-center gap-6 sm:gap-10">
                  <button
                    type="button"
                    onClick={() => setNavDrawerTab('catalog')}
                    className={`py-3.5 sm:py-4 text-base sm:text-lg tracking-tight lowercase transition-colors select-none relative cursor-pointer ${
                      navDrawerTab === 'catalog'
                        ? 'font-bold text-black after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[3px] after:bg-black'
                        : 'font-normal text-zinc-500 hover:text-black'
                    }`}
                  >
                    каталог
                  </button>

                  <button
                    type="button"
                    onClick={() => setNavDrawerTab('brands')}
                    className={`py-3.5 sm:py-4 text-base sm:text-lg tracking-tight lowercase transition-colors select-none relative cursor-pointer ${
                      navDrawerTab === 'brands'
                        ? 'font-bold text-black after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[3px] after:bg-black'
                        : 'font-normal text-zinc-500 hover:text-black'
                    }`}
                  >
                    бренды
                  </button>

                  <Link
                    to="/catalog?filter=sale"
                    onClick={() => setNavDrawerTab(null)}
                    className="py-3.5 sm:py-4 text-base sm:text-lg tracking-tight lowercase font-normal text-zinc-500 hover:text-black transition-colors select-none"
                  >
                    акции
                  </Link>
                </div>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setNavDrawerTab(null)}
                  className="p-2 text-zinc-400 hover:text-black transition-colors cursor-pointer"
                  aria-label="Закрыть меню"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* TAB CONTENT 1: КАТАЛОГ (Screenshot 2 vertical list) */}
            {navDrawerTab === 'catalog' && (
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-8 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Left Category List (Clean vertical list in ЗЯ lowercase style) */}
                <div className="lg:col-span-4 space-y-1 sm:space-y-1.5 border-b lg:border-b-0 lg:border-r border-zinc-100 pb-4 lg:pb-0 lg:pr-8">
                  {[
                    { id: 'sale', label: 'скидки', path: '/catalog?filter=sale', badge: '−10%' },
                    { id: 'new', label: 'новинки', path: '/catalog?filter=new', badge: 'NEW' },
                    { id: 'hits', label: 'подборки', path: '/collections?collection=winter', badge: 'ТОП' },
                    { id: 'perfume', label: 'парфюмерия', path: '/catalog?kind=perfume' },
                    { id: 'decant', label: 'распивы (3, 5, 10, 15 мл)', path: '/catalog?type=decant', badge: 'ХИТ' },
                    { id: 'skincare', label: 'уход за кожей', path: '/catalog?kind=skincare' },
                    { id: 'haircare', label: 'уход за волосами', path: '/catalog?kind=haircare' },
                    { id: 'makeup', label: 'макияж', path: '/catalog?kind=makeup' },
                    { id: 'bodycare', label: 'уход за телом', path: '/catalog?kind=bodycare' },
                    { id: 'mini', label: 'мини-форматы', path: '/catalog?type=decant' },
                  ].map(cat => (
                    <div
                      key={cat.id}
                      onMouseEnter={() => setHoveredCategory(cat.id)}
                      className="group"
                    >
                      <Link
                        to={cat.path}
                        onClick={() => setNavDrawerTab(null)}
                        className={`flex items-center justify-between py-2 px-3.5 rounded-full transition-colors ${
                          hoveredCategory === cat.id
                            ? 'bg-zinc-100 font-bold text-black'
                            : 'text-zinc-800 hover:text-black hover:bg-zinc-50 font-medium'
                        } text-sm sm:text-base lowercase tracking-normal`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{cat.label}</span>
                          {cat.badge && (
                            <span className="text-[9px] uppercase font-bold bg-[#5A6B32] text-white px-2 py-0.5 rounded-full tracking-wider">
                              {cat.badge}
                            </span>
                          )}
                        </span>
                        <ChevronRight className={`w-4 h-4 transition-transform ${hoveredCategory === cat.id ? 'translate-x-1 text-black' : 'text-zinc-400 group-hover:text-black'}`} />
                      </Link>
                    </div>
                  ))}
                </div>

                {/* Right Category Details & Subcategories */}
                <div className="lg:col-span-8 flex flex-col justify-between">
                  {hoveredCategory === 'hits' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="text-xs font-semibold text-zinc-500">
                          Тематические подборки
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link
                            to="/collections?collection=winter"
                            onClick={() => setNavDrawerTab(null)}
                            className="block font-semibold text-zinc-950 hover:underline"
                          >
                            Хиты зимы
                          </Link>
                          <Link
                            to="/collections?collection=evening"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            На вечер и свидание
                          </Link>
                          <Link
                            to="/collections?collection=sillage"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Шлейфовые комплиментарные хиты
                          </Link>
                          <Link
                            to="/collections?collection=gourmand"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Гурманские и десертные ноты
                          </Link>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="text-xs font-semibold text-zinc-500">
                          По сезону и поводу
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link
                            to="/collections?collection=cozy"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Уютный кашемир и пряности
                          </Link>
                          <Link
                            to="/collections?collection=office"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            В офис и на учёбу
                          </Link>
                          <Link
                            to="/collections?collection=summer"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Летняя свежесть и цитрусы
                          </Link>
                          <Link
                            to="/collections?collection=winter"
                            onClick={() => setNavDrawerTab(null)}
                            className="block font-semibold text-zinc-950 hover:underline pt-1"
                          >
                            Все подборки ароматов →
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : hoveredCategory === 'perfume' || hoveredCategory === 'decant' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Направления ароматов
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link
                            to="/catalog?kind=perfume"
                            onClick={() => setNavDrawerTab(null)}
                            className="block font-bold text-zinc-950 hover:underline"
                          >
                            Все ароматы каталога →
                          </Link>
                          <Link
                            to="/catalog?category=niche"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Нишевая и селективная парфюмерия
                          </Link>
                          <Link
                            to="/catalog?category=arabian"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Арабские хиты (Lattafa, Armaf, French Avenue)
                          </Link>
                          <Link
                            to="/catalog?category=luxury"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Люксовые дома (Dior, Chanel, Tom Ford, Gucci)
                          </Link>
                          <Link
                            to="/catalog?type=decant"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-amber-700 hover:text-black font-semibold"
                          >
                            Распивы и отливанты (от 3 мл)
                          </Link>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Подборки по нотам и сезону
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link
                            to="/collections?collection=winter"
                            onClick={() => setNavDrawerTab(null)}
                            className="block font-semibold text-zinc-950 hover:underline"
                          >
                            Хиты зимы
                          </Link>
                          <Link
                            to="/collections?collection=evening"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            На вечер и свидание
                          </Link>
                          <Link
                            to="/collections?collection=sillage"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Шлейфовые хиты
                          </Link>
                          <Link
                            to="/collections?collection=gourmand"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Гурманские и ванильные ароматы
                          </Link>
                          <Link
                            to="/collections?collection=cozy"
                            onClick={() => setNavDrawerTab(null)}
                            className="block text-zinc-700 hover:text-black"
                          >
                            Уютный кашемир и пряности
                          </Link>
                        </div>
                      </div>
                    </div>
                  ) : hoveredCategory === 'skincare' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Уход за лицом
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link to="/catalog?kind=skincare" onClick={() => setNavDrawerTab(null)} className="block font-bold text-zinc-950 hover:underline">Все средства для лица</Link>
                          <Link to="/catalog?kind=skincare&q=крем" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Кремы и увлажнение</Link>
                          <Link to="/catalog?kind=skincare&q=сыворотка" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Сыворотки и концентраты</Link>
                          <Link to="/catalog?kind=skincare&q=очищение" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Очищение и пенки</Link>
                        </div>
                      </div>
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Специальный уход
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link to="/catalog?kind=skincare&q=маска" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Маски и патчи</Link>
                          <Link to="/catalog?kind=skincare&q=глаз" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Уход вокруг глаз</Link>
                        </div>
                      </div>
                    </div>
                  ) : hoveredCategory === 'haircare' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Средства для волос
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link to="/catalog?kind=haircare" onClick={() => setNavDrawerTab(null)} className="block font-bold text-zinc-950 hover:underline">Все средства для волос</Link>
                          <Link to="/catalog?kind=haircare&q=шампунь" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Профессиональные шампуни</Link>
                          <Link to="/catalog?kind=haircare&q=бальзам" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Бальзамы и кондиционеры</Link>
                        </div>
                      </div>
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Питание и блеск
                        </div>
                        <div className="space-y-2 text-sm">
                          <Link to="/catalog?kind=haircare&q=масло" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Масла и несмываемый уход</Link>
                          <Link to="/catalog?kind=haircare&q=маска" onClick={() => setNavDrawerTab(null)} className="block text-zinc-700 hover:text-black">Интенсивные маски</Link>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Быстрый переход
                      </div>
                      <div className="space-y-2 text-sm">
                        <Link to="/catalog" onClick={() => setNavDrawerTab(null)} className="block font-bold text-zinc-950 hover:underline">
                          Перейти в общий каталог всех 100 000+ товаров →
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Banner Card: Подарочные сертификаты */}
                  <div className="mt-8 p-5 bg-zinc-950 text-white flex items-center justify-between gap-4 rounded-2xl shadow-xs">
                    <div>
                      <div className="flex items-center gap-2 text-amber-400 text-xs font-medium uppercase tracking-wider">
                        <Gift className="w-3.5 h-3.5" />
                        <span>Подарочные сертификаты</span>
                      </div>
                      <div className="text-sm font-light mt-1 text-zinc-100">
                        Подарите близким выбор оригинального селективного парфюма
                      </div>
                    </div>
                    <Link
                      to="/certificates"
                      onClick={() => setNavDrawerTab(null)}
                      className="px-5 py-2.5 bg-white text-black hover:bg-zinc-200 text-xs font-medium tracking-wider rounded-full transition-all shrink-0"
                    >
                      Выбрать
                    </Link>
                  </div>

                  {/* Quick links to services in drawer */}
                  <div className="mt-6 pt-4 border-t border-zinc-100 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-zinc-600">
                    <Link to="/certificates" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Подарочные сертификаты</Link>
                    <Link to="/loyalty" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Бонусная карта</Link>
                    <Link to="/why-cheaper" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Почему дешевле?</Link>
                    <Link to="/reviews" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Отзывы покупателей</Link>
                    <Link to="/gallery" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Галерея заказов</Link>
                    <Link to="/delivery" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Доставка и оплата</Link>
                    <Link to="/faq" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Вопросы и ответы</Link>
                    <Link to="/contacts" onClick={() => setNavDrawerTab(null)} className="hover:text-black transition-colors">Контакты</Link>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 2: БРЕНДЫ (Strictly pure brands only, no promo junk!) */}
            {navDrawerTab === 'brands' && (
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-8 max-w-7xl mx-auto w-full flex flex-col gap-6">
                {/* Search Bar + Alphabet row */}
                <div className="space-y-4 border-b border-zinc-100 pb-4">
                  {/* Brand Search input */}
                  <div className="relative max-w-lg">
                    <input
                      type="text"
                      placeholder="Поиск бренда (например: Creed, Tom Ford, Kilian, Chanel)..."
                      value={brandSearchQuery}
                      onChange={e => setBrandSearchQuery(e.target.value)}
                      className="w-full bg-[#f4f4f5] text-xs text-zinc-900 placeholder:text-zinc-400 pl-9 pr-4 py-2.5 rounded-full border border-zinc-200 outline-none focus:border-black font-medium"
                    />
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    {brandSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setBrandSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black cursor-pointer"
                        title="Очистить"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Alphabet letters jump bar */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {alphabet.map(letter => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => setSelectedLetter(letter)}
                        className={`px-3 py-1 rounded-full text-xs font-medium tracking-wider transition-colors cursor-pointer ${
                          selectedLetter === letter
                            ? 'bg-black text-white font-medium'
                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 hover:text-black'
                        }`}
                      >
                        {letter === 'ALL' ? 'Все' : letter}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Popular Brands Quick Highlights (Zero junk, pure luxury houses) */}
                {!brandSearchQuery && selectedLetter === 'ALL' && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Популярные парфюмерные дома
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {POPULAR_BRANDS.slice(0, 24).map(b => (
                        <button
                          key={b.slug}
                          type="button"
                          onClick={() => handleBrandClick(b.searchQuery)}
                          className="px-3.5 py-1.5 rounded-full border border-zinc-200 hover:border-black bg-white text-zinc-900 hover:bg-black hover:text-white text-xs font-normal tracking-wide transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{b.name}</span>
                          {b.country && (
                            <span className="text-[10px] opacity-60">· {b.country}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Filtered Pure Brands Multi-Column Directory */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <span>
                      {selectedLetter === 'ALL'
                        ? `Все бренды каталога (${filteredBrands.length})`
                        : `Бренды на букву «${selectedLetter}» (${filteredBrands.length})`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNavDrawerTab(null);
                        navigate('/catalog');
                      }}
                      className="text-black hover:underline flex items-center gap-1"
                    >
                      Смотреть весь каталог <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  {filteredBrands.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-2.5 text-xs">
                      {filteredBrands.map(b => (
                        <button
                          key={b.slug}
                          type="button"
                          onClick={() => handleBrandClick(b.searchQuery)}
                          className="text-left font-medium text-zinc-800 hover:text-black hover:underline truncate py-0.5"
                        >
                          {b.name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-xs text-zinc-500">
                      По запросу ничего не найдено. Попробуйте другой фильтр.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Click on backdrop closes drawer */}
          <div className="flex-1" onClick={() => setNavDrawerTab(null)} />
        </div>
      )}
    </>
  );
};
