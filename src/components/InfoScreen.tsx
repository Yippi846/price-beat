import { APK_URL_FALLBACK, openExternal, REPO_URL, WEB_URL_FALLBACK } from '../lib/native';
import { POLICIES, RETAILER_IDS, retailerName } from '../lib/policies';
import { APP_VERSION } from '../lib/updates';
import { Icon } from './Icon';

interface Props {
  onCheckUpdate: () => void;
  checking: boolean;
}

const SOURCES: Array<{ name: string; status: string; detail: string }> = [
  {
    name: 'JB Hi-Fi',
    status: 'Live',
    detail: 'Product search and product links are read from jbhifi.com.au and include the price and stock flag shown there.',
  },
  {
    name: 'The Good Guys',
    status: 'Live',
    detail: 'Product search and product links are read from thegoodguys.com.au and include the price shown there.',
  },
  {
    name: 'Harvey Norman',
    status: 'Blocked',
    detail: 'Harvey Norman blocks automated price reads with a bot check. Price Beat shows a direct search link. You can type the price you see to use it in the price-beat check or save it.',
  },
  {
    name: 'Bing Lee',
    status: 'Blocked',
    detail: 'Bing Lee blocks automated price reads with HTTP 403. Price Beat shows a direct search link. You can type the price you see to use it in the price-beat check or save it.',
  },
];

export function InfoScreen({ onCheckUpdate, checking }: Props) {
  return (
    <section className="stack" aria-label="Info and updates">
      <div>
        <p className="eyebrow">About</p>
        <h1 className="page-title">How Price Beat works</h1>
        <p className="muted">Real prices where they can be read. Plain links where they cannot. No made-up prices.</p>
      </div>

      <div className="card stack">
        <div>
          <p className="eyebrow">Updates</p>
          <h3 className="card-title">Version {APP_VERSION}</h3>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            The app checks the version file on GitHub at startup. When a newer version is ready, it shows what is new and asks before updating.
          </p>
        </div>
        <button type="button" className="btn btn-block" onClick={onCheckUpdate} disabled={checking}>
          {checking ? 'Checking for updates…' : 'Check for updates'}
        </button>
      </div>

      <div className="card stack">
        <div>
          <p className="eyebrow">Get the app</p>
          <h3 className="card-title">Android, iPhone and web</h3>
        </div>
        <button type="button" className="btn btn-primary btn-block" onClick={() => void openExternal(APK_URL_FALLBACK)}>
          <Icon name="open" />
          Download Android APK
        </button>
        <p className="muted small" style={{ margin: 0 }}>
          On the iPhone: open <strong>{WEB_URL_FALLBACK.replace('https://', '')}</strong> in Safari, tap Share, then Add to Home Screen. It works like an app now. The iOS Xcode project is in the GitHub repo for a cloud Mac build later.
        </p>
        <button type="button" className="btn btn-block" onClick={() => void openExternal(REPO_URL)}>
          <Icon name="open" />
          Source on GitHub
        </button>
      </div>

      <div className="card stack">
        <div>
          <p className="eyebrow">Price sources</p>
          <h3 className="card-title">What can be read</h3>
        </div>
        {SOURCES.map((source) => (
          <div className="source-row" key={source.name}>
            <div className="retailer-head">
              <strong>{source.name}</strong>
              <span className={`pill${source.status === 'Live' ? ' pill-accent' : ''}`}>{source.status}</span>
            </div>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {source.detail}
            </p>
          </div>
        ))}
        <p className="muted tiny" style={{ margin: 0 }}>
          Prices are cached for up to 10 minutes on the price service. Every result shows when the price was last checked. Prices can change at any time.
        </p>
      </div>

      <div className="stack">
        <div>
          <p className="eyebrow">Price-beat policies</p>
          <h2 className="section-title" style={{ marginTop: 4 }}>
            What each retailer publishes
          </h2>
          <p className="muted small">
            Read from each retailer's public policy page on 22 December 2026. None of these four retailers publishes a fixed percentage they beat by. They match the lower price, except The Good Guys which says it will beat it but publishes no percentage.
          </p>
        </div>

        {RETAILER_IDS.map((id) => {
          const policy = POLICIES[id];
          return (
            <article className="card stack" key={id}>
              <div>
                <h3 className="card-title">{policy.name}</h3>
                <div className="muted small">{policy.policyName}</div>
              </div>
              <p style={{ margin: 0 }}>{policy.summary}</p>

              <details open>
                <summary>How to claim</summary>
                <ol className="steps">
                  {policy.claim.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </details>

              <details>
                <summary>Conditions</summary>
                <ul className="plain-list small">
                  {policy.conditions.map((condition) => (
                    <li key={condition}>{condition}</li>
                  ))}
                </ul>
              </details>

              <details>
                <summary>Not covered</summary>
                <ul className="plain-list small">
                  {policy.exclusions.map((exclusion) => (
                    <li key={exclusion}>{exclusion}</li>
                  ))}
                </ul>
              </details>

              <div className="policy-foot">
                <span className="muted tiny">
                  {retailerName(id)} · policy read {policy.checkedOn}
                </span>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => void openExternal(policy.sourceUrl)}>
                  <Icon name="open" size={18} />
                  Policy page
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="card stack">
        <div>
          <p className="eyebrow">Fine print</p>
          <h3 className="card-title">A guide, not a guarantee</h3>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          Retailers decide each price-beat claim. They can say no if the product is not identical, not in stock, or excluded by their terms. Price Beat does not add a percentage that a retailer does not publish. Example figures in tests are only examples, not real prices.
        </p>
      </div>
    </section>
  );
}
