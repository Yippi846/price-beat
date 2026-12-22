# Price Beat

Price Beat helps an Australian shopper find a cheaper price on a product, then shows what a price-beat claim would cost at JB Hi-Fi, Harvey Norman, The Good Guys and Bing Lee.

It is a website, an installable web app (PWA) for iPhone, and an Android APK. Bookmarks are the core of the phone app: save a product, keep the price you saw, add a note, and compare saved items.

## Links

| What | Where |
| --- | --- |
| Website (live) | https://price-beat-2kgo6h.freebuff.site |
| Source code | https://github.com/Yippi846/price-beat |
| Android APK (direct download) | https://price-beat-2kgo6h.freebuff.site/price-beat.apk |
| Releases and notes | https://github.com/Yippi846/price-beat/releases |
| Update file | https://raw.githubusercontent.com/Yippi846/price-beat/main/version.json |
| iOS Xcode project | `ios/` folder in the repo (`ios/App/App.xcworkspace`) |

## What it does

- **Find**: search by product name or model number, or paste a JB Hi-Fi or The Good Guys product link. Prices from JB Hi-Fi and The Good Guys are read live from their public websites for the same search.
- **Compare retailers**: shows the price at each big retailer for the same model. Same-model items are grouped together.
- **Cheaper or similar**: lists cheaper results that look like the same model, an older or standard model, or a close equivalent. Matching is by product name only, so the app labels every suggestion "check specs".
- **Price-beat check**: pick the shop you want to buy from, enter the cheaper price (and delivery if the competitor charges it), and see the price you would pay, the saving, the steps to claim, the conditions and the exclusions. It uses each retailer's published policy only.
- **Blocked retailers**: Harvey Norman and Bing Lee block automated price reads. Price Beat says so plainly, shows a direct search link, and lets you type the price you saw. A price you type is marked "Price you entered" and is used in the price-beat check and bookmarks.
- **Bookmarks**: save any price with a note. The app keeps the saved price and the latest price. Saved prices stay on the device (local storage) and are not sent anywhere. "Refresh price" reads the product link again when the retailer allows it.
- **Compare**: saved items sorted by current price, with the best price highlighted, the gap to the best, and price drops since saving.
- **Updates**: the app checks GitHub Releases (and `version.json`) for a newer version, shows what is new and asks before updating.

## Price sources and limits

| Retailer | Search | Product link | Notes |
| --- | --- | --- | --- |
| JB Hi-Fi | Live | Live | Read from jbhifi.com.au public product search and product data. |
| The Good Guys | Live | Live | Read from thegoodguys.com.au search cards and product page data. |
| Harvey Norman | Blocked | Blocked | Bot check page. The app shows a direct search link and accepts a typed price. |
| Bing Lee | Blocked | Blocked | HTTP 403 bot protection. The app shows a direct search link and accepts a typed price. |

More limits:

- Prices are read by a small price service and cached in memory for up to 10 minutes. Every result shows when the price was last checked. Prices and stock can change at any time.
- The app never makes up a price. If a retailer cannot be read, the app says so and links to the retailer.
- The Good Guys search page is large (about 1 MB). If its layout changes, its price read can stop until the parser in `worker/index.ts` is updated.
- Similar-item matching is a name heuristic, not a spec check. Always check model, size, colour and warranty on the retailer page.
- Price-beat results are a guide, not a guarantee. The retailer decides each claim, and the final price at The Good Guys is set by its team.
- No account and no server database. Bookmarks and typed prices live in the browser or app storage on the device.

## Price-beat policies used

Policy pages were read on 22 December 2026. None of these four retailers publishes a fixed percentage it beats by, so the app adds no percentage.

