# Hadaq · حداق

[Open Hadaq on GitHub Pages](https://specialst2.github.io/hadaq/)

Check [sea conditions](http://127.0.0.1:3000/) and the [seven-day forecast](http://127.0.0.1:3000/#forecast) for ten areas in Kuwait. The [fish guide](http://127.0.0.1:3000/#guide) covers 12 species. [My log](http://127.0.0.1:3000/#log) saves your catches and trips. Hadaq supports English and Arabic and uses Kuwait time.

## Run locally

Use npm with Node.js 24 or Node.js 22 starting at 22.12. The production build also passed on Node.js 26. You can run Hadaq without API keys.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [Hadaq](http://127.0.0.1:3000/). Use the same browser profile and address each time. The browser keeps separate logs for `localhost` and `127.0.0.1`. Anyone using that profile can read your log. Export a copy before you clear site data.

## Install and use offline

Stop the development server and start a production build.

```sh
npm run build
npm start -- --hostname 127.0.0.1
```

Open Hadaq online and let the service worker finish installing. Use your browser's install command. In Safari on iPhone, tap Share, then Add to Home Screen.

The guide, photos and local log work offline. Open each forecast you need before you lose your connection. Saved forecasts cover only their original seven days.

Check [Kuwait Met warnings and port tables](https://www.met.gov.kw/forecasts/marine.php) and local fishing closures before you leave. Never use these forecasts for navigation. In our [port comparison](docs/marine.md), tide times differed by up to 85 minutes. Tide heights measure changes relative to mean sea level.

## Optional accounts

[Set up Supabase](docs/journal.md) and apply the [database migration](supabase/migrations/20261221113319_private_journal.sql). Copy `.env.example` to `.env.local` and fill in both public variables, or set them in your build environment. Never use a secret or service role key. Restart development or rebuild production.

Account mode requires an internet connection for My log. Your local entries stay in your browser. Forecasts and the fish guide remain public.

## Test

Run the browser tests with both Supabase variables unset. They start a production server on port 3100. Browser tests and live marine checks need internet access.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium webkit
npm run e2e
npm run verify:marine
```

For screenshots, start Hadaq on port 3000 and run `node scripts/screens.mjs 1440,390 home,forecast,guide,log`. Set `AR=1` for Arabic, `DARK=1` for dark mode or `WEBKIT=1` for WebKit.

## GitHub Pages

Run `npm run build:pages` and publish the contents of `build/pages`, including `.nojekyll`, to the root of the `gh-pages` branch. The build assumes a project path of `/hadaq/`.

On Pages the browser requests forecasts directly from Open-Meteo and calculates tides locally. The provider sees the device IP address, offshore coordinates and requested dates. The log stays in this browser profile on the Pages origin. It is separate from the local development log. Use the server build below for Supabase accounts.

## Server deployment

[Open-Meteo's free service](https://open-meteo.com/en/terms) and [five FishBase photos](docs/fish.md) restrict this build to non-commercial use. Review the terms and obtain the necessary rights before commercial use.

1. Import this directory as a [Next.js project on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs). Use the Node.js runtime, `npm run build` and the default output directory. The forecast API needs a server.
2. For account mode, set both public variables before building. Allow production redirects and [test with two accounts](docs/journal.md).
3. Test the HTTPS preview, `/sw.js`, `/api/forecast?location=kuwait-bay` and an offline reload. Set a shared request limit across server instances before traffic grows.

## Code

Hadaq uses the Next.js App Router, React and TypeScript. The interface uses native dialogs, CSS and Lucide icons. D3 generates the paths for interactive SVG charts. Hadaq loads the Supabase client only in account mode.
