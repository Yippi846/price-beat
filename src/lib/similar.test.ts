import { describe, expect, it } from 'vitest';
import { classifyMatch, findCheaperSimilar, normaliseTitle, titleKey } from './similar';
import type { Offer } from './types';

function offer(retailer: Offer['retailer'], title: string, price: number, url = `https://example.com/${encodeURIComponent(title)}`): Offer {
  return { retailer, title, price, url, checkedAt: '2026-12-22T10:00:00.000Z', source: 'live' };
}

describe('title matching', () => {
  it('normalises titles for grouping', () => {
    expect(normaliseTitle('Apple AirPods\u00a0Pro 3')).toBe('apple airpods pro 3');
    expect(titleKey('Sony WH-1000XM5 Wireless Headphones')).toBe(titleKey('sony wh 1000xm5 wireless headphones'));
  });

  it('finds older and standard models', () => {
    expect(classifyMatch('Apple AirPods Pro 3', 'Apple AirPods Pro 3')?.kind).toBe('same');
    expect(classifyMatch('Apple AirPods Pro 3', 'Apple AirPods Pro 2')?.kind).toBe('older-model');
    expect(classifyMatch('Apple AirPods Pro 3', 'Apple AirPods 5')?.label).toContain('Standard model');
    expect(classifyMatch('Sony WH-1000XM5', 'Sony WH-1000XM4')?.kind).toBe('older-model');
  });

  it('finds close equivalents but ignores unrelated items', () => {
    expect(classifyMatch('Sony WH-1000XM5 Wireless Headphones', 'Sony WH-1000XM5 Wireless Headphones Black')?.kind).toBe('similar');
    expect(classifyMatch('Apple AirPods Pro 3', 'Samsung Galaxy S26 Ultra')).toBeNull();
  });
});

describe('findCheaperSimilar', () => {
  it('returns only cheaper matching items, cheapest first, without duplicates', () => {
    const target = offer('jb', 'Apple AirPods Pro 3', 318);
    const all: Offer[] = [
      target,
      offer('tgg', 'Apple AirPods Pro 3', 319),
      offer('tgg', 'Apple AirPods Pro 2', 279, 'https://example.com/pro2'),
      offer('jb', 'Apple AirPods 5', 219),
      offer('tgg', 'Apple AirPods 5', 225, 'https://example.com/air5-tgg'),
      offer('jb', 'Samsung Galaxy S26 Ultra', 1999),
    ];
    const similar = findCheaperSimilar(target, all);
    expect(similar.map((item) => item.offer.title)).toEqual(['Apple AirPods 5', 'Apple AirPods Pro 2']);
    expect(similar[0].match.kind).toBe('older-model');
    expect(similar[1].match.kind).toBe('older-model');
    expect(similar.every((item) => item.offer.price < target.price)).toBe(true);
  });

  it('respects the limit and handles an empty pool', () => {
    const target = offer('jb', 'Apple AirPods Pro 3', 318);
    expect(findCheaperSimilar(target, [])).toEqual([]);
    const many: Offer[] = ['AirPods 1', 'AirPods 2', 'AirPods 3', 'AirPods 4', 'AirPods 5'].map((name, index) =>
      offer('tgg', `Apple ${name}`, 100 + index),
    );
    expect(findCheaperSimilar(target, many, 2)).toHaveLength(2);
  });
});
