# Calendrier de l'Avent Ado (`Ado - Bunker`)

**Français** | [English](README.md)

Un Calendrier de l'Avent ludique (façon Gamedle / Heardle) sur le thème de Noël et de la chanteuse **Ado**, avec 24 énigmes quotidiennes (images zoomées, extraits audio, extraits vidéo) et 3 cases bonus spéciales.

---

## Fonctionnalités

- **24 cases quotidiennes (1er-24 déc.)** débloquées à `00h00` (`Europe/Paris`), avec 5 indices progressifs par jour (`5` à `1` pt).
- **3 niveaux Bonus (7, 14, 21 déc.)** débloqués à `18h30` (`Europe/Paris`) avec indices textuels minutés (`19h00`, `19h30`, `20h00`) et système de cadeau réclamable/transmissible au premier gagnant.
- **Deux modes de réponse** :
  - `autocomplete` - recherche dans la liste des chansons/MV (`config/songs.json`).
  - `free-text` - validation tolérante côté serveur (alias et distance de Levenshtein).
- **Médias protégés** : les fichiers bruts sont pré-découpés avec `sharp` et `ffmpeg` dans `/storage/media` (hors `/public`) et servis uniquement via des routes API contrôlées.
- **Connexion Discord OAuth2 & Panel Admin** (`/admin`) : classement privé, historique des tentatives par jour, validation/invalidation manuelle, gestion des joueurs et export CSV.
  - *Mode invité vs Connexion obligatoire* : Le mode invité est activé par défaut (`REQUIRE_DISCORD_LOGIN = false` dans `src/lib/auth.ts`), ce qui permet à tout le monde de jouer sans se connecter (sans classement). Passe `REQUIRE_DISCORD_LOGIN = true` dans `src/lib/auth.ts` pour imposer la connexion Discord avant de jouer et enregistrer tous les joueurs dans le classement.

---

## Stack Technique

- **Framework** : Next.js (App Router), React, TypeScript, Tailwind CSS
- **Base de données** : SQLite avec Prisma ORM
- **Authentification** : Discord OAuth2 + cookies JWT HTTP-only (`jose`)
- **Traitement média** : `sharp` (images) + `ffmpeg` / `ffprobe` (audio & vidéo)

---

## Installation & Configuration

### 1. Prérequis
- **Node.js 20+**
- **FFmpeg** (accessible dans le `PATH`)

### 2. Installation & Initialisation

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
```

Configure `.env` :
```env
DATABASE_URL="file:./dev.db"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
DISCORD_CLIENT_ID="ton_client_id"
DISCORD_CLIENT_SECRET="ton_client_secret"
AUTH_SECRET="une_cle_aleatoire_de_32_caracteres_minimum"
ADMIN_DISCORD_IDS="ton_id_discord,id_second_admin"
ADVENT_YEAR="2026"
```

> Sur le [Discord Developer Portal](https://discord.com/developers/applications) → **OAuth2 → Redirects**, ajoute `<NEXT_PUBLIC_APP_URL>/api/auth/callback`.

### 3. Lancement

```bash
# Développement
npm run dev

# Production
npm run build
npm run start
```

---

## Préparation des Médias & Visuels

### Médias quotidiens & bonus
1. Place tes fichiers bruts dans `raw-media/day-XX/` (ou `raw-media/bonus-XX/` pour les bonus).
2. Configure chaque jour dans `config/days.json` (et `config/bonus.json` / `config/songs.json`).
   - Des outils locaux sont disponibles dans `tools/` (`image-zoom-preview.html`, `audio-preview.html`, `video-preview.html`) pour prévisualiser les zooms, points de départ et durées avant découpage.
3. Génère les extraits sécurisés dans `storage/media/` :

```bash
npm run prepare-media              # Traiter tous les jours et bonus disponibles
npm run prepare-media -- --day=4   # Traiter uniquement un jour
npm run prepare-media -- --from=7  # Traiter à partir du jour 7
npm run prepare-media -- --bonus   # Traiter uniquement les bonus
```

### Visuels personnalisés (`public/assets/`)
Tu peux déposer tes propres illustrations ou fanarts dans `public/assets/` (ex. `hero-banner.png`, `card-bg.png`). Par défaut, l'application utilise du CSS et `src/assets/ado_blue_rose.png`.

---

## Sauvegarde & Déploiement

- **Sauvegarde SQLite** : toute la base tient dans un fichier unique (`prisma/dev.db`) :
  ```bash
  cp prisma/dev.db backups/dev-$(date +%F).db
  ```
- **Mise à jour rapide sur VPS (PM2)** :
  ```bash
  npm run deploy
  # ou
  ./deploy.sh
  ```
- **Reverse Proxy (Caddy)** :
  ```caddy
  ton.domaine.com {
      reverse_proxy localhost:3000
  }
  ```
