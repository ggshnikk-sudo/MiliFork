import fs from 'node:fs';
import path from 'node:path';
import { applyNetLogTranslations } from './localize.mjs';

function read(p) { return fs.readFileSync(p, 'utf8'); }
function write(p, s) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
function exists(p) { return fs.existsSync(p); }
function copy(src, dst) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
function fail(msg) { console.error(`sanitize: ${msg}`); process.exit(1); }
function warn(msg) { console.warn(`sanitize: ${msg}`); }

function ensureContains(text, needle, label) {
  if (!text.includes(needle)) fail(`missing anchor: ${label}`);
  return text;
}
function replaceOnce(text, from, to, label) {
  if (to && text.includes(to)) return text;
  if (!text.includes(from)) fail(`missing anchor: ${label}`);
  return text.replace(from, to);
}
function replaceMaybe(text, from, to, label, optional = false) {
  if (to && text.includes(to)) return text;
  if (!text.includes(from)) {
    // An empty `to` means removal: a missing `from` is the idempotent, already-clean case.
    if (!to) return text;
    if (optional) { warn(`skip optional: ${label}`); return text; }
    fail(`missing anchor: ${label}`);
  }
  return text.replace(from, to);
}
function replaceRegex(text, re, to, label, optional = false) {
  if (typeof to === 'string' && to && text.includes(to) && !re.test(text)) return text;
  if (!re.test(text)) {
    if (!to || optional) return text;
    fail(`missing anchor: ${label}`);
  }
  return text.replace(re, to);
}
function replaceAllSafe(text, from, to) {
  return text.split(from).join(to);
}

function patchFile(p, fn) {
  const before = read(p);
  // A clean checkout is CRLF on Windows and LF on Linux. Normalize for the patchers,
  // then put the original line endings back so the patch is independent of the host OS.
  const crlf = before.includes('\r\n');
  const normalized = crlf ? before.replaceAll('\r\n', '\n') : before;
  const changed = fn(normalized).replaceAll('\r\n', '\n');
  const after = crlf ? changed.replaceAll('\n', '\r\n') : changed;
  if (after !== before) {
    write(p, after);
    console.log(`patched ${path.relative(root, p).replaceAll('\\\\','/')}`);
  } else {
    console.log(`ok ${path.relative(root, p).replaceAll('\\\\','/')}`);
  }
}
function removePath(p) {
  if (!exists(p)) return;
  fs.rmSync(p, { recursive: true, force: true });
  console.log(`removed ${path.relative(root, p).replaceAll('\\\\','/')}`);
}
function copyTemplate(name, dst) {
  const src = file('scripts/fork/files', name);
  if (!exists(src)) fail(`missing template: ${src}`);
  copy(src, dst);
  console.log(`copied template ${name} -> ${path.relative(root, dst).replaceAll('\\\\','/')}`);
}

const root = process.cwd();
const configPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'scripts/fork/config.json');
const config = JSON.parse(read(configPath));
const pub = config.release?.publicKey;
if (!pub || pub.includes('__FORK_UPDATER_PUBLIC_KEY__')) fail('release.publicKey is not set in config.json');

const fork = config.fork;
const rel = config.release;
const relay = config.relay;
const brand = config.brand;
const manifestUrl = rel.manifestUrl;
const catalogUrl = relay.catalogUrl.replace(/\/$/, '');
const downloadUrl = relay.downloadUrl;
const mrPath = relay.mrPath;
const cfPath = relay.cfPath;

const file = (...p) => path.join(root, ...p);

console.log(`sanitize: repo=${fork.repo} manifest=${manifestUrl}`);

// --- Branding / metadata ---
patchFile(file('package.json'), (t) => {
  t = replaceOnce(t, `"name": "millida-launcher",`, `"name": "${fork.binaryName}",`, 'package name');
  return t;
});

if (exists(file('bun.lock'))) {
  patchFile(file('bun.lock'), (t) => replaceAllSafe(t, `"name": "millida-launcher"`, `"name": "${fork.binaryName}"`));
}

