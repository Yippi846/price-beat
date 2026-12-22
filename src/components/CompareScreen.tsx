import { useMemo } from 'react';
import { compareBookmarks, type Bookmark } from '../lib/bookmarks';
import { formatAud } from '../lib/format';
import { conditionLabel } from '../lib/offers';
import { retailerName } from '../lib/policies';

interface Props {
  bookmarks: Bookmark[];
  onFind: () => void;
}

export function CompareScreen({ bookmarks, onFind }: Props) {
  const comparison = useMemo(() => compareBookmarks(bookmarks), [bookmarks]);

  return (
    <section className="stack" aria-label="Compare saved items">
      <div>
        <p className="eyebrow">Side by side</p>
        <h1 className="page-title">Compare saved items</h1>
        <p className="muted">Sorted by the latest price. The best price is highlighted. Used items are marked and are not like-for-like with new stock.</p>
      </div>

      {comparison.count === 0 ? (
        <div className="card stack">
          <p style={{ margin: 0, fontWeight: 700 }}>Nothing to compare yet.</p>
          <p className="muted" style={{ margin: 0 }}>
            Save two or more products to compare their prices.
          </p>
          <button type="button" className="btn btn-primary btn-block" onClick={onFind}>
            Find a product
          </button>
        </div>
      ) : (
        <>
          <div className="summary-grid">
            <div className="card summary-card">
              <span className="muted small">Items</span>
              <strong>{comparison.count}</strong>
            </div>
            <div className="card summary-card">
              <span className="muted small">Best price</span>
              <strong>{formatAud(comparison.sorted[0].priceNow)}</strong>
            </div>
            <div className="card summary-card">
              <span className="muted small">Price spread</span>
              <strong>{formatAud(comparison.spread)}</strong>
            </div>
          </div>

          <div className="stack">
            {comparison.sorted.map((item) => (
              <article className={`card compare-card${item.id === comparison.bestId ? ' best' : ''}`} key={item.id}>
                <div className="compare-head">
                  <span className="rank">#{item.rank}</span>
                  {item.id === comparison.bestId && <span className="pill pill-accent">Best price</span>}
                </div>
                <h3 className="card-title">{item.title}</h3>
                <div className="muted small">
                  {retailerName(item.retailer)} ·{' '}
                  <span className={item.condition === 'used' ? 'cond-used' : ''}>
                    {conditionLabel({ condition: item.condition, grade: item.grade, source: 'live' })}
                  </span>
                </div>
                <div className="compare-price-row">
                  <span className="compare-price">{formatAud(item.priceNow)}</span>
                  {item.diffFromBest > 0 ? (
                    <span className="muted small">+{formatAud(item.diffFromBest)} vs best</span>
                  ) : (
                    <span className="muted small">Lowest of your saved items</span>
                  )}
                </div>
                {item.price !== item.priceNow && (
                  <div className="muted tiny">Saved at {formatAud(item.price)}</div>
                )}
                {item.dropSinceSave > 0 && (
                  <span className="pill pill-accent">Price dropped {formatAud(item.dropSinceSave)}</span>
                )}
                {item.note && <p className="note-text">“{item.note}”</p>}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
