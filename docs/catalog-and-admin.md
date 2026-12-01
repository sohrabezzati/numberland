# Unified catalog, AI translation & admin console

This document covers the self-hosted server (`server/`), the standalone admin console (`admin/`)
and how the Telegram runtime (`tgcloud/`) consumes the catalog.

## Architecture

```
Vendors (ProSMM · ProdSeller · SecondNumber · any SMM-panel API v2)
   │  adapters: server/catalog/vendors/*
   ▼
Scheduler (30 s tick, each vendor every N s, default 300) — single-flight lease per vendor
   ▼
Normalize → strip supplier names → sourceHash (text) / priceHash (price, stock, limits)
   ▼
Diff & upsert (chunked transactions, admin locks respected)
   │   new / changed text → translation_jobs
   │   price-only change  → updated in place (no re-translation)
   │   missing from feed  → out_of_stock, archived after 7 days
   ▼
SQLite: catalog_items, catalog_translations, categories, number_offers, sync_runs …
   ▲
Translation worker (10 s loop): memory → Gemini (structured JSON) → validate → write → auto-publish
   │
   ├─► Storefront API  :3000  /api/smm|digital|numbers, /api/catalog/*
   ├─► Export API      :3000  /api/catalog/export  (bearer token) ──► Telegram snapshot
   └─► Admin API + UI  :3001  (separate listener, admin subdomain only)
```

### Safety rules built into the sync

- A **failed or suspiciously small feed** (fewer than 50% of the live items) never deactivates anything;
  the run is marked `partial`.
- A **new wholesale price ≤ 0 or more than 80% lower** is held in `price_alert` and not applied.
- **Admin locks** (`category`, `price`, `status`, `featured`, `visible`, and any edited translation cell)
  are never overwritten by a sync or by the AI.
- **Supplier names** are stripped before hashing, rejected by translation validation and blocked from
  the export.
- **Purchases** re-check the provider: digital items are refused with `PRICE_CHANGED` when the live cost
  exceeds the catalog cost by more than the tolerance (default 3%); numbers keep the live `maxPrice` check.
  The flow is still debit → provider → refund only on provider failure, serialized per user.

### Translation validation (per item, per locale)

Every field must be present; no supplier term; every number in the source must survive (Persian/Arabic
digits normalized); length 0.3×–4× the source; fa/ar/ru must be in their own script. Failures retry
with backoff (30 s → 2 m → 10 m → 1 h, max 5 attempts) and appear in **Admin → AI translation → queue**.
Malformed model output splits the batch and retries the halves.

## Configuration

See `.env.example`. The essentials for production:

| Variable | Purpose |
|---|---|
| `SECRETS_KEY` | 32-byte key for encrypting API keys at rest (`openssl rand -base64 32`). **Back it up.** |
| `ADMIN_PORT` / `ADMIN_HOST` | Admin listener (default `3001` on `127.0.0.1`). |
| `ADMIN_ORIGIN` | Exact admin origin, e.g. `https://admin.gelim.app` (CSRF + Secure cookie). |
| `GEMINI_API_KEY` | Seeds the Gemini key once; manage it later in the admin. |
| `CATALOG_EXPORT_TOKEN` | Bearer token for the Telegram runtime's catalog pull. |

Env API keys only **seed empty settings** — a key saved in the admin is never overwritten on reboot.

## Builds

```
npm run build        # storefront → dist/
npm run build:admin  # admin console → dist-admin/
npm run build:all    # both
npm run dev:admin    # admin dev server on :5174 (proxies /api → :3001)
```

The storefront bundle contains no admin code or routes (`/api/admin/*` returns 404 on :3000).

## Reverse proxy (admin subdomain)

**Caddy**

```
gelim.app {
	reverse_proxy 127.0.0.1:3000
}

admin.gelim.app {
	# Optional extra layer: restrict to your office/VPN IPs
	# @blocked not remote_ip 203.0.113.10/32
	# respond @blocked 403
	reverse_proxy 127.0.0.1:3001
}
```

**Nginx**

```nginx
server {
  server_name admin.gelim.app;
  listen 443 ssl http2;
  # ssl_certificate …; ssl_certificate_key …;
  location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Host $host;
  }
}
```

