import { describe, expect, it } from 'vitest';
import { filterOffers, matchesSearch, searchTokens, wordMatches } from '../../worker/match';
import type { Offer } from '../../worker/shared';

function offer(title: string, price = 10): Offer {
  return { retailer: 'bcf', title, price, url: 'https://example.test/p/1', condition: 'new' };
}

describe('search matcher - MacBook vs Macpac', () => {
  it('never matches Macpac camping gear for a MacBook search', () => {
    expect(matchesSearch('MacBook', 'Macpac Wilderness Daypack')).toBe(false);
    expect(matchesSearch('MacBook', 'Macpac Supersonic 20L Daypack')).toBe(false);
    expect(matchesSearch('MacBook', 'Macpac Hiker Backpack')).toBe(false);
    expect(matchesSearch('MacBook', 'Caribee Komodo Team 42L Backpack')).toBe(false);
  });

  it('matches real MacBook titles, in any case', () => {
    expect(matchesSearch('MacBook', 'Apple MacBook Air 13-inch with M5 Chip')).toBe(true);
    expect(matchesSearch('MacBook', 'MacBook Pro 13')).toBe(true);
    expect(matchesSearch('macbook', 'Apple MacBook Pro 14-inch with M6 Chip')).toBe(true);
    expect(matchesSearch('MacBook', 'Macbook Neo 13" A18 Pro')).toBe(true);
  });

  it('filters a mixed shop list and counts the dropped suggestions', () => {
    const raw = [offer('Macpac Wilderness Daypack'), offer('Apple MacBook Air 13-inch'), offer('Apple Watch Cable')];
    const { items, dropped } = filterOffers('MacBook', raw);
    expect(items.map((o) => o.title)).toEqual(['Apple MacBook Air 13-inch']);
    expect(dropped).toBe(2);
  });
});

describe('search matcher - every word must match', () => {
  it('needs both words for a two-word search', () => {
    expect(matchesSearch('macbook air', 'Apple MacBook Air 13-inch')).toBe(true);
    expect(matchesSearch('macbook air', 'Apple MacBook Pro 14-inch')).toBe(false);
    expect(matchesSearch('coffee machine', 'Breville Barista Coffee Machine')).toBe(true);
    expect(matchesSearch('coffee machine', 'Breville Coffee Grinder')).toBe(false);
    expect(matchesSearch('chef knife', "Chef's Knife 20cm")).toBe(true);
    expect(matchesSearch('chef knife', 'Chef Hat')).toBe(false);
  });

  it('matches whole words and clear forms (plurals, model codes)', () => {
    expect(matchesSearch('tent', 'Coleman 4 Person Tent')).toBe(true);
    expect(matchesSearch('tent', 'Coleman Instant Up Tents')).toBe(true);
    expect(matchesSearch('tents', 'Coleman Instant Up Tent')).toBe(true);
    expect(matchesSearch('guitar', 'Fender Electric Guitar')).toBe(true);
    expect(matchesSearch('guitars', 'Fender Electric Guitar')).toBe(true);
    expect(matchesSearch('XM5', 'Sony WH-1000XM5 Wireless Headphones')).toBe(true);
    expect(matchesSearch('XM5', 'Sony WH-1000XM4 Wireless Headphones')).toBe(false);
    expect(matchesSearch('iPhone 15', 'Apple iPhone 15 128GB')).toBe(true);
    expect(matchesSearch('iPhone 15', 'Apple iPhone 14 128GB')).toBe(false);
    expect(matchesSearch('EA FC 26', 'EA Sports FC 26')).toBe(true);
    expect(matchesSearch('EA FC 26', 'EA Sports FC 25')).toBe(false);
  });

  it('does not match on partial prefixes', () => {
    expect(matchesSearch('Mac', 'Macpac Wilderness Daypack')).toBe(false);
    expect(matchesSearch('Mac', 'Apple MacBook Air')).toBe(false);
    expect(matchesSearch('macp', 'Macpac Wilderness Daypack')).toBe(false);
    expect(matchesSearch('lap', 'Laptop Stand')).toBe(false);
    expect(matchesSearch('book', 'MacBook Air')).toBe(false);
    expect(wordMatches('mac', 'macpac')).toBe(false);
  });
});

describe('search matcher - typos and brands', () => {
  it('tolerates one wrong letter on words of 5+ letters', () => {
    expect(matchesSearch('macbok', 'Apple MacBook Air 13-inch')).toBe(true);
    expect(matchesSearch('appel', 'Apple iPhone 15 128GB')).toBe(true);
    expect(matchesSearch('samsng', 'Samsung Galaxy S24')).toBe(true);
    expect(matchesSearch('playsttion', 'PlayStation 5 Console')).toBe(true);
    expect(matchesSearch('airpds', 'Apple AirPods Pro 3')).toBe(true);
  });

  it('does not tolerate typos on short words or more than one letter', () => {
    expect(matchesSearch('tnet', 'Coleman Tent')).toBe(false);
    expect(matchesSearch('telt', 'Coleman Tent')).toBe(false);
    expect(matchesSearch('macbuuk', 'Apple MacBook Air')).toBe(false);
    expect(matchesSearch('macpac', 'Apple MacBook Air')).toBe(false);
  });

  it('never lets a typo or prefix match a different brand', () => {
    expect(matchesSearch('bose', 'Boss Katana Guitar Amp')).toBe(false);
    expect(matchesSearch('boss', 'Bose QuietComfort Headphones')).toBe(false);
    expect(matchesSearch('bose', 'Bose QuietComfort Headphones')).toBe(true);
    expect(matchesSearch('macbook', 'Macpac Wilderness Daypack')).toBe(false);
    expect(matchesSearch('macbook', 'Apple MacBook Air')).toBe(true);
    expect(matchesSearch('soony', 'Sony WH-1000XM5')).toBe(true);
    expect(matchesSearch('soony', 'Sanyo DVD Player')).toBe(false);
  });

  it('splits apostrophes and punctuation into simple words', () => {
    expect(searchTokens("Chef's Knife 20cm")).toEqual(['chefs', 'knife', '20cm']);
    expect(searchTokens('WH-1000XM5')).toEqual(['wh', '1000xm5']);
    expect(searchTokens('  ')).toEqual([]);
  });
});
