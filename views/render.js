'use strict';
const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const br = s => esc(s).replace(/\n/g, '<br>');
const safeSrc = s => (/^\/[\w\-./]+$/.test(s || '') ? s : '');
const safeUrl = u => (/^https?:\/\//.test(u || '') ? u : '#');

const mediaImg = (it, cls = 'media-img', eager = false) => {
  const src = safeSrc(it?.image);
  if (!src) return '';
  const fitCls = it.fit === 'contain' ? ' is-contain' : '';
  const loading = eager ? '' : ' loading="lazy"';
  return `<img class="${cls}${fitCls}" src="${esc(src)}" alt="${esc(it.title || '')}"${loading}>`;
};

module.exports = function render(c) {
  const s = c.site || {};
  const h = c.hero || {};
  const stats = Array.isArray(c.stats) ? c.stats : [];
  const services = Array.isArray(c.services) ? c.services : [];
  const refs = Array.isArray(c.references) ? c.references : [];
  const faq = Array.isArray(c.faq) ? c.faq : [];
  const ctaPoints = Array.isArray(c.cta?.points) ? c.cta.points : [];

  const tel = String(s.phone || '').replace(/[^\d+]/g, '').replace(/^0/, '+212');
  const siteBase = safeUrl(s.web) !== '#' ? s.web.replace(/\/+$/, '') : '';
  const ogImage = siteBase && safeSrc(h.image) ? `${siteBase}${h.image}` : '';

  const firstRef = refs[0] || null;
  const otherRefs = refs.slice(1);
  const footerServices = services.slice(0, 4);

  const serviceRows = services
    .map((it, i) => {
      const reversed = i % 2 === 1 ? ' is-reversed' : '';
      const containWrap = it.fit === 'contain' ? ' is-contain-wrap' : '';
      return `<article class="service-row${reversed}">
        <div class="service-copy">
          <h3>${esc(it.title)}</h3>
          <p>${br(it.text)}</p>
          <a class="text-link service-cta" href="#contact" data-topic="${esc(it.title)}">En savoir plus →</a>
        </div>
        <div class="service-media-wrap${containWrap}">
          ${mediaImg(it, 'service-img')}
        </div>
      </article>`;
    })
    .join('');

  const featuredRefHtml = firstRef
    ? `<article class="ref-featured">
        <div class="ref-media-wrap">${mediaImg(firstRef, 'ref-img')}</div>
        <div class="ref-body">
          <h3>${esc(firstRef.title)}</h3>
          <p>${br(firstRef.text)}</p>
        </div>
      </article>`
    : '';

  const secondaryRefsHtml = otherRefs.length
    ? `<div class="refs-grid">${otherRefs
        .map(
          it => `<article class="ref-item">
          <div class="ref-media-wrap">${mediaImg(it, 'ref-img')}</div>
          <div class="ref-body">
            <h3>${esc(it.title)}</h3>
            <p>${br(it.text)}</p>
          </div>
        </article>`
        )
        .join('')}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(s.seoTitle)}</title>
<meta name="description" content="${esc(s.seoDesc)}">
${siteBase ? `<link rel="canonical" href="${esc(siteBase)}/">` : ''}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(s.seoTitle)}">
<meta property="og:description" content="${esc(s.seoDesc)}">
${siteBase ? `<meta property="og:url" content="${esc(siteBase)}/">` : ''}
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">` : ''}
<link rel="icon" href="/img/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v=2">
</head>
<body>
<header class="site-header" id="site-header">
  <div class="container header-inner">
    <a class="brand" href="#top" aria-label="${esc(s.name)}">
      <img src="/img/logo.png" alt="${esc(s.name)}">
    </a>
    <button id="burger" class="burger" type="button" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="main-nav">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <line x1="3" y1="7" x2="21" y2="7"/>
        <line x1="3" y1="12" x2="21" y2="12"/>
        <line x1="3" y1="17" x2="21" y2="17"/>
      </svg>
    </button>
    <nav id="main-nav" class="main-nav" aria-label="Navigation principale">
      <a href="#services">Expertises</a>
      <a href="#refs">Références</a>
      <a href="#about">Entreprise</a>
      <a href="#carriere">Carrière</a>
      <a href="#contact">Contact</a>
    </nav>
  </div>
</header>

<main id="top">
  <section class="hero" aria-label="Présentation">
    ${safeSrc(h.image) ? `<img class="hero-media" src="${esc(h.image)}" alt="${esc(s.name)}" fetchpriority="high">` : ''}
    <div class="hero-scrim" aria-hidden="true"></div>
    <div class="container hero-content">
      <h1 class="hero-title">${esc(h.title)}</h1>
      <p class="hero-copy">${br(h.text)}</p>
      <div class="hero-actions">
        <a class="btn-primary" href="#contact">${esc(h.cta1)}</a>
      </div>
    </div>
  </section>

  <section id="about" class="section">
    <div class="container about-grid">
      <div class="about-copy">
        <h2>${esc(c.about?.title)}</h2>
        <p>${br(c.about?.text)}</p>
        <p class="about-slogan">${esc(c.about?.slogan)}</p>
      </div>
      <dl class="metrics-grid">
        ${stats
          .map(
            x => `<div class="metric-cell">
          <dt class="metric-label">${esc(x.label)}</dt>
          <dd class="metric-value">${esc(x.value)}</dd>
        </div>`
          )
          .join('')}
      </dl>
    </div>
  </section>

  <section id="services" class="section section-surface">
    <div class="container">
      <div class="section-head">
        <h2>${esc(c.servicesTitle)}</h2>
      </div>
      <div class="services-rows">
        ${serviceRows}
      </div>
    </div>
  </section>

  <section class="section band-dark">
    <div class="container cta-grid">
      <div class="cta-copy">
        <h2>${esc(c.cta?.title)}</h2>
        <p>${br(c.cta?.text)}</p>
      </div>
      <div class="cta-details">
        <ul class="check-list">
          ${ctaPoints
            .map(
              p => `<li>
            <svg class="check-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 10.5 8 14.5 16 6"/></svg>
            <span>${esc(p)}</span>
          </li>`
            )
            .join('')}
        </ul>
        <a class="btn-primary btn-on-dark" href="#contact">Contactez-nous</a>
      </div>
    </div>
  </section>

  <section id="refs" class="section">
    <div class="container">
      <div class="section-head">
        <h2>Projets de référence</h2>
      </div>
      <div class="refs-layout">
        ${featuredRefHtml}
        ${secondaryRefsHtml}
      </div>
    </div>
  </section>

  <section id="carriere" class="section section-surface section-careers">
    <div class="container careers-grid">
      <div class="careers-copy">
        <h2>${esc(c.careers?.title)}</h2>
        <p>${br(c.careers?.text)}</p>
      </div>
      <div class="careers-action">
        <a class="btn-primary" href="mailto:${esc(s.email)}">${esc(c.careers?.button)}</a>
      </div>
    </div>
  </section>

  <section id="faq" class="section">
    <div class="container faq-grid">
      <div class="faq-head">
        <h2>Questions fréquentes</h2>
      </div>
      <div class="faq-list">
        ${faq
          .map(
            f => `<details class="faq-item">
          <summary>
            <span>${esc(f.q)}</span>
            <svg class="faq-plus" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
              <line x1="10" y1="4" x2="10" y2="16"/>
              <line x1="4" y1="10" x2="16" y2="10"/>
            </svg>
          </summary>
          <p>${br(f.a)}</p>
        </details>`
          )
          .join('')}
      </div>
    </div>
  </section>

  <section id="contact" class="section section-surface">
    <div class="container contact-grid">
      <div class="contact-info">
        <h2>Contactez-nous</h2>
        <p class="contact-legal">${esc(s.legal)}</p>
        <p class="contact-address">${br(s.address)}</p>
        <dl class="contact-list">
          <div>
            <dt>Téléphone</dt>
            <dd><a href="tel:${esc(tel)}">${esc(s.phone)}</a></dd>
          </div>
          <div>
            <dt>E-mail</dt>
            <dd><a href="mailto:${esc(s.email)}">${esc(s.email)}</a></dd>
          </div>
          <div>
            <dt>Site web</dt>
            <dd><a href="${esc(safeUrl(s.web))}" rel="noopener noreferrer">${esc(s.web)}</a></dd>
          </div>
        </dl>
      </div>

      <form class="contact-form" id="cf" novalidate>
        <div class="field">
          <label for="cf-name">Nom complet</label>
          <input id="cf-name" name="name" type="text" autocomplete="name" required maxlength="100">
        </div>
        <div class="field-row">
          <div class="field">
            <label for="cf-email">E-mail</label>
            <input id="cf-email" name="email" type="email" autocomplete="email" required maxlength="150">
          </div>
          <div class="field">
            <label for="cf-phone">Téléphone (optionnel)</label>
            <input id="cf-phone" name="phone" type="tel" autocomplete="tel" maxlength="40">
          </div>
        </div>
        <input class="hp-field" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="field">
          <label for="cf-message">Votre message</label>
          <textarea id="cf-message" name="message" required maxlength="3000"></textarea>
        </div>
        <div class="form-footer">
          <button class="btn-primary" type="submit" id="cf-submit">Envoyer</button>
          <div class="form-msg" id="cfm" role="status" aria-live="polite"></div>
        </div>
      </form>
    </div>
  </section>
</main>

<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <a class="brand brand-footer" href="#top" aria-label="${esc(s.name)}">
          <img src="/img/logo.png" alt="${esc(s.name)}">
        </a>
        <p>${esc(s.slogan)}</p>
      </div>
      <div class="footer-col">
        <h3>Expertises</h3>
        ${footerServices.map(it => `<a href="#services">${esc(it.title)}</a>`).join('')}
      </div>
      <div class="footer-col">
        <h3>Entreprise</h3>
        <a href="#about">À propos</a>
        <a href="#refs">Références</a>
        <a href="#carriere">Carrière</a>
        <a href="#contact">Contact</a>
      </div>
      <div class="footer-col">
        <h3>Contact</h3>
        <a href="tel:${esc(tel)}">${esc(s.phone)}</a>
        <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© ${new Date().getFullYear()} ${esc(s.legal)}</span>
    </div>
  </div>
</footer>
<script src="/site.js?v=2"></script>
</body>
</html>`;
};
