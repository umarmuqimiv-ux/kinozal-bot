# KinoZal — Telegram Bot & Mini App

KinoZal is an Uzbek-language movie bot and Telegram Mini App built with **Node.js 20+**, **TypeScript**, **grammY**, **Express**, **React**, **Vite**, **PostgreSQL**, and **Prisma ORM**. The bot, authenticated API, and production frontend run as one Railway service.

## Features

### User Features
- **Mini App catalog**: Browse rotating popular movie/series banners, new and top movies, collections, and series. Unified search covers movie titles, series aliases, and collections; movie filters include genre, year, and language.
- **Movie detail & playback**: View movie metadata, use an optional external video player, receive the Telegram video in chat, and save favorites/watch history.
- **Sharing**: Share a movie using `t.me/<bot>?startapp=movie_<id>`.
- **Mandatory subscription gate**: The Mini App and bot verify channel membership before allowing access to movie content.
- **Movie-code lookup**: Send a numeric movie code (for example, `101`) to the bot.
- **Collections and series**: A title may belong to multiple collections. Series appear as one poster card with a description, season tabs, and episodes. Episode-level watch progress, continue prompts, and watched badges are stored per Telegram user.
- **Rate limits**: API request limiting, per-user bot request limiting, and grammY's Telegram API throttler.

### Admin Panel
- **Secure admin access**: Admin commands and callbacks require the single `ADMIN_ID` in a private chat. Every admin API endpoint checks the verified Telegram user ID on the server and returns 403 to everyone else.
- **Movie intake and publishing**: Sending a video to the bot in the admin's private chat silently creates a draft and replies `Saqlandi ✅, Mini App'da to'ldiring`. Publish it from the Mini App with metadata, poster, code, and any number of collections. Videos are stored as Telegram `file_id` values in PostgreSQL, not on the Railway disk. `STORAGE_CHANNEL_ID` is optional and only needed for backup copies.
- **Series episode intake**: Send each episode video to the bot's private chat first, then select its unpublished upload draft when adding the episode in the Mini App. The episode references the Telegram `file_id`; no video is written to local disk.
- **Catalog management**: Add/edit/delete movies; create series, seasons, and episodes; manage collections and their movie/series membership. Deleting catalog content or a collection always requires explicit confirmation.
- **Operations**: Manage required channels, ban/unban users, broadcast text or an image, and view activity and movie statistics.

### Reliability & Persistence
- **PostgreSQL-backed Sessions & FSM (`Session` table)**: Conversation states and sessions survive restarts and Railway deploys.
- **Long polling & webhook mode**: Uses long polling locally; when `WEBAPP_URL` is configured, registers a Telegram webhook and serves the Mini App on the same host.
- **Telegram Web App authentication**: Validates Telegram `initData` using HMAC-SHA256 and rejects data older than 24 hours. User identity is never read from a client-supplied ID.
- **Graceful Shutdown**: Handles `SIGTERM` / `SIGINT` cleanly, stopping the runner/HTTP server and disconnecting Prisma.

---

## Project Structure

```text
├── prisma/
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   ├── 20261212000000_init/migration.sql
│   │   ├── 20261214010000_movie_file_size/migration.sql
│   │   ├── 20261214020000_episode_title/migration.sql
│   │   └── 20261214030000_collections_progress_and_series_metadata/migration.sql
│   └── schema.prisma
├── src/
│   ├── db/
│   │   ├── prisma.ts
│   │   └── sessionStorage.ts
│   ├── handlers/
│   │   ├── adminConversations.ts
│   │   ├── catalogConversations.ts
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
│   │   ├── catalogService.ts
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
npm ci
cp .env.example .env
```

Edit `.env` and set:
- `BOT_TOKEN` — your bot token from `@BotFather`
- `ADMIN_ID` — your numeric Telegram user ID; this is the only administrator
- `STORAGE_CHANNEL_ID` — optional numeric ID of a channel where the bot can post; leave unset if you do not need backup copies
- `DATABASE_URL` — your local PostgreSQL connection string

### 3. Run Database Migrations & Start
```bash
npx prisma migrate deploy
npm run dev
```

`npm run dev` starts the API/bot on port 3000 and Vite on port 5173; Vite proxies `/api` to the backend. For production-equivalent local serving:
```bash
npm run build
npm start
```

### 4. Run Tests
```bash
npm test
```

## Configure BotFather

1. Create a bot with `/newbot` and set `BOT_TOKEN`.
2. Set its domain with `/setdomain` to the public HTTPS service hostname, without `https://`.
3. Configure the Mini App URL as `WEBAPP_URL`. On startup, KinoZal sets the Telegram menu button to open this URL; `/start` also displays a Web App button.
4. Optionally use `/newapp` in BotFather to create a named Mini App and description.
5. Add the bot as an administrator to every mandatory-subscription channel so it can check membership.
6. Only if you want backup copies, add the bot as an administrator to the channel configured by `STORAGE_CHANNEL_ID`.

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
- `ADMIN_ID`: `<your_telegram_numeric_id>` (the only admin)
- `STORAGE_CHANNEL_ID`: optional; omit it if you do not need backup copies
- `DATABASE_URL`: Reference the PostgreSQL plugin variable (`${{Postgres.DATABASE_URL}}`)
- `WEBAPP_URL`: `https://<your-service>.up.railway.app`
- `WEBHOOK_SECRET`: `<random-secret-string>` (optional)
- `PORT`: Leave Railway's automatically injected value.

### Step 4: Deploy
Railway will automatically:
1. Detect Node.js 20 via `nixpacks.toml`
2. Install dependencies (`npm ci` and `npm --prefix web ci`)
3. Run `npm run build` (build Mini App, generate Prisma Client, compile backend)
4. Run `npm start` (apply migrations and start the bot, API, and static Mini App)

Check **Deployments -> View Logs** for the `WEBHOOK mode` startup message. Without `WEBAPP_URL`, the bot uses long polling for local development.

For code updates, push the changes to the connected GitHub branch and let Railway redeploy. The start command runs `prisma migrate deploy` before starting the service; these migrations add fields and tables and do not delete existing catalog data. After deployment, send a test video to the bot privately as the configured admin, confirm its draft appears under Admin → Kinolar, then publish it and verify user search/playback.
