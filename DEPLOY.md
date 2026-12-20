# Guide de Déploiement — Ado Advent Dle

Ce guide explique comment configurer Discord OAuth2, votre DNS chez Spaceship.com, déployer l'application sur un VPS Ubuntu (OVH) avec **PM2** et **Caddy (HTTPS automatique)**, et préparer vos médias au quotidien.

---

## 1. Configuration Discord OAuth2

1. Rendez-vous sur le [Discord Developer Portal](https://discord.com/developers/applications) et cliquez sur **New Application**.
2. Donnez un nom à votre application (ex. `Ado Advent Dle`).
3. Dans le menu de gauche, allez dans **OAuth2 → General** :
   - Copiez le **Client ID** → `DISCORD_CLIENT_ID` dans `.env`.
   - Cliquez sur **Reset Secret** et copiez le **Client Secret** → `DISCORD_CLIENT_SECRET` dans `.env`.
4. Dans **Redirects**, ajoutez vos URLs de redirection autorisées :
   - Développement local : `http://localhost:3000/api/auth/callback`
   - Production : `https://avent.votredomaine.com/api/auth/callback`
5. Cliquez sur **Save Changes**.
6. Récupérez votre propre **ID Discord** (Paramètres Discord → Avancés → Mode développeur activé → Clic droit sur votre profil → Copier l'identifiant) et ajoutez-le dans `ADMIN_DISCORD_IDS` dans `.env`.

---

## 2. Configuration DNS (Spaceship.com)

Pour pointer un sous-domaine (ex. `avent.votredomaine.com`) vers votre VPS OVH :

1. Connectez-vous à **Spaceship.com** → **Domain List** → sélectionnez votre domaine → **Advanced DNS**.
2. Ajoutez un enregistrement **A** :
   - **Type** : `A`
   - **Host / Name** : `avent` (ou `@` pour le domaine racine)
   - **Value / Points to** : l'adresse IPv4 publique de votre VPS OVH (ex. `51.xx.xx.xx`)
   - **TTL** : `Automatic` (ou `300` secondes)
3. Sauvegardez. La propagation prend généralement quelques minutes.

---

## 3. Déploiement sur VPS Ubuntu (OVH)

Connectez-vous en SSH à votre VPS :

```bash
ssh ubuntu@VOTRE_IP_VPS
```

### 3.1 Installer Node.js (v22+), FFmpeg, Build Tools et PM2

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ffmpeg git curl

# Installer Node.js 22 LTS via NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Vérifier les versions
node -v
ffmpeg -version

# Installer PM2 globalement
sudo npm install -g pm2
```

### 3.2 Installer Caddy (Reverse Proxy + SSL HTTPS automatique)

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.tar.gz' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
```

Configurez `/etc/caddy/Caddyfile` :

```caddy
avent.votredomaine.com {
    reverse_proxy localhost:3000
}
```

Rechargez Caddy (il générera automatiquement le certificat Let's Encrypt) :

```bash
sudo systemctl enable caddy
sudo systemctl restart caddy
```

> **Firewall OVH / UFW** : assurez-vous que les ports `80` et `443` sont ouverts (`sudo ufw allow 80,443/tcp`).

### 3.3 Cloner, configurer et lancer l'application

```bash
git clone <URL_DE_VOTRE_REPO> /var/www/ado-advent
cd /var/www/ado-advent

npm install
cp .env.example .env
nano .env
```

Dans `.env`, renseignez notamment :
- `DATABASE_URL="file:./dev.db"`
- `NEXT_PUBLIC_APP_URL="https://avent.votredomaine.com"`
- `DISCORD_CLIENT_ID=...`
- `DISCORD_CLIENT_SECRET=...`
- `AUTH_SECRET=...` (générez-en un avec `openssl rand -hex 32`)
- `ADMIN_DISCORD_IDS=...`
- `ADVENT_YEAR="2026"`

Initialisez la base SQLite et compilez Next.js :

```bash
npx prisma generate
npx prisma db push
npm run build
```

Lancez le serveur avec PM2 pour qu'il reste actif en permanence :

```bash
pm2 start npm --name "ado-advent" -- start
pm2 save
pm2 startup
```

### Sauvegarde de la base SQLite

Toute la progression et les scores sont dans un fichier unique (`prisma/dev.db`). Pour sauvegarder :

```bash
cp /var/www/ado-advent/prisma/dev.db /var/www/backups/dev-$(date +%F).db
```

---

## 4. Utilisation quotidienne (Ajout de vos médias)

1. Placez votre fichier brut (image, audio ou vidéo) dans `/raw-media/day-XX/` (ex. `/raw-media/day-04/mon-image.png`).
2. Éditez `config/days.json` pour le jour correspondant :
   - `type` : `"image"`, `"audio"` ou `"video"`
   - `answerMode` : `"autocomplete"` (chansons/MV listés dans `config/songs.json`) ou `"free-text"` (saisie libre avec `aliases`)
   - `media.sourceFile` : nom du fichier brut dans `/raw-media/day-XX/`
   - Pour les images : `focusX`, `focusY` (entre `0` et `1`) et `zoomLevels` (5 niveaux, ex. `[0.16, 0.28, 0.45, 0.68, 0.88]`)
   - Pour l'audio/vidéo : `startTime` (en secondes), `durations` (`[0.5, 1, 2, 5, 10]`) et `revealDuration`
3. Lancez le script de préparation :

```bash
# Traiter tous les jours ayant un fichier brut
npm run prepare-media

# Ou uniquement un jour précis (ex. jour 4)
npm run prepare-media -- --day=4

# Ou depuis un jour spéciique (ex. jour 7 et les suivants)
npm run prepare-media -- --from=7
# (Accepte aussi --from=day7 ou --from-day=7)

# Préparer tous les niveaux bonus disponibles
npm run prepare-media -- --bonus

# Ou uniquement un bonus précis (ex. bonus 7)
npm run prepare-media -- --bonus=7
```

Les 5 indices découpés/rognés et la révélation sont générés dans `/storage/media/day-XX/` (hors de `/public`, servis uniquement via `/api/media/[day]/[step]`).
Si vous modifiez `config/days.json` ou `config/songs.json` en production, redémarrez PM2 si besoin (`pm2 restart ado-advent`).