patchFile(file('src-tauri/Cargo.toml'), (t) => {
  t = replaceOnce(t, `name = "millida-launcher"`, `name = "${fork.binaryName}"`, 'cargo name');
  t = replaceAllSafe(t, '[profile.release.package.millida-launcher]', '[profile.release.package.milifork-launcher]');
  t = replaceRegex(t, /description = "Millida Launcher[^"]*"/, `description = "MiliFork Launcher - community fork of Millida Launcher"`, 'cargo description', true);
  t = replaceMaybe(t, `authors = ["Millida"]`, `authors = ["MiliFork contributors"]`, 'cargo authors', true);
  t = replaceOnce(t, `name = "millida_launcher_lib"`, `name = "milifork_launcher_lib"`, 'lib name');
  // remove autostart plugin dep
  t = replaceMaybe(t, `tauri-plugin-autostart = "~2.5.1"\n`, '', 'cargo autostart dep', true);
  return t;
});

patchFile(file('src-tauri/src/main.rs'), (t) => replaceOnce(t, 'millida_launcher_lib::run()', 'milifork_launcher_lib::run()', 'main lib run'));

for (const rel of ['src-tauri/examples/dev_mod_token.rs', 'src-tauri/examples/now_playing_server.rs', 'src-tauri/tests/export.rs']) {
  if (exists(file(rel))) {
    patchFile(file(rel), (t) => replaceAllSafe(t, 'millida_launcher_lib', 'milifork_launcher_lib'));
  }
}

patchFile(file('index.html'), (t) => {
  t = replaceOnce(t, '<title>Millida Launcher</title>', `<title>${fork.productName}</title>`, 'index title');
  t = replaceMaybe(t, '<img src="/millida-logo.svg" alt="">', '<img src="/milifork-logo.svg" alt="">', 'boot logo', true);
  return t;
});
copy(file(brand.svg), file('public/milifork-logo.svg'));
removePath(file('public/millida-logo.svg'));

// Icons
for (const [srcKey, dst] of [['png', 'src-tauri/icons/icon.png'], ['ico', 'src-tauri/icons/icon.ico'], ['icns', 'src-tauri/icons/icon.icns']]) {
  copy(file(brand[srcKey]), file(dst));
  console.log(`copied ${brand[srcKey]} -> ${dst}`);
}

