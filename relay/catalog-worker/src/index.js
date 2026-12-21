const ALLOWED = [
  { prefix: '/launcher/mr/', target: 'https://api.modrinth.com/', kind: 'modrinth' },
  { prefix: '/launcher/cf/', target: 'https://api.curseforge.com/', kind: 'curseforge' },
];

const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length'
]);

function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin || '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type,accept,if-none-match',
    'access-control-max-age': '86400',
    'vary': 'Origin',
  };
}

function cleanRequestHeaders(req) {
  const out = new Headers();
  const allow = new Set(['accept', 'accept-language', 'content-type', 'if-none-match', 'if-modified-since', 'user-agent']);
  for (const [k, v] of req.headers.entries()) {
    const key = k.toLowerCase();
    if (HOP_BY_HOP.has(key)) continue;
    if (key === 'authorization' || key === 'cookie' || key === 'x-millida-authorization') continue;
    if (key.startsWith('cf-') || key.startsWith('x-forwarded')) continue;
    if (allow.has(key)) out.set(k, v);
  }
  // CurseForge key is server-side only.
  return out;
}

function cleanResponseHeaders(res, origin) {
  const out = new Headers(corsHeaders(origin));
  for (const [k, v] of res.headers.entries()) {
    const key = k.toLowerCase();
    if (HOP_BY_HOP.has(key)) continue;
    if (key === 'set-cookie' || key === 'set-cookie2') continue;
    if (key === 'cache-control' || key === 'content-type' || key === 'etag' || key === 'last-modified' || key === 'expires' || key === 'retry-after') out.set(k, v);
  }
  if (!out.has('cache-control')) out.set('cache-control', 'public, max-age=300, stale-while-revalidate=3600');
  out.set('x-milifork-relay', 'catalog');
  return out;
}

function json(status, body, origin) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(origin), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '*';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (request.method !== 'GET' && request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin);

    const url = new URL(request.url);
    const route = ALLOWED.find((r) => url.pathname.startsWith(r.prefix));
    if (!route) return json(404, { error: 'not_found' }, origin);

    const upstreamPath = url.pathname.slice(route.prefix.length);
    if (!upstreamPath || upstreamPath.includes('..')) return json(400, { error: 'bad_path' }, origin);

    const upstreamUrl = new URL(route.target + upstreamPath);
    upstreamUrl.search = url.search;

    // Simple edge cache for GET only
    const cacheKey = request.method === 'GET' ? new Request(upstreamUrl.toString(), { method: 'GET' }) : null;
    if (cacheKey) {
      try {
        const hit = await caches.default.match(cacheKey);
        if (hit) return hit;
      } catch {}
    }

    const headers = cleanRequestHeaders(request);
    if (route.kind === 'curseforge') {
      const key = env.CURSEFORGE_API_KEY;
      if (!key) return json(502, { error: 'curseforge_key_not_configured' }, origin);
      headers.set('x-api-key', key);
      headers.set('accept', 'application/json');
    } else {
      headers.set('accept', 'application/json');
    }

    const init = {
      method: request.method,
      headers,
      body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
    };

    let upstream;
    try {
      upstream = await fetch(upstreamUrl.toString(), init);
    } catch (e) {
      return json(502, { error: 'upstream_unavailable', detail: String(e).slice(0, 120) }, origin);
    }

    const resp = new Response(upstream.body, {
      status: upstream.status,
      headers: cleanResponseHeaders(upstream, origin),
    });

    if (cacheKey && upstream.ok) {
      try { ctx.waitUntil(caches.default.put(cacheKey, resp.clone())); } catch {}
    }
    return resp;
  }
};
