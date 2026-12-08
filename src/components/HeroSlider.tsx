import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent,
  type TransitionEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { HERO_SLIDES, type HeroSlide } from '../data/homeData';

const SLIDE_COUNT = HERO_SLIDES.length;
const SLIDE_DURATION_MS = 5000;
const TRANSITION_MS = 750;
const SWIPE_THRESHOLD_PX = 45;

export interface HeroSliderProps {
  initialIndex?: number;
  onChangeIndex?: (index: number) => void;
}

type EdgeZone = 'prev' | 'next' | null;

interface TrackItem {
  slide: HeroSlide;
  key: string;
  realIndex: number;
  isClone: boolean;
}

const TRACK_SLIDES: readonly TrackItem[] = [
  {
    slide: HERO_SLIDES[SLIDE_COUNT - 1],
    key: `clone-prev-${HERO_SLIDES[SLIDE_COUNT - 1].id}`,
    realIndex: SLIDE_COUNT - 1,
    isClone: true,
  },
  ...HERO_SLIDES.map((slide, idx) => ({
    slide,
    key: slide.id,
    realIndex: idx,
    isClone: false,
  })),
  {
    slide: HERO_SLIDES[0],
    key: `clone-next-${HERO_SLIDES[0].id}`,
    realIndex: 0,
    isClone: true,
  },
];

const toRealIndex = (trackIdx: number) =>
  (((trackIdx - 1) % SLIDE_COUNT) + SLIDE_COUNT) % SLIDE_COUNT;

const stopLinkPropagation = (e: MouseEvent<HTMLAnchorElement>) => {
  e.stopPropagation();
};

const isEditableElement = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  );
};

function LongArrow({
  direction = 'right',
  className = 'w-5 h-3.5',
}: {
  direction?: 'left' | 'right';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      aria-hidden="true"
      className={className}
    >
      {direction === 'right' ? (
        <>
          <path d="M1 7h21" strokeLinecap="square" />
          <path d="M17 2l5 5-5 5" strokeLinecap="square" strokeLinejoin="miter" />
        </>
      ) : (
        <>
          <path d="M23 7H2" strokeLinecap="square" />
          <path d="M7 2L2 7l5 5" strokeLinecap="square" strokeLinejoin="miter" />
        </>
      )}
    </svg>
  );
}

