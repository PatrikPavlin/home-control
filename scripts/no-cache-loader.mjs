// Home Assistant lets browsers keep files from /local/ for a long time, so a
// phone can hold on to an old index.html after an update. This step swaps the
// fixed script and style tags in dist/index.html for a tiny loader that asks
// for asset-manifest.json fresh every time and loads whatever the newest build
// is. The hashed files in assets/ never change, so caching those is fine.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../dist/index.html', import.meta.url);
let html = readFileSync(file, 'utf8');

html = html
  .replace(/\s*<script type="module"[^>]*src="[^"]*"><\/script>/g, '')
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace(/\s*<link rel="stylesheet"[^>]*href="\.\/assets\/[^"]*">/g, '');

const loader = `
    <script>
      (function () {
        fetch('./asset-manifest.json', { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (m) {
            var entry = m['index.html'];
            (entry.css || []).forEach(function (href) {
              var l = document.createElement('link');
              l.rel = 'stylesheet';
              l.href = './' + href;
              document.head.appendChild(l);
            });
            var s = document.createElement('script');
            s.type = 'module';
            s.src = './' + entry.file;
            document.head.appendChild(s);
          })
          .catch(function () {
            document.getElementById('root').innerHTML =
              '<p style="color:#f4f6fb;font-family:-apple-system,sans-serif;padding:32px">Home Control could not load. Check you are on the home Wi-Fi, then reload.</p>';
          });
      })();
    </script>`;

if (!html.includes('</head>')) throw new Error('index.html has no </head>');
html = html.replace('</head>', `${loader}\n  </head>`);
writeFileSync(file, html);
console.log('index.html now loads the newest build from asset-manifest.json');
