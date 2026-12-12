/*
 * Hands the site's visits page (stats/) what Cloudflare Web Analytics counted on zypec.github.io.
 *
 * The page is a static file anyone can open, so the numbers are not in it: they are read here, with
 * an API token the page never sees, and given only to a request that carries the key. One request
 * asks GraphQL for the whole summary of a range and the current one; the answer is kept for a few
 * minutes so a page reloaded again and again costs Cloudflare one query.
 *
 * GET /v1/visits?days=1|7|30, with `Authorization: Bearer <key>`.
 *
 * It also stands between a download and the file, so the archive's downloads are counted. GitHub
 * Pages answers anything but GET and HEAD with 405, and SpigotMC sometimes sends its visitors on with
 * a POST (after its Cloudflare check), so Particles' Spigot page links here: any method is taken and
 * sent on with 303, which a browser always follows with GET.
 *
 * /particles/download[?from=spigot]  counted, then on to the archive's download page
 * /particles/jar                     counted, then on to the jar itself
 * GET /v1/downloads?days=1|7|30      the counts, with the key
 */

const HOST = 'zypec.github.io';
const RANGES = new Set([1, 7, 30]);
const KEEP = 5 * 60 * 1000;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const kept = new Map();

/** What can be downloaded through here. The jar's version is PARTICLES_VERSION in wrangler.toml. */
const DOWNLOADS = {
  '/particles/download': {project: 'particles', source: 'page', to: () => 'https://zypec.github.io/archive/particles/download/'},
  '/particles/jar': {project: 'particles', source: 'jar', to: env => `https://zypec.github.io/archive/particles/Particles-${env.PARTICLES_VERSION}.jar`}
};

/** Link previews and crawlers follow a download link too; they are sent on but not counted. */
const NOT_A_PERSON = /bot|crawl|spider|slurp|preview|facebookexternalhit|embed/i;

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    const download = DOWNLOADS[url.pathname.replace(/\/$/, '')];
    if (download) return sendOn(request, env, context, url, download);

    const cors = corsFor(request, env);
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});

    if (request.method !== 'GET' || (url.pathname !== '/v1/visits' && url.pathname !== '/v1/downloads'))
      return reply({error: 'Not found.'}, 404, cors);
    if (!await authorized(request, env.STATS_KEY)) return reply({error: 'The key is not right.'}, 401, cors);

    const days = Number(url.searchParams.get('days') || 7);
    if (!RANGES.has(days)) return reply({error: 'days is 1, 7 or 30.'}, 400, cors);

    if (url.pathname === '/v1/downloads') {
      try {
        return reply(await downloads(env, days), 200, cors);
      } catch (error) {
        return reply({error: String(error && error.message || error)}, 502, cors);
      }
    }

    try {
      const known = kept.get(days);
      if (known && Date.now() - known.at < KEEP) return reply(known.summary, 200, cors);
      const summary = await visits(env, days);
      kept.set(days, {at: Date.now(), summary});
      return reply(summary, 200, cors);
    } catch (error) {
      return reply({error: String(error && error.message || error)}, 502, cors);
    }
  }
};

/**
 * Counts the download after answering, so the visitor is never kept waiting on the count, and a
 * count that fails (no database bound yet) still sends them on. Where a link came from is `from`,
 * kept to a short word so a link nobody made cannot fill the table.
 */
function sendOn(request, env, context, url, download) {
  const person = request.method !== 'HEAD' && !NOT_A_PERSON.test(request.headers.get('User-Agent') || '');
  if (person && env.DOWNLOADS) {
    const from = (url.searchParams.get('from') || '').toLowerCase();
    const source = /^[a-z]{1,16}$/.test(from) ? `${download.source}:${from}` : download.source;
    context.waitUntil(env.DOWNLOADS.prepare(
      'INSERT INTO downloads (day, project, source, count) VALUES (?, ?, ?, 1) '
      + 'ON CONFLICT (day, project, source) DO UPDATE SET count = count + 1')
      .bind(iso(Date.now()).slice(0, 10), download.project, source).run().catch(() => {}));
  }
  return new Response(null, {status: 303, headers: {Location: download.to(env), 'Cache-Control': 'no-store'}});
}

/**
 * The downloads of the range, by project and where they came from, beside every one counted since
 * counting began. Days are UTC, today included, as the visits' longer ranges are.
 */
async function downloads(env, days) {
  if (!env.DOWNLOADS) throw new Error('The worker has no DOWNLOADS database bound.');
  const since = iso(Math.floor(Date.now() / DAY) * DAY - (days - 1) * DAY).slice(0, 10);
  const {results} = await env.DOWNLOADS.prepare(
    'SELECT project, source, SUM(CASE WHEN day >= ? THEN count ELSE 0 END) AS range, SUM(count) AS ever '
    + 'FROM downloads GROUP BY project, source ORDER BY project, range DESC').bind(since).all();
  return {days, since, rows: results.map(row => ({project: row.project, source: row.source, range: row.range || 0, ever: row.ever || 0}))};
}

