# Ado Advent Calendar (`Ado - Bunker`)

[Français](README.fr.md) | **English**

A Christmas Advent Calendar guessing game (inspired by Gamedle / Heardle) themed around the Japanese singer **Ado**, featuring 24 daily challenges (zoomed images, audio clips, and video clips) plus 3 special bonus gift days.

---

## Features

- **24 Daily Challenges (Dec 1-24)** unlocking at `00:00` (`Europe/Paris`), with 5 progressive clues per day (`5` down to `1` pt).
- **3 Bonus Levels (Dec 7, 14, 21)** unlocking at `18:30` (`Europe/Paris`) with timed text hints (`19:00`, `19:30`, `20:00`) and a first-come gift claim/pass system.
- **Two Answer Modes**:
  - `autocomplete` - searchable song/MV list (`config/songs.json`).
  - `free-text` - flexible server-side matching with aliases and Levenshtein typo tolerance.
- **Protected Media Delivery**: raw assets are pre-sliced with `sharp` and `ffmpeg` into `/storage/media` (outside `/public`) and served only through authenticated/unlocked API routes.
- **Discord OAuth2 & Admin Panel** (`/admin`): private leaderboard, day-by-day attempt logs, manual validation/invalidation, user management, and CSV export.
  - *Guest Mode vs Mandatory Login*: Guest play is enabled by default (`REQUIRE_DISCORD_LOGIN = false` in `src/lib/auth.ts`), allowing anyone to play without logging in (without leaderboard tracking). Set `REQUIRE_DISCORD_LOGIN = true` in `src/lib/auth.ts` to require Discord OAuth2 login before playing and track all players on the leaderboard.

---

## Tech Stack

- **Framework**: Next.js (App Router), React, TypeScript, Tailwind CSS
- **Database**: SQLite with Prisma ORM
- **Auth**: Discord OAuth2 + signed HTTP-only JWT cookies (`jose`)
- **Media Processing**: `sharp` (images) + `ffmpeg` / `ffprobe` (audio & video)

---

## Setup & Configuration

### 1. Prerequisites
- **Node.js 20+**
- **FFmpeg** (available in `PATH`)

### 2. Install & Initialize

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
```

Edit `.env`:
```env
DATABASE_URL="file:./dev.db"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DISCORD_CLIENT_ID="your_discord_client_id"
DISCORD_CLIENT_SECRET="your_discord_client_secret"
AUTH_SECRET="your_random_32_char_secret"
ADMIN_DISCORD_IDS="your_discord_id,second_admin_id"
ADVENT_YEAR="2026"
```

> In the [Discord Developer Portal](https://discord.com/developers/applications) → **OAuth2 → Redirects**, add `<NEXT_PUBLIC_APP_URL>/api/auth/callback`.

### 3. Run

```bash
# Development
npm run dev

# Production
npm run build
npm run start
```

---

## Preparing Media & Custom Assets

### Daily & Bonus Media
1. Place raw files in `raw-media/day-XX/` (or `raw-media/bonus-XX/` for bonus levels).
2. Configure each day in `config/days.json` (and `config/bonus.json` / `config/songs.json`).
   - Local preview tools are available in `tools/` (`image-zoom-preview.html`, `audio-preview.html`, `video-preview.html`) to test crops, timestamps, and durations before slicing.
3. Generate the protected clue files in `storage/media/`:

```bash
npm run prepare-media              # Process all available days & bonuses
npm run prepare-media -- --day=4   # Process a single day
npm run prepare-media -- --from=7  # Process from day 7 onward
npm run prepare-media -- --bonus   # Process bonus levels only
```

### Custom Visuals (`public/assets/`)
You can place your own artwork/fanart in `public/assets/` (e.g. `hero-banner.png`, `card-bg.png`). By default, the app uses CSS and `src/assets/ado_blue_rose.png`.

---

## Backup & Deployment

- **Database Backup**: all users, attempts, and scores live in a single SQLite file (`prisma/dev.db`):
  ```bash
  cp prisma/dev.db backups/dev-$(date +%F).db
  ```
- **Quick Update / Restart on VPS (PM2)**:
  ```bash
  npm run deploy
  # or
  ./deploy.sh
  ```
- **Reverse Proxy (Caddy)**:
  ```caddy
  your.domain.com {
      reverse_proxy localhost:3000
  }
  ```
