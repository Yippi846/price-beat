import { formatAud, timeAgo } from '../lib/format';
import { openExternal } from '../lib/native';
import type { ProductGroup } from '../lib/offers';
import { RETAILER_IDS, retailerName } from '../lib/policies';
import type { RetailerId, SearchResponse } from '../lib/types';
import { Icon } from './Icon';

export interface LinkBlocked {
  reason: string;
  searchUrl: string;
  retailer?: RetailerId;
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

const EXAMPLES = ['AirPods Pro 3', 'Sony WH-1000XM5', 'Hisense 55 inch TV'];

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
  const blockedRetailers = response
    ? RETAILER_IDS.map((id) => response.retailers[id]).filter((r) => r.status === 'blocked')
    : [];
  const unavailableRetailers = response
    ? RETAILER_IDS.filter((id) => response.retailers[id].status === 'unavailable')
    : [];

  return (
    <section className="stack" aria-label="Find prices">
      <div>
        <p className="eyebrow">Find a better price</p>
        <h1 className="page-title">What are you buying?</h1>
        <p className="muted">Type a product name or model number. Paste a JB Hi-Fi or The Good Guys product link to check that exact item.</p>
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
            {groups.map((group) => (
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
                    <span className="muted small">Lowest live price found</span>
                  </span>
                </button>

                <div className="offer-lines">
                  {group.offers.map((offer) => (
                    <div className="offer-line" key={`${offer.retailer}-${offer.url}`}>
                      <span>{retailerName(offer.retailer)}</span>
                      <span>
                        {formatAud(offer.price)}
                        {offer.available === false && <span className="muted small"> · stock not shown</span>}
                      </span>
                    </div>
                  ))}
                </div>

                <button type="button" className="btn btn-block" onClick={() => onOpenGroup(group.key)}>
                  Price beat check &amp; details
                </button>
              </article>
            ))}
          </div>

          {unavailableRetailers.length > 0 && (
            <div className="notice">
              {unavailableRetailers.map((id) => `Could not read ${retailerName(id)} prices right now.`).join(' ')} Use the retailer links below.
            </div>
          )}

          {blockedRetailers.length > 0 && (
            <div className="card stack">
              <p className="eyebrow">Blocked retailers</p>
              <p className="muted" style={{ margin: 0 }}>
                These shops block automated price reads. Price Beat shows a direct search link instead of a guessed price.
              </p>
              {RETAILER_IDS.filter((id) => response.retailers[id].status === 'blocked').map((id) => {
                const result = response.retailers[id];
                return (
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
                );
              })}
            </div>
          )}
        </>
      )}

      <p className="muted tiny footnote">
        Live prices come from the retailer websites and can change at any time. Always check the price and stock on the retailer page before you buy.
      </p>
    </section>
  );
}
