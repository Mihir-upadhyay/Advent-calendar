/* Advent Calendar Maker — static, no backend.
   The whole calendar lives in the share link (compressed into the URL hash). */
(() => {
'use strict';

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app'), overlay = $('#overlay-root');
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTH = 'December';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
const IDEAS = [
  'The first thing I thought when I saw you for the first time...',
  'Voucher for breakfast in bed. You pick the day.',
  'A song that reminds me of you, and why.',
  "Remember this day? I'll never forget it.",
  'Three things I love about the way you laugh.',
  'Voucher for a movie night. You pick the film, I bring the snacks.',
  'A photo of us that makes me smile every single time.',
  "What I'm most grateful for this year.",
  'Voucher for a massage. No time limit.',
  'A memory from our first trip together.',
  'A small thing you do that I secretly adore.',
  'Voucher: I cook your favourite dinner.',
  'Where I see us in five years.',
  'A voice message: say good morning like you mean it.',
  'The moment I knew.',
  "What I thought the first time I said 'I love you':",
  'A little promise for the new year.',
  'Voucher for a long walk and hot chocolate, wherever you like.',
  'My favourite thing about our mornings.',
  'A joke only the two of us understand.',
  "The longest night of the year, and you're my light in it.",
  'Voucher for a whole day doing whatever you want.',
  "Why I'm so excited for tomorrow.",
  'Merry Christmas. This is what you mean to me:'
];
// Tile layout (matches the original mosaic): [door, colour, desktop area r/c/r2/c2, mobile area]
const TILES = {
  1:['red',[1,1,2,3],[1,1,2,3]], 7:['cream',[1,3,2,4],[1,3,2,4]], 15:['burg',[1,4,2,5],[1,4,2,5]],
  24:['gold',[1,5,3,7],[2,1,4,3]], 22:['pink',[1,7,2,8],[2,3,3,4]], 10:['red',[1,8,2,9],[2,4,3,5]],
  13:['pink',[2,1,4,2],[4,1,6,2]], 4:['cream',[2,2,3,3],[4,2,5,3]], 9:['burg',[2,3,3,5],[4,3,5,5]],
  20:['pink',[2,7,3,8],[3,3,4,4]], 18:['cream',[2,8,3,9],[3,4,4,5]],
  2:['red',[3,2,4,3],[5,2,6,3]], 11:['pink',[3,3,4,5],[5,3,6,5]], 3:['burg',[3,5,5,6],[6,1,8,2]],
  5:['pink',[3,6,4,7],[8,1,9,2]], 16:['red',[3,7,4,8],[6,2,7,3]], 23:['cream',[3,8,4,9],[6,3,7,4]],
  8:['cream',[4,1,5,2],[6,4,7,5]], 19:['pink',[4,2,5,3],[7,2,8,3]], 14:['burg',[4,3,5,4],[7,3,8,4]],
  12:['red',[4,4,5,5],[7,4,8,5]], 21:['burg',[4,6,5,7],[8,2,9,3]], 6:['red',[4,7,5,8],[8,3,9,4]],
  17:['cream',[4,8,5,9],[8,4,9,5]]
};
(function injectGridCss(){
  let d = '', m = '';
  for (const [n, [, a, b]] of Object.entries(TILES)) {
    d += `.tile[data-n="${n}"]{grid-area:${a.join('/')}}`;
    m += `.tile[data-n="${n}"]{grid-area:${b.join('/')}}`;
  }
  const st = document.createElement('style');
  st.textContent = d + `@media (max-width:640px){${m}}`;
  document.head.appendChild(st);
})();

/* ---------- state ---------- */
const KEY = 'advent-maker-v1';
const now = new Date();
const defaultYear = (now.getMonth() === 11 && now.getDate() > 24) ? now.getFullYear() + 1 : now.getFullYear();
const newId = () => { const a = new Uint32Array(3); crypto.getRandomValues(a); return Array.from(a, n => n.toString(36)).join('').slice(0, 12).padEnd(12, 'x'); };
let S = { id: newId(), to: '', from: '', year: defaultYear, doors: {} };
let mode = 'owner';            // owner | recipient
let view = 'editor';           // editor | preview | keepsake
let cur = 1;                   // current door in editor
let panel = null;              // open attachment panel
let opened = {};               // opened doors
let openedKey = 'preview';
let storageFull = false;
let introPending = false;   // play the door-opening intro when the grid is shown

function loadOwner() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.doors) S = Object.assign(S, r); } catch (e) {}
  if (!/^[a-z0-9]{8,}$/.test(S.id || '')) S.id = newId();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
}
let saveT;
function save() {
  const b = $('#savedbadge'); if (b) { b.classList.add('saving'); b.querySelector('span').textContent = 'Saving…'; }
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); storageFull = false; }
    catch (e) { storageFull = true; toast('Browser storage is full — remove a photo or voice note.'); }
    const b = $('#savedbadge'); if (b) { b.classList.remove('saving'); b.querySelector('span').textContent = storageFull ? 'Not saved' : 'Progress saved'; }
    markDirty();
  }, 350);
}
const curHash = () => hashStr(JSON.stringify(pack()));
function markDirty() { const b = $('#sendbtn'); if (b) b.classList.toggle('dirty', !!S.pub && S.pub !== curHash()); }
const door = n => S.doors[n] || (S.doors[n] = {});
const isFilled = n => { const d = S.doors[n]; return !!(d && (d.t?.trim() || d.p || d.a || d.m || d.l?.u || d.v)); };
const filledCount = () => { let c = 0; for (let i = 1; i <= 24; i++) if (isFilled(i)) c++; return c; };
const dateOf = n => new Date(S.year, 11, n);
const longDate = n => { const d = dateOf(n); return `${DAYS[d.getDay()]} ${n} ${MONTH}`; };
const loadOpened = k => { openedKey = k; try { opened = JSON.parse(localStorage.getItem('advent-opened-' + k)) || {}; } catch (e) { opened = {}; } };
const saveOpened = () => { try { localStorage.setItem('advent-opened-' + openedKey, JSON.stringify(opened)); } catch (e) {} };
const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

