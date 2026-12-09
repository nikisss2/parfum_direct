import type { PromoCodeType } from '../types';

export const APPLIED_PROMO_STORAGE_KEY = 'maison_applied_promo';

export interface AppliedPromoState {
  code: string;
  type: PromoCodeType;
  value: number;
  discount: number;
  minOrderAmount: number;
  description: string | null;
  isCertificate?: boolean;
  label?: string;
}

export function computePromoDiscount(
  promo: Pick<AppliedPromoState, 'type' | 'value'> | null,
  cartTotal: number
): number {
  if (!promo || cartTotal <= 0) return 0;
  if (promo.type === 'percent') {
    return Math.min(cartTotal, Math.round(cartTotal * (promo.value / 100)));
  }
  return Math.min(promo.value, cartTotal);
}

export function readAppliedPromo(): AppliedPromoState | null {
  try {
    const raw = sessionStorage.getItem(APPLIED_PROMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppliedPromoState>;
    if (!parsed || typeof parsed.code !== 'string' || !parsed.code.trim()) return null;
    if (parsed.type !== 'fixed' && parsed.type !== 'percent') return null;
    if (typeof parsed.value !== 'number' || !Number.isFinite(parsed.value)) return null;
    return {
      code: parsed.code.trim().toUpperCase(),
      type: parsed.type,
      value: parsed.value,
      discount: typeof parsed.discount === 'number' ? parsed.discount : 0,
      minOrderAmount: typeof parsed.minOrderAmount === 'number' ? parsed.minOrderAmount : 0,
      description: typeof parsed.description === 'string' ? parsed.description : null,
      isCertificate: Boolean(parsed.isCertificate),
      label: typeof parsed.label === 'string' ? parsed.label : undefined,
    };
  } catch {
    return null;
  }
}

export function saveAppliedPromo(promo: AppliedPromoState): void {
  try {
    sessionStorage.setItem(APPLIED_PROMO_STORAGE_KEY, JSON.stringify(promo));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function clearAppliedPromo(): void {
  try {
    sessionStorage.removeItem(APPLIED_PROMO_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
