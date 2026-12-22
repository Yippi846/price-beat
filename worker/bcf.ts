/** BCF (bcf.com.au): server-rendered search page product tiles. */
import { fetchSrgSearch } from './srg.js';
import type { Offer } from './shared.js';

export function fetchBCF(query: string): Promise<Offer[]> {
  return fetchSrgSearch({ base: 'https://www.bcf.com.au', retailer: 'bcf' }, query);
}
