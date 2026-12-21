import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return def;
}

const root = process.cwd();
const config = JSON.parse(fs.readFileSync(path.join(root, 'scripts/fork/config.json'), 'utf8'));
const version = arg('version', process.env.FORK_VERSION || config.upstream.tag.replace(/^v/, ''));
const notes = arg('notes', process.env.FORK_NOTES || `MiliFork ${version}`);
const assetsDir = path.resolve(root, arg('assets-dir', process.env.FORK_ASSETS_DIR || config.release.assetsDir));
const outFile = path.resolve(root, arg('out', process.env.FORK_MANIFEST_OUT || path.join(assetsDir, 'latest.json')));
const repo = config.fork.repo;

if (!fs.existsSync(assetsDir)) {
  console.error(`build-manifest: assets dir not found: ${assetsDir}`);
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

function sha256(file) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}

const files = walk(assetsDir).filter((p) => fs.statSync(p).isFile());
const byName = new Map(files.map((p) => [path.basename(p), p]));

function pickSigned(preds) {
  for (const pred of preds) {
    for (const p of files) {
      const name = path.basename(p);
      if (pred.test(name.toLowerCase()) && byName.get(name + '.sig')) return p;
    }
  }
  return null;
}

// Tauri v2 updater artifacts: prefer updater bundles (.nsis.zip / .AppImage.tar.gz), then raw installers.
const mapping = {
  'windows-x86_64': pickSigned([
    /x64-setup\.nsis\.zip$/i,
    /x64_en-us\.msi\.zip$/i,
    /x64-setup\.exe$/i,
    /x64_en-us\.msi$/i,
  ]),
  'linux-x86_64': pickSigned([
    /amd64\.appimage\.tar\.gz$/i,
    /x86_64\.appimage\.tar\.gz$/i,
    /amd64\.appimage$/i,
    /x86_64\.appimage$/i,
  ]),
};

const platforms = {};
for (const [key, file] of Object.entries(mapping)) {
  if (!file) continue;
  const base = path.basename(file);
  const sigFile = byName.get(base + '.sig');
  if (!sigFile) {
    console.error(`build-manifest: missing signature for ${base}`);
    console.error(`build-manifest: available files: ${[...byName.keys()].sort().join(', ')}`);
    process.exit(1);
  }
  platforms[key] = {
    signature: fs.readFileSync(sigFile, 'utf8').trim(),
    url: `https://github.com/${repo}/releases/latest/download/${encodeURIComponent(base)}`,
    sha256: sha256(file),
  };
}

if (!Object.keys(platforms).length) {
  console.error('build-manifest: no platform assets found (expected signed Windows/Linux artifacts)');
  console.error(`build-manifest: available files: ${[...byName.keys()].sort().join(', ')}`);
  process.exit(1);
}

const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(manifest, null, 2) + '\n');
console.log(`build-manifest: wrote ${outFile}`);
for (const [k, v] of Object.entries(platforms)) console.log(`- ${k}: ${v.url}`);