/* ---------- link encode / decode (deflate + base64url) ---------- */
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function pipe(u8, stream) { const w = stream.writable.getWriter(); w.write(u8); w.close(); return new Uint8Array(await new Response(stream.readable).arrayBuffer()); }
function pack() {
  const d = {};
  for (let i = 1; i <= 24; i++) if (isFilled(i)) { const x = S.doors[i], o = {}; if (x.t?.trim()) o.t = x.t; if (x.p) o.p = x.p; if (x.a) o.a = x.a; if (x.m) o.m = x.m; if (x.l?.u) o.l = x.l; if (x.v) o.v = x.v; d[i] = o; }
  return { v: 1, to: S.to, from: S.from, y: S.year, d };
}
async function encode(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if ('CompressionStream' in window) { try { return 'z' + b64u(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) {} }
  return 'j' + b64u(raw);
}
async function decode(str) {
  const k = str[0], u = unb64u(str.slice(1));
  const raw = k === 'z' ? await pipe(u, new DecompressionStream('deflate-raw')) : u;
  return JSON.parse(new TextDecoder().decode(raw));
}
const baseUrl = () => location.href.split('#')[0];
const fileNameOf = id => `cal-${id}.json`;
async function fetchFile(id) {
  if (!/^[a-z0-9]+$/.test(id)) throw new Error('bad id');
  const u = new URL(fileNameOf(id), baseUrl()); u.searchParams.set('v', Date.now());
  const r = await fetch(u.href, { cache: 'no-store' });
  if (!r.ok) throw new Error('missing');
  return (await r.json()).p;
}

/* ---------- media helpers ---------- */
function ytEmbed(u) {
  try {
    const x = new URL(u), h = x.hostname.replace('www.', '');
    let id = null;
    if (h === 'youtu.be') id = x.pathname.slice(1);
    else if (h.endsWith('youtube.com')) id = x.searchParams.get('v') || (x.pathname.match(/\/(shorts|embed)\/([\w-]+)/) || [])[2];
    if (id) return `https://www.youtube.com/embed/${id}`;
    if (h.endsWith('vimeo.com')) { const m = x.pathname.match(/(\d+)/); if (m) return `https://player.vimeo.com/video/${m[1]}`; }
  } catch (e) {}
  return null;
}
const safeUrl = u => { try { const x = new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
function resizeImage(file, max = 420, q = 0.55) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', q)); }; im.onerror = rej; im.src = r.result; };
    r.onerror = rej; r.readAsDataURL(file);
  });
}

/* ---------- door content (shared by modal + keepsake) ---------- */
function contentHtml(d, includeText = true) {
  let h = '';
  if (includeText && d.t?.trim()) h += `<div class="mbody">${esc(d.t.trim())}</div>`;
  let m = '';
  if (d.p) m += `<img src="${d.p}" alt="Photo">`;
  if (d.v) m += `<div class="voucher"><small>VOUCHER</small><b>${esc(d.v)}</b><span>Redeem it any time — just ask${S.from ? ' ' + esc(S.from) : ''}.</span></div>`;
  if (d.a) m += `<audio controls preload="metadata" src="${d.a}"></audio>`;
  if (d.m) { const e = ytEmbed(d.m), u = safeUrl(d.m); m += e ? `<iframe src="${e}" allowfullscreen loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture"></iframe>` : (u ? `<a class="mlink" href="${esc(u)}" target="_blank" rel="noopener">${icon('i-video')} Watch the video</a>` : ''); }
  if (d.l?.u) { const u = safeUrl(d.l.u); if (u) m += `<a class="mlink" href="${esc(u)}" target="_blank" rel="noopener">${icon('i-link')} ${esc(d.l.t || 'Open the link')}</a>`; }
  if (m) h += `<div class="mmedia">${m}</div>`;
  return h;
}

