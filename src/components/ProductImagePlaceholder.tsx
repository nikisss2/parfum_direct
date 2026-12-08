import React from 'react';

export function isMissingProductImage(src?: string | null): boolean {
  if (!src) return true;
  const trimmed = src.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower === 'null' ||
    lower === 'undefined' ||
    lower.includes('placeholder-product') ||
    lower.includes('/assets/placeholder')
  );
}

interface ProductImagePlaceholderProps {
  variant?: 'card' | 'detail' | 'thumb';
  className?: string;
}

function MaisonMonogramSvg({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <g transform="translate(0,1024) scale(0.1,-0.1)">
        <path d="M6715 7070 c-3 -5 -39 -103 -80 -217 -40 -114 -121 -343 -180 -507 -58 -165 -167 -471 -241 -680 -75 -209 -136 -382 -137 -383 -2 -1 -23 3 -47 8 -78 18 -290 27 -407 18 -311 -25 -601 -159 -748 -346 -91 -116 -135 -243 -135 -392 0 -201 97 -378 268 -489 386 -249 1029 -124 1297 253 49 69 101 173 111 223 6 29 4 32 -17 32 -20 0 -28 -10 -48 -62 -167 -437 -803 -660 -1250 -441 -95 47 -213 160 -254 245 -84 174 -71 386 32 545 110 168 314 297 560 355 173 40 622 31 613 -12 -3 -12 -199 -569 -320 -910 -27 -75 -27 -75 -30 409 l-2 484 -73 -7 c-147 -14 -333 -66 -413 -115 -31 -19 -31 -19 -37 -313 -4 -161 -5 -372 -4 -468 2 -175 2 -175 72 -200 64 -22 84 -24 240 -24 115 0 186 5 220 15 50 14 50 14 123 224 139 397 314 890 318 894 2 2 51 -13 110 -33 414 -143 776 -463 979 -867 83 -163 244 -586 291 -764 22 -80 18 -166 -8 -206 -44 -66 -181 -109 -349 -109 -59 0 -59 0 -59 -30 0 -30 0 -30 745 -30 745 0 745 0 745 30 0 29 -2 30 -42 30 -78 1 -182 20 -234 44 -148 68 -189 148 -439 861 -175 497 -498 1412 -675 1910 -43 121 -138 389 -210 595 -175 496 -147 440 -219 440 -33 0 -63 -4 -66 -10z m4 -1185 c206 -594 369 -1064 432 -1239 27 -77 49 -142 49 -144 0 -3 -19 21 -42 54 -158 223 -343 394 -574 530 -113 66 -190 101 -316 143 -54 18 -98 36 -98 41 0 7 248 711 342 968 22 62 42 111 44 109 2 -1 75 -210 163 -462z" />
        <path d="M2000 7042 c0 -29 0 -29 118 -35 165 -8 269 -45 330 -117 30 -35 61 -120 72 -195 8 -57 10 -515 8 -1600 -4 -1415 -5 -1525 -21 -1586 -50 -187 -156 -257 -417 -276 -90 -6 -90 -6 -90 -34 0 -29 0 -29 575 -29 575 0 575 0 575 29 0 28 0 28 -97 35 -308 22 -401 104 -433 381 -11 104 -14 3143 -3 3131 4 -4 13 -24 19 -44 7 -20 53 -154 102 -297 162 -467 248 -714 390 -1125 141 -409 373 -1077 585 -1685 166 -477 145 -430 196 -430 43 0 43 0 91 145 27 80 301 906 610 1835 309 930 563 1691 564 1692 0 1 0 -352 -2 -784 -2 -639 0 -785 10 -781 152 59 282 89 441 103 l77 7 0 607 c0 730 6 802 77 904 51 73 191 117 374 117 69 0 69 0 69 30 0 30 0 30 -532 30 l-533 0 -404 -1218 c-550 -1661 -623 -1874 -631 -1865 -4 4 -23 55 -43 113 -19 58 -126 371 -237 695 -111 325 -264 772 -340 995 -189 554 -394 1154 -418 1220 -19 55 -19 55 -550 58 -532 2 -532 2 -532 -26z" />
        <path d="M5177 3733 c-14 -412 -69 -481 -394 -500 -113 -6 -113 -6 -113 -35 0 -28 0 -28 770 -28 770 0 770 0 770 30 0 30 0 30 -64 30 -94 0 -215 19 -266 41 -128 57 -168 161 -175 463 -4 171 -4 171 -47 166 -24 -3 -110 -5 -193 -5 -133 0 -182 6 -266 31 -14 4 -17 -19 -22 -193z" />
      </g>
    </svg>
  );
}

export const ProductImagePlaceholder: React.FC<ProductImagePlaceholderProps> = ({
  variant = 'card',
  className = '',
}) => {
  if (variant === 'thumb') {
    return (
      <div
        role="img"
        aria-label="Maison Arôme"
        className={`w-10 h-10 rounded-full bg-[#F7F7F8] border border-zinc-200/80 flex items-center justify-center text-zinc-700 shrink-0 ${className}`}
      >
        <MaisonMonogramSvg className="w-6 h-6" />
      </div>
    );
  }

  if (variant === 'detail') {
    return (
      <div
        role="img"
        aria-label="Изображение Maison Arôme готовится"
        className={`w-full h-full rounded-[24px] bg-[#F7F7F8] border border-zinc-200/70 flex flex-col items-center justify-center px-6 py-8 text-center select-none ${className}`}
      >
        <MaisonMonogramSvg className="w-28 h-28 sm:w-36 sm:h-36 text-zinc-900/80" />
        <div className="w-10 h-px bg-zinc-300 mt-4 mb-3" />
        <span className="text-sm sm:text-base font-normal text-zinc-800 tracking-[-0.01em]">
          Maison Arôme
        </span>
        <span className="text-xs sm:text-sm font-light text-zinc-500 mt-1">
          Фото скоро появится
        </span>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label="Изображение Maison Arôme готовится"
      className={`w-full h-full rounded-[20px] bg-[#F7F7F8] border border-zinc-200/70 group-hover:border-zinc-300 flex flex-col items-center justify-center px-4 py-4 text-center select-none transition-colors duration-150 ${className}`}
    >
      <MaisonMonogramSvg className="w-16 h-16 sm:w-20 sm:h-20 text-zinc-900/80" />
      <div className="w-6 h-px bg-zinc-300 mt-2 mb-2" />
      <span className="text-xs font-normal text-zinc-700 tracking-[-0.01em]">
        Maison Arôme
      </span>
      <span className="text-[11px] font-light text-zinc-500 mt-0.5 leading-tight">
        Фото скоро появится
      </span>
    </div>
  );
};
