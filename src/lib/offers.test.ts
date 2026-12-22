import { describe, expect, it } from 'vitest';
import { conditionLabel, groupOffers, offersForGroup, type ManualPrice } from './offers';
import type { Offer, ShopId } from './types';

function offer(retailer: ShopId, title: string, price: number, extra: Partial<Offer> = {}): Offer {
  return {
    retailer,
    title,
    price,
    url: `https://example.com/${retailer}/${encodeURIComponent(title)}`,
    checkedAt: '2026-12-22T10:00:00.000Z',
    source: 'live',
    condition: 'new',
    ...extra,
  };
}

describe('groupOffers across shops', () => {
  it('groups the same title from different shops and picks the lowest price', () => {
    const groups = groupOffers([
      offer('jb', 'Apple AirPods Pro 3', 318, { url: 'https://jb/airpods' }),
      offer('officeworks', 'Apple AirPods Pro 3', 317, { url: 'https://ow/airpods' }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].lowest).toBe(317);
    expect(groups[0].offers.map((o) => o.retailer)).toEqual(['officeworks', 'jb']);
  });

  it('joins a CeX graded title to the new-stock group and keeps the used label', () => {
    const groups = groupOffers([
      offer('jb', 'Apple AirPods Pro 3', 318),
      offer('cex', 'Apple AirPods Pro 3 A3063+A3064 In-Ear (USB-C MagSafe Case A3122)', 280, {
        condition: 'used',
        grade: 'B',
      }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBe('Apple AirPods Pro 3');
    expect(groups[0].lowest).toBe(280);
    expect(groups[0].offers[0].condition).toBe('used');
    expect(groups[0].offers[0].grade).toBe('B');
    expect(groups[0].cheapestNew?.retailer).toBe('jb');
    expect(groups[0].cheapestNew?.price).toBe(318);
  });

  it('keeps different models apart when the extra word is a model number', () => {
    const groups = groupOffers([
      offer('jb', 'Apple AirPods Pro', 249),
      offer('jb', 'Apple AirPods Pro 3', 318),
      offer('jb', 'Apple AirPods 4', 179),
    ]);
    expect(groups).toHaveLength(3);
  });

  it('keeps different numbered models apart', () => {
    const groups = groupOffers([
      offer('jb', 'Sony WH-1000XM5 Wireless Headphones', 399),
      offer('officeworks', 'Sony WH-1000XM4 Wireless Headphones', 349),
    ]);
    expect(groups).toHaveLength(2);
  });

  it('groups shop titles that differ after the model number', () => {
    const groups = groupOffers([
      offer('tgg', 'Sony WH-1000XM5 Noise Cancelling Headphones', 369),
      offer('jb', 'Sony WH-1000XM5 Premium Noise Cancelling Headphones', 369),
      offer('officeworks', 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones Black', 368),
      offer('cex', 'Sony WH-1000XM5 Wireless Noise-Canceling Over-Ears - Black', 260, {
        condition: 'used',
        grade: 'B',
      }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].lowest).toBe(260);
    expect(groups[0].offers.map((o) => o.retailer)).toEqual(['cex', 'officeworks', 'tgg', 'jb']);
    expect(groups[0].cheapestNew?.price).toBe(368);
  });

  it('keeps different colours apart when both titles name a colour', () => {
    const groups = groupOffers([
      offer('officeworks', 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones Black', 368),
      offer('officeworks', 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones Silver', 368),
      offer('cex', 'Sony WH-1000XM5 Wireless Noise-Cancelling Over-Ears - Silver', 250, {
        condition: 'used',
        grade: 'C',
      }),
    ]);
    expect(groups).toHaveLength(2);
    const silver = groups.find((g) => g.offers.some((o) => o.retailer === 'cex'));
    expect(silver?.lowest).toBe(250);
  });

  it('keeps different game years apart', () => {
    const groups = groupOffers([
      offer('jb', 'EA Sports FC 26 PlayStation 5', 39),
      offer('jb', 'EA Sports FC 25 PlayStation 5', 29),
    ]);
    expect(groups).toHaveLength(2);
  });
});

describe('conditionLabel', () => {
  it('labels new, used with grade, and typed prices clearly', () => {
    expect(conditionLabel(offer('jb', 'X', 10))).toBe('New');
    expect(conditionLabel(offer('cex', 'X', 10, { condition: 'used', grade: 'B' }))).toBe('Used (second-hand) · Grade B');
    expect(conditionLabel(offer('cex', 'X', 10, { condition: 'used', grade: 'C' }))).toBe('Used (second-hand) · Grade C');
    expect(conditionLabel(offer('cex', 'X', 10, { condition: 'used' }))).toBe('Used (second-hand)');
    expect(conditionLabel(offer('hn', 'X', 10, { source: 'manual' }))).toBe('Price you entered');
  });
});

describe('offersForGroup', () => {
  it('adds typed prices for shops without a live offer', () => {
    const groups = groupOffers([offer('jb', 'Sony WH-1000XM5', 399)]);
    const urls = {} as Record<ShopId, string>;
    const manual: Record<string, ManualPrice> = {
      [`${groups[0].key}|hn`]: { price: 379, checkedAt: '2026-12-22T11:00:00.000Z' },
    };
    const list = offersForGroup(groups[0], manual, urls);
    expect(list.map((o) => o.retailer)).toEqual(['hn', 'jb']);
    expect(list[0].source).toBe('manual');
    expect(list[0].condition).toBe('new');
  });
});
