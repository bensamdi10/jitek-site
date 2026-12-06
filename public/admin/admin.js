const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let C = null, tab = 'site', dirty = false;

const SEC = [
  { k: 'site', l: 'Société & contact', f: [['name', 'Nom commercial'], ['legal', 'Raison sociale'], ['slogan', 'Slogan'], ['address', 'Adresse', 'area'], ['phone', 'Téléphone'], ['email', 'E-mail'], ['web', 'Site web (https://…)'], ['seoTitle', 'Titre SEO (onglet du navigateur / Google)'], ['seoDesc', 'Description SEO', 'area']] },
  { k: 'hero', l: 'Bannière d’accueil', f: [['title', 'Titre', 'area'], ['text', 'Texte', 'area'], ['image', 'Image', 'img'], ['cta1', 'Bouton principal']] },
  { k: 'stats', l: 'Chiffres clés', list: 'value', f: [['value', 'Valeur (ex : 150+)'], ['label', 'Libellé']], blank: { value: '', label: '' } },
  { k: 'about', l: 'À propos', f: [['title', 'Titre'], ['text', 'Texte', 'area'], ['slogan', 'Slogan']] },
  { k: 'services', l: 'Expertises (cartes)', top: [['servicesTitle', 'Titre de la section']], list: 'title', f: [['title', 'Titre'], ['text', 'Texte', 'area'], ['image', 'Image', 'img'], ['fit', 'Affichage de l’image', 'fit']], blank: { title: 'Nouvelle expertise', text: '', image: '', fit: 'cover' } },
  { k: 'cta', l: 'Bloc « Votre défi »', f: [['title', 'Titre'], ['text', 'Texte', 'area'], ['points', 'Points (un par ligne)', 'lines']] },
  { k: 'references', l: 'Références / projets', list: 'title', f: [['title', 'Titre'], ['text', 'Texte', 'area'], ['image', 'Image', 'img'], ['fit', 'Affichage de l’image', 'fit']], blank: { title: 'Nouveau projet', text: '', image: '', fit: 'cover' } },
  { k: 'careers', l: 'Carrière', f: [['title', 'Titre'], ['text', 'Texte', 'area'], ['button', 'Texte du bouton']] },
  { k: 'faq', l: 'FAQ', list: 'q', f: [['q', 'Question'], ['a', 'Réponse', 'area']], blank: { q: 'Nouvelle question', a: '' } },
  { k: 'messages', l: '✉ Messages reçus' }
];

const get = (p) => p.split('.').reduce((o, k) => o?.[k], C);
function set(p, v) { const ks = p.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], C)[last] = v; mark(true); }
function mark(d) { dirty = d; $('#st').textContent = d ? '● Modifications non enregistrées' : ''; }