// --- Tauri config ---
patchFile(file('src-tauri/tauri.conf.json'), (t) => {
  t = replaceOnce(t, `"productName": "Millida Launcher",`, `"productName": "${fork.productName}",`, 'productName');
  t = replaceOnce(t, `"identifier": "net.millida.launcher",`, `"identifier": "${fork.identifier}",`, 'identifier');
  t = replaceOnce(t, `"title": "Millida Launcher",`, `"title": "${fork.productName}",`, 'window title');
  t = replaceRegex(t, /"publisher": "Millida",/, `"publisher": "${fork.publisher}",`, 'publisher', true);
  t = replaceMaybe(t, `"homepage": "https://millida.net/launcher",`, `"homepage": "${fork.homepage}",`, 'homepage', true);
  t = replaceRegex(t, /"copyright": "[^"]+",/, `"copyright": "${fork.copyright}",`, 'copyright', true);
  t = replaceRegex(t, /"shortDescription": "[^"]+",/, `"shortDescription": "Minecraft launcher",`, 'shortDescription', true);
  t = replaceRegex(t, /"longDescription": "[^"]+",/, `"longDescription": "MiliFork is a community fork of Millida Launcher for Minecraft with Modrinth and CurseForge support.",`, 'longDescription', true);
  // deep links
  if (t.includes('"schemes": [\n          "millida"\n        ]')) {
    t = t.replace('"schemes": [\n          "millida"\n        ]', `"schemes": [\n          "${fork.deepLinkSchemes[0]}",\n          "${fork.deepLinkSchemes[1]}"\n        ]`);
  } else if (!t.includes(`"${fork.deepLinkSchemes[0]}"`)) {
    t = replaceRegex(t, /"schemes": \[[^\]]+\]/, `"schemes": [\n          "${fork.deepLinkSchemes[0]}",\n          "${fork.deepLinkSchemes[1]}"\n        ]`, 'deep link schemes');
  }
  // updater endpoints
  t = replaceRegex(t, /"endpoints": \[[\s\S]*?\n\s*\],/, `"endpoints": [\n        "${manifestUrl}"\n      ],`, 'updater endpoints');
  t = replaceRegex(t, /"pubkey": "[^"]+"/, `"pubkey": "${pub}"`, 'updater pubkey');

  t = replaceRegex(t, /"createUpdaterArtifacts":\s*(true|false|"v1Compatible")/, '"createUpdaterArtifacts": true', 'createUpdaterArtifacts');
  // CSP: replace millida storage/modrinth specifics with relay + forgecdn, keep millida api for auth
  const oldCsp = /connect-src 'self' ipc: http:\/\/ipc\.localhost https:\/\/api\.millida\.net wss:\/\/api\.millida\.net https:\/\/api\.millida\.trade wss:\/\/api\.millida\.trade https:\/\/api\.modrinth\.com https:\/\/cdn\.modrinth\.com https:\/\/millida\.net https:\/\/launcher-storage\.millida\.net https:\/\/[\w.-]*\.r2\.cloudflarestorage\.com https:\/\/s3\.amazonaws\.com https:\/\/github\.com https:\/\/objects\.githubusercontent\.com https:\/\/api\.github\.com https:\/\/raw\.githubusercontent\.com/g;
  // simpler: targeted replacements
  t = replaceAllSafe(t, '\n          "https://api.modrinth.com",', `\n          "${catalogUrl}",`);
  t = replaceAllSafe(t, '\n          "https://millida.net"', '\n          "https://edge.forgecdn.net",\n          "https://mediafilez.forgecdn.net",\n          "https://media.forgecdn.net"');
  // if already patched, ensure forgecdn present
  if (!t.includes('https://edge.forgecdn.net')) {
    t = t.replace('"https://cdn.modrinth.com",', '"https://cdn.modrinth.com",\n          "https://edge.forgecdn.net",\n          "https://mediafilez.forgecdn.net",\n          "https://media.forgecdn.net",');
  }
  // ensure catalog present
  if (!t.includes(catalogUrl)) {
    t = t.replace('"https://api.millida.trade",', `"https://api.millida.trade",\n          "${catalogUrl}",`);
  }
  // remove millida.net from connect-src if leftover (not needed) but keep api.millida.net
  // remove old launcher-storage from csp? keep harmless
  return t;
});

// --- Frontend API routing ---
patchFile(file('src/lib/api.ts'), (t) => {
  // add CATALOG_API constant
  if (!t.includes('export const CATALOG_API')) {
    t = replaceOnce(t,
      "export const LAUNCHER_API = API_OVERRIDE || (DEV_LOCAL ? '/papi/v2' : 'https://api.millida.net/v2')",
      "export const LAUNCHER_API = API_OVERRIDE || (DEV_LOCAL ? '/papi/v2' : 'https://api.millida.net/v2')\nexport const CATALOG_API = (import.meta.env.DEV ? (localStorage.getItem('m-catalog') || '') : '') || '" + catalogUrl + "'",
      'catalog api const');
  } else {
    t = replaceRegex(t, /export const CATALOG_API = [^\n\r]*;?/, `export const CATALOG_API = (import.meta.env.DEV ? (localStorage.getItem('m-catalog') || '') : '') || '${catalogUrl}';`, 'catalog api const update');
  }
  t = replaceMaybe(t,
    "export const MODRINTH_API = LAUNCHER_API + '/launcher/mr'",
    "export const MODRINTH_API = CATALOG_API + '" + mrPath + "'",
    'modrinth api', true);
  if (t.includes("export const MODRINTH_API = LAUNCHER_API + '/launcher/mr'")) {
    t = t.replace("export const MODRINTH_API = LAUNCHER_API + '/launcher/mr'", "export const MODRINTH_API = CATALOG_API + '" + mrPath + "'");
  }
  // shared prefixes / download
  if (t.includes("const SHARED_PREFIXES = [MODRINTH_API + '/', LAUNCHER_API + '/launcher/cf/']")) {
    t = t.replace("const SHARED_PREFIXES = [MODRINTH_API + '/', LAUNCHER_API + '/launcher/cf/']", "const SHARED_PREFIXES = [MODRINTH_API + '/', CATALOG_API + '" + cfPath + "/']\nconst DOWNLOAD_API = '" + downloadUrl + "'");
  } else {
    t = replaceRegex(t, /const SHARED_PREFIXES = \[.*?\]\n(?:const DOWNLOAD_API = .*?\n)?/s, `const SHARED_PREFIXES = [MODRINTH_API + '/', CATALOG_API + '${cfPath}/']\nconst DOWNLOAD_API = '${downloadUrl}'\n`, 'shared prefixes', true);
  }
  // sharedFetch: must not route catalog through millidaApi token path
  const oldShared = /\/\/\/ Modrinth and CurseForge answers are the same for every player\.[\s\S]*?export async function sharedFetch\(url: string, init\?: RequestInit\): Promise<Response> \{[\s\S]*?\n\}/m;
  const newShared = `/// Modrinth and CurseForge answers go to the fork relay. The relay never receives account tokens.\nexport async function sharedFetch(url: string, init?: RequestInit): Promise<Response> {\n  if (!SHARED_PREFIXES.some((p) => url.startsWith(p))) return fetch(url, init)\n  const headers = new Headers(init?.headers || {})\n  headers.delete('authorization')\n  headers.delete('x-millida-authorization')\n  return fetch(url, { ...init, headers })\n}`;
  if (oldShared.test(t)) t = t.replace(oldShared, newShared);
  else if (!t.includes('answers go to the fork relay')) {
    // already modified differently; enforce safe version
    t = replaceRegex(t, /export async function sharedFetch\(url: string, init\?: RequestInit\): Promise<Response> \{[\s\S]*?\n\}/m, newShared, 'sharedFetch', true);
  }
  // mirrorAsset
  t = replaceMaybe(t,
    "  return LAUNCHER_API + '/launcher/dl?url=' + encodeURIComponent(url)",
    "  return DOWNLOAD_API + '?url=' + encodeURIComponent(url)",
    'mirrorAsset', true);
  t = replaceAllSafe(t, "return LAUNCHER_API + '/launcher/dl?url=' + encodeURIComponent(url)", "return DOWNLOAD_API + '?url=' + encodeURIComponent(url)");
  return t;
});

