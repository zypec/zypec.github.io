# zypec-site-stats

The worker behind `stats/`, the visits page only the site's owner opens. Cloudflare Web Analytics
counts every page (the beacon is at the end of `kit/island.js`); this worker reads those counts with
an API token and gives a summary to a request carrying the key. The page asks for the key once and
keeps it in the browser.

## Setup

Run these here, in `workers/site-stats/`.

1. Deploy: `npx wrangler deploy`. It prints the worker's address; `stats/index.html` names it in
   `WORKER`.
2. An API token that may read the counts: in the dashboard, My Profile, API Tokens, Create Token,
   Custom token, with the one permission **Account / Account Analytics / Read** on this account.
   Store it: `npx wrangler secret put CF_API_TOKEN`.
3. The account it reads: `npx wrangler secret put ACCOUNT_ID`, with the id `npx wrangler whoami`
   prints. It is a secret only so that it stays out of this public repository.
4. The key the page asks for: `openssl rand -hex 24 | npx wrangler secret put STATS_KEY`, saving the
   value somewhere first. A new key logs every browser out.
5. The download counts: `npx wrangler d1 create zypec-downloads`, its id into `database_id` in
   `wrangler.toml`, then `npx wrangler d1 execute zypec-downloads --remote --file=schema.sql` and deploy
   again. Until then a download is still sent on, only not counted.

## The answer

`GET /v1/visits?days=1|7|30` gives the range's `total` and the same length `before` it (each
`views` and `visits`), a `series` by the hour or the day, and `referers`, `paths`, `countries`,
`devices` and `browsers`, each a list of `{name, views, visits}`. A visit is a page view whose
referrer is not the site itself, so `referers` by visits is where people came from.

`GET /v1/downloads?days=1|7|30` gives `rows`, one for each project and where its downloads came
from, with the downloads of the range (`range`) and every one since counting began (`ever`).

## Downloads

A download link goes through the worker, which counts it and sends the browser on with 303:

- `/particles/download?from=spigot` to the archive's Particles download page. Particles' Spigot page
  links here: GitHub Pages refuses a POST with 405, and Spigot sometimes sends its visitors on with one.
- `/particles/jar` to the jar of `PARTICLES_VERSION`, which the download page's button links to.

A link preview or a crawler is sent on but not counted, and so is a HEAD request.
