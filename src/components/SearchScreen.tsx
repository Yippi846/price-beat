import { formatAud, timeAgo } from '../lib/format';
import { openExternal } from '../lib/native';
import { conditionLabel, type ProductGroup } from '../lib/offers';
import { RETAILER_IDS, retailerName, SHOP_IDS, SHOPS } from '../lib/policies';
import type { RetailerFetchResult, SearchResponse, ShopId } from '../lib/types';
import { Icon } from './Icon';

export interface LinkBlocked {
  reason: string;
  searchUrl: string;
  retailer?: ShopId;
}

interface Props {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: () => void;
  onPickExample: (value: string) => void;
  loading: boolean;
  error: string | null;
  response: SearchResponse | null;
  groups: ProductGroup[];
  onOpenGroup: (key: string) => void;
  linkBlocked: LinkBlocked | null;
}

const EXAMPLES = ['AirPods Pro 3', 'Sony WH-1000XM5', 'EA Sports FC 26'];

export function SearchScreen({
  query,
  onQueryChange,
  onSubmit,
  onPickExample,
  loading,
  error,
  response,
  groups,
  onOpenGroup,
  linkBlocked,
}: Props) {
  const results: Array<{ id: ShopId; result: RetailerFetchResult }> = response
    ? SHOP_IDS.map((id) => ({ id, result: response.retailers[id] }))
    : [];
  const blockedShops = results.filter((entry) => entry.result.status === 'blocked');
  const unavailableShops = results.filter((entry) => entry.result.status === 'unavailable');
  const liveEntries = results.filter((entry) => SHOPS[entry.id].live);
  const liveShopNames = SHOP_IDS.filter((id) => SHOPS[id].live).map(retailerName).join(', ');
  const priceBeatNames = RETAILER_IDS.map(retailerName).join(', ');

  return (
    <section className="stack" aria-label="Find prices">
      <div>
        <p className="eyebrow">Find a better price</p>
        <h1 className="page-title">What are you buying?</h1>
        <p className="muted">
          Type a product name or model number. Paste a JB Hi-Fi, The Good Guys or CeX product link to check that exact item.
        </p>
      </div>

      <form
        className="search-form"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <label className="sr-only" htmlFor="search-input">
          Product name, model number or link
        </label>
        <input
          id="search-input"
          className="input"
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="e.g. AirPods Pro 3, WH-1000XM5 or a link"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
          <Icon name="search" />
          {loading ? 'Checking prices…' : 'Check prices'}
        </button>
      </form>

      <div className="chips" aria-label="Examples">
        {EXAMPLES.map((example) => (
          <button key={example} type="button" className="chip" onClick={() => onPickExample(example)} disabled={loading}>
            {example}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice-warn" role="alert">
          {error}
        </div>
      )}

      {linkBlocked && (
        <div className="card stack" role="status">
          <p className="eyebrow">Retailer blocks price reads</p>
          <p style={{ margin: 0 }}>
            {linkBlocked.reason} This app will not guess the price. Open the retailer page to see it, then type the price into the price-beat check.
          </p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => void openExternal(linkBlocked.searchUrl)}>
            <Icon name="open" />
            Open retailer page
          </button>
        </div>
      )}

      {response && (
        <>
          <div className="result-meta">
            <span className="pill pill-accent">Checked {timeAgo(response.checkedAt)}</span>
            <span className="muted small">Results for “{response.query}”</span>
          </div>

          {groups.length === 0 && (
            <div className="card stack">
              <p style={{ margin: 0, fontWeight: 700 }}>No live prices found for that search.</p>
              <p className="muted" style={{ margin: 0 }}>
                Try a shorter name or the model number. You can also open a retailer search link below and add a price you see.
              </p>
            </div>
          )}

          <div className="stack">
            {groups.map((group) => {
              const cheapest = group.offers[0];
              const newBest = group.cheapestNew;
              return (
                <article key={group.key} className="card result-card">
                  <button type="button" className="result-top" onClick={() => onOpenGroup(group.key)}>
                    {group.image ? (
                      <img className="thumb" src={group.image} alt="" loading="lazy" />
                    ) : (
                      <span className="thumb thumb-fallback" aria-hidden="true">
                        {group.title.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="result-info">
                      <span className="result-title">{group.title}</span>
                      <span className="result-price">{formatAud(group.lowest)}</span>
                      <span className="muted small">
                        Lowest price found · {retailerName(cheapest.retailer)} ·{' '}
                        <span className={cheapest.condition === 'used' ? 'cond-used' : ''}>{conditionLabel(cheapest)}</span>
                      </span>
                      {cheapest.condition === 'used' && newBest && (
                        <span className="muted small">
                          Cheapest new: {formatAud(newBest.price)} at {retailerName(newBest.retailer)}
                        </span>
                      )}
                    </span>
                  </button>

                  <div className="offer-lines">
                    {group.offers.map((offer) => (
                      <div className="offer-line" key={`${offer.retailer}-${offer.url}`}>
                        <span>
                          {retailerName(offer.retailer)}
                          <span className={offer.condition === 'used' ? 'cond-used' : 'muted'}>
                            {' '}
                            · {conditionLabel(offer)}
                          </span>
                        </span>
                        <span className="offer-price">{formatAud(offer.price)}</span>
                      </div>
                    ))}
                  </div>

                  <button type="button" className="btn btn-block" onClick={() => onOpenGroup(group.key)}>
                    Price beat check &amp; details
                  </button>
                </article>
              );
            })}
          </div>

          <details className="card">
            <summary style={{ fontWeight: 700 }}>What we searched</summary>
            <p className="muted small" style={{ margin: '8px 0 0' }}>
              Search term sent to every shop: <strong>“{response.query}”</strong>. A shop is shown only when the product title has
              every word you typed. Here is what each live shop matched it to.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {liveEntries.map(({ id, result }) => {
                const titles =
                  result.matched && result.matched.length > 0
                    ? result.matched
                    : result.items.slice(0, 3).map((offer) => offer.title);
                const more = result.items.length > titles.length ? ` (+${result.items.length - titles.length} more)` : '';
                return (
                  <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 1, paddingTop: 6, borderTop: '1px solid var(--line)' }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{retailerName(id)}</span>
                    <span className="muted small">
                      {result.status === 'ok'
                        ? titles.length > 0
                          ? `Searched “${result.searchedFor ?? response.query}” · Matched: ${titles.join('; ')}${more}`
                          : `Searched “${result.searchedFor ?? response.query}” · No real match. ${
                              result.dropped && result.dropped > 0
                                ? `Shop returned ${result.dropped} unrelated item${result.dropped === 1 ? '' : 's'}, none shown.`
                                : 'Shop returned no item.'
                            }`
                        : `Searched “${result.searchedFor ?? response.query}” · Price could not be read.`}
                    </span>
                  </div>
                );
              })}
            </div>
            {blockedShops.length > 0 && (
              <p className="muted tiny" style={{ margin: '8px 0 0' }}>
                Blocked shops ({blockedShops.length}) were sent the same term “{response.query}”, but the app cannot read their
                prices.
              </p>
            )}
          </details>

          <p className="muted small" style={{ margin: 0 }}>
            Live prices come from {liveShopNames}. CeX sells second-hand goods, so its prices show the grade and are marked used.
            A used price is not like-for-like with new stock. Price-beat checks cover only {priceBeatNames}, using their own
            published policies.
          </p>

          {unavailableShops.length > 0 && (
            <div className="notice">
              {unavailableShops.map(({ id, result }) => `${retailerName(id)} prices could not be read right now. ${result.reason ?? ''}`).join(' ')}
            </div>
          )}

          {blockedShops.length > 0 && (
            <details className="card blocked-card">
              <summary>
                Shops that block price reads ({blockedShops.length})
              </summary>
              <p className="muted small" style={{ margin: '8px 0 0' }}>
                These shops block automated price reads. Price Beat shows a direct search link instead of a guessed price. Open the
                link, then type the price you see on the product page to use it in the check.
              </p>
              {blockedShops.map(({ id, result }) => (
                <div className="blocked-row" key={id}>
                  <div>
                    <strong>{retailerName(id)}</strong>
                    <p className="muted small" style={{ margin: '2px 0 0' }}>
                      {result.reason}
                    </p>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => void openExternal(result.searchUrl)}>
                    <Icon name="open" size={18} />
                    Search site
                  </button>
                </div>
              ))}
            </details>
          )}
        </>
      )}

      <p className="muted tiny footnote">
        Live prices come from the retailer websites and can change at any time. Always check the price, condition and stock on the
        retailer page before you buy.
      </p>
    </section>
  );
}
