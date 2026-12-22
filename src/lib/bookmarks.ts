import type { Offer, OfferCondition, ShopId } from './types';

export const BOOKMARKS_KEY = 'pricebeat.bookmarks.v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface Bookmark {
  id: string;
  title: string;
  retailer: ShopId;
  /** Price when Ani saved the item. */
  price: number;
  /** Latest price seen, if Ani refreshed it. */
  priceNow: number;
  url: string;
  image?: string;
  /** New or second-hand. Missing on old bookmarks means new. */
  condition?: OfferCondition;
  /** CeX grade (A, B or C) for second-hand items. */
  grade?: string;
  note: string;
  savedAt: string;
  /** When the price was last checked. */
  checkedAt: string;
}

export interface NewBookmark {
  title: string;
  retailer: ShopId;
  price: number;
  url: string;
  image?: string;
  condition?: OfferCondition;
  grade?: string;
  note?: string;
  checkedAt?: string;
}

export interface ComparedBookmark extends Bookmark {
  rank: number;
  /** Current price minus the best (lowest) current price. */
  diffFromBest: number;
  /** Saved price minus current price. Positive means the price dropped. */
  dropSinceSave: number;
}

export interface BookmarkComparison {
  sorted: ComparedBookmark[];
  bestId: string | null;
  count: number;
  total: number;
  highest: number;
  spread: number;
}

function isBookmark(value: unknown): value is Bookmark {
  if (!value || typeof value !== 'object') return false;
  const b = value as Record<string, unknown>;
  return (
    typeof b.id === 'string' &&
    typeof b.title === 'string' &&
    typeof b.retailer === 'string' &&
    typeof b.price === 'number' &&
    Number.isFinite(b.price) &&
    typeof b.url === 'string' &&
    typeof b.note === 'string' &&
    typeof b.savedAt === 'string'
  );
}

/** Read bookmarks from storage. Bad or missing data gives an empty list. */
export function loadBookmarks(storage: StorageLike): Bookmark[] {
  try {
    const raw = storage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isBookmark).map((b) => ({
      ...b,
      priceNow: typeof b.priceNow === 'number' && Number.isFinite(b.priceNow) ? b.priceNow : b.price,
      checkedAt: typeof b.checkedAt === 'string' ? b.checkedAt : b.savedAt,
    }));
  } catch {
    return [];
  }
}

export function saveBookmarks(storage: StorageLike, bookmarks: Bookmark[]): void {
  storage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
}

function makeId(now: number): string {
  return `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Add a bookmark. If the same product URL at the same retailer is already
 * saved, update its price and keep the note.
 */
export function addBookmark(storage: StorageLike, input: NewBookmark, now: number = Date.now()): Bookmark {
  const title = input.title.trim();
  if (!title) throw new Error('A product name is needed to save a bookmark.');
  if (!Number.isFinite(input.price) || input.price <= 0) throw new Error('Price must be more than $0.');

  const list = loadBookmarks(storage);
  const checkedAt = input.checkedAt ?? new Date(now).toISOString();
  const existing = list.find((b) => b.url === input.url && b.retailer === input.retailer);

  if (existing) {
    existing.title = title;
    existing.price = input.price;
    existing.priceNow = input.price;
    existing.checkedAt = checkedAt;
    if (input.image) existing.image = input.image;
    if (input.note !== undefined) existing.note = input.note;
    saveBookmarks(storage, list);
    return existing;
  }

  const bookmark: Bookmark = {
    id: makeId(now),
    title,
    retailer: input.retailer,
    price: input.price,
    priceNow: input.price,
    url: input.url,
    image: input.image,
    note: input.note ?? '',
    savedAt: new Date(now).toISOString(),
    checkedAt,
  };
  if (input.condition) bookmark.condition = input.condition;
  if (input.grade) bookmark.grade = input.grade;
  saveBookmarks(storage, [bookmark, ...list]);
  return bookmark;
}

export function bookmarkFromOffer(offer: Offer, note: string = ''): NewBookmark {
  return {
    title: offer.title,
    retailer: offer.retailer,
    price: offer.price,
    url: offer.url,
    image: offer.image,
    ...(offer.condition ? { condition: offer.condition } : {}),
    ...(offer.grade ? { grade: offer.grade } : {}),
    note,
    checkedAt: offer.checkedAt,
  };
}

export function updateBookmark(
  storage: StorageLike,
  id: string,
  patch: Partial<Pick<Bookmark, 'note' | 'priceNow' | 'price' | 'checkedAt' | 'title'>>,
): Bookmark | null {
  const list = loadBookmarks(storage);
  const item = list.find((b) => b.id === id);
  if (!item) return null;
  if (patch.title !== undefined) item.title = patch.title;
  if (patch.note !== undefined) item.note = patch.note;
  if (patch.price !== undefined) {
    if (!Number.isFinite(patch.price) || patch.price <= 0) throw new Error('Price must be more than $0.');
    item.price = patch.price;
  }
  if (patch.priceNow !== undefined) {
    if (!Number.isFinite(patch.priceNow) || patch.priceNow <= 0) throw new Error('Price must be more than $0.');
    item.priceNow = patch.priceNow;
  }
  if (patch.checkedAt !== undefined) item.checkedAt = patch.checkedAt;
  saveBookmarks(storage, list);
  return item;
}

export function removeBookmark(storage: StorageLike, id: string): Bookmark[] {
  const next = loadBookmarks(storage).filter((b) => b.id !== id);
  saveBookmarks(storage, next);
  return next;
}

/** Sort bookmarks by current price and show how far each one is from the best price. */
export function compareBookmarks(bookmarks: Bookmark[]): BookmarkComparison {
  const priceOf = (b: Bookmark) => (Number.isFinite(b.priceNow) ? b.priceNow : b.price);
  const sortedBase = [...bookmarks].sort((a, b) => priceOf(a) - priceOf(b) || a.title.localeCompare(b.title));
  const best = sortedBase.length ? priceOf(sortedBase[0]) : 0;
  const highest = sortedBase.length ? priceOf(sortedBase[sortedBase.length - 1]) : 0;
  const sorted: ComparedBookmark[] = sortedBase.map((b, index) => {
    const current = priceOf(b);
    return {
      ...b,
      rank: index + 1,
      diffFromBest: Math.round((current - best) * 100) / 100,
      dropSinceSave: Math.round((b.price - current) * 100) / 100,
    };
  });
  return {
    sorted,
    bestId: sorted.length ? sorted[0].id : null,
    count: sorted.length,
    total: Math.round(sorted.reduce((sum, b) => sum + priceOf(b), 0) * 100) / 100,
    highest,
    spread: Math.round((highest - best) * 100) / 100,
  };
}
