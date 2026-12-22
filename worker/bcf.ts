export function fetchBCF(query: string): Promise<Offer[]> {
  return fetchSrgSearch({ base: 'https://www.bcf.com.au', retailer: 'bcf' }, query);
}
