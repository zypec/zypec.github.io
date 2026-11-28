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

## The answer

`GET /v1/visits?days=1|7|30` gives the range's `total` and the same length `before` it (each
`views` and `visits`), a `series` by the hour or the day, and `referers`, `paths`, `countries`,
`devices` and `browsers`, each a list of `{name, views, visits}`. A visit is a page view whose
referrer is not the site itself, so `referers` by visits is where people came from.
