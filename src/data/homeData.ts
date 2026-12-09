export type SlideTheme = 'light' | 'dark';

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTo: string;
  theme: SlideTheme;
  bgColor: string;
  mobileBgColor: string;
  desktopObjectPosition: string;
  desktopMedia: string;
  mobileMedia: string;
}

export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: 'winter-hits',
    title: 'Хиты зимы',
    subtitle: 'Тёплые и стойкие ароматы, которые выбирают чаще всего',
    ctaLabel: 'Выбрать аромат',
    ctaTo: '/collections?collection=winter',
    theme: 'dark',
    bgColor: '#220317',
    mobileBgColor: '#1d0311',
    desktopObjectPosition: '16% center',
    desktopMedia: '/assets/slides/slide-1-winter-21x9.webp',
    mobileMedia: '/assets/slides/slide-1-winter-3x4.webp',
  },
  {
    id: 'winter-sale',
    title: 'Скидки до 50%',
    subtitle: 'Новогодняя распродажа парфюмерии. Успевайте забрать свой аромат по низкой цене',
    ctaLabel: 'Выбрать аромат',
    ctaTo: '/catalog?filter=sale',
    theme: 'light',
    bgColor: '#f8dbcf',
    mobileBgColor: '#f8d6c7',
    desktopObjectPosition: '16% center',
    desktopMedia: '/assets/slides/slide-2-sale-21x9.webp',
    mobileMedia: '/assets/slides/slide-2-sale-3x4.webp',
  },
  {
    id: 'gift-ideas',
    title: 'Идеи подарков',
    subtitle: 'Готовые наборы и главные ароматы к Новому году',
    ctaLabel: 'Смотреть подарки',
    ctaTo: '/catalog?q=%D0%BD%D0%B0%D0%B1%D0%BE%D1%80',
    theme: 'light',
    bgColor: '#f0eef4',
    mobileBgColor: '#eceae6',
    desktopObjectPosition: '16% center',
    desktopMedia: '/assets/slides/slide-3-gifts-21x9.webp',
    mobileMedia: '/assets/slides/slide-3-gifts-3x4.webp',
  },
  {
    id: 'arabic-perfumes',
    title: 'Арабская парфюмерия',
    subtitle: 'Большой выбор арабской парфюмерии. Множество арабских аналогов люксовых брендов',
    ctaLabel: 'Смотреть новинки',
    ctaTo: '/catalog?kind=perfume&category=arabian',
    theme: 'dark',
    bgColor: '#200d11',
    mobileBgColor: '#261116',
    desktopObjectPosition: '16% center',
    desktopMedia: '/assets/slides/slide-4-arabic-21x9.webp',
    mobileMedia: '/assets/slides/slide-4-arabic-3x4.webp',
  },
  {
    id: 'decants',
    title: 'Распивы от 1 мл',
    subtitle: 'Попробуйте аромат в стекле перед покупкой флакона',
    ctaLabel: 'Выбрать распив',
    ctaTo: '/catalog?kind=perfume&category=decants',
    theme: 'light',
    bgColor: '#efedf4',
    mobileBgColor: '#efeef4',
    desktopObjectPosition: '0% center',
    desktopMedia: '/assets/slides/slide-5-decants-21x9.webp',
    mobileMedia: '/assets/slides/slide-5-decants-3x4.webp',
  },
  {
    id: 'original',
    title: 'Оригинал без переплат',
    subtitle: 'Прямые поставки и проверка кода перед отправкой',
    ctaLabel: 'Открыть каталог',
    ctaTo: '/catalog',
    theme: 'light',
    bgColor: '#c4c2ca',
    mobileBgColor: '#c2c2d0',
    desktopObjectPosition: '16% center',
    desktopMedia: '/assets/slides/slide-6-original-21x9.webp',
    mobileMedia: '/assets/slides/slide-6-original-3x4.webp',
  },
];
