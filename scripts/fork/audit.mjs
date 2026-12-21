import fs from 'node:fs';
import path from 'node:path';
import { netLogTranslationKeys } from './localize.mjs';

const root = process.cwd();
const config = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fork/config.json'), 'utf8'));
const pub = config.release.publicKey;
const manifestUrl = config.release.manifestUrl;
const catalogUrl = config.relay.catalogUrl.replace(/\/$/, '');
const forkRepo = config.fork.repo;

const failures = [];
const warnings = [];

function read(rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); }
function exists(rel) { return fs.existsSync(path.join(root, rel)); }
function fail(msg) { failures.push(msg); }
function warn(msg) { warnings.push(msg); }
function mustContain(rel, needle, msg) {
  if (!exists(rel)) return fail(`${msg} (missing file ${rel})`);
  if (!read(rel).includes(needle)) fail(msg);
}
function mustNotContain(rel, needle, msg) {
  if (!exists(rel)) return;
  if (read(rel).includes(needle)) fail(msg);
}
function mustNotMatch(rel, re, msg) {
  if (!exists(rel)) return;
  const t = read(rel);
  if (re.test(t)) fail(msg);
}

function scanFiles(dir, exts, fn) {
  if (!exists(dir)) return;
  const stack = [path.join(root, dir)];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, ent.name);
      if (ent.isDirectory()) { stack.push(p); continue; }
      if (!exts.some(e => ent.name.endsWith(e))) continue;
      fn(p, fs.readFileSync(p, 'utf8'));
    }
  }
}

// Required fork config
if (!pub || pub.includes('__FORK_UPDATER_PUBLIC_KEY__')) fail('release.publicKey is not configured');
mustContain('src-tauri/tauri.conf.json', `"pubkey": "${pub}"`, 'tauri.conf.json does not contain fork updater public key');
mustContain('src-tauri/tauri.conf.json', `"${manifestUrl}"`, 'tauri.conf.json does not point to fork manifest URL');
mustContain('installer/src/manifest.rs', `PUBKEY: &str = "${pub}"`, 'installer manifest does not contain fork public key');
mustContain('installer/src/manifest.rs', forkRepo, 'installer manifest does not allow fork repo');
mustContain('src-tauri/src/engine/core/selfupdate.rs', forkRepo, 'selfupdate.rs does not reference fork repo');

// Forbidden official updater/storage hosts
for (const rel of ['src-tauri/tauri.conf.json', 'src-tauri/src/engine/core/selfupdate.rs']) {
  mustNotContain(rel, 'launcher-storage.millida.net', `${rel} still references launcher-storage.millida.net`);
  mustNotContain(rel, 'github.com/millida/launcher/releases/latest/download/latest.json', `${rel} still references official latest.json`);
}
if (exists('installer/src/manifest.rs')) {
  const activeLines = read('installer/src/manifest.rs').split(/\r?\n/).filter((line) => line.includes('launcher-storage.millida.net') && !line.includes('false'));
  if (activeLines.length) fail('installer/src/manifest.rs has an active launcher-storage.millida.net URL');
}

// Relay must be fork-owned
mustContain('src/lib/api.ts', catalogUrl, 'frontend api.ts missing fork catalog URL');
mustContain('src-tauri/src/engine/accounts/millida.rs', 'CATALOG_API', 'millida.rs missing CATALOG_API');
mustContain('src-tauri/src/engine/accounts/millida.rs', catalogUrl, 'millida.rs missing fork catalog URL');
mustContain('src-tauri/src/engine/core/mirror.rs', 'CATALOG_API', 'mirror.rs missing CATALOG_API use');
mustNotContain('src-tauri/src/engine/core/mirror.rs', 'format!("{}/launcher/mr/{}", MILLIDA_API', 'mirror.rs still routes Modrinth through MILLIDA_API');
mustNotContain('src-tauri/src/engine/content/curseforge.rs', 'CF_MIRROR', 'curseforge.rs still contains CF_MIRROR fallback');
mustNotContain('src-tauri/src/engine/content/curseforge.rs', 'format!("{}/launcher/cf", MILLIDA_API)', 'curseforge.rs still routes through MILLIDA_API');
mustNotContain('src-tauri/src/engine/content/curseforge.rs', 'm.save(', 'curseforge.rs uses a memo method that does not exist');
mustNotContain('src-tauri/src/engine/content/curseforge.rs', 'm.block', 'curseforge.rs uses a memo method that does not exist');