async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { ...(opt.body && !(opt.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...opt.headers } });
  if (r.status === 401 && url !== '/api/login') { showLogin(); throw new Error('Session expirée'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Erreur');
  return d;
}

function field(p, [k, label, t], v) {
  const path = p + '.' + k;
  let h = `<label>${esc(label)}</label>`;
  if (t === 'area') h += `<textarea data-p="${path}">${esc(v)}</textarea>`;
  else if (t === 'lines') h += `<textarea data-p="${path}" data-t="lines">${esc((v || []).join('\n'))}</textarea>`;
  else if (t === 'fit') h += `<select data-p="${path}"><option value="cover"${v !== 'contain' ? ' selected' : ''}>Remplir (recadrage)</option><option value="contain"${v === 'contain' ? ' selected' : ''}>Image entière</option></select>`;
  else if (t === 'img') h += `<div class="img">${v ? `<img src="${esc(v)}" alt="">` : '<div class="img-empty">Aperçu</div>'}<div><input data-p="${path}" value="${esc(v)}" placeholder="/uploads/…"><input type="file" accept="image/jpeg,image/png,image/webp" data-up="${path}"></div></div>`;
  else h += `<input data-p="${path}" value="${esc(v)}">`;
  return h;
}

function view() {
  const s = SEC.find(x => x.k === tab); $('#title').textContent = s.l;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#save').hidden = tab === 'messages';
  if (tab === 'messages') return messages();
  let h = '';
  if (s.top) h += `<div class="box">${s.top.map(f => field('', f, C[f[0]]).replace('data-p=".', 'data-p="')).join('')}</div>`;
  if (s.list) {
    C[s.k].forEach((it, i) => {
      h += `<div class="box"><div class="row"><b>#${i + 1} ${esc(it[s.list] || '')}</b><div><button class="ghost sm" data-act="up" data-i="${i}">↑</button><button class="ghost sm" data-act="down" data-i="${i}">↓</button><button class="danger sm" data-act="del" data-i="${i}">Supprimer</button></div></div>${s.f.map(f => field(s.k + '.' + i, f, it[f[0]])).join('')}</div>`;
    });
    h += `<button data-act="add">+ Ajouter</button>`;
  } else h += `<div class="box">${s.f.map(f => field(s.k, f, C[s.k][f[0]])).join('')}</div>`;
  $('#view').innerHTML = h;
}

async function messages() {
  $('#view').innerHTML = '<div class="box">Chargement…</div>';
  const m = await api('/api/messages');
  if (!m.length) {
    $('#view').innerHTML = '<div class="box">Aucun message pour le moment.</div>';
    return;
  }
  const rows = m.map(x => {
    const dt = new Date(x.date);
    const dateStr = Number.isNaN(dt.getTime())
      ? esc(x.date)
      : dt.toLocaleDateString('fr-FR') + ' ' + dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const phoneCell = x.phone
      ? `<a href="tel:${esc(x.phone.replace(/[^\d+]/g, ''))}">${esc(x.phone)}</a>`
      : '<span class="muted">-</span>';
    return `<tr>
      <td class="col-date">${dateStr}</td>
      <td class="col-name">${esc(x.name)}</td>
      <td class="col-email"><a href="mailto:${esc(x.email)}">${esc(x.email)}</a></td>
      <td class="col-phone">${phoneCell}</td>
      <td class="col-msg">${esc(x.message)}</td>
      <td class="col-act"><button class="danger sm" data-del="${esc(x.id)}">Supprimer</button></td>
    </tr>`;
  }).join('');
  $('#view').innerHTML = `<div class="table-wrap"><table class="msg-table">
    <thead>
      <tr>
        <th>Date</th>
        <th>Nom</th>
        <th>E-mail</th>
        <th>Téléphone</th>
        <th>Message</th>
        <th class="col-act">Action</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

$('#view').addEventListener('input', e => {
  const p = e.target.dataset.p; if (!p) return;
  let v = e.target.value; if (e.target.dataset.t === 'lines') v = v.split('\n').map(x => x.trim()).filter(Boolean);
  set(p, v);
  if (e.target.tagName === 'INPUT' && e.target.previousElementSibling === null) { /* noop */ }
});
$('#view').addEventListener('change', async e => {
  const up = e.target.dataset.up; if (!up || !e.target.files[0]) return;
  const fd = new FormData(); fd.append('file', e.target.files[0]);
  $('#st').textContent = 'Téléversement…';
  try { const d = await api('/api/upload', { method: 'POST', body: fd }); set(up, d.path); view(); }
  catch (er) { alert(er.message); mark(dirty); }
});
$('#view').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.del) { if (confirm('Supprimer ce message ?')) { await api('/api/messages/' + b.dataset.del, { method: 'DELETE' }); messages(); } return; }
  const s = SEC.find(x => x.k === tab), arr = C[s.k], i = +b.dataset.i, a = b.dataset.act; if (!a) return;
  if (a === 'add') arr.push(structuredClone(s.blank));
  if (a === 'del') { if (!confirm('Supprimer cet élément ?')) return; arr.splice(i, 1); }
  if (a === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
  if (a === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
  mark(true); view();
});

$('#save').onclick = async () => {
  try { await api('/api/content', { method: 'PUT', body: JSON.stringify(C) }); mark(false); $('#st').textContent = '✓ Enregistré'; setTimeout(() => !dirty && ($('#st').textContent = ''), 2500); }
  catch (er) { alert(er.message); }
};
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
$('#lo').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.reload(); };

function showLogin() { $('#app').hidden = true; $('#login').hidden = false; }
async function start() {
  C = await api('/api/content');
  $('#tabs').innerHTML = SEC.map(s => `<button data-tab="${s.k}">${esc(s.l)}</button>`).join('');
  $('#tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { tab = t; view(); } };
  $('#login').hidden = true; $('#app').hidden = false; view();
}
$('#lf').addEventListener('submit', async e => {
  e.preventDefault(); $('#le').textContent = '';
  try { await api('/api/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); await start(); }
  catch (er) { $('#le').textContent = er.message; }
});
fetch('/api/me').then(r => r.json()).then(d => d.authed ? start() : showLogin());
