#!/usr/bin/env node
/**
 * Bump the Price Beat version.
 *
 * Usage:
 *   npm run release -- 1.1.0 "One line of what is new" "Another line"
 *
 * This updates package.json, version.json (the update file the app reads),
 * public/sw.js (cache name) and the Android/iOS version fields when they exist.
 * It does not commit, tag, build or upload. Do those steps after checking the diff.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const version = (args[0] ?? '').replace(/^v/, '');
const notes = args.slice(1);

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Usage: npm run release -- <version like 1.1.0> "<what is new>" ["<more>"]');
  process.exit(1);
}
if (notes.length === 0) {
  console.error('Add at least one "what is new" line.');
  process.exit(1);
}

const pkgPath = join(root, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const current = pkg.version;
const cmp = (a, b) => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  }
  return 0;
};
if (cmp(version, current) <= 0) {
  console.error(`New version ${version} must be higher than current ${current}.`);
  process.exit(1);
}

pkg.version = version;
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

const versionPath = join(root, 'version.json');
const existing = existsSync(versionPath) ? JSON.parse(readFileSync(versionPath, 'utf8')) : {};
const versionJson = {
  version,
  publishedAt: new Date().toISOString(),
  notes,
  androidUrl: existing.androidUrl ?? 'https://github.com/Yippi846/price-beat/releases/latest/download/price-beat.apk',
  webUrl: existing.webUrl ?? 'https://price-beat-2kgo6h.freebuff.site',
  iosUrl: existing.iosUrl ?? '',
};
writeFileSync(versionPath, `${JSON.stringify(versionJson, null, 2)}\n`);

const swPath = join(root, 'public/sw.js');
if (existsSync(swPath)) {
  const sw = readFileSync(swPath, 'utf8').replace(/const CACHE = '[^']+';/, `const CACHE = 'price-beat-v${version}';`);
  writeFileSync(swPath, sw);
}

const androidGradle = join(root, 'android/app/build.gradle');
if (existsSync(androidGradle)) {
  let gradle = readFileSync(androidGradle, 'utf8');
  const codeMatch = gradle.match(/versionCode\s+(\d+)/);
  if (codeMatch) {
    gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${Number(codeMatch[1]) + 1}`);
  }
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${version}"`);
  writeFileSync(androidGradle, gradle);
}

const iosPbx = join(root, 'ios/App/App.xcodeproj/project.pbxproj');
if (existsSync(iosPbx)) {
  let pbx = readFileSync(iosPbx, 'utf8');
  const buildMatch = pbx.match(/CURRENT_PROJECT_VERSION = (\d+);/);
  const nextBuild = buildMatch ? Number(buildMatch[1]) + 1 : 1;
  pbx = pbx.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`);
  pbx = pbx.replace(/CURRENT_PROJECT_VERSION = \d+;/g, `CURRENT_PROJECT_VERSION = ${nextBuild};`);
  writeFileSync(iosPbx, pbx);
}

console.log(`Version ${current} -> ${version}`);
console.log('Updated: package.json, version.json, public/sw.js (and Android/iOS version fields if present).');
console.log('');
console.log('Next steps:');
console.log('  1. npm run build && npm test');
console.log('  2. npx cap sync');
console.log('  3. cd android && ./gradlew assembleDebug');
console.log('  4. git add -A && git commit -m "Release v' + version + '" && git push');
console.log('  5. Create GitHub release v' + version + ' and upload android/app/build/outputs/apk/debug/app-debug.apk as price-beat.apk plus version.json.');
console.log('  6. Deploy the site again so the web app gets the new files.');
try {
  execFileSync('git', ['diff', '--stat'], { cwd: root, stdio: 'inherit' });
} catch {
  // Git may not be set up. The files are still updated.
}
