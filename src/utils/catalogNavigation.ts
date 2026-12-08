export const LAST_CATALOG_URL_KEY = 'maison_last_catalog_url';
export const LAST_CATALOG_SCROLL_KEY = 'maison_last_catalog_scroll';

export type PaginationItem = number | 'ellipsis-left' | 'ellipsis-right';

export function saveCatalogReturnState(catalogUrl: string, scrollY: number): void {
  if (!catalogUrl.startsWith('/catalog')) return;
  try {
    sessionStorage.setItem(LAST_CATALOG_URL_KEY, catalogUrl);
    sessionStorage.setItem(LAST_CATALOG_SCROLL_KEY, String(Math.max(0, Math.round(scrollY))));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function getLastCatalogUrl(): string | null {
  try {
    const raw = sessionStorage.getItem(LAST_CATALOG_URL_KEY);
    return raw && raw.startsWith('/catalog') ? raw : null;
  } catch {
    return null;
  }
}

export function getLastCatalogScroll(): number | null {
  try {
    const raw = sessionStorage.getItem(LAST_CATALOG_SCROLL_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function clearLastCatalogScroll(): void {
  try {
    sessionStorage.removeItem(LAST_CATALOG_SCROLL_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function parsePageParam(sp: URLSearchParams): number {
  const raw = Number(sp.get('page'));
  return Number.isInteger(raw) && raw >= 1 ? raw : 1;
}

export function buildPaginationItems(currentPage: number, totalPages: number): PaginationItem[] {
  if (totalPages <= 1) return [1];

  const safeCurrent = Math.max(1, Math.min(totalPages, currentPage));
  const pages = new Set<number>([1, totalPages, safeCurrent]);

  if (safeCurrent > 1) {
    pages.add(safeCurrent - 1);
  }

  for (let offset = 1; offset <= 5; offset++) {
    const next = safeCurrent + offset;
    if (next <= totalPages) {
      pages.add(next);
    }
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const items: PaginationItem[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const num = sorted[i];
    const prev = sorted[i - 1];
    if (prev !== undefined && num - prev > 1) {
      if (num - prev === 2) {
        items.push(prev + 1);
      } else {
        items.push(i === 1 ? 'ellipsis-left' : 'ellipsis-right');
      }
    }
    items.push(num);
  }

  return items;
}
