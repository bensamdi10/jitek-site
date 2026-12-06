# Jitek Technology : site monopage + back-office SQLite

Node.js (Express) avec rendu côté serveur (SSR) et stockage **SQLite** natif (`node:sqlite`, fichier `data/jitek.db`). Un panneau d’administration permet de modifier toutes les sections sans toucher au code.

## Lancer en local
```bash
npm install
ADMIN_PASSWORD="MonMotDePasse" npm start      # Windows PowerShell : $env:ADMIN_PASSWORD="MonMotDePasse"; npm start
```
- Site : http://localhost:3000
- Admin : http://localhost:3000/admin/ (mot de passe = `ADMIN_PASSWORD`)

## Schéma SQLite (`data/jitek.db`)
Pensé pour être simple et durable (mises à jour de contenu 2 à 3 fois par an) :
- `sections (key TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT)` : 1 ligne par section (`site`, `hero`, `stats`, `about`, `servicesTitle`, `services`, `cta`, `references`, `careers`, `faq`), mise en cache en mémoire après lecture.
- `messages (id TEXT PRIMARY KEY, name, email, phone, message, created_at)` : messages envoyés via le formulaire de contact.

Au premier démarrage, la base est initialisée automatiquement depuis `data/content.json` (si présent) ou `data/content.default.json`.

## Variables d’environnement
| Variable | Rôle |
|---|---|
| `ADMIN_PASSWORD` | mot de passe admin (obligatoire en production) |
| `SESSION_SECRET` | chaîne aléatoire longue pour signer la session |
| `PORT` | port (défaut 3000) |
| `DB_PATH` | chemin du fichier SQLite (défaut `data/jitek.db`) |
| `NODE_ENV=production` | cookies `Secure` (HTTPS requis) et blocage du mot de passe par défaut |
| `TRUST_PROXY=1` | à activer derrière Nginx / Render / Railway |

## Déploiement (VPS, Render, Railway…)
1. Node.js ≥ 22.5 requis (`node:sqlite` intégré, aucune compilation native).
2. `npm install`, `npm start`, et définissez les variables ci-dessus.
3. **Montez en volume persistant** `data/` (base SQLite) et `public/uploads/` (images téléversées).
4. Placez HTTPS devant (Nginx + Let’s Encrypt ou la plateforme).

## Structure
```
db.js                couche SQLite (schéma 2 tables + cache mémoire)
server.js            API + pages SSR + SEO (robots.txt, sitemap.xml)
views/render.js      template HTML monopage
public/style.css     design system      public/site.js  interactions + formulaire
public/admin/        interface d’administration
public/img/          images par défaut (logo, photos, SVG techniques)
data/content.default.json   contenu initial pour l’amorçage SQLite
```
