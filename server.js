'use strict';
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');
const render = require('./views/render');

const PORT = process.env.PORT || 3000;
const PROD = process.env.NODE_ENV === 'production';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme';
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

if (ADMIN_PASSWORD === 'changeme') {
  if (PROD) {
    console.error('Erreur : définissez ADMIN_PASSWORD avant de démarrer en production.');
    process.exit(1);
  }
  console.warn('Avertissement : définissez ADMIN_PASSWORD (variable d’environnement).');
}

const UPLOADS = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const app = express();
if (process.env.TRUST_PROXY) app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': [
      "default-src 'self'",
      "img-src 'self' data:",
      "style-src 'self' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "script-src 'self'",
      "frame-ancestors 'none'"
    ].join('; ')
  });
  next();
});
app.use(express.json({ limit: '1mb' }));

// ---- auth (cookie signé, sans dépendance) ----
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const hmac = v => crypto.createHmac('sha256', SECRET).update(v).digest('hex');
const getCookie = (req, n) =>
  (req.headers.cookie || '')
    .split(';')
    .map(c => c.trim().split('='))
    .find(c => c[0] === n)?.[1];

function isAuthed(req) {
  const t = getCookie(req, 'adm');
  if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = hmac(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}

const auth = (req, res, next) =>
  isAuthed(req) ? next() : res.status(401).json({ error: 'Non autorisé' });

const hits = new Map();
function limited(key, max, ms) {
  const now = Date.now();
  const a = (hits.get(key) || []).filter(t => now - t < ms);
  a.push(now);
  hits.set(key, a);
  return a.length > max;
}
setInterval(() => {
  const now = Date.now();
  for (const [key, times] of hits) {
    const recent = times.filter(t => now - t < 3600e3);
    if (recent.length) hits.set(key, recent);
    else hits.delete(key);
  }
}, 15 * 60e3).unref();

app.post('/api/login', (req, res) => {
  if (limited('login:' + req.ip, 8, 15 * 60e3)) {
    return res.status(429).json({ error: 'Trop de tentatives, réessayez plus tard.' });
  }
  const ok = crypto.timingSafeEqual(sha(req.body?.password ?? ''), sha(ADMIN_PASSWORD));
  if (!ok) return res.status(401).json({ error: 'Mot de passe incorrect' });
  const exp = String(Date.now() + 8 * 3600e3);
  res.cookie('adm', exp + '.' + hmac(exp), {
    httpOnly: true,
    sameSite: 'strict',
    secure: PROD,
    maxAge: 8 * 3600e3,
    path: '/'
  });
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('adm', { path: '/' });
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => res.json({ authed: isAuthed(req) }));

// ---- contenu (SQLite) ----
const LISTS = ['stats', 'services', 'references', 'faq'];
const OBJECTS = ['site', 'hero', 'about', 'cta', 'careers'];

app.get('/api/content', auth, (req, res) => res.json(db.getContent()));

app.put('/api/content', auth, (req, res) => {
  const c = req.body;
  if (!c || typeof c !== 'object' || Array.isArray(c)) {
    return res.status(400).json({ error: 'Format invalide' });
  }
  for (const k of db.SECTION_KEYS) {
    if (!(k in c)) return res.status(400).json({ error: 'Section manquante : ' + k });
    if (LISTS.includes(k) && !Array.isArray(c[k])) {
      return res.status(400).json({ error: 'Liste invalide : ' + k });
    }
    if (OBJECTS.includes(k) && (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k]))) {
      return res.status(400).json({ error: 'Section invalide : ' + k });
    }
  }
  if (!Array.isArray(c.cta.points)) {
    return res.status(400).json({ error: 'Liste invalide : cta.points' });
  }
  db.saveContent(c);
  res.json({ ok: true });
});

// ---- upload d’images ----
const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (req, file, cb) =>
      cb(null, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + MIME_EXT[file.mimetype])
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, Boolean(MIME_EXT[file.mimetype]))
});

app.post('/api/upload', auth, (req, res) => {
  upload.single('file')(req, res, err => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) {
      return res.status(400).json({ error: 'Image JPG, PNG ou WebP (5 Mo max) requise' });
    }
    res.json({ path: '/uploads/' + req.file.filename });
  });
});

// ---- messages du formulaire de contact (SQLite) ----
app.post('/api/contact', (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: true }); // honeypot
  if (limited('contact:' + req.ip, 5, 3600e3)) {
    return res.status(429).json({ error: 'Trop de messages, réessayez plus tard.' });
  }
  const s = (v, n) => String(v ?? '').trim().slice(0, n);
  const m = {
    id: crypto.randomBytes(6).toString('hex'),
    date: new Date().toISOString(),
    name: s(b.name, 100),
    email: s(b.email, 150),
    phone: s(b.phone, 40),
    message: s(b.message, 3000)
  };
  if (!m.name || !/^\S+@\S+\.\S+$/.test(m.email) || m.message.length < 5) {
    return res.status(400).json({ error: 'Nom, e-mail valide et message requis.' });
  }
  db.addMessage(m);
  res.json({ ok: true });
});

app.get('/api/messages', auth, (req, res) => res.json(db.listMessages()));

app.delete('/api/messages/:id', auth, (req, res) => {
  db.deleteMessage(req.params.id);
  res.json({ ok: true });
});

// ---- SEO ----
app.get('/robots.txt', (req, res) => {
  const base = db.getContent().site?.web?.replace(/\/+$/, '') || '';
  const lines = ['User-agent: *', 'Allow: /', 'Disallow: /admin/', 'Disallow: /api/'];
  if (base) lines.push(`Sitemap: ${base}/sitemap.xml`);
  res.type('text/plain').send(lines.join('\n') + '\n');
});

app.get('/sitemap.xml', (req, res) => {
  const base = (db.getContent().site?.web || 'https://jitektechnology.com/').replace(/\/+$/, '');
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url><loc>${base}/</loc><changefreq>monthly</changefreq><priority>1.0</priority></url>\n` +
      `</urlset>\n`
  );
});

// ---- pages ----
app.get('/', (req, res) => {
  const renderPage = PROD
    ? render
    : (() => {
        delete require.cache[require.resolve('./views/render')];
        return require('./views/render');
      })();
  res.type('html').send(renderPage(db.getContent()));
});
app.use(express.static(path.join(__dirname, 'public'), { maxAge: PROD ? '7d' : 0, index: 'index.html' }));
app.use((req, res) =>
  res.status(404).type('html').send('<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><title>404</title><body style="font-family:system-ui;padding:48px"><h1>Page introuvable</h1><p><a href="/">Retour à l’accueil</a></p></body></html>')
);

app.listen(PORT, () =>
  console.log(`Jitek site : http://localhost:${PORT}  |  Admin : http://localhost:${PORT}/admin/  |  SQLite : ${db.DB_PATH}`)
);
