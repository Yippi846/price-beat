# Price Beat

Price Beat helps an Australian shopper find a cheaper price on a product, then shows what a price-beat claim would cost at retailers whose own published policy has a price-beat or price-match claim.

It reads live prices from eight shops: JB Hi-Fi, The Good Guys, Officeworks, Amazon AU, CeX, BCF, Rebel Sport and Anaconda. CeX sells second-hand goods, so its prices show the grade (A, B or C) and are marked used. A used price is never treated as new.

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

- **Find**: search by product name or model number, or paste a JB Hi-Fi, The Good Guys or CeX product link.
- **What we searched**: under the results, a short "What we searched" area shows the search term sent to every shop and the product titles each live shop matched it to, so you can see why a shop returned nothing or a different item.
- **Strict matching**: a product shows only when its title has every word you typed, as a whole word or a clear form (plural, model code like XM5 in WH-1000XM5). One wrong letter on a word of 5+ letters is allowed, but a typo never matches a different brand. Searching "MacBook" does not show Macpac camping gear. "What we searched" says when a shop returned unrelated items and none were shown.
- **Cheapest across shops**: results and bookmarks show the lowest price found, the shop name, new or used condition (with the CeX grade) and the product link. When the lowest price is a used CeX item, the result also shows the cheapest new price. Used prices are never compared as if they were new.
- **Cheaper or similar**: lists cheaper results that look like the same model, an older or standard model, or a close equivalent. Matching is by name only, so every suggestion says "check specs".
- **Price-beat check**: pick a price-beat target (JB Hi-Fi, The Good Guys, Harvey Norman, Bing Lee, BCF, Rebel Sport or Anaconda), enter the cheaper price (and delivery if the competitor charges it), and see the price you would pay, the saving, the steps to claim, the conditions and the exclusions. Officeworks, Amazon AU and CeX have no price-beat policy, so they are for finding cheaper prices only. Only a percentage a retailer publishes is applied (Anaconda: 10%).
- **Blocked shops**: shops that block automated price reads are named plainly. Price Beat shows a direct search link and lets Ani type the price seen. A typed price is marked "Price you entered" and works in the price-beat check and bookmarks.
- **Bookmarks**: save any price with a note. The app keeps the saved price, the latest price, the shop and new or used condition. Data stays on the device. "Refresh price" reads the link again for JB Hi-Fi, The Good Guys and CeX.
- **Compare**: saved items sorted by current price, with the best price, the gap to it and price drops. Used items are marked.
- **Updates**: the app checks GitHub Releases (and `version.json`), shows what is new and asks before updating.

## Price sources and limits

| Shop | Search | Product link | Notes |
| --- | --- | --- | --- |
| JB Hi-Fi | Live | Live | jbhifi.com.au public product search and product data. Price-beat target. |
| The Good Guys | Live | Live | thegoodguys.com.au search cards and product page data. Price-beat target. |
| Officeworks | Live | Not read | officeworks.com.au search cards. For finding a cheaper price only. |
| Amazon AU | Live | Not read | amazon.com.au search result cards. For finding a cheaper price only. |
| CeX | Live | Live | CeX Australia (au.webuy.com) public search index. Second-hand prices show the grade (A, B or C) and are marked used. For finding a cheaper price only. |
| BCF | Live | Not read | bcf.com.au search cards. Price-beat target: Price Match Guarantee (matches, no percentage). |
| Rebel Sport | Live | Not read | rebelsport.com.au search cards. Price-beat target: Price Match Guarantee (matches, no percentage). |
| Anaconda | Live | Not read | anacondastores.com search cards. Price-beat target: 10% Lowest Price Guarantee (beats by 10%, in store, before purchase). |
| Harvey Norman | Blocked | Blocked | Bot check page. Direct search link and typed price. Price-beat target. |
| Bing Lee | Blocked | Blocked | HTTP 403 bot protection. Direct search link and typed price. Price-beat target. |
| eBay AU | Blocked | Blocked | HTTP 403. Direct search link and typed price. |
| Kogan | Blocked | Blocked | HTTP 403. Direct search link and typed price. |
| Big W | Blocked | Blocked | Does not answer automated price reads. Direct search link and typed price. |
| Target | Blocked | Blocked | HTTP 429. Direct search link and typed price. |
| Mighty Ape | Blocked | Blocked | HTTP 403. Direct search link and typed price. |
| The Gamesmen | Blocked | Blocked | Does not answer automated price reads. Direct search link and typed price. |