// --- Rust: catalog relay constants and usage ---
patchFile(file('src-tauri/src/engine/accounts/millida.rs'), (t) => {
  if (!t.includes('pub const CATALOG_API')) {
    t = replaceOnce(t,
      `pub const MILLIDA_API: &str = "https://api.millida.net/v2";\n/// The same routes as \`/v2\` behind the WebCaptcha ticket of the current minute.\npub const MILLIDA_API_V3: &str = "https://api.millida.net/v3";`,
      `pub const MILLIDA_API: &str = "https://api.millida.net/v2";\n/// The same routes as \`/v2\` behind the WebCaptcha ticket of the current minute.\npub const MILLIDA_API_V3: &str = "https://api.millida.net/v3";\n/// Fork-owned catalog relay (Modrinth/CurseForge). No account tokens.\npub const CATALOG_API: &str = "${catalogUrl}";`,
      'CATALOG_API const');
  } else {
    t = replaceRegex(t, /pub const CATALOG_API: &str = "[^"]+";/, `pub const CATALOG_API: &str = "${catalogUrl}";`, 'CATALOG_API update');
  }
  return t;
});

patchFile(file('src-tauri/src/engine/mod.rs'), (t) => {
  if (!t.includes('CATALOG_API')) {
    if (/pub\(crate\) use accounts::millida::\{[^}]*\};/.test(t)) {
      t = replaceRegex(t, /pub\(crate\) use accounts::millida::\{([^}]+)\};/, (m, inner) => {
        if (inner.includes('CATALOG_API')) return m;
        return `pub(crate) use accounts::millida::{CATALOG_API, ${inner.trim()}};`;
      }, 'export CATALOG_API');
    } else {
      t = replaceRegex(t, /use crate::engine::accounts::millida::[^;]+;/, `use crate::engine::accounts::millida::{CATALOG_API, MILLIDA_API, MILLIDA_API_V3};`, 'export CATALOG_API fallback', true);
    }
  }
  return t;
});

