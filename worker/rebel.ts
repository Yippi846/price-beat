/** Rebel Sport (rebelsport.com.au): server-rendered search page product tiles. */
import { fetchSrgSearch } from './srg.js';
import type { Offer } from './shared.js';

export function fetchRebel(query: string): Promise<Offer[]> {
  return fetchSrgSearch({ base: 'https://www.rebelsport.com.au', retailer: 'rebel' }, query);
}