**Docker:** `docker run -p 127.0.0.1:3000:3000 -p 127.0.0.1:3001:3001 -v gelim-data:/app/data --env-file .env gelim`
(the admin port is published on the host's loopback only).

## Admin console security

- Separate cookie `gelim_admin` (host-only, HttpOnly, SameSite=Strict, Secure on https), separate
  `admin_sessions` table, 8 h idle / 24 h absolute.
- Two-step verification (TOTP, RFC 6238) is **mandatory for the owner** — the first owner login forces
  enrolment and shows 10 one-time recovery codes. Optional for staff admins.
- Every mutation needs `X-Gelim-Admin: 1` and a matching `Origin`.
- Roles: **owner** — everything; **admin** — operations, catalog and translation queue. Keys, vendor
  URLs, pricing, AI settings, scheduler interval and role changes are owner-only; staff wallet
  adjustments above `admin_adjust_limit_usd` (default $50) need the owner.
- Every change is written to the audit log with secrets masked.

## Telegram: Mini App + bot on the main database

There is **one database** (this server's). Telegram is just another front door:

- **Mini App** = this site's `/panel`, opened inside Telegram. On open, the client posts
  `Telegram.WebApp.initData` to `POST /api/auth/telegram`; the server verifies its HMAC with
  `TELEGRAM_BOT_TOKEN`, finds or creates the account for that Telegram user (referral from
  `start_param` `ref_<code>`), and returns a **bearer** session token (no cookies in Telegram Web's
  iframe). No login screen, no admin.
- **Bot (tgcloud)** is a thin chat client. Every action calls this server with
  `Authorization: Bot <BOT_API_TOKEN>` + `X-Telegram-User` and reuses the normal customer routes
  (`/api/numbers/*`, `/api/smm/*`, `/api/digital/*`, `/api/wallet/*`, `/api/bootstrap`, `/api/prefs`),
  plus `/api/bot/*` for `/start`, `/me` and Telegram Stars (pre-checkout + `successful_payment`).
  The bot token is never accepted on the admin port. tgcloud stores no balances or orders — only chat
  UI state, locks and its server connection.
- **Website users** can "Connect Telegram" (Login Widget) in their profile. If that Telegram user
  already had an account, it is merged in one transaction (orders, deposits, referrals and ledger
  history move; balances move with `merge_in` lines; the old account is closed with `merged_into`).
- **Push**: every in-app notification for a user with Telegram is also queued in `telegram_outbox`
  and delivered by a worker (≈20 msg/s, retry/backoff, `retry_after`, stops for users who blocked the
  bot). An SMS poller checks waiting numbers every 15 s, so codes arrive as bot messages. Admins who
  connected Telegram get plain alerts (deposit needs review, sync failures, held prices) — all
  decisions happen in the admin console.
- **Stars**: invoices are created by the server (`POST /api/wallet/stars-invoice`, HMAC-signed
  payload); crediting is idempotent per charge id (`payment_receipts`). Refunds: Admin →
  `POST /api/stars/refund` (owner).

### Setup

1. `.env`: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `BOT_API_TOKEN`, `MINIAPP_URL` (see
   `.env.example`). BotFather: menu button / Mini App URL → `<MINIAPP_URL>/panel`; `/setdomain` → your domain.
2. Bot: `npx tgcloud push`, then once:
   `npx tgcloud run lib/setup_server '{ url: "https://your-domain", token: "<BOT_API_TOKEN>" }'`
   and `npx tgcloud run lib/commands` (refresh the command menu).
3. Admin → Settings → Telegram → "Send me a test message".

### Moving the old bot data (one time)

```
npx tsx scripts/migrate-from-tgcloud.mts export --dir migration/tg-export     # read-only on tgcloud
DATABASE_PATH=./data/yektap.db npx tsx scripts/migrate-from-tgcloud.mts import --dir migration/tg-export --dry-run
```

The import is idempotent (`migration_map`), aborts on any provider-id collision, brings balances in
as one `migration_in` ledger line each (old ledger rows are kept as `legacy_*` history), keeps
`payment_receipts` so old Stars charges / tx hashes can never be credited twice, and ends with a
reconciliation table that must be all ✓.

**Cutover runbook**
1. Back up `data/yektap.db`. Maintenance on: `npx tgcloud run lib/setup_server '{ maintenance: true }'`
   (deploy the new bot code first if the old code is still live — it ignores the flag).
2. Final `export`, then `import` (without `--dry-run`); all reconciliation lines must be ✓.
3. `npx tgcloud push` (new bot, `"static": false` removes the old tgcloud site) and `setup_server`
   with url + token. Point the BotFather Mini App URL at `<MINIAPP_URL>/panel`.
4. Maintenance off: `npx tgcloud run lib/setup_server '{ maintenance: false }'`.
5. Keep the old tgcloud tables for 30 days (they are no longer read); then mark them `.deprecated()`
   in `tgcloud/schema.js` and `npx tgcloud migrate`.

## Tests

```
npm run check          # typecheck + tgcloud module check + i18n parity
npm run smoke:catalog  # sync engine + translation engine + export (temp DB, mocked Gemini)
npm run smoke:telegram # initData, bearer/bot auth, Stars, merge, push outbox, SMS poller
npm run smoke:admin    # admin auth, 2FA, CSRF, RBAC, masking, audit, idempotent refunds
```
