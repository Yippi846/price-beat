import { formatAud, timeAgo } from '../lib/format';
import { openExternal } from '../lib/native';
import type { Bookmark } from '../lib/bookmarks';
import { conditionLabel } from '../lib/offers';
import { canRefreshPrice, retailerName } from '../lib/policies';
import { Icon } from './Icon';

interface Props {
  bookmarks: Bookmark[];
  refreshing: Record<string, boolean>;
  onNote: (id: string, note: string) => void;
  onRemove: (id: string) => void;
  onRefresh: (bookmark: Bookmark) => void;
  onRefreshAll: () => void;
  onFind: () => void;
}

export function SavedScreen({ bookmarks, refreshing, onNote, onRemove, onRefresh, onRefreshAll, onFind }: Props) {
  const anyRefreshing = Object.values(refreshing).some(Boolean);
  const canRefreshAny = bookmarks.some((b) => canRefreshPrice(b.retailer));
  const someCannotRefresh = bookmarks.some((b) => !canRefreshPrice(b.retailer));

  return (
    <section className="stack" aria-label="Saved items">
      <div>
        <p className="eyebrow">Your list</p>
        <h1 className="page-title">Saved prices</h1>
        <p className="muted">Each item keeps the price you saw, the last price checked and your note.</p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="card stack">
          <p style={{ margin: 0, fontWeight: 700 }}>No bookmarks yet.</p>
          <p className="muted" style={{ margin: 0 }}>
            Find a product, open its details and tap Save. Your list stays on this device.
          </p>
          <button type="button" className="btn btn-primary btn-block" onClick={onFind}>
            <Icon name="search" />
            Find a product
          </button>
        </div>
      ) : (
        <>
          {canRefreshAny && (
            <button type="button" className="btn btn-block" onClick={onRefreshAll} disabled={anyRefreshing}>
              {anyRefreshing ? 'Checking saved prices…' : 'Refresh all saved prices'}
            </button>
          )}
          {someCannotRefresh && (
            <p className="muted tiny" style={{ margin: 0 }}>
              Price refresh works for JB Hi-Fi, The Good Guys and CeX bookmarks. For other shops, tap Open to check the price on the
              shop page.
            </p>
          )}

          {bookmarks.map((bookmark) => {
            const current = bookmark.priceNow ?? bookmark.price;
            const drop = Math.round((bookmark.price - current) * 100) / 100;
            const busy = Boolean(refreshing[bookmark.id]);
            return (
              <article className="card stack" key={bookmark.id}>
                <div>
                  <h3 className="card-title">{bookmark.title}</h3>
                  <div className="muted small">
                    {retailerName(bookmark.retailer)} ·{' '}
                    <span className={bookmark.condition === 'used' ? 'cond-used' : ''}>
                      {conditionLabel({ condition: bookmark.condition, grade: bookmark.grade, source: 'live' })}
                    </span>{' '}
                    · saved {timeAgo(bookmark.savedAt)}
                  </div>
                </div>

                <div className="price-compare">
                  <div>
                    <span className="muted small">Saved price</span>
                    <strong>{formatAud(bookmark.price)}</strong>
                  </div>
                  <div>
                    <span className="muted small">Price now</span>
                    <strong className={drop > 0 ? 'good' : ''}>{formatAud(current)}</strong>
                  </div>
                  {drop !== 0 && (
                    <span className={`pill${drop > 0 ? ' pill-accent' : ''}`}>
                      {drop > 0 ? `Down ${formatAud(drop)}` : `Up ${formatAud(Math.abs(drop))}`}
                    </span>
                  )}
                </div>
                <div className="muted tiny">Last checked {timeAgo(bookmark.checkedAt)}</div>

                <label className="sr-only" htmlFor={`note-${bookmark.id}`}>
                  Note for {bookmark.title}
                </label>
                <input
                  id={`note-${bookmark.id}`}
                  className="input"
                  placeholder="Add a note…"
                  value={bookmark.note}
                  maxLength={280}
                  onChange={(event) => onNote(bookmark.id, event.target.value)}
                />

                <div className="row-actions">
                  {canRefreshPrice(bookmark.retailer) && (
                    <button type="button" className="btn btn-sm" onClick={() => onRefresh(bookmark)} disabled={busy}>
                      {busy ? 'Checking…' : 'Refresh price'}
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => void openExternal(bookmark.url)}>
                    <Icon name="open" size={18} />
                    Open
                  </button>
                  <button type="button" className="btn btn-sm btn-danger btn-ghost" onClick={() => onRemove(bookmark.id)}>
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