/* ---------- modals ---------- */
function closeModal() { overlay.innerHTML = ''; document.body.style.overflow = ''; }
function modal(html, { wide = false, light = false, dismiss = true } = {}) {
  overlay.innerHTML = `<div class="backdrop ${light ? 'light' : ''}"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${dismiss ? '<button class="close" aria-label="Close">×</button>' : ''}${html}</div></div>`;
  document.body.style.overflow = 'hidden';
  const bd = $('.backdrop', overlay);
  if (dismiss) { bd.addEventListener('mousedown', e => { if (e.target === bd) closeModal(); }); $('.close', overlay).onclick = closeModal; }
  return $('.modal', overlay);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && overlay.firstChild && !overlay.querySelector('[data-nodismiss]')) closeModal(); });

function doorModal(n) {
  const d = S.doors[n] || {}, filled = isFilled(n), big = n === 24;
  const head = `<div class="mh"><div class="badge ${big ? 'gold' : ''}">${n}</div><div><div class="k">${big ? 'The big day' : 'Door ' + n}</div><div class="dt">${n} ${MONTH}</div></div></div>`;
  let body;
  if (filled) body = contentHtml(d) + `<div class="sign">With love, ${esc(S.from || '—')}</div>`;
  else body = `<div class="mempty"><h3>This door is still empty</h3><p>This is how they'd see it if they opened it today. Fill it with a letter, a photo, your voice or a video.</p><button class="btn-red" id="fillbtn">Fill door ${n}</button></div>`;
  const m = modal(head + body);
  const f = $('#fillbtn', m); if (f) f.onclick = () => { closeModal(); cur = n; panel = null; view = 'editor'; render(); };
}

function archThen(n, cb) {
  overlay.innerHTML = `<div class="arch-wrap"><div class="arch"><div class="glow"></div><div class="leaf l"></div><div class="leaf r"></div></div></div>`;
  document.body.style.overflow = 'hidden';
  setTimeout(() => { const a = $('.arch', overlay); if (a) a.classList.add('leave'); }, 1000);
  setTimeout(() => { cb(); }, 1280);
}

/* ---------- views ---------- */
function render() {
  document.body.classList.toggle('dark', view === 'preview' && true || (mode === 'recipient' && view !== 'keepsake'));
  window.scrollTo(0, 0);
  if (view === 'editor') return renderEditor();
  if (view === 'keepsake' && keepsakeUnlocked()) return renderKeepsake();
  if (view === 'keepsake') view = 'preview';
  return renderGrid();
}

