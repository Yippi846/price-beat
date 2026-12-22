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
    status: 'Live price',
    detail: 'Product search and product links are read from jbhifi.com.au and include the price and stock flag shown there. Price-beat target.',
  },
  {
    name: 'The Good Guys',
    status: 'Live price',
    detail: 'Product search and product links are read from thegoodguys.com.au and include the price shown there. Price-beat target.',
  },
  {
    name: 'Officeworks',
    status: 'Live price',
    detail: 'Product search prices are read from officeworks.com.au. Shown to help you find a cheaper price. Not a price-beat target.',
  },
  {
    name: 'Amazon AU',
    status: 'Live price',
    detail: 'Product search prices are read from amazon.com.au. Shown to help you find a cheaper price. Not a price-beat target.',
  },
  {
    name: 'CeX',
    status: 'Live price',
    detail: 'Second-hand and new prices are read from CeX Australia (au.webuy.com). Each CeX price shows its grade (A, B or C). CeX sells second-hand goods, so a used price is marked used and is never treated as new. Not a price-beat target.',
  },
  {
    name: 'BCF',
    status: 'Live price',
    detail: 'Product search prices are read from bcf.com.au. Price-beat target: BCF matches an identical in-stock product from an Australian competitor (price match, no percentage).',
  },
  {
    name: 'Rebel Sport',
    status: 'Live price',
    detail: 'Product search prices are read from rebelsport.com.au. Price-beat target: Rebel matches an identical in-stock product from an Australian retailer (price match, no percentage).',
  },
  {
    name: 'Anaconda',
    status: 'Live price',
    detail: 'Product search prices are read from anacondastores.com. Price-beat target: Anaconda beats a competitor price by 10% on an identical in-stock product, in store and before you buy.',
  },
  {
    name: 'Harvey Norman',
    status: 'Blocked',
    detail: 'Harvey Norman blocks automated price reads with a bot check. Price-beat target. Price Beat shows a direct search link and lets you type the price you see.',
  },
  {
    name: 'Bing Lee',
    status: 'Blocked',
    detail: 'Bing Lee blocks automated price reads with HTTP 403. Price-beat target. Price Beat shows a direct search link and lets you type the price you see.',
  },
  {
    name: 'eBay AU',
    status: 'Blocked',
    detail: 'eBay AU blocks automated price reads with HTTP 403. The app shows a direct search link and lets you type the price you see. Not a price-beat target.',
  },
  {
    name: 'Kogan',
    status: 'Blocked',
    detail: 'Kogan blocks automated price reads with HTTP 403. The app shows a direct search link and lets you type the price you see. Not a price-beat target.',
  },
  {
    name: 'Big W',
    status: 'Blocked',
    detail: 'Big W does not answer automated price reads. The app shows a direct search link and lets you type the price you see. Not a price-beat target.',
  },
  {
    name: 'Target',
    status: 'Blocked',
    detail: 'Target blocks automated price reads with HTTP 429. The app shows a direct search link and lets you type the price you see. Not a price-beat target.',
  },
  {
    name: 'Mighty Ape',
    status: 'Blocked',
    detail: 'Mighty Ape blocks automated price reads with HTTP 403. The app shows a direct search link and lets you type the price you see. Not a price-beat target.',
  },
  {
    name: 'The Gamesmen',
    status: 'Blocked',
    detail: 'The Gamesmen does not answer automated price reads. The app shows a direct search link and lets you type the price you see. Not a price-beat target.',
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
              <span className={`pill${source.status === 'Live price' ? ' pill-accent' : ''}`}>{source.status}</span>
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
            Price-beat checks cover only retailers whose own published policy has a price-beat or price-match claim. Each policy below was read from the retailer's public page on its read date (22 December 2026 for all seven). Terms can change at any time: check the policy page before you claim. The app never invents a percentage or a rule.
          </p>
          <p className="muted small">
            JB Hi-Fi, Harvey Norman, Bing Lee, BCF and Rebel Sport match the lower price (no percentage). The Good Guys says it will beat a lower price but publishes no fixed percentage. Anaconda publishes a 10% Lowest Price Guarantee: it beats the competitor's final price by 10%, in store and before you buy only.
          </p>
          <p className="muted small">
            Officeworks, Amazon AU and CeX have no price-beat policy, so they are for finding cheaper prices only. CeX sells second-hand goods: used prices show the grade and are not like-for-like with new stock.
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
          Retailers decide each price-beat claim. They can say no if the product is not identical, not in stock, or excluded by their terms. Price Beat does not add a percentage that a retailer does not publish. Each policy shows the date it was read; retailer terms can change, so check the policy page before you claim. Example figures in tests are only examples, not real prices.
        </p>
      </div>
    </section>
  );
}
