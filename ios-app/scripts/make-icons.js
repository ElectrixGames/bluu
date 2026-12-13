// Draws the Bluu app icon and splash screen, then saves them as PNGs for the iOS app
// and for the website's home-screen icons (public/icons). Run: node scripts/make-icons.js
const { chromium } = require('playwright');
const path = require('path');
const root = path.join(__dirname, '..');
const pub = path.join(root, '..', 'public', 'icons');
const assets = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets');

const FONT = '<link href="https://fonts.googleapis.com/css2?family=Lilita+One&display=block" rel="stylesheet">';
const icon = (s) => `<!DOCTYPE html><html><head>${FONT}<style>html,body{margin:0}
.i{width:${s}px;height:${s}px;background:linear-gradient(160deg,#4f9bff,#1f6feb 55%,#1650c7);display:grid;place-items:center;
color:#fff;font:400 ${Math.round(s * .78)}px/1 "Lilita One",sans-serif;text-shadow:0 ${Math.round(s * .035)}px 0 #0d3f9e}
.i span{transform:translateY(-4%)}</style></head><body><div class="i"><span>b</span></div></body></html>`;
const splash = (s) => `<!DOCTYPE html><html><head>${FONT}<style>html,body{margin:0}
.i{width:${s}px;height:${s}px;background:#1f6feb;display:grid;place-items:center;color:#fff;font:400 ${Math.round(s * .16)}px/1 "Lilita One",sans-serif;letter-spacing:4px}
</style></head><body><div class="i">bluu</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  async function shot(html, size, file) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file, omitBackground: false });
    console.log('wrote', path.relative(path.join(root, '..'), file));
  }
  await shot(icon(1024), 1024, path.join(assets, 'AppIcon.appiconset', 'AppIcon-512@2x.png'));
  for (const s of [180, 192, 512]) await shot(icon(s), s, path.join(pub, `icon-${s}.png`));
  for (const n of ['', '-1', '-2']) await shot(splash(2732), 2732, path.join(assets, 'Splash.imageset', `splash-2732x2732${n}.png`));
  await browser.close();
})();