patchFile(file('src-tauri/src/engine/core/mirror.rs'), (t) => {
  t = replaceMaybe(t, "use crate::engine::MILLIDA_API;", "use crate::engine::CATALOG_API;", 'mirror imports', true);
  if (!t.includes('CATALOG_API')) t = t.replace('use crate::engine::MILLIDA_API;', 'use crate::engine::CATALOG_API;');
  t = replaceAllSafe(t, 'use crate::engine::{CATALOG_API, MILLIDA_API};', 'use crate::engine::CATALOG_API;');
  t = replaceAllSafe(t, '"{}/launcher/mr/{}", MILLIDA_API, path', '"{}/launcher/mr/{}", CATALOG_API, path');
  t = replaceAllSafe(t, '"{}/launcher/dl?url={}", MILLIDA_API, urlencode(url)', `"{}?url={}", "${downloadUrl}", urlencode(url)`);
  t = replaceAllSafe(t, 'https://api.millida.net/v2/launcher/dl?url=', `${downloadUrl}?url=`);
  t = replaceAllSafe(t, 'https://api.millida.net/v2/launcher/mr/', `${catalogUrl}/launcher/mr/`);
  t = replaceAllSafe(t, 'https://relay.milifork.workers.dev/launcher/mr/', `${catalogUrl}/launcher/mr/`);
  t = replaceAllSafe(t, 'https://files.milifork.workers.dev/dl?url=', `${downloadUrl}?url=`);
  t = replaceAllSafe(t, 'https://files.milifork.workers.dev/dl', downloadUrl);
  t = t.replace(/https:\/\/[a-z0-9.-]+\.workers\.dev\/launcher\/mr\//g, `${catalogUrl}/launcher/mr/`);
  t = t.replace(/https:\/\/[a-z0-9.-]+\.workers\.dev\/dl/g, downloadUrl);
  t = replaceAllSafe(
    t,
    'Fallback when access is blocked. If direct access to Modrinth, CurseForge, Mojang, Java or the loaders does not work, the same request goes through api.millida.net.',
    'Fallback when access is blocked. If direct access to Modrinth, CurseForge, Mojang, Java or the loaders does not work, the same request goes through the fork-owned relay.',
  );
  t = replaceAllSafe(
    t,
    'Then our server sees the IP and the address of the requested file. The content is still checked by checksums. Tokens and account requests do not go through the mirror, see the host list below.',
    'The relay sees the address of the requested file. The content is still checked by checksums. Tokens and account requests do not go through the mirror, see the host list below.',
  );
  t = replaceAllSafe(t, '/// ??? ?? ??????, ?? ????? ??? API. `None` ? ?????, ??????? ????????? ?????.', '/// ??? ?? ??????, ?? ????? ????? MiliFork. `None` ? ?????, ??????? ????????? ?????.');
  t = replaceAllSafe(t, '// Order of addresses for one resource: direct first, then our mirror (or the other way round if direct does not answer).', '// Order of addresses for one resource: direct first, then the fork relay (or the other way round if direct does not answer).');
  return t;
});

patchFile(file('src-tauri/src/engine/content/curseforge.rs'), (t) => {
  t = replaceAllSafe(t, "format!(\"{}/launcher/cf\", MILLIDA_API)", "format!(\"{}/launcher/cf\", CATALOG_API)");
  // remove mirror fallback usage: force relay only
  t = replaceRegex(t, /fn cf_post_urls\(proxy_path: &str, _?mirror_path: &str\) -> Vec<String> \{[\s\S]*?\n\}/m,
    `fn cf_post_urls(proxy_path: &str, _mirror_path: &str) -> Vec<String> {\n    vec![format!("{}/{}", cf_base(), proxy_path)]\n}`, 'cf_post_urls relay only', true);
  // cf_get: if it still contains CF_MIRROR fallback, replace whole function with relay-only version
  if (t.includes('CF_MIRROR') && t.includes('pub(crate) async fn cf_get')) {
    const s = t.indexOf('pub(crate) async fn cf_get(');
    const e = t.indexOf('fn cf_post_urls(', s);
    if (s >= 0 && e >= 0) {
      const relayFn = `pub(crate) async fn cf_get(path: &str, q: &[(String, String)]) -> Result<Value, String> {
    let key = cf_memo_key(path, q);
    if let Some(hit) = cf_memo(|m, now| m.answer(&key, now)) {
        return Ok(hit);
    }
    if cf_memo(|m, now| m.proxy_skipped(&key, now)) {
        return Err("http 429: catalog relay rate limit".into());
    }
    let via_proxy = client()
        .get(format!("{}/{}", cf_base(), path))
        .query(q)
        .timeout(CF_PROXY_TIMEOUT)
        .send()
        .await;
    let verdict = match &via_proxy {
        Ok(r) => proxy_verdict(
            Some(r.status().as_u16()),
            r.headers().get(reqwest::header::RETRY_AFTER).and_then(|v| v.to_str().ok()),
        ),
        Err(_) => proxy_verdict(None, None),
    };
    cf_memo(|m, now| m.note(&key, verdict, now));
    match verdict {
        ProxyVerdict::Answered => match via_proxy.unwrap().json::<Value>().await {
            Ok(parsed) => {
                if parsed.get("data").is_some() || parsed.get("id").is_some() || parsed.is_array() {
                    cf_memo(|m, now| m.remember_answer(&key, &parsed, now));
                    return Ok(parsed);
                }
                Err("catalog relay returned an invalid response".into())
            }
            Err(e) => Err(e.to_string()),
        },
        ProxyVerdict::Outage(wait) => Err(format!("catalog relay rate limit, retry after {}s", wait.as_secs())),
        ProxyVerdict::KeyFailed => Err("catalog relay unavailable".into()),
        ProxyVerdict::Ignored => {
            let status = via_proxy.ok().map(|r| r.status().as_u16()).unwrap_or_default();
            Err(format!("http {}: catalog relay returned an error", status))
        }
    }
}

`;
      t = t.slice(0, s) + relayFn + t.slice(e);
    }
    t = replaceRegex(t, /\/\/ The fallback mirror api\.curse\.tools[^\n]*\npub\(crate\) const CF_MIRROR: &str = "[^"]+";\n\n?/, '', 'remove CF_MIRROR const', true);
  }
  return t;
});

// --- Updater (selfupdate.rs) ---
patchFile(file('src-tauri/src/engine/core/selfupdate.rs'), (t) => {
  const forkManifest = manifestUrl;
  // endpoints
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/v2/gh/latest.json', forkManifest);
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/v2/latest.json', forkManifest);
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/latest.json', forkManifest);
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/beta.json', forkManifest.replace('/latest.json', '/beta.json'));
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/v2/beta.json', forkManifest.replace('/latest.json', '/beta.json'));
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/v2/install.json', forkManifest.replace('/latest.json', '/install.json'));
  t = replaceAllSafe(t, 'https://launcher-storage.millida.net/v2/revoked.json', forkManifest.replace('/latest.json', '/revoked.json'));
  t = replaceAllSafe(t, 'https://github.com/millida/launcher/releases/latest/download/latest.json', forkManifest);
  // fallback constants
  t = replaceRegex(t, /const FALLBACK_ENDPOINTS: &\[&str\] = &\[[\s\S]*?\];/m,
    `const FALLBACK_ENDPOINTS: &[&str] = &[\"${forkManifest}\"];`, 'FALLBACK_ENDPOINTS');
  t = replaceRegex(t, /const RELEASE_MANIFEST: &str = "[^"]+";/,
    `const RELEASE_MANIFEST: &str = "${forkManifest}";`, 'RELEASE_MANIFEST');
  // revoked_url: only allow fork release manifests
  if (t.includes('fn revoked_url(') && !t.includes('ggshnikk-sudo/MiliFork/releases/')) {
    t = replaceRegex(t, /fn revoked_url\(manifest: &str\) -> Option<String> \{[\s\S]*?\n\}/m,
`fn revoked_url(manifest: &str) -> Option<String> {
    let mut url = url::Url::parse(manifest).ok()?;
    if url.scheme() != "https" {
        return None;
    }
    let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
    let path = url.path().to_string();
    if host == "github.com" && path.starts_with("/${fork.repo}/releases/") && path.ends_with("/latest.json") {
        let prefix = path.rsplit_once('/').map(|(h, _)| h.to_string())?;
        url.set_path(&format!("{prefix}/revoked.json"));
        return Some(url.to_string());
    }
    None
}`, 'revoked_url fork-only', true);
  }
  // if already patched but still contains old millida mention in comment, clean up
  t = replaceAllSafe(t, 'launcher-storage.millida.net', 'github.com');
  return t;
});

