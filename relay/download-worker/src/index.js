const ALLOWED_HOSTS = new Set([
  'cdn.modrinth.com',
  'edge.forgecdn.net',
  'mediafilez.forgecdn.net',
  'media.forgecdn.net',
  'maven.fabricmc.net',
  'meta.fabricmc.net',
  'maven.neoforged.net',
  'maven.minecraftforge.net',
  'libraries.minecraft.net',
  'piston-data.mojang.com',
  'piston-meta.mojang.com',
  'launchermeta.mojang.com',
  'launcher.mojang.com',
  'resources.download.minecraft.net',
  'maven.quiltmc.org',
  'meta.quiltmc.org',
  'repo.spongepowered.org',
  'github.com',
  'objects.githubusercontent.com',
  'raw.githubusercontent.com',
]);

const HOP = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade','host','content-length','cookie','authorization']);
function cors(origin) { return { 'access-control-allow-origin': origin || '*', 'access-control-allow-methods': 'GET,HEAD,OPTIONS', 'access-control-allow-headers': 'range,if-none-match,if-modified-since,accept', 'access-control-max-age': '86400', 'vary': 'Origin' }; }
function json(status, body, origin) { return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } }); }

function isAllowedTarget(url) {
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  if (ALLOWED_HOSTS.has(host)) return true;
  // allow GitHub release assets subdomains only over https
  if (host.endsWith('.githubusercontent.com')) return true;
  return false;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '*';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { error: 'method_not_allowed' }, origin);

    const url = new URL(request.url);
    if (url.pathname !== '/dl') return json(404, { error: 'not_found' }, origin);
    const targetRaw = url.searchParams.get('url');
    if (!targetRaw) return json(400, { error: 'missing_url' }, origin);

    let target;
    try { target = new URL(targetRaw); } catch { return json(400, { error: 'bad_url' }, origin); }
    if (!isAllowedTarget(target)) return json(403, { error: 'host_not_allowed' }, origin);

    const headers = new Headers();
    for (const [k, v] of request.headers.entries()) {
      const key = k.toLowerCase();
      if (HOP.has(key)) continue;
      if (key === 'range' || key === 'if-none-match' || key === 'if-modified-since' || key === 'accept' || key === 'user-agent') headers.set(k, v);
    }

    let upstream;
    try {
      upstream = await fetch(target.toString(), { method: request.method, headers, redirect: 'follow' });
    } catch (e) {
      return json(502, { error: 'upstream_unavailable', detail: String(e).slice(0, 120) }, origin);
    }

    // Stream through: do not buffer body.
    const out = new Headers(cors(origin));
    for (const [k, v] of upstream.headers.entries()) {
      const key = k.toLowerCase();
      if (HOP.has(key)) continue;
      if (['content-type','content-length','content-range','accept-ranges','etag','last-modified','cache-control','content-disposition'].includes(key)) out.set(k, v);
    }
    if (!out.has('cache-control')) out.set('cache-control', 'public, max-age=3600');
    out.set('x-milifork-relay', 'download');
    return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: out });
  }
};