/* ----- editor ----- */
function renderEditor() {
  document.body.classList.remove('dark');
  const n = cur, d = S.doors[n] || {}, big = n === 24, to = S.to || 'them';
  const tabs = Array.from({ length: 24 }, (_, i) => i + 1).map(i =>
    `<button class="tab ${i === n ? 'active' : ''} ${isFilled(i) ? 'filled' : ''} ${i === 24 ? 'big' : ''}" data-go="${i}" aria-label="Door ${i}">${i}</button>`).join('');
  const atts = [];
  if (d.p) atts.push(`<div class="att"><img src="${d.p}" alt=""><div class="t"><b>Photo</b><span>Added</span></div><button class="x" data-rm="p" aria-label="Remove photo">×</button></div>`);
  if (d.a) atts.push(`<div class="att"><audio controls src="${d.a}"></audio><button class="x" data-rm="a" aria-label="Remove voice note">×</button></div>`);
  if (d.m) atts.push(`<div class="att"><div class="t"><b>Video</b><span>${esc(d.m)}</span></div><button class="x" data-rm="m" aria-label="Remove video">×</button></div>`);
  if (d.l?.u) atts.push(`<div class="att"><div class="t"><b>Link · ${esc(d.l.t || 'Link')}</b><span>${esc(d.l.u)}</span></div><button class="x" data-rm="l" aria-label="Remove link">×</button></div>`);
  if (d.v) atts.push(`<div class="att"><div class="t"><b>Voucher</b><span>${esc(d.v)}</span></div><button class="x" data-rm="v" aria-label="Remove voucher">×</button></div>`);

  app.innerHTML = `
  <div class="editor">
    <div class="ed-head">
      <div><small>Calendar for</small><div class="ed-name"><h1>${esc(S.to || '…')}</h1><button class="linkbtn" id="editnames">Edit</button></div></div>
      <div class="ed-actions"><button class="preview" id="prevbtn">Preview</button><button class="btn-send" id="sendbtn">Send</button></div>
    </div>
    <div class="progress"><i id="bar"></i></div>
    <div class="statusrow"><span id="count"></span><span class="saved" id="savedbadge">${icon('i-shield')}<span>Progress saved</span></span></div>
    <div class="tip"><span class="em">⏳</span><div><b>You don't have to do it all today.</b> It saves by itself and you can <b>send it now</b>: each door opens on its day, so you can fill or change it as many times as you want, up to the day before.</div></div>
    <div class="tabs" id="tabs">${tabs}</div>
    <div class="doorcard">
      <div class="doorhead"><div class="badge ${big ? 'gold' : ''}">${n}</div><div><div class="k">${big ? 'The big day' : 'Door ' + n}</div><div class="d">Opens on ${longDate(n)}</div></div></div>
      <textarea class="msg" id="msg" maxlength="2000" placeholder="Write something for ${esc(to)}...\n\nIdea: ${esc(IDEAS[n - 1])}">${esc(d.t || '')}</textarea>
      <button class="useidea" id="useidea" ${d.t?.trim() ? 'hidden' : ''}>Use this idea</button>
      ${atts.length ? `<div class="att-list">${atts.join('')}</div>` : ''}
      <div id="panelhost"></div>
      <div class="media-row">
        <button class="mbtn ${panel === 'photo' ? 'on' : ''}" data-m="photo">${icon('i-photo')}Photo</button>
        <button class="mbtn ${panel === 'voice' ? 'on' : ''}" data-m="voice">${icon('i-mic')}Voice</button>
        <button class="mbtn ${panel === 'video' ? 'on' : ''}" data-m="video">${icon('i-video')}Video</button>
        <button class="mbtn ${panel === 'link' ? 'on' : ''}" data-m="link">${icon('i-link')}Link</button>
        <button class="mbtn ${panel === 'voucher' ? 'on' : ''}" data-m="voucher">${icon('i-ticket')}Voucher</button>
      </div>
    </div>
  </div>
  <div class="footbar"><div class="in"><button class="btn-prev" id="prev" ${n === 1 ? 'disabled' : ''}>Previous</button><button class="btn-next" id="next">${n === 24 ? 'Done, send it' : 'Next door'}</button></div></div>
  <input type="file" id="photoin" accept="image/*" hidden>`;

  refreshChrome();
  markDirty();
  centerTab(false);
  drawPanel();

  const msg = $('#msg');
  msg.addEventListener('input', () => { door(cur).t = msg.value; $('#useidea').hidden = !!msg.value.trim(); refreshChrome(); save(); });
  $('#useidea').onclick = () => { msg.value = IDEAS[cur - 1]; msg.dispatchEvent(new Event('input')); msg.focus(); msg.setSelectionRange(msg.value.length, msg.value.length); };
  $('#tabs').onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); };
  $('#prev').onclick = () => go(cur - 1);
  $('#next').onclick = () => cur === 24 ? openSend() : go(cur + 1);
  $('#prevbtn').onclick = () => { loadOpened('preview'); view = 'preview'; introPending = true; render(); };
  $('#sendbtn').onclick = openSend;
  $('#editnames').onclick = openSetup;
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const k = b.dataset.rm; delete door(cur)[k]; save(); renderEditor(); });
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    const k = b.dataset.m;
    if (k === 'photo') { $('#photoin').click(); return; }
    panel = panel === k ? null : k; renderEditor();
  });
  $('#photoin').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { door(cur).p = await resizeImage(f); save(); renderEditor(); toast('Photo added'); } catch (err) { toast('Could not read that image.'); }
  };
}
function go(n) { if (n < 1 || n > 24) return; cur = n; panel = null; stopRec(); renderEditor(); }
function centerTab(smooth = true) {
  const t = $('#tabs'), a = t && t.querySelector('.active'); if (!a) return;
  t.style.scrollBehavior = smooth ? 'smooth' : 'auto';
  t.scrollLeft = a.offsetLeft - t.clientWidth / 2 + a.offsetWidth / 2;
}
function refreshChrome() {
  const c = filledCount();
  const bar = $('#bar'); if (bar) bar.style.width = (c / 24 * 100) + '%';
  const ct = $('#count'); if (ct) ct.textContent = `${c} of 24 doors · ✓ Saved automatically`;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('filled', isFilled(+t.dataset.go)));
}

