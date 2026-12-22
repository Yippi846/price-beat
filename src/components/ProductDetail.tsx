import { useId, useMemo, useState } from 'react';
import { formatAud, parsePrice, timeAgo } from '../lib/format';
import { openExternal } from '../lib/native';
import { brandOf, offersForGroup, type ManualPrice, type ProductGroup } from '../lib/offers';
import { directSearchUrl, RETAILER_IDS, retailerName } from '../lib/policies';
import { findCheaperSimilar } from '../lib/similar';
import type { Offer, RetailerFetchResult, RetailerId } from '../lib/types';
import { Icon } from './Icon';
import { PriceBeatPanel } from './PriceBeatPanel';

interface RowProps {
  id: RetailerId;
  offer?: Offer;
  info?: RetailerFetchResult;
  searchUrl: string;
  onSetManual: (retailer: RetailerId, price: number | null) => void;
  onSave: (offer: Offer) => void;
  saved: boolean;
}

function RetailerRow({ id, offer, info, searchUrl, onSetManual, onSave, saved }: RowProps) {
  const uid = useId();
  const name = retailerName(id);
  const [draft, setDraft] = useState(offer?.source === 'manual' ? String(offer.price) : '');
  const [error, setError] = useState<string | null>(null);

  const submitManual = () => {
    const value = parsePrice(draft);
    if (value === null) {
      setError('Enter a price more than $0.');
      return;
    }
    setError(null);
    onSetManual(id, value);
  };

  if (offer) {
    return (
      <div className="retailer-row">
        <div className="retailer-head">
          <div>
            <div className="retailer-name">{name}</div>
            <div className="muted small">
              {offer.source === 'live' ? 'Live price' : 'Price you entered'} · checked {timeAgo(offer.checkedAt)}
            </div>
          </div>
          <div className="retailer-price">{formatAud(offer.price)}</div>
        </div>

        <div className="muted small">
          {offer.available === false
            ? 'Not shown as in stock. Check the retailer page.'
            : offer.available === true
              ? 'Shown as available on the retailer site.'
              : 'Stock not shown in the price feed.'}
        </div>

        <div className="row-actions">
          <button type="button" className="btn btn-sm" onClick={() => onSave(offer)}>
            <Icon name="bookmark" size={18} />
            {saved ? 'Saved' : 'Save'}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => void openExternal(offer.url)}>
            <Icon name="open" size={18} />
            Open
          </button>
        </div>

        {offer.source === 'manual' && (
          <div className="manual-form">
            <label className="sr-only" htmlFor={`${uid}-edit`}>
              Edit price at {name}
            </label>
            <input
              id={`${uid}-edit`}
              className="input"
              inputMode="decimal"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button type="button" className="btn btn-sm" onClick={submitManual}>
              Update
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setDraft('');
                setError(null);
                onSetManual(id, null);
              }}
            >
              Clear
            </button>
          </div>
        )}
        {error && <div className="notice notice-warn">{error}</div>}
      </div>
    );
  }

  return (
    <div className="retailer-row">
      <div className="retailer-head">
        <div className="retailer-name">{name}</div>
        <span className="pill">{info?.status === 'blocked' ? 'Blocks price reads' : 'No live price'}</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {info?.reason || `No live price found for this model at ${name}. Open the retailer search link to check.`}
      </p>
      <div className="row-actions">
        <button type="button" className="btn btn-sm" onClick={() => void openExternal(searchUrl)}>
          <Icon name="open" size={18} />
          Search {name}
        </button>
      </div>
      <div className="manual-form">
        <label className="sr-only" htmlFor={`${uid}-manual`}>
          Price you saw at {name}
        </label>
        <input
          id={`${uid}-manual`}
          className="input"
          inputMode="decimal"
          placeholder={`Price at ${name} (A$)`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="button" className="btn btn-sm btn-primary" onClick={submitManual}>
          Add price
        </button>
      </div>
      {error && <div className="notice notice-warn">{error}</div>}
    </div>
  );
}

interface Props {
  group: ProductGroup;
  allOffers: Offer[];
  retailers: Record<RetailerId, RetailerFetchResult>;
  manualPrices: Record<string, ManualPrice>;
  onSetManualPrice: (key: string, retailer: RetailerId, price: number | null) => void;
  onBack: () => void;
  onSave: (offer: Offer, note: string) => void;
  savedKeys: string[];
}