function SlideCard({
  item,
  isCurrent,
}: {
  item: TrackItem;
  isCurrent: boolean;
}) {
  const { slide, isClone, realIndex } = item;
  const isLight = slide.theme === 'light';
  const isInteractive = isCurrent && !isClone;

  const titleColor = isLight ? 'text-[#09090B]' : 'text-white';
  const subtitleColor = isLight ? 'text-[#3F3F46]' : 'text-[#E4E4E7]';
  const ctaStyle = isLight
    ? 'bg-zinc-950 text-white hover:bg-zinc-800 focus-visible:outline-zinc-950'
    : 'bg-white text-zinc-950 hover:bg-zinc-100 focus-visible:outline-white';

  const HeadingTag = isInteractive ? 'h1' : 'h2';

  return (
    <article
      aria-hidden={!isInteractive}
      className="relative w-full shrink-0 md:h-full"
    >
      <div
        style={{ backgroundColor: slide.mobileBgColor }}
        className="md:hidden hero-mobile-stage relative w-full overflow-hidden"
      >
        <img
          src={slide.mobileMedia}
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority={realIndex === 0 ? 'high' : 'auto'}
          draggable={false}
          className="hero-mobile-media absolute inset-x-0 bottom-0 w-full aspect-[12/19] object-cover object-bottom pointer-events-none"
        />

        <div className="absolute inset-x-0 top-0 z-10 px-4 pt-[52px] min-[380px]:px-5 min-[380px]:pt-[72px] sm:px-7 sm:pt-[80px]">
          <HeadingTag
            className={`text-[clamp(22px,6.8vw,32px)] font-light tracking-[-0.025em] leading-[1.08] ${titleColor}`}
          >
            {slide.title}
          </HeadingTag>
          <p
            className={`mt-1.5 min-[380px]:mt-2 text-[16px] font-normal leading-[1.28] min-[380px]:leading-[1.3] max-w-[336px] sm:max-w-[440px] ${subtitleColor}`}
          >
            {slide.subtitle}
          </p>
          <Link
            to={slide.ctaTo}
            data-hero-interactive="true"
            tabIndex={isInteractive ? 0 : -1}
            onClick={stopLinkPropagation}
            className={`mt-3.5 min-[380px]:mt-4 inline-flex items-center justify-between gap-4 h-11 px-6 rounded-full text-[14px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${ctaStyle}`}
          >
            <span>{slide.ctaLabel}</span>
            <LongArrow className="w-5 h-3.5 shrink-0" />
          </Link>
        </div>
      </div>

      <div
        style={{ backgroundColor: slide.bgColor }}
        className="hidden md:block relative w-full h-full overflow-hidden"
      >
        <img
          src={slide.desktopMedia}
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority={realIndex === 0 ? 'high' : 'auto'}
          draggable={false}
          style={{ objectPosition: slide.desktopObjectPosition }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        <div className="hero-desktop-copy absolute top-[47%] lg:top-1/2 -translate-y-1/2 z-10 text-left">
          <div data-enter>
            <HeadingTag
              className={`text-[28px] lg:text-[40px] xl:text-[50px] 2xl:text-[56px] font-light tracking-[-0.03em] leading-[1.06] ${titleColor}`}
            >
              {slide.title}
            </HeadingTag>
            <p
              className={`mt-2.5 lg:mt-3 text-[16px] font-normal leading-[1.38] lg:leading-[1.45] max-w-[380px] ${subtitleColor}`}
            >
              {slide.subtitle}
            </p>
            <Link
              to={slide.ctaTo}
              data-hero-interactive="true"
              tabIndex={isInteractive ? 0 : -1}
              onClick={stopLinkPropagation}
              className={`mt-5 lg:mt-6 xl:mt-7 inline-flex items-center justify-between gap-5 h-11 lg:h-12 px-6 lg:px-7 rounded-full text-[14px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${ctaStyle}`}
            >
              <span>{slide.ctaLabel}</span>
              <LongArrow className="w-5 h-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function HeroSlider({ initialIndex = 0, onChangeIndex }: HeroSliderProps) {
  const normalizedInitial = ((initialIndex % SLIDE_COUNT) + SLIDE_COUNT) % SLIDE_COUNT;
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const trackIndexRef = useRef(normalizedInitial + 1);
  const touchRef = useRef<{ x: number; y: number; axis: 'h' | 'v' | null } | null>(null);
  const dragOffsetRef = useRef(0);

  const [trackIndex, setTrackIndex] = useState(normalizedInitial + 1);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  );
  const [autoplayNonce, setAutoplayNonce] = useState(0);
  const [edgeZone, setEdgeZone] = useState<EdgeZone>(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  const realIndex = toRealIndex(trackIndex);
  const activeSlide = HERO_SLIDES[realIndex];
  const isLight = activeSlide.theme === 'light';

  const snapIfClone = useCallback(() => {
    const cur = trackIndexRef.current;
    if (cur !== 0 && cur !== SLIDE_COUNT + 1) return;
    const normalized = cur === 0 ? SLIDE_COUNT : 1;
    setTransitionEnabled(false);
    trackIndexRef.current = normalized;
    setTrackIndex(normalized);
  }, []);

  const stepBy = useCallback(
    (delta: 1 | -1) => {
      let base = trackIndexRef.current;
      if (base === 0) base = SLIDE_COUNT;
      else if (base === SLIDE_COUNT + 1) base = 1;

      if (base !== trackIndexRef.current && trackRef.current) {
        trackRef.current.style.transition = 'none';
        trackRef.current.style.transform = `translate3d(-${base * 100}%, 0, 0)`;
        void trackRef.current.offsetWidth;
        trackRef.current.style.transition = '';
      }

      const next = Math.max(0, Math.min(SLIDE_COUNT + 1, base + delta));
      setTransitionEnabled(true);
      trackIndexRef.current = next;
      setTrackIndex(next);
      onChangeIndex?.(toRealIndex(next));
      setAutoplayNonce((n) => n + 1);
    },
    [onChangeIndex],
  );

  const goToRealIndex = useCallback(
    (targetIdx: number) => {
      const normalizedTarget = ((targetIdx % SLIDE_COUNT) + SLIDE_COUNT) % SLIDE_COUNT;
      let base = trackIndexRef.current;
      if (base === 0) base = SLIDE_COUNT;
      else if (base === SLIDE_COUNT + 1) base = 1;

      if (base !== trackIndexRef.current && trackRef.current) {
        trackRef.current.style.transition = 'none';
        trackRef.current.style.transform = `translate3d(-${base * 100}%, 0, 0)`;
        void trackRef.current.offsetWidth;
        trackRef.current.style.transition = '';
      }

      const nextTrack = normalizedTarget + 1;
      setTransitionEnabled(true);
      trackIndexRef.current = nextTrack;
      setTrackIndex(nextTrack);
      onChangeIndex?.(normalizedTarget);
      setAutoplayNonce((n) => n + 1);
    },
    [onChangeIndex],
  );

  useEffect(() => {
    if (transitionEnabled || isDragging) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setTransitionEnabled(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [transitionEnabled, isDragging]);

  useEffect(() => {
    if (trackIndex !== 0 && trackIndex !== SLIDE_COUNT + 1) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(snapIfClone, reduced ? 20 : TRANSITION_MS + 80);
    return () => window.clearTimeout(timer);
  }, [trackIndex, snapIfClone]);

  useEffect(() => {
    const handleVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setIsPageVisible(visible);
      if (visible) {
        snapIfClone();
        setAutoplayNonce((n) => n + 1);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [snapIfClone]);

  useEffect(() => {
    if (!isPageVisible || isDragging) return;
    const timer = window.setTimeout(() => {
      stepBy(1);
    }, SLIDE_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [realIndex, isPageVisible, isDragging, autoplayNonce, stepBy]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      const rect = sectionRef.current?.getBoundingClientRect();
      if (!rect || rect.bottom <= 0) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBy(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepBy(1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepBy]);

  const handleTrackTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    snapIfClone();
  };

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-hero-interactive="true"]')) {
      setEdgeZone(null);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      setEdgeZone(null);
      return;
    }

    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect || rect.width < 768) {
      setEdgeZone(null);
      return;
    }

    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    setCursorPos({ x: relX, y: relY });

    if (relX <= rect.width * 0.3) {
      setEdgeZone('prev');
    } else if (relX >= rect.width * 0.7) {
      setEdgeZone('next');
    } else {
      setEdgeZone(null);
    }
  };

  const handleSectionClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-hero-interactive="true"]')) return;

    if (edgeZone === 'prev') {
      stepBy(-1);
    } else if (edgeZone === 'next') {
      stepBy(1);
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    snapIfClone();
    touchRef.current = { x: touch.clientX, y: touch.clientY, axis: null };
    dragOffsetRef.current = 0;
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    const state = touchRef.current;
    const touch = e.touches[0];
    if (!state || !touch) return;

    const dx = touch.clientX - state.x;
    const dy = touch.clientY - state.y;

    if (state.axis === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      state.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
    }

    if (state.axis !== 'h') return;

    const maxWidth = sectionRef.current?.offsetWidth ?? 390;
    const clamped = Math.max(-maxWidth, Math.min(maxWidth, dx));
    dragOffsetRef.current = clamped;
    setIsDragging(true);
    setTransitionEnabled(false);
    setDragOffset(clamped);
  };

  const finishTouch = () => {
    const state = touchRef.current;
    const offset = dragOffsetRef.current;
    touchRef.current = null;
    dragOffsetRef.current = 0;

    if (!state || state.axis !== 'h') return;

    setIsDragging(false);
    setDragOffset(0);

    if (offset <= -SWIPE_THRESHOLD_PX) {
      stepBy(1);
    } else if (offset >= SWIPE_THRESHOLD_PX) {
      stepBy(-1);
    } else {
      setTransitionEnabled(true);
      setAutoplayNonce((n) => n + 1);
    }
  };

  const dotActive = isLight ? 'bg-[#09090B]' : 'bg-white';
  const dotInactive = isLight
    ? 'bg-black/20 hover:bg-black/45'
    : 'bg-white/35 hover:bg-white/65';
  const cursorBadgeClass = isLight
    ? 'bg-white/85 border-black/15 text-[#09090B]'
    : 'bg-black/35 border-white/25 text-white';

  const trackTransform = `translate3d(calc(-${trackIndex * 100}% + ${dragOffset}px), 0, 0)`;

  return (
    <section
      ref={sectionRef}
      aria-label="Главные предложения Maison Arôme"
      aria-roledescription="carousel"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setEdgeZone(null)}
      onClick={handleSectionClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={finishTouch}
      onTouchCancel={finishTouch}
      className={`hero-slider-root hero-desktop-stage relative w-full select-none touch-pan-y ${
        edgeZone ? 'cursor-none' : ''
      }`}
    >
      <div
        ref={trackRef}
        onTransitionEnd={handleTrackTransitionEnd}
        style={{ transform: trackTransform }}
        className={`flex items-stretch w-full md:h-full hero-track ${
          transitionEnabled && !isDragging ? 'hero-track-animated' : ''
        }`}
      >
        {TRACK_SLIDES.map((item) => (
          <SlideCard
            key={item.key}
            item={item}
            isCurrent={item.realIndex === realIndex}
          />
        ))}
      </div>

      <div
        data-hero-interactive="true"
        role="tablist"
        aria-label="Выбор слайда"
        className="md:hidden absolute top-5 left-4 min-[380px]:top-6 min-[380px]:left-5 sm:top-7 sm:left-7 z-20 flex items-center gap-2"
      >
        {HERO_SLIDES.map((item, idx) => {
          const isActive = idx === realIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Слайд ${idx + 1}: ${item.title}`}
              onClick={(e) => {
                e.stopPropagation();
                goToRealIndex(idx);
              }}
              className="p-1.5 -m-1.5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span
                className={`block slide-dot-mobile transition-colors duration-300 ${
                  isActive ? dotActive : dotInactive
                }`}
              />
            </button>
          );
        })}
      </div>

      <div
        data-hero-interactive="true"
        role="tablist"
        aria-label="Выбор слайда"
        className={`hidden md:flex items-center gap-2.5 absolute bottom-4 lg:bottom-5 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full backdrop-blur-sm transition-colors duration-300 ${
          isLight ? 'bg-white/75' : 'bg-black/30'
        }`}
      >
        {HERO_SLIDES.map((item, idx) => {
          const isActive = idx === realIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Слайд ${idx + 1}: ${item.title}`}
              onClick={(e) => {
                e.stopPropagation();
                goToRealIndex(idx);
              }}
              className="p-1.5 -m-1.5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span
                className={`block slide-dot-desktop transition-colors duration-300 ${
                  isActive ? dotActive : dotInactive
                }`}
              />
            </button>
          );
        })}
      </div>

      {edgeZone && (
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${cursorPos.x - 24}px, ${cursorPos.y - 24}px, 0)`,
          }}
          className={`pointer-events-none hidden md:flex absolute top-0 left-0 z-30 w-12 h-12 rounded-full border backdrop-blur-sm items-center justify-center transition-colors duration-200 ${cursorBadgeClass}`}
        >
          <LongArrow direction={edgeZone === 'prev' ? 'left' : 'right'} className="w-6 h-4" />
        </div>
      )}
    </section>
  );
}