// --- Telemetry / autostart stubs ---
copyTemplate('telemetry.ts', file('src/lib/telemetry.ts'));
copyTemplate('telemetry.test.ts', file('src/lib/telemetry.test.ts'));
copyTemplate('autostart.ts', file('src/lib/autostart.ts'));
copyTemplate('autostart.test.ts', file('src/lib/autostart.test.ts'));

// --- Rust autostart removal ---
patchFile(file('src-tauri/src/commands/system.rs'), (t) => {
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const lines = (s) => s.replaceAll('\n', nl);

  // The launcher never registers itself with the OS. Keep the symbol used by setup, but make it a constant false.
  if (t.includes('crate::autostart_mac::launched_as_login_item()')) {
    const s = t.indexOf('pub fn started_by_os() -> bool {');
    const e = t.indexOf('///', s);
    if (s >= 0 && e > s) {
      t = t.slice(0, s) + lines('pub fn started_by_os() -> bool {\n    false\n}\n\n') + t.slice(e);
    }
  }

  const start = t.indexOf('pub fn autostart_state(');
  if (start >= 0) {
    const attrStart = t.lastIndexOf('#[tauri::command]', start);
    let next = t.indexOf('pub fn autostart_set(', start);
    if (next < 0) next = start;
    next = t.indexOf('#[tauri::command]', next + 20);
    if (attrStart < 0 || next <= attrStart) {
      warn('could not stub autostart commands structurally; leaving');
    } else {
      const neu = '';
      t = t.slice(0, attrStart) + neu + t.slice(next);
    }
  }

  // Structural autostart stubbing eats the declaration that sat between the two commands.
  // Put the type back before the command that returns it.
  if (!t.includes('pub struct DeviceSpecs')) {
    const re = /#\[tauri::command\]\r?\n\/\/ Hardware (?:info for telemetry: CPU, cores, memory, graphics cards, OS\. No nickname, no serial numbers\. This function sends nothing by itself\.|facts for local diagnostics\. This command does not send them anywhere\.)/;
    const m = re.exec(t);
    if (!m) fail('missing anchor: DeviceSpecs insertion');
    const specs = lines(`/// Hardware and OS facts only, nothing identifying the user.\n#[derive(serde::Serialize, Clone)]\npub struct DeviceSpecs {\n    pub os: String,\n    pub os_version: String,\n    pub arch: String,\n    pub cpu: String,\n    pub cpu_cores: u32,\n    pub cpu_threads: u32,\n    pub ram_mb: u32,\n    pub gpus: Vec<String>,\n}\n\n`);
    t = t.replace(re, specs + m[0]);
  }
  t = replaceAllSafe(
    t,
    '// Hardware info for telemetry: CPU, cores, memory, graphics cards, OS. No nickname, no serial numbers. This function sends nothing by itself.',
    '// Hardware facts for local diagnostics. This command does not send them anywhere.',
  );
  return t;
});