export function ProductDetail({
  group,
  allOffers,
  retailers,
  manualPrices,
  onSetManualPrice,
  onBack,
  onSave,
  savedKeys,
}: Props) {
  const [note, setNote] = useState('');

  const searchUrls = useMemo(() => {
    const map = {} as Record<RetailerId, string>;
    for (const id of RETAILER_IDS) map[id] = directSearchUrl(id, group.title);
    return map;
  }, [group.title]);

  const offers = useMemo(
    () => offersForGroup(group, manualPrices, searchUrls),
    [group, manualPrices, searchUrls],
  );

  const cheapest = offers[0];
  const brand = brandOf(group.title);
  const image = group.image ?? cheapest?.image;
  const similar = useMemo(() => (cheapest ? findCheaperSimilar(cheapest, allOffers) : []), [cheapest, allOffers]);
  const saved = cheapest ? savedKeys.includes(`${cheapest.retailer}|${cheapest.url}`) : false;

  return (
    <section className="stack" aria-label="Product details">
      <div className="detail-head">
        <button type="button" className="btn btn-sm btn-ghost" onClick={onBack}>
          <Icon name="back" size={20} />
          Back to results
        </button>
      </div>

      <div className="card stack">
        <div className="detail-product">
          {image ? (
            <img className="thumb thumb-lg" src={image} alt="" />
          ) : (
            <span className="thumb thumb-lg thumb-fallback" aria-hidden="true">
              {group.title.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div style={{ minWidth: 0 }}>
            <h2 className="detail-title">{group.title}</h2>
            {cheapest && (
              <div className="result-price">
                {formatAud(cheapest.price)}{' '}
                <span className="muted small" style={{ fontWeight: 500 }}>
                  lowest known · {retailerName(cheapest.retailer)}
                </span>
              </div>
            )}
            <div className="muted small">
              Prices checked {timeAgo(cheapest?.checkedAt ?? group.offers[0]?.checkedAt ?? new Date().toISOString())}
            </div>
          </div>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Prices for every big Australian retailer are below. Where a shop blocks price reads, open its link and type the price you see.
        </p>
      </div>

      <div className="stack" aria-label="Retailer prices">
        {RETAILER_IDS.map((id) => {
          const offer = offers.find((o) => o.retailer === id);
          return (
            <RetailerRow
              key={`${id}:${offer?.source ?? 'none'}:${offer?.price ?? ''}`}
              id={id}
              offer={offer}
              info={retailers[id]}
              searchUrl={searchUrls[id]}
              saved={offer ? savedKeys.includes(`${offer.retailer}|${offer.url}`) : false}
              onSetManual={(retailer, price) => onSetManualPrice(group.key, retailer, price)}
              onSave={(o) => onSave(o, '')}
            />
          );
        })}
      </div>

      <PriceBeatPanel title={group.title} brand={brand} offers={offers} />

      {similar.length > 0 && (
        <div className="card stack">
          <div>
            <p className="eyebrow">Cheaper or similar</p>
            <h3 className="card-title">Lower prices that may suit</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              Matched by name only. Check the specs before you switch.
            </p>
          </div>
          {similar.map(({ offer, match }) => (
            <div className="similar-row" key={`${offer.retailer}-${offer.url}`}>
              <div style={{ minWidth: 0 }}>
                <div className="similar-title">{offer.title}</div>
                <div className="muted small">
                  {retailerName(offer.retailer)} · <span className="tag">{match.label}</span>
                </div>
              </div>
              <div className="similar-right">
                <strong>{formatAud(offer.price)}</strong>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => void openExternal(offer.url)}>
                  <Icon name="open" size={18} />
                  Open
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {cheapest && (
        <div className="card stack">
          <div>
            <p className="eyebrow">Bookmark</p>
            <h3 className="card-title">Save this price</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              Keeps the price you saw, the date checked and your note.
            </p>
          </div>
          <label className="sr-only" htmlFor="bookmark-note">
            Note
          </label>
          <input
            id="bookmark-note"
            className="input"
            placeholder="Note (optional), e.g. wait for a sale"
            value={note}
            maxLength={280}
            onChange={(event) => setNote(event.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              onSave(cheapest, note.trim());
              setNote('');
            }}
          >
            <Icon name="bookmark" />
            {saved ? 'Update saved price & note' : `Save ${formatAud(cheapest.price)} at ${retailerName(cheapest.retailer)}`}
          </button>
        </div>
      )}
    </section>
  );
}