| Retailer | Policy | Match or beat | Delivery in comparison | Claim |
| --- | --- | --- | --- | --- |
| JB Hi-Fi | [JB Deal price match](https://www.jbhifi.com.au/pages/help-and-support/what-is-the-jb-hi-fi-price-match-policy) | Matches | Adds competitor delivery | In store, live chat, or 13 52 44 |
| Harvey Norman | [Shop With Confidence Price Guarantee](https://www.harveynorman.com.au/customer-service/price-match-guarantee) | Matches | Not added (Harvey Norman excludes pricing that includes delivery or installation) | In store or Online Live Chat, before purchase or within 7 days after purchase |
| The Good Guys | [Price Beat](https://www.thegoodguys.com.au/whats-new/10-ways-to-pay-less-at-the-good-guys) | Says it will beat a lower advertised price, no fixed percentage published | Estimate adds online competitor delivery | Price Beat button on product page, 1300 942 765, or in store |
| Bing Lee | [Price Match Policy](https://www.binglee.com.au/articles/help/competitor-pricing-policy) | Matches | Adds competitor delivery and handling | In store, online chat, or 1300 609 228 |

Key exclusions the app shows for each retailer:

- **JB Hi-Fi**: cashback/store credit, bonus/bundle/coupon offers, grey imports, commercial orders, advertising errors, members-only prices, JB Marketplace items, competitor clearance or limited stock.
- **Harvey Norman**: cashback/bonus/bulk/quantity/package offers, pricing with delivery or installation, trade/club/member offers, clearance/seconds/refurbished/display stock, marketplace sellers, grey imports, pricing errors, prices set significantly below RRP or market value.
- **The Good Guys**: clearance, marketplace sellers, and competitors outside its monitored list. Gold Service Extras members can also claim 120% of a price drop as store credit within 30 days (online claim).
- **Bing Lee**: buy now, pay later or finance purchases, eBay and similar sites, bundles/bonuses/coupons, clearance/display/limited stock, grey imports, and Apple, Dyson, Asko, Miele and other agency/proforma brands. The app blocks Apple, Dyson, Asko and Miele claims automatically.

If a retailer changes its policy, update `src/lib/policies.ts` and the policy tests.

## How the price-beat maths works

`src/lib/pricebeat.ts`:

1. Add the competitor delivery charge when the retailer's terms include it (JB Hi-Fi, The Good Guys estimate, Bing Lee). Harvey Norman does not add it.
2. If the target retailer is already the same price or cheaper, there is nothing to claim.
3. Otherwise the price you pay is the competitor's effective price. The saving is the target price minus that amount. There is no extra "beat" amount because no retailer publishes a fixed percentage.
4. Bing Lee claims are marked not eligible for its excluded brands.
5. The result includes the retailer's claim steps, conditions, exclusions and policy page link.

Example: JB Hi-Fi has an item at $318. The Good Guys has it at $299 with $10 delivery. JB Hi-Fi should match $309, saving $9. (Example figures only, not real prices.)

## Tests

```bash
npm install
npm test          # 34 tests: price-beat calculations, bookmark storage and compare, similar-item matching
npm run typecheck
npm run build
```

Test files: `src/lib/pricebeat.test.ts`, `src/lib/bookmarks.test.ts`, `src/lib/similar.test.ts`.

## Run locally

```bash
npm install
npm run dev       # web app on http://localhost:3000
```

The web app calls `/api/search` and `/api/product`, which run in the deployed price service. To test the API locally, build the worker and deploy it to the Sites project, or point the dev proxy in `vite.config.ts` to a local worker.

## Project layout

```
src/                 React web app
  lib/               policies, price-beat maths, bookmarks, similar matching, updates, API client
  components/        screens and UI parts
worker/index.ts      Price service: live JB Hi-Fi and The Good Guys reads, cache, blocked reports
worker-dist/index.js Built worker uploaded by the host (generated, not committed)
deploy.json          Host manifest (worker module + dist assets)
public/              PWA manifest, icons (generated), service worker
ios/                 Capacitor iOS project for Xcode or a cloud Mac
android/             Generated with `npx cap add android` (not committed); APK is built from here
scripts/release.mjs  Version bump helper
scripts/make-icons.mjs  Generates app icons and splash images (runs before build)
version.json         Update file the app reads
```

The app icons and launch images are generated by `npm run icons` (also part of `npm run build`), so the repo stays text only.

## Updates (all platforms)

The app compares its version with the latest GitHub Release (`Yippi846/price-beat`) and falls back to `version.json` on the `main` branch. When a newer version exists it shows the "What is new" notes and two buttons: **Update now** and **Later**. Nothing changes until Ani taps Update now.

- **Web / iPhone home-screen app**: Update now clears the app cache, removes the old service worker and reloads the newest files. The new version needs a fresh deploy.
- **Android APK**: Update now opens the new APK link (`androidUrl` in `version.json`, or the APK attached to the GitHub Release) in the phone browser. Android asks Ani to install it. An APK built with a different signing key cannot replace the installed app; build releases with the same key.
- **iOS app**: Ani has no Mac, so on iPhone the web app is the update path. The Update button opens the web app in Safari. If an `iosUrl` is set in `version.json` (for example TestFlight), the iOS app opens that instead.
- The web app checks for updates once at startup (after 1.5 seconds) and from **Info → Check for updates**. "Later" hides that version until the app is reopened.

### Release a new version

```bash
npm run release -- 1.1.0 "Short line about what is new" "Another line"
npm test && npm run build
rm -rf worker-dist && mkdir -p worker-dist
npx tsc worker/index.ts --outDir worker-dist --target es2022 --module es2022 --moduleResolution bundler --skipLibCheck --lib es2022,dom
npx cap sync
cd android && ./gradlew assembleDebug && cd ..
```

Then:

1. Commit and push the changes to `Yippi846/price-beat` (`main`).
2. Create a GitHub Release tagged `v1.1.0` with the notes. If you can, upload the APK there as `price-beat.apk` and `version.json`; the app uses those when they exist.
3. Deploy the site again (the host uploads `worker-dist/index.js` and `dist/`). Copy the new APK to `dist/price-beat.apk` before the deploy so the direct download link is the new build.
4. Check **Info → Check for updates** in the app.

`npm run release` updates `package.json`, `version.json`, the service worker cache name, and the Android/iOS version fields when present. It does not commit, tag, build or upload.

## Android build from source

Needs JDK 21 and Android SDK platform 35 + build-tools 35.

```bash
npm install
npm run build
npx cap add android   # only needed when android/ does not exist yet
npx cap sync android
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

The APK is debug-signed. That is fine for installing directly on Ani's phone. For a long-term update path, keep using the same signing key for later releases.

The Android app calls the price service at `https://price-beat-2kgo6h.freebuff.site` (see `API_BASE` in `src/lib/api.ts`) because the app's own web files are served from a local address inside the app.

## iOS build (Mac or cloud Mac)

The Xcode project is in `ios/App/App.xcworkspace`. Web assets in `ios/App/App/public` and the CocoaPods files are generated, not committed.

```bash
npm install
npm run build      # also regenerates the iOS AppIcon and Splash images
npx cap sync ios   # run pod install if needed
npx cap open ios
```

In Xcode: set a team, check the bundle id (`au.pricebeat.app`), then run on a simulator or archive for a device. Until then, the iPhone uses the web app: open the website in Safari, tap Share, then **Add to Home Screen**.

## Data honesty

- No price is invented. Live prices come from retailer pages and show when they were checked.
- Blocked retailers are named as blocked in the app and in this README.
- Policies are summarised from each retailer's public page, with the date read and a link to the source.
- This project is separate from the daily-rip repositories and does not use them.