function corsFor(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(entry => entry.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {Vary: 'Origin'};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

function reply(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store'}
  });
}

/** Compares digests rather than the keys themselves, so the time taken says nothing of the key. */
async function authorized(request, key) {
  if (!key) return false;
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([given, key].map(text => crypto.subtle.digest('SHA-256', encoder.encode(text))));
  return crypto.subtle.timingSafeEqual(a, b);
}

/**
 * The range ends now. A day's range is the last 24 hours, by the hour; a longer one is that many
 * calendar days (UTC), today included, by the day. It is compared with the same length of time
 * just before it.
 */
async function visits(env, days) {
  const end = Date.now();
  const hourly = days === 1;
  const step = hourly ? HOUR : DAY;
  const start = hourly ? Math.floor(end / HOUR) * HOUR - 23 * HOUR : Math.floor(end / DAY) * DAY - (days - 1) * DAY;
  const earlier = start - (end - start);
  const bucket = hourly ? 'datetimeHour' : 'date';

  const account = await graphql(env, query(bucket), {
    account: env.ACCOUNT_ID,
    host: HOST,
    start: iso(start),
    end: iso(end),
    earlier: iso(earlier)
  });

  const counted = group => ({views: group.count || 0, visits: (group.sum && group.sum.visits) || 0});
  const named = (groups, dimension) => groups.map(group => ({name: group.dimensions[dimension] || '', ...counted(group)}));
  const whole = groups => groups.length ? counted(groups[0]) : {views: 0, visits: 0};

  const width = hourly ? 13 : 10;
  const byBucket = new Map(account.series.map(group => [String(group.dimensions[bucket]).slice(0, width), counted(group)]));
  const series = [];
  for (let at = start; at < end; at += step) {
    const key = iso(at).slice(0, width);
    series.push({at: key, ...(byBucket.get(key) || {views: 0, visits: 0})});
  }

  return {
    days,
    from: iso(start),
    to: iso(end),
    total: whole(account.total),
    before: whole(account.before),
    series,
    referers: named(account.referers, 'refererHost'),
    paths: named(account.paths, 'requestPath'),
    countries: named(account.countries, 'countryName'),
    devices: named(account.devices, 'deviceType'),
    browsers: named(account.browsers, 'userAgentBrowser')
  };
}

function query(bucket) {
  const range = '{datetime_geq: $start, datetime_lt: $end, requestHost: $host}';
  const group = (alias, limit, dimension, order) =>
    `${alias}: rumPageloadEventsAdaptiveGroups(limit: ${limit}, filter: ${range}, orderBy: [${order}]) `
    + `{ count sum { visits } dimensions { ${dimension} } }`;
  return `query Visits($account: String!, $host: String!, $start: Time!, $end: Time!, $earlier: Time!) {
  viewer { accounts(filter: {accountTag: $account}) {
    total: rumPageloadEventsAdaptiveGroups(limit: 1, filter: ${range}) { count sum { visits } }
    before: rumPageloadEventsAdaptiveGroups(limit: 1, filter: {datetime_geq: $earlier, datetime_lt: $start, requestHost: $host}) { count sum { visits } }
    ${group('series', 1000, bucket, bucket + '_ASC')}
    ${group('referers', 50, 'refererHost', 'sum_visits_DESC')}
    ${group('paths', 200, 'requestPath', 'count_DESC')}
    ${group('countries', 60, 'countryName', 'sum_visits_DESC')}
    ${group('devices', 10, 'deviceType', 'sum_visits_DESC')}
    ${group('browsers', 20, 'userAgentBrowser', 'sum_visits_DESC')}
  } }
}`;
}

async function graphql(env, query, variables) {
  if (!env.CF_API_TOKEN || !env.ACCOUNT_ID) throw new Error('The worker has no CF_API_TOKEN or ACCOUNT_ID secret.');
  const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: {Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({query, variables})
  });
  const body = await response.json().catch(() => null);
  if (!body) throw new Error(`Cloudflare answered ${response.status}.`);
  if (body.errors && body.errors.length) throw new Error(body.errors.map(error => error.message).join(' '));
  const account = body.data && body.data.viewer && body.data.viewer.accounts[0];
  if (!account) throw new Error('Cloudflare knows no such account for this token.');
  return account;
}

const iso = time => new Date(time).toISOString().replace(/\.\d{3}Z$/, 'Z');
