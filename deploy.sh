#!/usr/bin/env bash
set -e

echo "=== Mise à jour Ado Advent ==="

if [ -d ".git" ]; then
  echo "→ git pull..."
  git pull
fi

echo "→ npm install..."
npm install

echo "→ Prisma generate & db push..."
npx prisma generate
npx prisma db push

echo "→ Build Next.js..."
npm run build

echo "→ Redémarrage PM2..."
pm2 restart ado-advent

echo "✓ Déploiement terminé !"