More limits:

- Prices are read by a small price service and cached in memory for up to 10 minutes. Every result shows when the price was last checked.
- The app never makes up a price. If a shop cannot be read, the app says so and links to the shop.
- Amazon AU and Anaconda can show a bot check or an empty page under load. The app then reports that shop as unavailable for that search instead of guessing.
- BCF, Rebel Sport and Anaconda can return unrelated items for a search with no close match. The strict matcher drops them, and "What we searched" says how many unrelated items were dropped.
- Shop pages are large (1 MB or more). If a layout changes, its price read can stop until the parser in `worker/` is updated.
- Similar-item matching is a name heuristic, not a spec check. Check model, size, colour, condition and warranty on the retailer page.
- Price-beat results are a guide, not a guarantee. The retailer decides each claim. No account and no server database: bookmarks and typed prices stay on the device.

## Price-beat policies used

Every policy page was read on 22 December 2026. Price-beat checks cover only the seven retailers below. Only Anaconda publishes a fixed percentage (10%); the app adds no other percentage or rule. Retailer terms can change: check the policy page before you claim. Full terms are in `src/lib/policyData.ts`.

| Retailer | Policy | Match or beat | Delivery in comparison | Claim |
| --- | --- | --- | --- | --- |
| JB Hi-Fi | [JB Deal price match](https://www.jbhifi.com.au/pages/help-and-support/what-is-the-jb-hi-fi-price-match-policy) | Matches | Adds competitor delivery | In store, live chat, or 13 52 44 |
| Harvey Norman | [Shop With Confidence Price Guarantee](https://www.harveynorman.com.au/customer-service/price-match-guarantee) | Matches | Not added (excludes pricing with delivery or installation) | In store or Online Live Chat, before purchase or within 7 days after |
| The Good Guys | [Price Beat](https://www.thegoodguys.com.au/whats-new/10-ways-to-pay-less-at-the-good-guys) | Says it will beat, no fixed percentage published | Estimate adds online competitor delivery | Price Beat button, 1300 942 765, or in store |
| Bing Lee | [Price Match Policy](https://www.binglee.com.au/articles/help/competitor-pricing-policy) | Matches | Adds competitor delivery and handling | In store, online chat, or 1300 609 228 |
| BCF | [Price Match Guarantee](https://www.bcf.com.au/customer-service/price-match-guarantee.html) | Matches (no percentage) | Adds competitor delivery (final price includes freight) | In store, or online via web chat (logged in, both product links) |
| Rebel Sport | [Price Match Guarantee](https://www.rebelsport.com.au/help-centre/price-match) | Matches (no percentage) | Adds competitor delivery and handling | In store, or via online chat |
| Anaconda | [10% Lowest Price Guarantee](https://help.anacondastores.com/hc/en-au/articles/10466096389007-What-are-the-conditions-and-exclusions-from-the-Lowest-Price-Guarantee) | Beats by 10% (published) | Adds competitor delivery, insurance and handling | In store only, before purchase, with proof |

Main exclusions (cashback, bundles, marketplace sellers, grey imports, clearance/refurbished stock and more) are recorded per retailer in `src/lib/policyData.ts` and shown in the app.

## Tests

```bash
npm install
npm test          # 58 tests: strict search matching, price-beat (7 retailers), bookmarks, similar matching, cross-shop grouping, used labels
npm run typecheck
npm run build
```

Test files: `src/lib/match.test.ts`, `src/lib/pricebeat.test.ts`, `src/lib/bookmarks.test.ts`, `src/lib/similar.test.ts`, `src/lib/offers.test.ts`.

## Run locally

```bash
npm install
npm run dev       # web app on http://localhost:3000
```

The web app calls `/api/search` and `/api/product`, which run in the deployed price service.

## Project layout

```
src/                 React web app
  lib/               policies and shop list, price-beat maths, bookmarks, grouping, similar matching, updates, API client
  components/        screens and UI parts
worker/              Price service modules: index.ts (routes, cache), shared.ts, match.ts (strict title matching), jb.ts, tgg.ts, officeworks.ts, amazon.ts, cex.ts, srg.ts, bcf.ts, rebel.ts, anaconda.ts
worker-dist/         Built worker uploaded by the host (generated, not committed)
deploy.json          Host manifest (worker modules + dist assets)
public/              PWA manifest, icons (generated), service worker
ios/                 Capacitor iOS project for Xcode or a cloud Mac
android/             Generated with `npx cap add android` (not committed); APK is built from here
scripts/release.mjs  Version bump helper
scripts/make-icons.mjs  Generates app icons and splash images (runs before build)
version.json         Update file the app reads
```

## Updates (all platforms)

The app compares its version with the latest GitHub Release (`Yippi846/price-beat`) and falls back to `version.json` on `main`. When a newer version exists it shows the "What is new" notes and two buttons: **Update now** and **Later**. Nothing changes until Ani taps Update now.

- **Web / iPhone home-screen app**: Update now clears the app cache, removes the old service worker and reloads the newest files. The new version needs a fresh deploy.
- **Android APK**: Update now opens the new APK link (`androidUrl` in `version.json`, or the APK attached to the GitHub Release) in the phone browser. Android asks Ani to install it. An APK built with a different signing key cannot replace the installed app.
- **iOS app**: Ani has no Mac, so on iPhone the web app is the update path. The Update button opens the web app in Safari. If `iosUrl` is set, the iOS app opens that instead.
- The web app checks for updates at startup (after 1.5 seconds) and from **Info → Check for updates**. "Later" hides that version until the app is reopened.

### Release a new version

```bash
npm run release -- 1.2.0 "Short line about what is new" "Another line"
npm test && npm run build
rm -rf worker-dist && mkdir -p worker-dist
npx tsc worker/index.ts --outDir worker-dist --target es2022 --module es2022 --moduleResolution bundler --skipLibCheck --lib es2022,dom
rm -f dist/price-beat.apk android/app/src/main/assets/public/price-beat.apk
npx cap sync
cd android && ./gradlew assembleDebug && cd ..
cp android/app/build/outputs/apk/debug/app-debug.apk dist/price-beat.apk
```

Then:

1. Commit and push the changes to `Yippi846/price-beat` (`main`).
2. Create a GitHub Release tagged `v1.2.0` with the notes. If you can, upload the APK there as `price-beat.apk` and `version.json`.
3. Deploy the site again (the host uploads `worker-dist/` and `dist/`). Copy the new APK to `dist/price-beat.apk` before the deploy, after `cap sync` (otherwise the APK gets packed inside itself).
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

The APK is debug-signed. That is fine for installing directly on Ani's phone. Keep the same signing key for later releases. The Android app calls the price service at `https://price-beat-2kgo6h.freebuff.site` (see `API_BASE` in `src/lib/api.ts`).

## iOS build (Mac or cloud Mac)

The Xcode project is in `ios/App/App.xcworkspace`. Web assets in `ios/App/App/public` and the CocoaPods files are generated, not committed.

```bash
npm install
npm run build      # also regenerates the iOS AppIcon and Splash images
npx cap sync ios   # run pod install if needed
npx cap open ios
```

In Xcode: set a team, check the bundle id (`au.pricebeat.app`), then run on a simulator or archive for a device. Until then, the iPhone uses the web app: open the website in Safari, tap Share, then **Add to Home Screen**.
