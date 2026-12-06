'use strict';

// Sticky header surface transition once scrolled past the opening hero edge
const header = document.getElementById('site-header');
const updateHeader = () => {
  if (!header) return;
  header.classList.toggle('is-scrolled', window.scrollY > 36);
};
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

// Accessible mobile navigation drawer
const burger = document.getElementById('burger');
const nav = document.getElementById('main-nav');
if (burger && nav) {
  const closeNav = () => {
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Ouvrir le menu');
  };

  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  });

  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeNav));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) closeNav();
  });
}

// Pre-fill contact topic when clicking "En savoir plus" on a service row
document.querySelectorAll('.service-cta').forEach(link => {
  link.addEventListener('click', () => {
    const msgField = document.getElementById('cf-message');
    const topic = link.dataset.topic?.trim();
    if (msgField && !msgField.value.trim() && topic) {
      msgField.value = `Bonjour, je souhaite en savoir plus sur : ${topic}.\n`;
    }
  });
});

// Contact form submission
const form = document.getElementById('cf');
const statusEl = document.getElementById('cfm');
const submitBtn = document.getElementById('cf-submit');

if (form && statusEl) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    statusEl.className = 'form-msg';
    statusEl.textContent = 'Envoi en cours…';
    if (submitBtn) submitBtn.disabled = true;

    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        statusEl.className = 'form-msg is-ok';
        statusEl.textContent = 'Merci, votre message a bien été envoyé.';
        form.reset();
      } else {
        statusEl.className = 'form-msg is-error';
        statusEl.textContent = d.error || 'Une erreur est survenue.';
      }
    } catch {
      statusEl.className = 'form-msg is-error';
      statusEl.textContent = 'Erreur réseau, veuillez réessayer.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