/* attachment panels */
let rec = null;
function stopRec() { if (rec) { try { rec.stop(); } catch (e) {} rec = null; } }
function drawPanel() {
  const host = $('#panelhost'); if (!host || !panel) return;
  const d = door(cur);
  if (panel === 'link') {
    host.innerHTML = `<div class="panel"><label>Add a link</label><input type="text" id="lu" placeholder="https://…  (a playlist, a map, a surprise page)" value="${esc(d.l?.u || '')}"><input type="text" id="lt" placeholder="Button label (optional) e.g. Listen to our song" value="${esc(d.l?.t || '')}"><div class="row"><button class="btn-g" id="pc">Cancel</button><button class="btn-s" id="ps">Save link</button></div></div>`;
    $('#ps').onclick = () => { const u = safeUrl($('#lu').value.trim()); if (!u) return toast('Please enter a valid link.'); door(cur).l = { u, t: $('#lt').value.trim().slice(0, 60) }; panel = null; save(); renderEditor(); };
  } else if (panel === 'video') {
    host.innerHTML = `<div class="panel"><label>Add a video link</label><input type="text" id="vu" placeholder="Paste a YouTube, Vimeo or any video link" value="${esc(d.m || '')}"><div class="hint">Videos are too heavy to fit inside a share link, so upload yours to YouTube (unlisted), Google Drive or similar and paste the link here. YouTube and Vimeo play right inside the door.</div><div class="row"><button class="btn-g" id="pc">Cancel</button><button class="btn-s" id="ps">Save video</button></div></div>`;
    $('#ps').onclick = () => { const u = safeUrl($('#vu').value.trim()); if (!u) return toast('Please enter a valid link.'); door(cur).m = u; panel = null; save(); renderEditor(); };
  } else if (panel === 'voucher') {
    host.innerHTML = `<div class="panel"><label>Create a voucher</label><input type="text" id="vv" maxlength="90" placeholder="e.g. One breakfast in bed, your choice of day" value="${esc(d.v || '')}"><div class="row"><button class="btn-g" id="pc">Cancel</button><button class="btn-s" id="ps">Save voucher</button></div></div>`;
    $('#ps').onclick = () => { const v = $('#vv').value.trim(); if (!v) return toast('Write what the voucher is for.'); door(cur).v = v; panel = null; save(); renderEditor(); };
  } else if (panel === 'voice') {
    host.innerHTML = `<div class="panel"><label>Record a voice note</label><div class="recrow" id="recstat">Up to 20 seconds. Short and sweet keeps the link small.</div><div class="row"><button class="btn-g" id="pc">Cancel</button><button class="btn-s" id="recbtn">● Start recording</button></div></div>`;
    $('#recbtn').onclick = startRec;
  }
  const pc = $('#pc'); if (pc) pc.onclick = () => { stopRec(); panel = null; renderEditor(); };
}
async function startRec() {
  const btn = $('#recbtn'), stat = $('#recstat');
  if (rec) { stopRec(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { stat.textContent = 'Recording is not supported in this browser.'; return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond: 16000 }, mt ? { mimeType: mt } : {}));
    const chunks = []; let secs = 0, tick;
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      clearInterval(tick); stream.getTracks().forEach(t => t.stop()); rec = null;
      const r = new FileReader();
      r.onload = () => { door(cur).a = r.result; panel = null; save(); renderEditor(); toast('Voice note added'); };
      r.readAsDataURL(new Blob(chunks, { type: mr.mimeType }));
    };
    rec = mr; mr.start();
    btn.textContent = '■ Stop & save';
    stat.innerHTML = `<span class="rec-dot"></span><span id="rt">0:00</span>`;
    tick = setInterval(() => { secs++; const rt = $('#rt'); if (rt) rt.textContent = `0:${String(secs).padStart(2, '0')}`; if (secs >= 20) stopRec(); }, 1000);
  } catch (e) { stat.textContent = 'Microphone access was blocked. Allow it in your browser and try again.'; }
}