// Autostart must be removed/disabled
mustNotContain('src-tauri/Cargo.toml', 'tauri-plugin-autostart', 'Cargo.toml still depends on tauri-plugin-autostart');
mustNotContain('src-tauri/src/lib.rs', 'tauri_plugin_autostart', 'lib.rs still wires autostart plugin');
mustNotContain('src-tauri/src/lib.rs', 'autostart_state', 'lib.rs still registers autostart_state');
mustNotContain('src-tauri/src/lib.rs', 'autostart_set', 'lib.rs still registers autostart_set');
mustNotContain('src-tauri/src/commands/system.rs', 'crate::autostart_mac::', 'system.rs still references autostart_mac');
mustNotContain('src-tauri/src/commands/system.rs', 'pub fn autostart_state', 'system.rs still defines autostart_state');
mustNotContain('src-tauri/src/commands/system.rs', 'pub fn autostart_set', 'system.rs still defines autostart_set');
mustNotContain('src-tauri/src/lib.rs', 'mod autostart_mac;', 'lib.rs still declares autostart_mac');
if (exists('src/lib/autostart.ts')) {
  const t = read('src/lib/autostart.ts');
  if (!t.includes('return false') || t.includes("invoke('autostart_")) fail('src/lib/autostart.ts is not a safe stub');
}

// Telemetry must be muted
if (exists('src/lib/telemetry.ts')) {
  const t = read('src/lib/telemetry.ts');
  for (const bad of ["apiPost('/launcher/telemetry'", "apiGet('/launcher/telemetry/config'", "fetch('https://api.millida.net"]) {
    if (t.includes(bad)) fail(`src/lib/telemetry.ts still contains telemetry network call: ${bad}`);
  }
  if (!t.includes('export function track(')) fail('src/lib/telemetry.ts missing track() stub');
}

// No official updater endpoints in config
mustNotMatch('src-tauri/tauri.conf.json', /launcher-storage\.millida\.net/, 'tauri.conf.json contains millida storage endpoint');

// No old branding in key metadata
mustNotContain('src-tauri/tauri.conf.json', '"productName": "Millida Launcher"', 'tauri.conf.json still named Millida Launcher');
mustNotContain('package.json', '"name": "millida-launcher"', 'package.json still named millida-launcher');

// Shared frontend fetch must not send account token to relay
if (exists('src/lib/api.ts')) {
  const t = read('src/lib/api.ts');
  if (t.includes('millidaApi(url.slice(LAUNCHER_API.length)') && t.includes("sharedFetch")) {
    fail('src/lib/api.ts sharedFetch still proxies catalog through millidaApi (token-bearing path)');
  }
}

// The network panel must not ship question-mark placeholders instead of labels.
for (const f of ['src/modals/Settings.tsx', 'overlay/src/modals/Settings.tsx']) {
  if (exists(f) && /t\('\?{4,}'\)/.test(read(f))) fail(`${f} still has ? placeholders in t() strings`);
}

// Every public locale must carry the panel strings; otherwise players see the Russian source text.
for (const code of ['en', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'pt-BR', 'id', 'ur', 'de', 'ja', 'vi', 'te', 'tr', 'ko', 'pl', 'uk', 'sr', 'sk']) {
  const rel = `src/i18n/locales/${code}.json`;
  if (!exists(rel)) { fail(`missing locale: ${rel}`); continue; }
  const table = JSON.parse(read(rel));
  for (const key of netLogTranslationKeys()) {
    if (!table[key]) fail(`${rel} lacks translation for ${key}`);
  }
}

// Sanity: fork assets exist
for (const f of ['brand/milifork-logo.svg', 'brand/icon.png', 'brand/icon.ico', 'brand/icon.icns']) {
  if (!exists(f)) fail(`missing branding asset: ${f}`);
}

if (warnings.length) {
  console.warn('audit warnings:');
  for (const w of warnings) console.warn(`- ${w}`);
}
if (failures.length) {
  console.error('audit failed:');
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}
console.log('audit: ok');
