# Krabbendijke Real Life mirror

Static GitHub Pages mirror of the browser experience at
<https://krabbendijke.rviwaarden.me/>.

The published mirror is available at
<https://flowinginthewind700.github.io/krabbendijke-real-life/>.

## Contents

- `site/` contains the browser application and its static runtime assets.
- `scripts/mirror-assets.mjs` derives the required asset list from the local
  application data, validates existing files, and fetches missing assets from
  the original deployment.
- `.github/workflows/deploy.yml` validates the asset set and publishes `site/`
  with GitHub Pages.

## Local checks

```sh
node scripts/mirror-assets.mjs --check
python3 -m http.server 4173 --directory site
```

Then open <http://127.0.0.1:4173/>.

To repair missing files locally:

```sh
node scripts/mirror-assets.mjs
```

## Attribution

This repository is a static preservation mirror and does not claim ownership of
the original application, models, sounds, photography, map data, or other
third-party material. The attribution and license notices on the application's
information screen and in `site/spel/42cbb89426a7c604/bewoners/LICENSE.txt` are
preserved. Check those notices and the linked upstream licenses before reusing
any asset.
