import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { baseAPI } from '../../services/types';
import type { StoreSummary } from '../commerce/api';
import { mapGroceryProduct, type GroceryProduct } from '../groceries/types';

type FeatherName = ComponentProps<typeof Feather>['name'];

export type GroceryVariant = {
  key: string;
  label: string;
  price: number | null;
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const FRACTIONAL_UNITS = new Set(['kg', 'g', 'l', 'ml', 'lb', 'oz', 'liter', 'litre']);

function absoluteUrl(raw?: string | null): string | null {
  if (!raw) return null;
  if (/^(https?:|data:|blob:|file:)/.test(raw)) return raw;
  return `${baseAPI.replace(/\/$/, '')}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Partner-entered descriptions may contain HTML; show them as plain text. */
export function plainText(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower.startsWith('#x')) return String.fromCharCode(parseInt(lower.slice(2), 16) || 32);
      if (lower.startsWith('#')) return String.fromCharCode(parseInt(lower.slice(1), 10) || 32);
      return ENTITIES[lower] ?? match;
    })
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function featherIcon(name: string, fallback: FeatherName = 'shopping-bag'): FeatherName {
  const key = name.trim();
  return key in Feather.glyphMap ? (key as FeatherName) : fallback;
}

export function storeEta(store: Pick<StoreSummary, 'delivery_time_min' | 'delivery_time_max'>): string | null {
  const { delivery_time_min: min, delivery_time_max: max } = store;
  if (min && max && min !== max) return `${min}–${max} min`;
  const single = max || min;
  return single ? `${single} min` : null;
}

export function storeImage(
  store: Pick<StoreSummary, 'logo' | 'banner'>,
  kind: 'banner' | 'logo' = 'banner',
): string | null {
  if (kind === 'logo') return absoluteUrl(store.logo);
  const banner = typeof store.banner === 'string' ? store.banner : null;
  return absoluteUrl(banner || store.logo);
}

export function sellingUnit(product: Pick<GroceryProduct, 'selling_unit' | 'unit'>): string {
  return (product.selling_unit || product.unit || 'item').trim() || 'item';
}

export function isFractionalUnit(unit: string): boolean {
  return FRACTIONAL_UNITS.has(unit.trim().toLowerCase());
}

export function qtyStep(unit: string): number {
  return isFractionalUnit(unit) ? 0.1 : 1;
}

export function unitCaption(product: GroceryProduct): string {
  const unit = sellingUnit(product);
  if (unit && unit !== 'item') return unit;
  return product.unit && product.unit !== 'item' ? product.unit : '';
}

export function hasDiscount(product: GroceryProduct): boolean {
  return Boolean(product.on_sale && product.original_price > product.price);
}

export function isOutOfStock(product: GroceryProduct): boolean {
  if (product.inventory_status && /out[\s_-]?of[\s_-]?stock|unavailable/i.test(product.inventory_status)) {
    return true;
  }
  if (product.is_purchasable === false) return true;
  return product.stock_quantity <= 0;
}

export function mapProducts(rows: unknown): GroceryProduct[] {
  const list = Array.isArray(rows) ? rows : [];
  return list.map(mapGroceryProduct).filter((item): item is GroceryProduct => item !== null);
}

export function isNotFound(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { response?: { status?: number }; status?: number };
  return record.response?.status === 404 || record.status === 404;
}

export function extractVariants(raw: unknown): GroceryVariant[] {
  if (!isRecord(raw) || !Array.isArray(raw.sizes)) return [];
  return raw.sizes
    .map((size, index): GroceryVariant | null => {
      if (typeof size === 'string') {
        return size ? { key: `${index}-${size}`, label: size, price: null } : null;
      }
      if (!isRecord(size)) return null;
      const label = typeof size.name === 'string' ? size.name : typeof size.size === 'string' ? size.size : '';
      if (!label) return null;
      const price = asNumber(size.price);
      return {
        key: String(size.id ?? `${index}-${label}`),
        label,
        price: price != null && price > 0 ? price : null,
      };
    })
    .filter((variant): variant is GroceryVariant => variant !== null);
}

export function extractRating(raw: unknown): { rating: number | null; count: number } {
  if (!isRecord(raw)) return { rating: null, count: 0 };
  return {
    rating: asNumber(raw.rating),
    count: asNumber(raw.rating_count) ?? asNumber(raw.reviews_count) ?? 0,
  };
}

export function extractCurrency(raw: unknown): string | undefined {
  if (!isRecord(raw)) return undefined;
  return typeof raw.currency === 'string' && raw.currency ? raw.currency : undefined;
}
