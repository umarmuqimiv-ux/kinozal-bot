# KinoZal — Telegram Movie-Code Bot

Production-ready Uzbek-language Telegram movie bot (inspired by UzMovie-style code-lookup bots), built with **Node.js 20+**, **TypeScript**, **grammY**, **PostgreSQL**, and **Prisma ORM**, designed for zero-downtime deployment on **Railway**.

## Features

### User Features
- **Movie lookup by numeric code**: Send a code (e.g., `101`) to receive the movie video/file with title, description, genre, year, language, quality, and view counter.
- **Deep links & Sharing**: Every movie includes a Share button (`https://t.me/<bot>?start=movie_<code>`) that opens the movie directly on `/start`.
- **Mandatory channel subscription gate**: Verifies membership via `getChatMember` across all admin-configured channels, with inline join links and a verification button. Gracefully handles cases where the bot lacks admin rights in a channel.
- **Title search**: Case-insensitive partial-match search with inline pagination.
- **Browse by Genre, Newest, and Top Movies**: Paginated inline listings.
- **Spam protection**: Per-user rate-limiting middleware (1 request/second) plus global `@grammyjs/transformer-throttler`.

### Admin Panel (`/admin`)
- **Step-by-step Add Movie wizard**: Video/file -> auto-suggested free code -> title -> description -> genre -> year -> language -> quality -> confirmation (with Cancel support at every step).
- **Edit & Delete Movies**: Look up by code and update any field or delete with confirmation.
- **Mandatory Channels Manager**: Add (verifies bot admin status first), list, and remove channels.
- **Analytics & Stats**: Total users, joined today, joined in last 7 days, banned count, total movies, and top 10 most-viewed movies.
- **Broadcast**: Send text, media, or forwarded posts to all users at ~25 messages/sec with live progress updates, 429 retry handling, blocked-user handling, and a final report.
- **Admin & Ban Management**: Add/remove database admins (protecting `ADMIN_IDS`), ban/unban users.
- **CSV Export**: Export the full user list to a UTF-8 CSV file.

### Reliability & Persistence
- **PostgreSQL-backed Sessions & FSM (`Session` table)**: Conversation states and sessions survive restarts and Railway deploys.
- **Long Polling & Webhook Ready**: Defaults to `@grammyjs/runner` long polling (ideal for Railway workers) and switches to HTTP webhooks when `WEBHOOK_URL` (and `PORT`) is configured.
- **Graceful Shutdown**: Handles `SIGTERM` / `SIGINT` cleanly, stopping the runner/HTTP server and disconnecting Prisma.

---

## Project Structure

```text
├── prisma/
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   └── 20261212000000_init/migration.sql
│   └── schema.prisma
├── src/
│   ├── db/
│   │   ├── prisma.ts
│   │   └── sessionStorage.ts
│   ├── handlers/
│   │   ├── adminConversations.ts
│   │   ├── adminHandlers.ts
│   │   ├── movieHelper.ts
│   │   └── userHandlers.ts
│   ├── keyboards/
│   │   ├── adminKeyboards.ts
│   │   └── userKeyboards.ts
│   ├── middlewares/
│   │   ├── adminOnly.ts
│   │   ├── banCheck.ts
│   │   ├── rateLimit.ts
│   │   └── subscription.ts
│   ├── services/
│   │   ├── adminService.ts
│   │   ├── broadcastService.ts
│   │   ├── channelService.ts
│   │   ├── logger.ts
│   │   ├── movieService.ts
│   │   ├── pagination.ts
│   │   ├── userService.ts
│   │   └── validation.ts
│   ├── config.ts
│   ├── index.ts
│   ├── texts.ts
│   └── types.ts
├── tests/
├── Dockerfile
├── nixpacks.toml
├── railway.toml
├── package.json
└── tsconfig.json
```

---

## Local Setup

### 1. Prerequisites
- **Node.js 20+** and **npm**
- **PostgreSQL** database running locally (or via Docker)
- A Telegram Bot Token from [@BotFather](https://t.me/BotFather)

### 2. Install & Configure
```bash
git clone <your-repo-url>
cd Kinozal
npm install
cp .env.example .env
```

Edit `.env` and set:
- `BOT_TOKEN` — your bot token from `@BotFather`
- `ADMIN_IDS` — comma-separated numeric Telegram user IDs (e.g., `123456789,987654321`)
- `DATABASE_URL` — your local PostgreSQL connection string

### 3. Run Database Migrations & Start
```bash
npx prisma generate
npx prisma migrate deploy
npm run dev
```

For a production build locally:
```bash
npm run build
npm start
```

### 4. Run Tests
```bash
npm test
```

---

## Deploying to Railway

Railway supports this repository out of the box via **Nixpacks** (`nixpacks.toml` / `railway.toml`) or **Docker** (`Dockerfile`).

### Step 1: Push to GitHub
Create a GitHub repository and push this project:
```bash
git init
git add .
git commit -m "Initial KinoZal bot"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Step 2: Create a Railway Project & Add PostgreSQL
1. Go to [Railway](https://railway.app/) and click **New Project**.
2. Choose **Deploy from GitHub repo** and select your repository.
3. Click **+ New** -> **Database** -> **Add PostgreSQL**.
4. Railway automatically provisions a PostgreSQL instance and exposes `DATABASE_URL`.

### Step 3: Configure Environment Variables
Open your bot service in Railway -> **Variables** tab -> add:
- `BOT_TOKEN`: `<your_telegram_bot_token>`
- `ADMIN_IDS`: `<your_telegram_numeric_id>` (comma-separated if multiple)
- `DATABASE_URL`: Reference the PostgreSQL plugin variable (`${{Postgres.DATABASE_URL}}`)

#### Optional: Switching from Long Polling to Webhook Mode
By default, the bot runs in **long polling** mode (recommended for a Railway background worker).
To switch to **webhook** mode:
1. Generate a public domain for your Railway service under **Settings -> Networking -> Generate Domain**.
2. Add these variables in **Variables**:
   - `PORT`: `3000` (or let Railway inject `PORT`)
   - `WEBHOOK_URL`: `https://<your-service>.up.railway.app`
   - `WEBHOOK_SECRET`: `<random-secret-string>` (recommended)

### Step 4: Deploy
Railway will automatically:
1. Detect Node.js 20 via `nixpacks.toml`
2. Install dependencies (`npm ci`)
3. Run `npm run build` (`prisma generate && tsc`)
4. Run `npm start` (`prisma migrate deploy && node dist/index.js`)

Check **Deployments -> View Logs** to confirm structured JSON logs showing `KinoZal bot started in LONG POLLING mode` (or `WEBHOOK mode`).