/* setup / edit names */
function openSetup(first = false) {
  const years = [defaultYear, defaultYear + 1];
  if (!years.includes(S.year)) years.unshift(S.year);
  const m = modal(`<h2>${first === true ? 'Let’s start your calendar' : 'Calendar details'}</h2>
    <p class="lead">${first === true ? 'Who is it for, and who is it from? You can change this any time.' : 'Change who it is for, who it is from, and the year.'}</p>
    <div class="field"><label for="fto">Who is it for?</label><input id="fto" maxlength="40" placeholder="Their name" value="${esc(S.to)}"></div>
    <div class="field"><label for="ffrom">Your name</label><input id="ffrom" maxlength="40" placeholder="Shown as “With love, …”" value="${esc(S.from)}"></div>
    <div class="field"><label for="fyear">Year of December</label><select id="fyear">${years.map(y => `<option ${y === S.year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
    <div class="mf" style="justify-content:space-between;align-items:center">
      ${first === true ? '<span></span>' : '<button class="btn-g" id="more">Backup / reset…</button>'}
      <button class="btn-red" id="fsave">${first === true ? 'Start' : 'Save'}</button></div>`, { dismiss: first !== true });
  if (first === true) m.setAttribute('data-nodismiss', '');
  setTimeout(() => $('#fto', m).focus(), 50);
  const submit = () => {
    const to = $('#fto', m).value.trim(); if (!to) { $('#fto', m).focus(); return toast('Please enter their name.'); }
    S.to = to; S.from = $('#ffrom', m).value.trim(); S.year = +$('#fyear', m).value; save(); closeModal(); renderEditor();
  };
  $('#fsave', m).onclick = submit;
  m.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  const more = $('#more', m); if (more) more.onclick = openBackup;
}
function openBackup() {
  const m = modal(`<h2>Backup &amp; reset</h2><p class="lead">Your calendar is saved in this browser. Keep a backup file so you never lose it, or restore one.</p>
    <div class="sharegrid" style="grid-template-columns:1fr 1fr"><button id="dl">⬇ Download backup</button><button id="up">⬆ Restore backup</button></div>
    <div class="hr"></div><button class="btn-g" id="wipe" style="color:#a3001c">Delete everything and start over</button><input type="file" id="bk" accept=".json,application/json" hidden>`);
  $('#dl', m).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `advent-${(S.to || 'calendar').toLowerCase().replace(/\W+/g, '-')}.json`; a.click(); };
  $('#up', m).onclick = () => $('#bk', m).click();
  $('#bk', m).onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { const o = JSON.parse(t); if (!o.doors) throw 0; S = Object.assign({ id: newId(), to: '', from: '', year: defaultYear, doors: {} }, o); save(); closeModal(); renderEditor(); toast('Backup restored'); }).catch(() => toast('That file is not a valid backup.')); };
  $('#wipe', m).onclick = () => { if (confirm('Delete every door and start over? This cannot be undone.')) { S = { id: newId(), to: '', from: '', year: defaultYear, doors: {} }; try { localStorage.removeItem(KEY); localStorage.removeItem('advent-opened-preview'); } catch (e) {} cur = 1; closeModal(); renderEditor(); openSetup(true); } };
}

/* send */
async function openSend() {
  if (!S.to) return openSetup(true);
  const m = modal(`<h2>Your calendar is ready 🎁</h2><div class="spin"></div>`, { wide: true });
  const payload = await encode(pack());
  const fid = S.id, fname = fileNameOf(fid);
  const url = `${baseUrl()}#f=${fid}`;
  const hNow = curHash();
  const everUploaded = !!S.pub;
  const empty = 24 - filledCount();
  const isFile = location.protocol === 'file:';
  const text = `🎁 I made you an advent calendar, ${S.to}. A new door opens every day in December:\n${url}`;
  m.innerHTML = `<button class="close" aria-label="Close">×</button><h2>Your permanent link 🎁</h2>
    <p class="lead">Send this link to <b>${esc(S.to)}</b> once. It <b>never changes</b> — any edits you make later show up on this same link. Each door opens on its own day in December ${S.year}.</p>
    <div class="linkbox"><input id="lk" readonly value="${esc(url)}" aria-label="Calendar link"><button class="btn-red" id="cp">Copy</button></div>
    <div class="sharegrid">
      <a id="wa" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a>
      <a id="em" href="mailto:?subject=${encodeURIComponent('An advent calendar for you 🎁')}&body=${encodeURIComponent(text)}">Email</a>
      <a id="sm" href="sms:?&body=${encodeURIComponent(text)}">Text</a>
    </div>
    ${navigator.share ? '<div class="sharegrid" style="grid-template-columns:1fr"><button id="ns">Share…</button></div>' : ''}
    <div class="steps" id="stepsbox"></div>
    <div class="small">${filledCount()} of 24 doors filled · file size ${Math.max(1, Math.round(payload.length / 1024))} KB</div>
    ${empty ? `<div class="warn">${empty} door${empty > 1 ? 's are' : ' is'} still empty. Fill them any time and upload the updated file — the same link will show them.</div>` : ''}
    ${isFile ? '<div class="warn err">You are running this from a file on your computer, so this link only works on this computer. Publish the site to GitHub Pages first (see README) and the link will work for everyone.</div>' : ''}`;
  const drawSteps = () => {
    const upToDate = S.pub === hNow;
    $('#stepsbox', m).innerHTML = upToDate
      ? `<b>✓ Your calendar file is up to date</b><div class="small" style="margin-top:6px">Nothing more to do. If you change anything later, press Send again and upload the new file.</div>
         <div style="margin-top:10px"><button class="btn-g" id="dlfile">⬇ Download the file again</button></div>`
      : `<b>${everUploaded ? 'You have changes to publish' : 'One quick step so the link works'}</b>
         <ol><li><button class="btn-s" id="dlfile">⬇ Download calendar file</button> <span class="small">(${esc(fname)})</span></li>
         <li>Open your GitHub repo → <b>Add file → Upload files</b>, drop that file in next to <code>index.html</code>${everUploaded ? ' (it replaces the old one with the same name)' : ''} and press <b>Commit changes</b>.</li>
         <li>Wait about a minute${everUploaded ? ' — your existing link now shows the changes' : ', then send the link above'}.</li></ol>`;
    $('#dlfile', m).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ p: payload })], { type: 'application/json' })); a.download = fname; a.click(); S.pub = hNow; save(); markDirty(); setTimeout(drawSteps, 400); };
  };
  drawSteps();
  $('.close', m).onclick = closeModal;
  $('#cp', m).onclick = async () => { try { await navigator.clipboard.writeText(url); } catch (e) { $('#lk', m).select(); document.execCommand('copy'); } toast('Link copied ✓'); };
  $('#lk', m).onclick = e => e.target.select();
  const ns = $('#ns', m); if (ns) ns.onclick = () => navigator.share({ title: 'Advent calendar', text: `An advent calendar for ${S.to}`, url }).catch(() => {});
}