patchFile(file('src-tauri/src/lib.rs'), (t) => {
  // remove autostart plugin import/module
  t = replaceMaybe(t, '#[cfg(target_os = "macos")]\nmod autostart_mac;\n', '', 'autostart_mac mod', true);
  // remove autostart plugin init
  t = replaceRegex(t, /\s*\.plugin\(tauri_plugin_autostart::init\([\s\S]*?\)\)\s*/m, '\n        ', 'autostart plugin init', true);
  // remove started_by_os/migrate call
  t = replaceMaybe(t, `            #[cfg(target_os = "macos")]\n            {\n                let _ = commands::system::started_by_os();\n                autostart_mac::migrate_legacy(&app.package_info().name);\n            }\n`, '', 'autostart_mac migrate', true);
  // remove command names from invoke handler
  t = replaceAllSafe(t, "            commands::system::autostart_state,\n", '');
  t = replaceAllSafe(t, "            commands::system::autostart_set,\n", '');
  // make sure no autostart string remains
  return t;
});

// --- Installer manifest template (fork-owned only) ---
copyTemplate('manifest.rs', file('installer/src/manifest.rs'));
patchFile(file('installer/src/manifest.rs'), (t) => {
  // ensure pubkey is injected from config
  return replaceRegex(t, /pub const PUBKEY: &str = "[^"]*";/, `pub const PUBKEY: &str = "${pub}";`, 'installer pubkey');
});

