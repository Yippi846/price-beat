import { useEffect, useId, useState } from 'react';
import { formatAud, parsePrice } from '../lib/format';
import { openExternal } from '../lib/native';
import { conditionLabel, isUsed } from '../lib/offers';
import { POLICIES, RETAILER_IDS, retailerName, SHOP_IDS } from '../lib/policies';
import { calcPriceBeat, type PriceBeatResult } from '../lib/pricebeat';
import type { Offer, RetailerId, ShopId } from '../lib/types';
import { Icon } from './Icon';

interface Props {
  title: string;
  brand: string;
  offers: Offer[];
}

export function PriceBeatPanel({ title, brand, offers }: Props) {
  const uid = useId();
  const firstTarget = RETAILER_IDS.find((id) => offers.some((o) => o.retailer === id)) ?? 'jb';
  const [target, setTarget] = useState<RetailerId>(firstTarget);
  const [competitor, setCompetitor] = useState<ShopId | 'other'>('other');
  const [competitorPrice, setCompetitorPrice] = useState('');
  const [delivery, setDelivery] = useState('');
  const [targetPrice, setTargetPrice] = useState('');

  const signature = `${title}|${offers.map((o) => `${o.retailer}:${o.price}:${o.condition ?? 'new'}`).join(',')}`;

  useEffect(() => {
    const targetOffer = offers.find((o) => o.retailer === target);
    setTargetPrice(targetOffer ? String(targetOffer.price) : '');
    // Auto-fill only with a new item. A used CeX price is not like-for-like.
    const others = offers
      .filter((o) => o.retailer !== target && !isUsed(o))
      .sort((a, b) => a.price - b.price);
    const beatShopOffer = others.find((o) => (RETAILER_IDS as string[]).includes(o.retailer));
    const best = beatShopOffer ?? others[0];
    if (best) {
      setCompetitor(best.retailer);
      setCompetitorPrice(String(best.price));
    } else {
      setCompetitor('other');
      setCompetitorPrice('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, signature]);

  const otherShops = SHOP_IDS.filter((id) => id !== target);
  const competitorName = competitor === 'other' ? 'another store' : retailerName(competitor);
  const competitorOffer = competitor === 'other' ? undefined : offers.find((o) => o.retailer === competitor);
  const competitorIsUsed = competitorOffer ? isUsed(competitorOffer) : false;

  const targetNumber = parsePrice(targetPrice);
  const competitorNumber = parsePrice(competitorPrice);
  const deliveryNumber = parsePrice(delivery) ?? 0;

  let result: PriceBeatResult | null = null;
  let calcError: string | null = null;
  if (targetNumber !== null && competitorNumber !== null) {
    try {
      result = calcPriceBeat({
        target,
        targetPrice: targetNumber,
        competitorPrice: competitorNumber,
        competitorDelivery: deliveryNumber,
        brand,
        competitorName,
      });
    } catch (error) {
      calcError = error instanceof Error ? error.message : 'Check the prices and try again.';
    }
  }

  return (
    <div className="card stack">
      <div>
        <p className="eyebrow">Price-beat check</p>
        <h3 className="card-title">If you found it cheaper</h3>
        <p className="muted small" style={{ margin: '4px 0 0' }}>
          Uses each retailer's public policy. The app never adds a percentage a retailer does not publish.
        </p>
      </div>

      <div className="field">
        <span className="field-label" id={`${uid}-target`}>
          Buy from
        </span>
        <div className="seg" role="group" aria-labelledby={`${uid}-target`}>
          {RETAILER_IDS.map((id) => {
            const offer = offers.find((o) => o.retailer === id);
            return (
              <button
                key={id}
                type="button"
                className={target === id ? 'active' : ''}
                aria-pressed={target === id}
                onClick={() => setTarget(id)}
              >
                {retailerName(id)}
                {offer && <span className="seg-price">{formatAud(offer.price)}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${uid}-target-price`}>Price at {retailerName(target)}</label>
        <div className="money-input">
          <span aria-hidden="true">A$</span>
          <input
            id={`${uid}-target-price`}
            className="input"
            inputMode="decimal"
            placeholder="0.00"
            value={targetPrice}
            onChange={(event) => setTargetPrice(event.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${uid}-competitor`}>Cheaper price at</label>
        <select
          id={`${uid}-competitor`}
          className="input"
          value={competitor}
          onChange={(event) => {
            const value = event.target.value as ShopId | 'other';
            setCompetitor(value);
            if (value === 'other') {
              setCompetitorPrice('');
            } else {
              const offer = offers.find((o) => o.retailer === value);
              setCompetitorPrice(offer ? String(offer.price) : '');
            }
          }}
        >
          {otherShops.map((id) => {
            const offer = offers.find((o) => o.retailer === id);
            return (
              <option key={id} value={id}>
                {retailerName(id)}
                {offer ? ` — ${formatAud(offer.price)} (${conditionLabel(offer)})` : ''}
              </option>
            );
          })}
          <option value="other">Another store</option>
        </select>
      </div>

      {competitorIsUsed && (
        <div className="notice notice-warn">
          This price is for a second-hand CeX item. Most price-beat policies need a new, identical item, so this claim may not be
          approved. Use the price as a guide, or enter a new-item price instead.
        </div>
      )}

      <div className="two-col">
        <div className="field">
          <label htmlFor={`${uid}-competitor-price`}>Competitor price</label>
          <div className="money-input">
            <span aria-hidden="true">A$</span>
            <input
              id={`${uid}-competitor-price`}
              className="input"
              inputMode="decimal"
              placeholder="0.00"
              value={competitorPrice}
              onChange={(event) => setCompetitorPrice(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-delivery`}>Delivery (optional)</label>
          <div className="money-input">
            <span aria-hidden="true">A$</span>
            <input
              id={`${uid}-delivery`}
              className="input"
              inputMode="decimal"
              placeholder="0.00"
              value={delivery}
              onChange={(event) => setDelivery(event.target.value)}
            />
          </div>
        </div>
      </div>

      {calcError && <div className="notice notice-warn">{calcError}</div>}

      {!result && !calcError && (
        <p className="muted small" style={{ margin: 0 }}>
          Enter the price at {retailerName(target)} and the cheaper price to see what you would pay.
        </p>
      )}

      {result && (
        <div className={`beat-result${result.eligible ? ' eligible' : ''}`} aria-live="polite">
          <p className="beat-headline" style={{ margin: 0 }}>
            {result.headline}
          </p>

          <div className="beat-pay-row">
            <div>
              <span className="muted small">You pay</span>
              <div className="beat-pay">{formatAud(result.priceYouPay)}</div>
            </div>
            {result.eligible && (
              <div className="beat-save">
                <span className="muted small">You save</span>
                <strong>{formatAud(result.savings)}</strong>
              </div>
            )}
          </div>

          {result.reasons.length > 0 && (
            <ul className="plain-list">
              {result.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          )}

          {result.notes.length > 0 && (
            <ul className="plain-list muted small">
              {result.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Steps to claim
            </p>
            <ol className="steps">
              {result.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          <details>
            <summary>Conditions ({result.conditions.length})</summary>
            <ul className="plain-list small">
              {result.conditions.map((condition) => (
                <li key={condition}>{condition}</li>
              ))}
            </ul>
          </details>

          <details>
            <summary>Not covered ({result.exclusions.length})</summary>
            <ul className="plain-list small">
              {result.exclusions.map((exclusion) => (
                <li key={exclusion}>{exclusion}</li>
              ))}
            </ul>
          </details>

          <div className="policy-foot">
            <span className="muted tiny">
              {POLICIES[result.target].policyName} · policy read {POLICIES[result.target].checkedOn}
            </span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => void openExternal(POLICIES[result.target].sourceUrl)}>
              <Icon name="open" size={18} />
              Policy page
            </button>
          </div>
        </div>
      )}

      <p className="muted tiny" style={{ margin: 0 }}>
        Price-beat targets are only {RETAILER_IDS.map(retailerName).join(', ')}, each using its own published policy. CeX,
        Officeworks and Amazon AU are for finding cheaper prices only. CeX sells second-hand goods, and a used price is not
        like-for-like with new stock. Policy terms can change: check the policy page before you claim. Read date for each
        policy: {POLICIES[target].checkedOn}.
      </p>
    </div>
  );
}
