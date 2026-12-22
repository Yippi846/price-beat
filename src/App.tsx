import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type Tab } from './components/BottomNav';
import { CompareScreen } from './components/CompareScreen';
import { InfoScreen } from './components/InfoScreen';
import { ProductDetail } from './components/ProductDetail';
import { SavedScreen } from './components/SavedScreen';
import { SearchScreen, type LinkBlocked } from './components/SearchScreen';
import { UpdateDialog } from './components/UpdateDialog';
import { isUrlLike, lookupProduct, searchPrices } from './lib/api';
import {
  addBookmark,
  bookmarkFromOffer,
  loadBookmarks,
  removeBookmark,
  updateBookmark,
  type Bookmark,
} from './lib/bookmarks';
import { formatAud } from './lib/format';
import { groupOffers, type ManualPrice } from './lib/offers';
import { directSearchUrl, RETAILER_IDS } from './lib/policies';
import { titleKey } from './lib/similar';
import type { Offer, RetailerFetchResult, RetailerId, SearchResponse } from './lib/types';
import { APP_VERSION, applyUpdate, checkForUpdate, type UpdateInfo } from './lib/updates';

const MANUAL_KEY = 'pricebeat.manual.v1';
const SKIP_KEY = 'pricebeat.skipVersion';

function loadManualPrices(): Record<string, ManualPrice> {
  try {
    const raw = window.localStorage.getItem(MANUAL_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, ManualPrice> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value && typeof value === 'object') {
        const item = value as { price?: unknown; checkedAt?: unknown };
        if (typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0) {
          out[key] = {
            price: item.price,
            checkedAt: typeof item.checkedAt === 'string' ? item.checkedAt : new Date().toISOString(),
          };
        }
      }
    }
    return out;
  } catch {
    return {};
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>('find');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [linkBlocked, setLinkBlocked] = useState<LinkBlocked | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [manualPrices, setManualPrices] = useState<Record<string, ManualPrice>>(loadManualPrices);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => loadBookmarks(window.localStorage));
  const [refreshing, setRefreshing] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [pendingUpdate, setPendingUpdate] = useState<UpdateInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const liveOffers = useMemo<Offer[]>(
    () => (response ? RETAILER_IDS.flatMap((id) => response.retailers[id].items) : []),
    [response],
  );
  const groups = useMemo(() => groupOffers(liveOffers), [liveOffers]);
  const selectedGroup = useMemo(
    () => (selectedKey ? groups.find((group) => group.key === selectedKey) ?? null : null),
    [groups, selectedKey],
  );
  const savedKeys = useMemo(() => bookmarks.map((b) => `${b.retailer}|${b.url}`), [bookmarks]);

  const runSearch = async (text: string) => {
    const q = text.trim();
    if (!q) {
      setSearchError('Type a product name, model number or link first.');
      return;
    }
    setSearchError(null);
    setLinkBlocked(null);
    setSelectedKey(null);
    setResponse(null);
    setSearching(true);
    try {
      if (isUrlLike(q)) {
        const lookup = await lookupProduct(q);
        if (lookup.status === 'ok') {
          const offer = lookup.offer;
          const checkedAt = offer.checkedAt;
          const blank = (id: RetailerId): RetailerFetchResult => ({
            status: 'unavailable',
            items: [],
            searchUrl: directSearchUrl(id, offer.title),
            reason: `Search ${id === 'jb' ? 'JB Hi-Fi' : id === 'tgg' ? 'The Good Guys' : id === 'hn' ? 'Harvey Norman' : 'Bing Lee'} for this item to compare its price.`,
            checkedAt,
          });
          const hn = blank('hn');
          hn.status = 'blocked';
          hn.reason = 'Harvey Norman blocks automated price reads (bot check). Open the retailer search link and type the price you see.';
          const bing = blank('bing');
          bing.status = 'blocked';
          bing.reason = 'Bing Lee blocks automated price reads (HTTP 403). Open the retailer search link and type the price you see.';
          const retailers: Record<RetailerId, RetailerFetchResult> = {
            jb: blank('jb'),
            tgg: blank('tgg'),
            hn,
            bing,
          };
          retailers[offer.retailer] = {
            status: 'ok',
            items: [offer],
            searchUrl: directSearchUrl(offer.retailer, offer.title),
            checkedAt,
          };
          setResponse({ query: q, checkedAt, retailers });
          setSelectedKey(titleKey(offer.title));
          setTab('find');
          window.scrollTo({ top: 0 });
        } else {
          setLinkBlocked({ reason: lookup.reason, searchUrl: lookup.searchUrl, retailer: lookup.retailer });
        }
      } else {
        const result = await searchPrices(q);
        setResponse(result);
      }
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    } finally {
      setSearching(false);
    }
  };

  const setManualPrice = (key: string, retailer: RetailerId, price: number | null) => {
    setManualPrices((prev) => {
      const next = { ...prev };
      const mapKey = `${key}|${retailer}`;
      if (price === null) delete next[mapKey];
      else next[mapKey] = { price, checkedAt: new Date().toISOString() };
      try {
        window.localStorage.setItem(MANUAL_KEY, JSON.stringify(next));
      } catch {
        // Storage can be full or blocked. The price still works for this session.
      }
      return next;
    });
  };

  const saveOffer = (offer: Offer, note: string) => {
    try {
      addBookmark(window.localStorage, bookmarkFromOffer(offer, note));
      setBookmarks(loadBookmarks(window.localStorage));
      showToast(`Saved ${offer.title} at ${formatAud(offer.price)}.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not save that item.');
    }
  };

  const changeNote = (id: string, note: string) => {
    updateBookmark(window.localStorage, id, { note });
    setBookmarks(loadBookmarks(window.localStorage));
  };

  const deleteBookmark = (id: string) => {
    removeBookmark(window.localStorage, id);
    setBookmarks(loadBookmarks(window.localStorage));
    showToast('Bookmark removed.');
  };

  const refreshBookmark = async (bookmark: Bookmark) => {
    setRefreshing((prev) => ({ ...prev, [bookmark.id]: true }));
    try {
      const lookup = await lookupProduct(bookmark.url);
      if (lookup.status === 'ok') {
        updateBookmark(window.localStorage, bookmark.id, {
          priceNow: lookup.offer.price,
          checkedAt: lookup.offer.checkedAt,
        });
        setBookmarks(loadBookmarks(window.localStorage));
        showToast(`Price now ${formatAud(lookup.offer.price)} at ${lookup.offer.title}.`);
      } else {
        showToast('This price could not be read. Open the retailer link to check it.');
      }
    } catch {
      showToast('Could not refresh that price. Try again.');
    } finally {
      setRefreshing((prev) => {
        const next = { ...prev };
        delete next[bookmark.id];
        return next;
      });
    }
  };

  const refreshAll = async () => {
    for (const bookmark of bookmarks) {
      await refreshBookmark(bookmark);
    }
  };

  const runUpdateCheck = useCallback(
    async (manual: boolean) => {
      setCheckingUpdate(true);
      try {
        const result = await checkForUpdate(APP_VERSION);
        if (result.error) {
          if (manual) showToast(result.error);
          return;
        }
        if (result.updateAvailable && result.info) {
          let skipped = false;
          try {
            skipped = sessionStorage.getItem(SKIP_KEY) === result.info.version;
          } catch {
            skipped = false;
          }
          if (manual || !skipped) setPendingUpdate(result.info);
        } else if (manual) {
          showToast(`You have the latest version (${APP_VERSION}).`);
        }
      } catch {
        if (manual) showToast('Could not check for updates. Try again later.');
      } finally {
        setCheckingUpdate(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runUpdateCheck(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [runUpdateCheck]);

  const changeTab = (next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  const handleUpdate = () => {
    if (!pendingUpdate) return;
    const info = pendingUpdate;
    setPendingUpdate(null);
    void applyUpdate(info).catch(() => showToast('Could not open the update link.'));
  };

  const handleLater = () => {
    if (!pendingUpdate) return;
    try {
      sessionStorage.setItem(SKIP_KEY, pendingUpdate.version);
    } catch {
      // Ignore storage errors.
    }
    setPendingUpdate(null);
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 3 19 11h-4v5h-6v-5H5z" />
              <rect x="8" y="18" width="8" height="2.4" rx="1.2" />
            </svg>
          </span>
          <span>Price Beat</span>
        </div>
        <span className="pill">AU prices</span>
      </header>

      <main>
        {tab === 'find' &&
          (selectedGroup && response ? (
            <ProductDetail
              group={selectedGroup}
              allOffers={liveOffers}
              retailers={response.retailers}
              manualPrices={manualPrices}
              onSetManualPrice={setManualPrice}
              onBack={() => setSelectedKey(null)}
              onSave={saveOffer}
              savedKeys={savedKeys}
            />
          ) : (
            <SearchScreen
              query={query}
              onQueryChange={setQuery}
              onSubmit={() => void runSearch(query)}
              onPickExample={(value) => {
                setQuery(value);
                void runSearch(value);
              }}
              loading={searching}
              error={searchError}
              response={response}
              groups={groups}
              onOpenGroup={(key) => {
                setSelectedKey(key);
                window.scrollTo({ top: 0 });
              }}
              linkBlocked={linkBlocked}
            />
          ))}

        {tab === 'saved' && (
          <SavedScreen
            bookmarks={bookmarks}
            refreshing={refreshing}
            onNote={changeNote}
            onRemove={deleteBookmark}
            onRefresh={(bookmark) => void refreshBookmark(bookmark)}
            onRefreshAll={() => void refreshAll()}
            onFind={() => changeTab('find')}
          />
        )}

        {tab === 'compare' && <CompareScreen bookmarks={bookmarks} onFind={() => changeTab('find')} />}

        {tab === 'info' && <InfoScreen onCheckUpdate={() => void runUpdateCheck(true)} checking={checkingUpdate} />}
      </main>

      <BottomNav tab={tab} onChange={changeTab} savedCount={bookmarks.length} />

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}

      {pendingUpdate && (
        <UpdateDialog info={pendingUpdate} currentVersion={APP_VERSION} onUpdate={handleUpdate} onLater={handleLater} />
      )}
    </div>
  );
}