/* ----- grid (preview + recipient) ----- */
function giftSvg(cls = 'giftsvg') {
  return `<svg class="${cls}" viewBox="0 0 112 104" aria-hidden="true"><defs><linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8102e"/><stop offset="1" stop-color="#8e0018"/></linearGradient></defs>
  <rect x="12" y="40" width="88" height="60" rx="5" fill="url(#gb)"/><rect x="6" y="30" width="100" height="18" rx="5" fill="#b0001e"/>
  <rect x="49" y="30" width="14" height="70" fill="url(#gold)"/><rect x="49" y="30" width="14" height="18" fill="url(#gold)"/>
  <path d="M56 30 C40 4 22 10 30 24 C36 32 52 30 56 30Z" fill="url(#gold)"/><path d="M56 30 C72 4 90 10 82 24 C76 32 60 30 56 30Z" fill="url(#gold)"/><rect x="50" y="22" width="12" height="12" rx="5" fill="#f3cd78"/></svg>`;
}
function playIntro() {
  const v = $('.viewer'); if (!v) return;
  v.style.opacity = 0; v.style.transition = 'opacity 1s ease';
  const el = document.createElement('div'); el.className = 'intro';
  el.innerHTML = `
    <div class="gate-top">Someone has made something for you</div>
    <div class="gate">
      <div class="glow"></div>
      <div class="dleaf dl"><i class="knob"></i></div>
      <div class="dleaf dr"><i class="knob"></i></div>
      <svg class="wreath" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="48" r="32" fill="none" stroke="#2c7a4b" stroke-width="13" stroke-dasharray="15 5" stroke-linecap="round"/>
        <circle cx="50" cy="48" r="32" fill="none" stroke="#49a86e" stroke-width="5" stroke-dasharray="9 11" stroke-linecap="round" transform="rotate(8 50 48)"/>
        <circle cx="80" cy="36" r="4" fill="#d5122f"/><circle cx="24" cy="38" r="4" fill="#d5122f"/><circle cx="62" cy="17" r="3.5" fill="#d5122f"/>
        <path d="M50 78 C40 68 34 80 40 88 C44 90 50 84 50 80Z" fill="#d5122f"/><path d="M50 78 C60 68 66 80 60 88 C56 90 50 84 50 80Z" fill="#d5122f"/><circle cx="50" cy="80" r="3.5" fill="#a30019"/>
      </svg>
    </div>
    <div class="gate-for"><em>For</em> ${esc(S.to)}</div>
    <div class="gate-from">${S.from ? 'from ' + esc(S.from) : ''}</div>
    <button class="gate-btn" id="opengift">Open my gift</button>`;
  document.body.appendChild(el);
  $('#opengift', el).onclick = () => {
    el.classList.add('opening');
    setTimeout(() => el.classList.add('fade'), 1700);
    setTimeout(() => { v.style.opacity = 1; }, 1900);
    setTimeout(() => { el.remove(); v.style.transition = ''; }, 2900);
  };
}
// The keepsake (all days in one page) is only available to the recipient from the last day, 24 December.
const keepsakeUnlocked = () => { if (mode === 'owner') return true; const t = new Date(); t.setHours(0, 0, 0, 0); return t >= dateOf(24); };
function renderGrid() {
  const preview = mode === 'owner';
  const left = 24 - Object.keys(opened).length;
  const todayN = (() => { const t = new Date(); return (t.getFullYear() === S.year && t.getMonth() === 11 && t.getDate() <= 24) ? t.getDate() : 0; })();
  const tiles = Array.from({ length: 24 }, (_, i) => i + 1).map(n => {
    const [c] = TILES[n] || ['gold'];
    const isOpen = !!opened[n];
    const big = n === 24;
    const rb = big ? '<i class="rb-v"></i><i class="rb-h"></i>' : (TILES[n][1][2] - TILES[n][1][0]) >= 1 ? '' : '';
    return `<button class="tile c-${c} ${isOpen ? 'open' : ''}" data-n="${n}" aria-label="Door ${n}${isOpen ? ' (opened)' : ''}">
      <div class="inside"><div class="note"><i></i><i></i><i></i>${icon('i-heart')}</div></div>
      <div class="face"><i class="rb-v"></i><i class="rb-h"></i>
        <svg class="bow" aria-hidden="true"><use href="#${big ? 'bow-w' : 'bow'}"/></svg>
        ${big ? `<span class="bigday">The big day</span><span class="today">${todayN === 24 ? 'Today' : '24 Dec'}</span>` : '<i class="dot"></i>'}
        <span class="num">${n}</span></div></button>`;
  }).join('');
  app.innerHTML = `
  ${preview ? `<div class="topbar no-print"><button id="back">← Back to editing</button><span>· everything is saved</span><button class="reset" id="resetopen" title="Close all doors again">↺ Close doors</button></div>` : ''}
  <div class="viewer">
    <div class="eyebrow">Advent calendar</div>
    <h1><em>For</em> ${esc(S.to)}</h1>
    <p class="sub">There ${left === 1 ? 'is 1 door' : 'are ' + left + ' doors'} waiting for you</p>
    <div class="grid" id="grid">${tiles}</div>
    <div class="footer-note">Made with love${S.from ? ' by ' + esc(S.from) : ''}</div>
    <button class="keepbtn ${keepsakeUnlocked() ? '' : 'locked'}" id="keep" ${keepsakeUnlocked() ? '' : 'aria-disabled="true"'}><span class="ico">${keepsakeUnlocked() ? '📖' : '🔒'}</span><b>See the final keepsake</b><small>${keepsakeUnlocked() ? (preview ? 'Everything, day by day, in a PDF to keep forever · opens for them on 24 December' : 'Everything, day by day, in a PDF to keep forever') : 'Unlocks on 24 December'}</small></button>
    ${preview ? '' : `<div><a class="makeown" href="${esc(baseUrl())}">Make your own advent calendar</a></div>`}
  </div>`;
  if (preview) { $('#back').onclick = () => { view = 'editor'; render(); }; $('#resetopen').onclick = () => { opened = {}; saveOpened(); renderGrid(); }; }
  $('#keep').onclick = () => { if (!keepsakeUnlocked()) { toast('The keepsake unlocks on 24 December 🎄'); return; } view = 'keepsake'; render(); };
  if (introPending) { introPending = false; playIntro(); }
  $('#grid').onclick = e => {
    const t = e.target.closest('.tile'); if (!t) return; const n = +t.dataset.n;
    if (opened[n]) return doorModal(n);
    if (!preview) {
      const d = dateOf(n), nowD = new Date(); nowD.setHours(0, 0, 0, 0);
      if (nowD < d) { t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); toast(`Door ${n} opens on ${longDate(n)} — no peeking! 🎄`); return; }
    }
    archThen(n, () => { opened[n] = 1; saveOpened(); t.classList.add('open'); const sub = $('.sub'); if (sub) { const l = 24 - Object.keys(opened).length; sub.textContent = `There ${l === 1 ? 'is 1 door' : 'are ' + l + ' doors'} waiting for you`; } doorModal(n); });
  };
}