// --- Background / notifications: keep but no autostart. (telemetry already stubbed) ---

// --- UI branding leftovers (safe, minimal) ---
for (const relPath of ['src/App.tsx', 'src/modals/Settings.tsx', 'src/lib/demo.ts', 'README.md']) {
  const p = file(relPath);
  if (!exists(p)) continue;
  patchFile(p, (t) => {
    t = replaceAllSafe(t, 'Millida Launcher', 'MiliFork Launcher');
    t = replaceAllSafe(t, 'millida-launcher', 'milifork-launcher');
    t = replaceAllSafe(t, 'https://github.com/millida/launcher', fork.homepage);
    // keep millida.net account links? README only; safe to leave account domain alone
    return t;
  });
}

// --- Workflows: remove upstream release workflows that publish to millida infra, add fork release workflow is separate file ---
for (const wf of ['.github/workflows/release.yml', '.github/workflows/manifest.yml', '.github/workflows/manifest-public.yml']) {
  removePath(file(wf));
}

// The panel strings come from the fork, not from upstream, so every public locale needs them.
// --- Branding leftovers (name/logo) ---
for (const [rel, pairs] of Object.entries({
  'src/components/Titlebar.tsx': [
    ['src="/millida-logo.svg"', 'src="/milifork-logo.svg"'],
    ['<span className="tb-name">MILLIDA LAUNCHER</span>', '<span className="tb-name">MILIFORK</span>'],
  ],
  'src/components/BootUpdate.tsx': [
    ['src="/millida-logo.svg"', 'src="/milifork-logo.svg"'],
    [": 'Millida Launcher'}</div>", ": 'MiliFork Launcher'}</div>"],
  ],
  'src/components/BrandLogo.tsx': [
    ['src="/millida-logo.svg"', 'src="/milifork-logo.svg"'],
  ],
  'src/components/Welcome.tsx': [
    ['src="/millida-logo.svg"', 'src="/milifork-logo.svg"'],
  ],
  'src/modals/Settings.tsx': [
    ['src="/millida-logo.svg"', 'src="/milifork-logo.svg"'],
  ],
  'src/screens/ClassicHome.tsx': [
    ["heroEyebrow = 'Millida Launcher'", "heroEyebrow = 'MiliFork Launcher'"],
  ],
  'src/screens/HostingManage.tsx': [
    ["e.currentTarget.src = '/millida-logo.svg'", "e.currentTarget.src = '/milifork-logo.svg'"],
  ],
  'src/lib/launch.ts': [
    ["? `Nick: ${nick}` : 'Millida Launcher'", "? `Nick: ${nick}` : 'MiliFork Launcher'"],
  ],
  'src/state/login.ts': [
    ["clientName: 'Millida Launcher'", "clientName: 'MiliFork Launcher'"],
  ],
  'src/modals/Settings.tsx': [
    ['src="/millida-logo.svg"', 'src="/milifork-logo.svg"'],
    ["/releases/tag/v' + ver", "/releases/tag/milifork-v' + ver"],
    ['https://github.com/millida/launcher/releases', 'https://github.com/ggshnikk-sudo/MiliFork/releases'],
  ],
  'src/lib/diag.ts': [
    ["Millida Launcher", "MiliFork Launcher"],
  ],
})) {
  const pth = file(rel);
  if (!fs.existsSync(pth)) continue;
  patchFile(pth, (s) => {
    for (const [a, b] of pairs) s = replaceAllSafe(s, a, b);
    return s;
  });
}
// ensure public logo exists
{
  const logoSrc = file('brand/milifork-logo.svg');
  const pubLogo = file('public/milifork-logo.svg');
  if (fs.existsSync(logoSrc)) {
    fs.mkdirSync(path.dirname(pubLogo), { recursive: true });
    fs.copyFileSync(logoSrc, pubLogo);
    console.log('copied brand/milifork-logo.svg -> public/milifork-logo.svg');
  }
}

applyNetLogTranslations(fs, path, root, (m) => console.log(m));

console.log('sanitize: done');
