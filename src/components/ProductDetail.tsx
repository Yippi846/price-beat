import { useId, useMemo, useState } from 'react';
import { formatAud, parsePrice, timeAgo } from '../lib/format';
import { openExternal } from '../lib/native';
import { brandOf, conditionLabel, isUsed, offersForGroup, type ManualPrice, type ProductGroup } from '../lib/offers';
import { directSearchUrl, RETAILER_IDS, retailerName, SHOPS, SHOP_IDS } from '../lib/policies';
import { findCheaperSimilar } from '../lib/similar';
import type { Offer, RetailerFetchResult, ShopId } from '../lib/types';
import { Icon } from './Icon';
import { PriceBeatPanel } from './PriceBeatPanel';

interface RowProps {
  id: ShopId;
  offer?: Offer;
  info?: RetailerFetchResult;
  searchUrl: string;
  onSetManual: (retailer: ShopId, price: number | null) => void;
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
    const used = isUsed(offer) && offer.source === 'live';
    return (
      <div className="retailer-row">
        <div className="retailer-head">
          <div>
            <div className="retailer-name">
              {name}{' '}
              {offer.source === 'live' && (
                <span className={`pill${used ? ' pill-used' : ''}`}>{conditionLabel(offer)}</span>
              )}
            </div>
            <div className="muted small">
              {offer.source === 'live' ? 'Live price' : 'Price you entered'} · checked {timeAgo(offer.checkedAt)}
            </div>
          </div>
          <div className="retailer-price">{formatAud(offer.price)}</div>
        </div>

        {used && (
          <div className="notice notice-used">
            Second-hand item from CeX. The grade ({offer.grade ?? 'not stated'}) tells you its condition. This price is not
            like-for-like with new stock and usually does not qualify for a price-beat claim.
          </div>
        )}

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
  retailers: Record<ShopId, RetailerFetchResult>;
  manualPrices: Record<string, ManualPrice>;
  onSetManualPrice: (key: string, retailer: ShopId, price: number | null) => void;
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
    const map = {} as Record<ShopId, string>;
    for (const id of SHOP_IDS) map[id] = directSearchUrl(id, group.title);
    return map;
  }, [group.title]);

  const offers = useMemo(
    () => offersForGroup(group, manualPrices, searchUrls),
    [group, manualPrices, searchUrls],
  );

  const cheapest = offers[0];
  const cheapestNew = offers.find((o) => !isUsed(o));
  const brand = brandOf(group.title);
  const image = group.image ?? cheapest?.image;
  const similar = useMemo(
    () => (cheapestNew ? findCheaperSimilar(cheapestNew, allOffers) : []),
    [cheapestNew, allOffers],
  );
  const saved = cheapest ? savedKeys.includes(`${cheapest.retailer}|${cheapest.url}`) : false;

  const liveShops = useMemo(() => SHOP_IDS.filter((id) => SHOPS[id].live), []);
  const blockedShops = useMemo(() => SHOP_IDS.filter((id) => !SHOPS[id].live), []);

  const renderRow = (id: ShopId) => {
    const offer = offers.find((o) => o.retailer === id);
    return (
      <RetailerRow
        key={`${id}:${offer?.source ?? 'none'}:${offer?.price ?? ''}:${offer?.grade ?? ''}`}
        id={id}
        offer={offer}
        info={retailers[id]}
        searchUrl={searchUrls[id]}
        saved={offer ? savedKeys.includes(`${offer.retailer}|${offer.url}`) : false}
        onSetManual={(retailer, price) => onSetManualPrice(group.key, retailer, price)}
        onSave={(o) => onSave(o, '')}
      />
    );
  };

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
                  lowest known · {retailerName(cheapest.retailer)} ·{' '}
                  <span className={isUsed(cheapest) ? 'cond-used' : ''}>{conditionLabel(cheapest)}</span>
                </span>
              </div>
            )}
            {cheapest && isUsed(cheapest) && cheapestNew && (
              <div className="muted small">
                Cheapest new: <strong>{formatAud(cheapestNew.price)}</strong> at {retailerName(cheapestNew.retailer)}
              </div>
            )}
            <div className="muted small">
              Prices checked {timeAgo(cheapest?.checkedAt ?? group.offers[0]?.checkedAt ?? new Date().toISOString())}
            </div>
          </div>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Live prices from {SHOP_IDS.filter((id) => SHOPS[id].live).map(retailerName).join(', ')} are below. Where a shop blocks
          price reads, open its link and type the price you see. CeX sells second-hand goods: used prices show the grade and are
          never treated as new.
        </p>
      </div>

      <div className="stack" aria-label="Live shop prices">
        <p className="eyebrow" style={{ margin: 0 }}>
          Live price shops
        </p>
        {liveShops.map(renderRow)}
      </div>

      <PriceBeatPanel title={group.title} brand={brand} offers={offers} />

      {similar.length > 0 && (
        <div className="card stack">
          <div>
            <p className="eyebrow">Cheaper or similar</p>
            <h3 className="card-title">Lower prices that may suit</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              Matched by name only. Check the specs and whether the item is new or used before you switch. Used CeX items are not
              like-for-like with new stock.
            </p>
          </div>
          {similar.map(({ offer, match }) => (
            <div className="similar-row" key={`${offer.retailer}-${offer.url}`}>
              <div style={{ minWidth: 0 }}>
                <div className="similar-title">{offer.title}</div>
                <div className="muted small">
                  {retailerName(offer.retailer)} ·{' '}
                  <span className={offer.condition === 'used' ? 'cond-used' : ''}>{conditionLabel(offer)}</span> ·{' '}
                  <span className="tag">{match.label}</span>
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
              Keeps the price you saw, the shop, new or used condition, the date checked and your note.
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
            {saved
              ? 'Update saved price & note'
              : `Save ${formatAud(cheapest.price)} at ${retailerName(cheapest.retailer)} (${conditionLabel(cheapest)})`}
          </button>
        </div>
      )}

      <div className="stack" aria-label="Shops that block price reads">
        <p className="eyebrow" style={{ margin: 0 }}>
          Shops that block price reads
        </p>
        <p className="muted small" style={{ margin: 0 }}>
          These shops block automated price reads. Open the search link, then type the price you saw. Price Beat never guesses a
          price.
        </p>
        {blockedShops.map(renderRow)}
      </div>

      <p className="muted tiny footnote">
        Price-beat checks use the published policies of {RETAILER_IDS.map(retailerName).join(', ')} only. CeX, Officeworks and
        Amazon AU are here to help you find a cheaper price only. Policy terms can change: check the policy page before you
        claim. Each policy shows the date it was read.
      </p>
    </section>
  );
}