/* ----- keepsake ----- */
function renderKeepsake() {
  document.body.classList.remove('dark');
  const list = []; for (let n = 1; n <= 24; n++) if (isFilled(n)) list.push(n);
  const entries = list.map(n => `<div class="entry"><div class="eh"><div class="en">${n}</div><div class="ed">${longDate(n)}</div></div>${S.doors[n].t?.trim() ? `<div class="et">${esc(S.doors[n].t.trim())}</div>` : ''}${contentHtml(S.doors[n], false).replace('class="mmedia"', 'class="mmedia"')}</div>`).join('');
  app.innerHTML = `<div class="keep">
    <div class="keeptop no-print"><button class="back" id="kb">← Back</button><button class="btn-s" id="pdf">Save as PDF</button></div>
    <div class="keephero">${giftSvg()}<div class="eb">OUR ADVENT</div><h1><em>For</em> ${esc(S.to)}</h1><p>24 days, 24 surprises${S.from ? ' from ' + esc(S.from) : ''}</p><span class="pill">${list.length} message${list.length === 1 ? '' : 's'}</span></div>
    ${entries || '<div class="keepempty">No doors have been filled yet.</div>'}
    <div class="keepfoot"><b>With all my love${S.from ? ', ' + esc(S.from) : ''}</b><small>Made with Advent Calendar Maker</small></div></div>`;
  $('#kb').onclick = () => { view = mode === 'owner' ? 'preview' : 'preview'; render(); };
  $('#pdf').onclick = () => window.print();
}

/* ---------- boot ---------- */
async function boot() {
  const m = location.hash.match(/^#([cf])=(.+)$/);
  if (m) {
    mode = 'recipient'; view = 'preview';
    app.innerHTML = '<div class="splash"><div class="spin"></div></div>'; document.body.classList.add('dark');
    try {
      const pl = m[1] === 'f' ? await fetchFile(m[2]) : m[2];
      const o = await decode(pl);
      S = { to: o.to || '', from: o.from || '', year: o.y || defaultYear, doors: o.d || {} };
      loadOpened(hashStr(m[2]));
      introPending = true;
      render();
    } catch (e) {
      document.body.classList.add('dark');
      app.innerHTML = `<div class="splash"><div><div class="gift">${giftSvg('')}</div><h1>This calendar isn’t ready yet</h1><p>Please wait a minute and refresh. If it still doesn’t open, ask the sender to share the link again.</p></div></div>`;
    }
    return;
  }
  loadOwner(); render();
  if (!S.to) openSetup(true);
}
window.addEventListener('hashchange', () => { if (/^#[cf]=/.test(location.hash) && mode === 'owner') location.reload(); });
boot();
})();
