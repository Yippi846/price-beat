import { describe, expect, it } from 'vitest';
import {
  BOOKMARKS_KEY,
  addBookmark,
  bookmarkFromOffer,
  compareBookmarks,
  loadBookmarks,
  removeBookmark,
  saveBookmarks,
  updateBookmark,
  type StorageLike,
} from './bookmarks';
import type { Offer } from './types';

class MemoryStorage implements StorageLike {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

const offer: Offer = {
  retailer: 'jb',
  title: 'Example Headphones',
  price: 318,
  url: 'https://www.jbhifi.com.au/products/example-headphones',
  image: 'https://example.com/image.jpg',
  available: true,
  checkedAt: '2026-12-22T10:00:00.000Z',
  source: 'live',
};

const otherOffer: Offer = {
  ...offer,
  retailer: 'tgg',
  price: 299,
  url: 'https://www.thegoodguys.com.au/example-headphones',
};

describe('bookmark storage', () => {
  it('starts empty', () => {
    const storage = new MemoryStorage();
    expect(loadBookmarks(storage)).toEqual([]);
  });

  it('saves a product with the price seen, note and dates', () => {
    const storage = new MemoryStorage();
    const saved = addBookmark(storage, bookmarkFromOffer(offer, 'For the trip'), 1_800_000_000_000);
    expect(saved.title).toBe('Example Headphones');
    expect(saved.retailer).toBe('jb');
    expect(saved.price).toBe(318);
    expect(saved.priceNow).toBe(318);
    expect(saved.note).toBe('For the trip');
    expect(saved.checkedAt).toBe('2026-12-22T10:00:00.000Z');
    expect(saved.savedAt).toBe(new Date(1_800_000_000_000).toISOString());

    const loaded = loadBookmarks(storage);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toEqual(saved);
  });

  it('keeps data after a reload from the same storage', () => {
    const storage = new MemoryStorage();
    addBookmark(storage, { title: 'Product A', retailer: 'jb', price: 100, url: 'https://example.com/a' });
    const raw = storage.getItem(BOOKMARKS_KEY);
    expect(raw).toBeTruthy();
    const secondReader = new MemoryStorage();
    secondReader.setItem(BOOKMARKS_KEY, raw as string);
    expect(loadBookmarks(secondReader)).toHaveLength(1);
  });

  it('updates the price and keeps the note when the same product is saved again', () => {
    const storage = new MemoryStorage();
    const first = addBookmark(storage, { title: 'Product A', retailer: 'jb', price: 100, url: 'https://example.com/a', note: 'Keep this' });
    const second = addBookmark(storage, { title: 'Product A', retailer: 'jb', price: 90, url: 'https://example.com/a' });
    expect(second.id).toBe(first.id);
    expect(loadBookmarks(storage)).toHaveLength(1);
    expect(second.price).toBe(90);
    expect(second.priceNow).toBe(90);
    expect(second.note).toBe('Keep this');
  });

  it('treats the same product at a different retailer as a separate bookmark', () => {
    const storage = new MemoryStorage();
    addBookmark(storage, bookmarkFromOffer(offer));
    addBookmark(storage, bookmarkFromOffer({ ...offer, retailer: 'tgg' }));
    expect(loadBookmarks(storage)).toHaveLength(2);
  });

  it('rejects a blank title or a price of zero', () => {
    const storage = new MemoryStorage();
    expect(() => addBookmark(storage, { title: '   ', retailer: 'jb', price: 10, url: 'https://example.com/x' })).toThrow();
    expect(() => addBookmark(storage, { title: 'Thing', retailer: 'jb', price: 0, url: 'https://example.com/x' })).toThrow();
    expect(loadBookmarks(storage)).toHaveLength(0);
  });

  it('updates notes and the latest price', () => {
    const storage = new MemoryStorage();
    const saved = addBookmark(storage, { title: 'Thing', retailer: 'jb', price: 200, url: 'https://example.com/x', note: 'old' });
    const updated = updateBookmark(storage, saved.id, { note: 'new note', priceNow: 180, checkedAt: '2026-12-23T00:00:00.000Z' });
    expect(updated?.note).toBe('new note');
    expect(updated?.priceNow).toBe(180);
    expect(updated?.price).toBe(200);
    expect(updated?.checkedAt).toBe('2026-12-23T00:00:00.000Z');
    expect(updateBookmark(storage, 'missing-id', { note: 'x' })).toBeNull();
  });

  it('removes a bookmark', () => {
    const storage = new MemoryStorage();
    const a = addBookmark(storage, { title: 'A', retailer: 'jb', price: 10, url: 'https://example.com/a' });
    addBookmark(storage, { title: 'B', retailer: 'tgg', price: 20, url: 'https://example.com/b' });
    const left = removeBookmark(storage, a.id);
    expect(left).toHaveLength(1);
    expect(left[0].title).toBe('B');
  });

  it('ignores bad or old data in storage', () => {
    const storage = new MemoryStorage();
    storage.setItem(BOOKMARKS_KEY, 'not json');
    expect(loadBookmarks(storage)).toEqual([]);
    storage.setItem(BOOKMARKS_KEY, JSON.stringify([{ id: 1 }, { title: 'No price' }]));
    expect(loadBookmarks(storage)).toEqual([]);
    storage.setItem(BOOKMARKS_KEY, JSON.stringify({ nope: true }));
    expect(loadBookmarks(storage)).toEqual([]);
  });

  it('falls back to the saved price when priceNow is missing', () => {
    const storage = new MemoryStorage();
    const saved = addBookmark(storage, { title: 'A', retailer: 'jb', price: 42, url: 'https://example.com/a' });
    const withoutNow = { ...saved } as Record<string, unknown>;
    delete withoutNow.priceNow;
    storage.setItem(BOOKMARKS_KEY, JSON.stringify([withoutNow]));
    expect(loadBookmarks(storage)[0].priceNow).toBe(42);
  });
});

describe('compareBookmarks', () => {
  it('handles an empty list', () => {
    expect(compareBookmarks([])).toEqual({
      sorted: [],
      bestId: null,
      count: 0,
      total: 0,
      highest: 0,
      spread: 0,
    });
  });

  it('sorts by latest price, picks the best and shows the difference', () => {
    const storage = new MemoryStorage();
    const a = addBookmark(storage, { title: 'Cheap TV', retailer: 'jb', price: 500, url: 'https://example.com/tv' });
    const b = addBookmark(storage, { title: 'Nice TV', retailer: 'tgg', price: 900, url: 'https://example.com/tv2' });
    const c = addBookmark(storage, { title: 'Mid TV', retailer: 'jb', price: 700, url: 'https://example.com/tv3' });
    updateBookmark(storage, b.id, { priceNow: 650 });

    const result = compareBookmarks(loadBookmarks(storage));
    expect(result.sorted.map((item) => item.title)).toEqual(['Cheap TV', 'Nice TV', 'Mid TV']);
    expect(result.bestId).toBe(a.id);
    expect(result.count).toBe(3);
    expect(result.sorted[0].diffFromBest).toBe(0);
    expect(result.sorted[1].diffFromBest).toBe(150);
    expect(result.sorted[1].dropSinceSave).toBe(250);
    expect(result.sorted[2].diffFromBest).toBe(200);
    expect(result.sorted[2].id).toBe(c.id);
    expect(result.total).toBe(1850);
    expect(result.highest).toBe(700);
    expect(result.spread).toBe(200);
  });

  it('sorts two equal prices by title without crashing', () => {
    const storage = new MemoryStorage();
    addBookmark(storage, { title: 'Zed', retailer: 'jb', price: 100, url: 'https://example.com/z' });
    addBookmark(storage, { title: 'Alpha', retailer: 'tgg', price: 100, url: 'https://example.com/a' });
    const result = compareBookmarks(loadBookmarks(storage));
    expect(result.sorted.map((item) => item.title)).toEqual(['Alpha', 'Zed']);
    expect(result.spread).toBe(0);
  });

  it('saveBookmarks writes the list that loadBookmarks reads back', () => {
    const storage = new MemoryStorage();
    const saved = addBookmark(storage, { title: 'One', retailer: 'bing', price: 12.5, url: 'https://example.com/1' });
    saveBookmarks(storage, [saved]);
    expect(loadBookmarks(storage)).toEqual([saved]);
  });
});

describe('bookmarkFromOffer', () => {
  it('copies title, price, retailer, url, image and checked time', () => {
    expect(bookmarkFromOffer(otherOffer, 'note')).toEqual({
      title: 'Example Headphones',
      retailer: 'tgg',
      price: 299,
      url: 'https://www.thegoodguys.com.au/example-headphones',
      image: 'https://example.com/image.jpg',
      note: 'note',
      checkedAt: '2026-12-22T10:00:00.000Z',
    });
  });
});
