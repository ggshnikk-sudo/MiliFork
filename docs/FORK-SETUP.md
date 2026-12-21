# MiliFork setup

This fork rebuilds from a public upstream tag. The checked-out upstream source is patched by `scripts/fork/sanitize.mjs`, then verified by `scripts/fork/audit.mjs`. No private upstream source is used.

## 1. Repository

Create `ggshnikk-sudo/MiliFork` and push this tree to its default branch. The release workflow builds from upstream `millida/launcher` at the tag in `scripts/fork/config.json` or from `workflow_dispatch` input.

## 2. Updater signing key

Generate a minisign-compatible Tauri updater keypair once:

```bash
npm install -g @tauri-apps/cli
tauri signer generate -w ~/.milifork/update.key
```

Put the public key into `scripts/fork/config.json` as `release.publicKey`. Store the private key only in GitHub Secrets:

- `TAURI_SIGNING_PRIVATE_KEY` = contents of the private key file
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` = password, if the key has one

Never commit the private key or put it in source, binaries, actions, or releases.

Optional: `FORK_RELEASE_TOKEN` if release publishing must use a token other than `GITHUB_TOKEN`. Same-repo releases can use the built-in token.

## 3. Cloudflare relay

Two Workers are provided:

- `relay/catalog-worker` serves `/launcher/mr` and `/launcher/cf` JSON. It never forwards `Authorization`, `Cookie`, Millida tokens, or worker secrets to clients.
- `relay/download-worker` serves `/dl?url=...` and streams an allow-listed set of hosts with Range support. It never buffers the whole file.

Deploy:

```bash
cd relay/catalog-worker
npm install
npx wrangler secret put CURSEFORGE_API_KEY
npx wrangler deploy

cd ../download-worker
npm install
npx wrangler deploy
```

Set the Worker domains in `scripts/fork/config.json`:

- `relay.catalogUrl`
- `relay.downloadUrl`

The catalog worker caches successful GET responses at the edge for 5 minutes. Rate-limit and `Retry-After` headers pass through from upstream. The download worker streams upstream bytes and supports Range, so large modpack and loader files stay outside Worker memory limits.

## 4. What is removed or replaced

- Official updater endpoints and official release manifests: rejected by audit.
- Updater signature key: fork-owned key only.
- Autostart plugin and commands: disabled.
- Telemetry and heartbeat senders: replaced with no-op stubs.
- Modrinth and CurseForge catalog fetches: fork relay only.
- Download mirror: fork download worker only.
- Account login and registration: still use `https://api.millida.net/v2`; no relay receives account tokens.

If the fork manifest is unreachable or its signature does not match, the updater fails closed. It never falls back to `millida.net` or the official GitHub repository.

## 5. Local verification

```bash
node scripts/fork/sanitize.mjs scripts/fork/config.json
node scripts/fork/audit.mjs
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

To verify from a clean upstream tag before committing, copy the upstream tag into a temporary directory, copy `scripts/`, `brand/`, and `overlay/` over it, then run the two commands above.

## 6. Network transparency panel

Settings contains a local request log. It records destination, purpose, status, byte size, and duration. Headers are not stored; `src/lib/netlog.ts` exposes redaction helpers, and request paths strip `Authorization`, `X-Millida-Authorization`, and `Cookie` before fetch. The log is in memory only and is never uploaded.

## 7. Release

Trigger the `Fork Release` workflow. It checks out the upstream tag, applies the fork overlay, sanitizes, audits, builds Windows and Linux artifacts, signs them with the fork key, generates `latest.json`, and publishes to `ggshnikk-sudo/MiliFork`.

## 8. Remaining operator tasks

- Create the fork repository and confirm it can accept releases.
- Add the two GitHub Secrets.
- Deploy the two Cloudflare Workers and update relay URLs if the defaults change.
- Confirm that `scripts/fork/config.json` points at the intended upstream tag before generating a release.
