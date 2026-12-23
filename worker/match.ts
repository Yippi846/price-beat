/**
 * Strict product-title matching for shop search results.
 *
 * Shop search pages often return "suggestions": items that share only a
 * prefix or a category with the search (searching "MacBook" returns Macpac
 * camping packs, Apple Watch cables and powerbanks). This module keeps only
 * titles that really match the search:
 *
 *  - Every word in the search must appear in the product title as a whole
 *    word, or a clear form of it (plural: tent/tents, chef/chef's; a model
 *    code that ends in a digit word: xm5 in 1000xm5).
 *  - No prefix matching ("mac" does not match "macpac", "mac" or "macbook"
 *    only match a title word that is the whole word or a plural).
 *  - A word in the search of 5+ letters may have one typing mistake
 *    (edit distance 1, same first letter), as long as it does not turn into
 *    a different brand.
 */
import type { Offer } from './shared.js';

/** Lowercase, drop apostrophes, split on anything that is not a letter or digit. */
export function searchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u2019']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

/** Brand words that must never be reached through a typo match. */
export const BRANDS = new Set([
  'apple', 'samsung', 'sony', 'bose', 'boss', 'dyson', 'miele', 'asko', 'jbl', 'lg', 'hp', 'dell',
  'lenovo', 'asus', 'acer', 'msi', 'microsoft', 'google', 'garmin', 'canon', 'nikon', 'panasonic',
  'philips', 'hisense', 'tcl', 'oppo', 'xiaomi', 'huawei', 'motorola', 'nokia', 'logitech', 'razer',
  'corsair', 'kingston', 'sandisk', 'seagate', 'wd', 'tp', 'netgear', 'dlink', 'belkin', 'anker',
  'ugreen', 'jabra', 'sennheiser', 'audiotechnica', 'shure', 'roland', 'yamaha', 'fender',
  'gibson', 'ibanez', 'epiphone', 'squier', 'makita', 'dewalt', 'bosch', 'ryobi', 'milwaukee',
  'ozito', 'honda', 'weber', 'coleman', 'yeti', 'macpac', 'anaconda', 'bcf', 'rebel', 'nike',
  'adidas', 'puma', 'asics', 'balance', 'under', 'armour', 'north', 'face',
  'patagonia', 'caribee', 'thule', 'cygnett', 'breville', 'sunbeam', 'tefal', 'kambrook',
  'delonghi', 'nespresso', 'keurig', 'smeg', 'fisher', 'paykel', 'electrolux', 'westinghouse',
  'haier', 'chiq', 'teac', 'sanyo', 'sharp', 'tcl', 'hisense', 'bose', 'sonos', 'harman', 'kogan',
  'amazon', 'ebay', 'officeworks', 'jbhifi', 'goodguys', 'harvey', 'norman', 'bing', 'lee',
]);

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    const diff: number[] = [];
    for (let i = 0; i < la; i += 1) {
      if (a[i] !== b[i]) {
        diff.push(i);
        if (diff.length > 2) return false;
      }
    }
    if (diff.length === 0) return true;
    if (diff.length === 1) return true;
    // Two swapped letters next to each other (for example "appel" for "apple").
    const [i, j] = diff;
    return j === i + 1 && a[i] === b[j] && a[j] === b[i];
  }
  const [short, long] = la < lb ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = 0;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i += 1;
      j += 1;
    } else {
      skipped += 1;
      if (skipped > 1) return false;
      j += 1;
    }
  }
  return true;
}

function isPluralForm(queryWord: string, titleWord: string): boolean {
  if (titleWord === `${queryWord}s` || titleWord === `${queryWord}es`) return true;
  if (queryWord.endsWith('s') && titleWord === queryWord.slice(0, -1)) return true;
  if (queryWord.endsWith('es') && titleWord === queryWord.slice(0, -2)) return true;
  return false;
}

/** A typo match is one wrong letter on a 5+ letter word with the same first letter. */
function isTypoMatch(queryWord: string, titleWord: string): boolean {
  if (queryWord.length < 5 || titleWord.length < 4) return false;
  if (queryWord[0] !== titleWord[0]) return false;
  if (/\d/.test(queryWord) || /\d/.test(titleWord)) return false;
  // Never reach a different brand through a typo.
  if (BRANDS.has(titleWord)) {
    if (queryWord === titleWord) return false;
    for (const brand of BRANDS) {
      if (brand === titleWord) continue;
      if (queryWord === brand || (brand[0] === queryWord[0] && editDistanceAtMostOne(queryWord, brand))) {
        return false;
      }
    }
  }
  return editDistanceAtMostOne(queryWord, titleWord);
}

/** True when one word from the search appears in a title word. */
export function wordMatches(queryWord: string, titleWord: string): boolean {
  if (!queryWord || !titleWord) return false;
  if (titleWord === queryWord) return true;
  if (isPluralForm(queryWord, titleWord)) return true;
  // Model code at the end of a longer title word: "xm5" in "1000xm5", "wh1000xm5".
  if (queryWord.length >= 3 && /\d/.test(queryWord) && titleWord.length > queryWord.length && titleWord.endsWith(queryWord)) {
    return true;
  }
  return isTypoMatch(queryWord, titleWord);
}

/**
 * True only when every word in the search appears in the product title.
 * A two-word search like "macbook air" needs both words.
 */
export function matchesSearch(query: string, title: string): boolean {
  const queryWords = searchTokens(query);
  if (queryWords.length === 0) return true;
  const titleWords = searchTokens(title);
  if (titleWords.length === 0) return false;
  return queryWords.every((queryWord) => titleWords.some((titleWord) => wordMatches(queryWord, titleWord)));
}

/** Keep only offers whose title really matches the search, and count what was dropped. */
export function filterOffers(query: string, offers: Offer[]): { items: Offer[]; dropped: number } {
  const items = offers.filter((offer) => matchesSearch(query, offer.title));
  return { items, dropped: offers.length - items.length };
}
