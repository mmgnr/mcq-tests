/* ==================================================================
   KPSI Online Test Portal – shared code for every page
   (Firebase connection, login session, header/footer, helpers)
================================================================== */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signOut
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore, doc, getDoc, getDocs, setDoc, collection, writeBatch, serverTimestamp, Bytes
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

export const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
export const CFG = window.PORTAL_CONFIG || {};
export const SCHOOL = Object.assign({ name: 'Krishna Public School International', portalName: 'Online Test Portal', shortName: 'KPSI' }, CFG.school || {});

const fb = CFG.firebase || {};
export const configured = !!(fb.apiKey && fb.projectId && fb.appId);
export const app = configured ? initializeApp(fb) : null;
export const auth = configured ? getAuth(app) : null;
export const db = configured ? getFirestore(app) : null;

/* ---------------- small helpers ---------------- */
export const $ = (id) => document.getElementById(id);
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function slug(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
}
export const plural = (n, w, p) => n + ' ' + (n === 1 ? w : (p || w + 's'));
export const round2 = (n) => Math.round(n * 100) / 100;
export function uniqSorted(arr) {
  return [...new Set(arr.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
}
export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  const d = new Date(v); return isNaN(d) ? null : d;
}
export function fmtDate(v, withTime) {
  const d = toDate(v); if (!d) return '–';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) +
    (withTime ? ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
}
export function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
}
export function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m === 0) return s + ' sec';
  return m + ' min' + (s ? ' ' + s + ' sec' : '');
}
export function fmtSize(b) {
  if (!b && b !== 0) return '';
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
  return (b / 1048576).toFixed(1) + ' MB';
}
export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 200); }; }
export function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
}

/* Turn a Login ID into the e-mail Firebase stores (e-mails pass through) */
export function normLoginId(id) { return String(id || '').trim().toLowerCase().replace(/\s+/g, ''); }
export function loginToEmail(id) {
  id = normLoginId(id);
  return id.includes('@') ? id : id + '@' + (CFG.studentEmailDomain || 'students.kpsi.example.com');
}
export function emailToLogin(email) {
  const dom = '@' + (CFG.studentEmailDomain || 'students.kpsi.example.com');
  return email && email.endsWith(dom) ? email.slice(0, -dom.length) : (email || '');
}

/* Friendly text for Firebase errors */
export function friendlyError(e) {
  const code = (e && e.code) || '';
  const map = {
    'auth/invalid-credential': 'The Login ID / e-mail or password is not correct.',
    'auth/wrong-password': 'The password is not correct.',
    'auth/user-not-found': 'No account was found with this Login ID / e-mail.',
    'auth/invalid-email': 'Please enter a valid Login ID or e-mail address.',
    'auth/user-disabled': 'This account has been disabled. Please contact your teacher.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection. Please check your network and try again.',
    'auth/email-already-in-use': 'An account with this Login ID / e-mail already exists.',
    'auth/weak-password': 'The password must be at least 6 characters long.',
    'auth/operation-not-allowed': 'E-mail/password sign-in is not switched on in Firebase (Authentication → Sign-in method).',
    'auth/unauthorized-domain': 'This website address is not allowed in Firebase yet. Add it under Authentication → Settings → Authorized domains.',
    'auth/requires-recent-login': 'For your security, please sign out, sign in again and retry.',
    'auth/missing-password': 'Please enter the password.',
    'permission-denied': 'Permission denied. Your account may not have access to this, or the Firebase security rules are not published yet.',
    'unavailable': 'The server could not be reached. Please check your internet connection.',
    'storage/unauthorized': 'Upload not allowed. Check that Storage rules are published and your account is an admin.',
    'storage/unknown': 'Firebase Storage is not set up for this project (it needs the Blaze plan). You can add the file as a link instead.',
    'storage/no-default-bucket': 'Firebase Storage is not set up for this project. You can add the file as a link instead.',
    'storage/quota-exceeded': 'Storage quota exceeded.'
  };
  if (map[code]) return map[code];
  if (/api-key-not-valid|invalid-api-key/.test(code)) return 'The Firebase API key in config.js is not valid.';
  return (e && e.message) ? e.message.replace(/^Firebase:\s*/, '') : 'Something went wrong. Please try again.';
}

/* ---------------- toast messages ---------------- */
export function toast(text, kind) {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + (kind || 'ok');
  t.textContent = text;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, kind === 'err' ? 7000 : 4000);
}
export function msg(el, text, kind) {
  if (typeof el === 'string') el = $(el);
  if (!el) return;
  el.hidden = !text; el.textContent = text || ''; el.className = 'alert ' + (kind || 'info');
}

/* ---------------- session (who is signed in) ---------------- */
let sessionP = null;
export function session() {
  if (!configured) return Promise.resolve({ user: null, profile: null, isAdmin: false });
  if (!sessionP) {
    sessionP = new Promise((resolve) => {
      const stop = onAuthStateChanged(auth, async (user) => { stop(); resolve(await buildSession(user)); });
    });
  }
  return sessionP;
}
async function buildSession(user) {
  if (!user) return { user: null, profile: null, isAdmin: false };
  let profile = null, profileError = null;
  try {
    const s = await getDoc(doc(db, 'users', user.uid));
    if (s.exists()) profile = Object.assign({ id: s.id }, s.data());
  } catch (e) { profileError = e; console.warn('Profile could not be read', e); }
  if (profile && profile.active === false) {
    await signOut(auth);
    try { sessionStorage.setItem('kpsi:flash', 'Your account has been disabled. Please contact your teacher.'); } catch (e) { }
    return { user: null, profile: null, isAdmin: false };
  }
  if (!profile) profile = { id: user.uid, role: 'student', name: emailToLogin(user.email), missing: true, profileError };
  return { user, profile, isAdmin: profile.role === 'admin' };
}
export async function logout() {
  if (auth) await signOut(auth);
  location.href = 'index.html';
}
/* Send visitors who are not signed in to the login page */
export async function requireLogin(loginPage) {
  const s = await session();
  if (!configured) return s;
  if (!s.user) {
    const here = location.pathname.split('/').pop() || 'index.html';
    location.replace((loginPage || 'login.html') + '?next=' + encodeURIComponent(here + location.search));
    return new Promise(() => { });
  }
  if (loginPage !== 'admin-login.html') await detailsGate(s);
  return s;
}
/* Students must fill in their details (name, class, section, roll) on the welcome screen
   before anything else opens. A signed-in account with no record yet gets one first. */
let gateP = null;
export function detailsGate(s) {
  if (!gateP) gateP = (async () => {
    if (!configured || !s.user || s.isAdmin || !s.profile) return;
    if (s.profile.missing && !s.profile.profileError) {
      try { s.profile = await createPendingProfile(s.user); s.isAdmin = false; }
      catch (e) { if (!/signup\.html$/.test(location.pathname)) { location.replace('signup.html'); return new Promise(() => { }); } return; }
    }
    if (s.profile.detailsPending && !/welcome\.html$/.test(location.pathname)) {
      location.replace('welcome.html');
      return new Promise(() => { });
    }
  })();
  return gateP;
}
/* A student record saved right after a Google sign-up. Class, section and roll are
   filled in later on the dashboard (until then no class tests can be opened). */
export async function createPendingProfile(user) {
  const email = String(user.email || '').toLowerCase();
  const name = String(user.displayName || emailToLogin(email) || 'Student').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Student';
  const data = { role: 'student', active: true, name, email, loginId: email, 'class': '', section: '', roll: '',
    google: (user.providerData || []).some((p) => p.providerId === 'google.com'), selfRegistered: true, detailsPending: true,
    createdAt: serverTimestamp(), lastLogin: serverTimestamp() };
  await setDoc(doc(db, 'users', user.uid), data);
  return Object.assign({ id: user.uid }, data, { createdAt: new Date(), lastLogin: new Date() });
}

/* ---------------- site settings (Admin → Settings) ---------------- */
let settingsP = null;
export function loadSettings() {
  const defaults = { allowSignup: false, classes: CFG.classes || ['IX', 'X', 'XI', 'XII'], subjects: CFG.subjects || [], welcome: '' };
  if (!configured) return Promise.resolve(defaults);
  if (!settingsP) {
    settingsP = getDoc(doc(db, 'settings', 'site')).then((s) => {
      const d = s.exists() ? s.data() : {};
      return Object.assign({}, defaults, d, {
        classes: Array.isArray(d.classes) && d.classes.length ? d.classes : defaults.classes,
        subjects: Array.isArray(d.subjects) && d.subjects.length ? d.subjects : defaults.subjects
      });
    }).catch(() => defaults);
  }
  return settingsP;
}
export function sortClasses(list, order) {
  return list.slice().sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia > -1 || ib > -1) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    return String(a).localeCompare(String(b), undefined, { numeric: true });
  });
}

/* ---------------- icons (stroke icons, 24×24) ---------------- */
const P = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
  book: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6.5A2.5 2.5 0 0 0 4 21.5v-2z"/><path d="M8 7h8"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.8 2.7 2.5 3 5.2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3.9L4 9M4 4v5h5M4 13a8 8 0 0 0 14.9 3.9L20 15M20 20v-5h-5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>'
};
export function icon(name, cls) {
  return '<svg class="' + (cls || 'i') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[name] || '') + '</svg>';
}

/* ---------------- header and footer ---------------- */
/* the school's own crest (assets/logo.png) */
export const LOGO = '<img class="logo" src="assets/logo.png" width="98" height="106" alt="" decoding="async">';

export async function renderChrome(active) {
  const header = $('site-header'), footer = $('site-footer');
  if (header) {
    header.className = 'site-header';
    header.innerHTML =
      '<div class="container hdr">' +
        '<a class="brand" href="index.html">' + LOGO +
          '<span class="brand-text"><span class="brand-name">' + esc(SCHOOL.name) + '</span><span class="brand-sub">' + esc(SCHOOL.portalName) + '</span></span></a>' +
        '<button type="button" class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="main-nav"><span class="sr-only">Menu</span><span class="bars" aria-hidden="true"></span></button>' +
        '<nav class="main-nav" id="main-nav" aria-label="Main">' +
          '<a href="index.html" data-k="home">Home</a>' +
          '<a href="index.html#tests" data-k="tests">Tests</a>' +
          '<a href="materials.html" data-k="materials">Study Material</a>' +
          '<span id="nav-auth" class="nav-auth"></span>' +
        '</nav>' +
      '</div>';
    const cur = header.querySelector('[data-k="' + active + '"]');
    if (cur) cur.setAttribute('aria-current', 'page');
    $('nav-toggle').addEventListener('click', function () {
      const open = header.classList.toggle('nav-open');
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (!configured) {
      const b = document.createElement('div');
      b.className = 'setup-banner';
      b.innerHTML = '<strong>Setup needed:</strong> Firebase is not connected yet. Paste your Firebase config into <code>config.js</code> – see <code>FIREBASE-SETUP.md</code> for the step-by-step guide.';
      header.after(b);
    }
  }
  if (footer) {
    const c = [SCHOOL.address && '<li>' + esc(SCHOOL.address) + '</li>', SCHOOL.phone && '<li>Phone: <a href="tel:' + esc(SCHOOL.phone.replace(/\s/g, '')) + '">' + esc(SCHOOL.phone) + '</a></li>',
      SCHOOL.email && '<li>E-mail: <a href="mailto:' + esc(SCHOOL.email) + '">' + esc(SCHOOL.email) + '</a></li>',
      SCHOOL.website && '<li><a href="' + esc(SCHOOL.website) + '" rel="noopener">School website</a></li>'].filter(Boolean).join('');
    footer.className = 'site-footer';
    footer.innerHTML =
      '<div class="container ftr">' +
        '<div class="ftr-brand"><a class="brand" href="index.html">' + LOGO + '<span class="brand-text"><span class="brand-name">' + esc(SCHOOL.name) + '</span><span class="brand-sub">' + esc(SCHOOL.portalName) + '</span></span></a>' +
          '<p>' + esc(SCHOOL.tagline || '') + ' Timed online assessments, instant results and study material for every class.</p></div>' +
        '<div><h2>Portal</h2><ul><li><a href="index.html#tests">All tests</a></li><li><a href="materials.html">Study material</a></li><li><a href="index.html#notices">Notice board</a></li></ul></div>' +
        '<div><h2>Students</h2><ul><li><a href="login.html">Student login</a></li><li class="ftr-signup" hidden><a href="signup.html">Create student account</a></li><li><a href="dashboard.html">My dashboard</a></li><li><a href="dashboard.html#results">My results</a></li></ul></div>' +
        (c ? '<div><h2>Contact</h2><ul>' + c + '</ul></div>' : '<div><h2>Staff</h2><ul><li><a href="admin-login.html">Admin login</a></li><li><a href="admin.html">Admin panel</a></li></ul></div>') +
      '</div>' +
      '<div class="ftr-bottom"><div class="container"><span>© ' + new Date().getFullYear() + ' <span class="school-name">' + esc(SCHOOL.name) + '</span>. All rights reserved.</span>' +
        (c ? '<a href="admin-login.html">Admin login</a>' : '') + '</div></div>';
  }
  const s = await session();
  const page = location.pathname.split('/').pop() || 'index.html';
  if (!['admin-login.html', 'signup.html', 'login.html'].includes(page)) await detailsGate(s);
  const slot = $('nav-auth');
  if (slot) {
    if (s.user) {
      const name = s.profile.name || emailToLogin(s.user.email);
      slot.innerHTML =
        (s.isAdmin ? '<a href="admin.html" data-k="admin">Admin</a>' : '<a href="dashboard.html" data-k="dashboard">Dashboard</a>') +
        '<div class="user-menu"><button type="button" class="user-btn" id="user-btn" aria-expanded="false" aria-haspopup="true">' +
          '<span class="avatar" aria-hidden="true">' + esc(initials(name)) + '</span><span class="user-name">' + esc(name.split(' ')[0]) + '</span></button>' +
          '<div class="user-pop" id="user-pop" hidden><div class="up-head"><strong>' + esc(name) + '</strong><span>' + esc(s.isAdmin ? 'Administrator' : (s.profile['class'] ? 'Class ' + s.profile['class'] + (s.profile.section ? '-' + s.profile.section : '') : 'Student')) + '</span></div>' +
          (s.isAdmin ? '<a href="admin.html">Admin panel</a>' : '') + '<a href="dashboard.html">My dashboard</a><a href="dashboard.html#account">Change password</a>' +
          '<button type="button" id="btn-logout">Sign out</button></div></div>' +
        '<button type="button" class="nav-logout" id="btn-logout-nav">' + icon('logout') + 'Sign out</button>';
      const ab = slot.querySelector('[data-k="' + active + '"]'); if (ab) ab.setAttribute('aria-current', 'page');
      const btn = $('user-btn'), pop = $('user-pop');
      btn.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', pop.hidden ? 'false' : 'true'); });
      document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target)) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
      $('btn-logout').addEventListener('click', logout);
      $('btn-logout-nav').addEventListener('click', logout);
    } else {
      slot.innerHTML =
        '<a class="nav-admin" href="admin-login.html" data-k="admin-login">' + icon('shield') + 'Admin login</a>' +
        '<a class="nav-signup" href="signup.html" data-k="signup" hidden>Create account</a>' +
        '<a class="btn btn-accent btn-sm nav-cta" href="login.html" data-k="login">Student login</a>';
      const cur2 = slot.querySelector('[data-k="' + active + '"]'); if (cur2) cur2.setAttribute('aria-current', 'page');
      /* "Create account" only when the admin allows students to sign up */
      loadSettings().then((st) => { if (st.allowSignup) document.querySelectorAll('.nav-signup, .ftr-signup').forEach((a) => { a.hidden = false; }); }).catch(() => { });
    }
  }
  try {
    const f = sessionStorage.getItem('kpsi:flash');
    if (f) { sessionStorage.removeItem('kpsi:flash'); toast(f, 'err'); }
  } catch (e) { }
  return s;
}

/* ---------------- lists with a short cache ----------------
   Test and material lists are kept in this browser tab for a few minutes, so moving
   between pages does not download them again (each document read counts towards
   the Firebase quota). Pressing Refresh always fetches fresh data. */
const RELOADED = (() => { try { return performance.getEntriesByType('navigation')[0].type === 'reload'; } catch (e) { return false; } })();
function plainDoc(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) out[k] = v && typeof v.toMillis === 'function' ? v.toMillis() : v;
  return out;
}
export async function cachedList(key, makeQuery, minutes = 3) {
  const k = 'kpsi:list:' + key;
  if (!RELOADED) {
    try { const c = JSON.parse(sessionStorage.getItem(k) || 'null'); if (c && Date.now() - c.t < minutes * 60000) return c.rows; } catch (e) { }
  }
  const snap = await getDocs(makeQuery());
  const rows = snap.docs.map((d) => plainDoc({ id: d.id, ...d.data() }));
  try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), rows })); } catch (e) { }
  return rows;
}

/* ---------------- quiz files ---------------- */
/* Quiz HTML is stored in Firestore in parts (each Firestore document can hold
   up to 1 MB). 300 000 characters is under 1 MB even for Hindi text. */
const PART = 300000;
export function splitParts(text) {
  const parts = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(text.length, i + PART);
    const c = text.charCodeAt(end - 1);
    if (end < text.length && c >= 0xD800 && c <= 0xDBFF) end--;   // keep emoji pairs together
    parts.push(text.slice(i, end)); i = end;
  }
  return parts.length ? parts : [''];
}
/* Adds the quiz text to a write batch. oldParts = number of parts saved before. */
export function batchQuizContent(batch, quizId, text, oldParts) {
  const parts = splitParts(text);
  parts.forEach((p, n) => batch.set(doc(db, 'quizzes', quizId, 'content', String(n)), { html: p, n }));
  for (let n = parts.length; n < (oldParts || 0); n++) batch.delete(doc(db, 'quizzes', quizId, 'content', String(n)));
  return parts.length;
}
export async function loadQuizContent(quizId) {
  const snap = await getDocs(collection(db, 'quizzes', quizId, 'content'));
  return snap.docs.map((d) => d.data()).sort((a, b) => a.n - b.n).map((d) => d.html).join('');
}
export { writeBatch, serverTimestamp };

/* ---------------- study material files ----------------
   Files are kept inside Firestore (works on the free Spark plan – no Firebase
   Storage needed): resources/{id}/chunks/{n} each hold up to 900 KB.        */
export const MAX_FILE_MB = 15;
const CHUNK = 900 * 1024;
export async function saveFileChunks(resId, file, onProgress) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const total = Math.max(1, Math.ceil(buf.length / CHUNK));
  for (let start = 0; start < total; start += 8) {            // 8 chunks (≈7 MB) per request
    const batch = writeBatch(db);
    for (let n = start; n < Math.min(total, start + 8); n++) {
      batch.set(doc(db, 'resources', resId, 'chunks', String(n)), { n, data: Bytes.fromUint8Array(buf.subarray(n * CHUNK, (n + 1) * CHUNK)) });
    }
    await batch.commit();
    if (onProgress) onProgress(Math.min(total, start + 8) / total);
  }
  return total;
}
export async function deleteFileChunks(resId) {
  const snap = await getDocs(collection(db, 'resources', resId, 'chunks'));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}
const blobCache = new Map();
export async function loadFileBlob(r) {
  if (blobCache.has(r.id)) return blobCache.get(r.id);
  const snap = await getDocs(collection(db, 'resources', r.id, 'chunks'));
  if (!snap.size) throw new Error('This file could not be found. Please ask your teacher to upload it again.');
  const parts = snap.docs.map((d) => d.data()).sort((a, b) => a.n - b.n).map((d) => d.data.toUint8Array());
  const blob = new Blob(parts, { type: safeType(r) });
  blobCache.set(r.id, blob);
  return blob;
}
/* only these types may open in the browser; anything else (e.g. SVG or HTML, which could run
   script with the visitor's login) is handed over as a plain download */
const VIEWABLE = /^(application\/pdf|image\/(png|jpeg|gif|webp)|text\/plain)$/;
function safeType(r) {
  const t = String(r.contentType || guessType(r.fileName)).toLowerCase().split(";")[0].trim();
  return VIEWABLE.test(t) ? t : "application/octet-stream";
}
function guessType(name) {
  const e = String(name || '').split('.').pop().toLowerCase();
  return { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', txt: 'text/plain', csv: 'text/csv' }[e] || 'application/octet-stream';
}
/* material type for icons/filters */
export function materialExt(r) {
  if (r.kind === 'link') return 'link';
  const e = String(r.fileName || '').split('.').pop().toLowerCase();
  if (e === 'pdf') return 'pdf'; if (['xls', 'xlsx', 'ods', 'csv'].includes(e)) return 'xls';
  if (['doc', 'docx', 'odt', 'txt', 'rtf'].includes(e)) return 'doc'; if (['ppt', 'pptx', 'odp'].includes(e)) return 'ppt';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(e)) return 'img'; return 'zip';
}
/* View (new tab) or download a material, whichever way it was stored */
export async function openMaterial(r, download) {
  if (!r.stored) {                                             // a link or a Firebase Storage URL
    if (!/^https:\/\//i.test(String(r.url || ""))) throw new Error("This link is not a valid web address. Please ask your teacher to check it.");
    if (download && r.kind !== 'link') { const a = document.createElement('a'); a.href = r.url; a.download = r.fileName || ''; a.target = '_blank'; a.rel = 'noopener'; a.click(); }
    else window.open(r.url, '_blank', 'noopener');
    return;
  }
  const canView = safeType(r) !== "application/octet-stream";
  const win = !download && canView ? window.open('', '_blank') : null;   // open now so the browser does not block it
  if (win) win.document.write('<title>Opening…</title><p style="font:16px system-ui;padding:24px">Opening ' + esc(r.title || 'file') + '…</p>');
  try {
    const url = URL.createObjectURL(await loadFileBlob(r));
    if (win) { win.location.href = url; }
    else { const a = document.createElement('a'); a.href = url; a.download = r.fileName || 'file'; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  } catch (e) {
    if (win) win.close();
    throw e;
  }
}

/* Remove the add-on scripts that the old GitHub version inserted */
export function stripOldHooks(html) {
  return String(html).replace(/<script[^>]*data-mcq-hook[^>]*>\s*<\/script>\s*/gi, '');
}

/* Look at an uploaded quiz file and guess its details */
export function inspectQuizFile(text) {
  if (/<script[^>]+id=["']quiz-data["']/i.test(text)) {
    const q = parseQuiz(text);
    return { format: 'template', title: q.title, duration: q.durationMinutes, questions: q.questions.length, marks: q.totalMarks, reportable: true, negative: q.negativeMarks };
  }
  if (!/<(html|body|head|div|script)[\s>]/i.test(text)) throw new Error('This does not look like a web page (.html) file.');
  const d = new DOMParser().parseFromString(text, 'text/html');
  const title = ((d.querySelector('title') || {}).textContent || '').trim();
  d.querySelectorAll('script,style,noscript,template').forEach((n) => n.remove());
  const body = (d.body ? d.body.textContent : '').replace(/\s+/g, ' ');
  const pick = (re) => { const m = body.match(re) || title.match(re); return m ? Number(m[1]) : null; };
  return {
    format: 'html', title: title.slice(0, 140),
    questions: pick(/(\d{1,3})\s*(?:questions|ques\b|qs\b|mcqs?\b)/i),
    duration: pick(/(\d{1,3})\s*(?:min\b|mins\b|minutes)/i),
    marks: pick(/(\d{1,4})\s*marks\b/i),
    reportable: /id=["']res-score-big["']/i.test(text) || /reportResult\s*\(/.test(text)
  };
}

/* Prepares a teacher's own quiz page for the test player.
   The page is shown exactly as it was made, inside a secure frame.
   A tiny add-on is placed at the very top of <head>:
   - gives the page working localStorage/sessionStorage inside the frame
   - reads the score from the page's result screen and sends it to the portal
   - lets any page report a score itself with window.reportResult({...}) */
export function prepareQuizHtml(html) {
  const addon = '(' + function () {
    function mem() {
      var d = {};
      return {
        getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
        setItem: function (k, v) { d[String(k)] = String(v); }, removeItem: function (k) { delete d[String(k)]; },
        clear: function () { d = {}; }, key: function (i) { return Object.keys(d)[i] || null; },
        get length() { return Object.keys(d).length; }
      };
    }
    ['localStorage', 'sessionStorage'].forEach(function (n) {
      try { var s = window[n]; s.setItem('__k', '1'); s.removeItem('__k'); }
      catch (e) { try { Object.defineProperty(window, n, { value: mem(), configurable: true }); } catch (e2) { } }
    });
    try { void document.cookie; } catch (e) { try { Object.defineProperty(document, 'cookie', { get: function () { return ''; }, set: function () { }, configurable: true }); } catch (e2) { } }

    function send(r) { try { parent.postMessage({ kpsi: 'result', data: r }, '*'); } catch (e) { } }
    window.reportResult = function (r) { if (r) send(r); };
    function txt(id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function num(s) { var m = String(s).match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; }
    function watch() {
      var rs = document.getElementById('results-screen');
      if (!rs || !document.getElementById('res-score-big')) return;
      var done = false;
      function check() {
        var cs = getComputedStyle(rs);
        var visible = !rs.classList.contains('hidden') && rs.style.display !== 'none' && cs.display !== 'none';
        if (!visible) { done = false; return; }
        if (done) return;
        var m = txt('res-score-big').match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
        if (!m) return;
        done = true;
        send({
          score: Number(m[1]), total: Number(m[2]), percent: num(txt('res-pct-big')),
          correct: num(txt('stat-correct')), wrong: num(txt('stat-incorrect')), unattempted: num(txt('stat-unattempted')),
          timeTaken: txt('stat-time'), grade: txt('res-grade-badge').replace(/^[^•]*•\s*/, '')
        });
      }
      new MutationObserver(function () { setTimeout(check, 80); }).observe(rs, { attributes: true, attributeFilter: ['class', 'style'] });
      setTimeout(check, 80);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();

    /* ---- proctoring support: the timer can never be paused or changed ---- */
    function post(m) { try { parent.postMessage(m, '*'); } catch (e) { } }
    var endsAt = 0, locked = false, autoYes = false;
    function note(t) {
      try {
        var n = document.getElementById('kpsi-note');
        if (!n) {
          n = document.createElement('div'); n.id = 'kpsi-note'; n.setAttribute('role', 'status');
          n.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483647;background:#0b1f44;color:#fff;padding:10px 18px;border-radius:10px;font:600 14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:90vw;text-align:center';
          document.body.appendChild(n);
        }
        n.textContent = t; n.style.display = 'block';
        clearTimeout(n._t); n._t = setTimeout(function () { n.style.display = 'none'; }, 3500);
      } catch (e) { }
    }
    /* native alert/confirm boxes take focus away: tell the portal so it is not counted as leaving */
    ['alert', 'confirm', 'prompt'].forEach(function (n) {
      var f = window[n]; if (typeof f !== 'function') return;
      window[n] = function () {
        if (autoYes) return n === 'prompt' ? '' : true;
        post({ kpsi: 'modal', open: true });
        try { return f.apply(window, arguments); } finally { post({ kpsi: 'modal', open: false }); }
      };
    });
    window.addEventListener('blur', function () { post({ kpsi: 'blur' }); });
    var NO_PAUSE = ['toggleTimerPause', 'pauseTimer', 'togglePause', 'pauseQuiz', 'pauseExam', 'pauseTest', 'pauseResume', 'setTimerDuration', 'setDuration', 'resetExamAttempt'];
    var NO_RETAKE = ['retakeShuffled', 'retakeQuiz', 'retakeTest', 'retakeExam', 'retake', 'restartQuiz', 'restartTest', 'restartExam', 'restart', 'tryAgain', 'resetQuiz', 'initExamState'];
    function block(list, msg) {
      list.forEach(function (n) {
        try {
          if (typeof window[n] !== 'function' || window[n].kpsi) return;
          var f = function () { note(msg); }; f.kpsi = 1; window[n] = f;
        } catch (e) { }
      });
    }
    function guard() {
      block(NO_PAUSE, 'The timer cannot be paused or changed during the test.');
      try { if (typeof timerPaused !== 'undefined' && timerPaused) timerPaused = false; } catch (e) { } // eslint-disable-line no-undef
      if (locked) block(NO_RETAKE, 'To attempt this test again, exit and start it again from the portal.');
      if (endsAt) {
        try {
          /* keep the test's own clock in step with the portal clock */
          if (typeof secondsRemaining === 'number' && !(typeof submitted !== 'undefined' && submitted)) { // eslint-disable-line no-undef
            var left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
            if (Math.abs(secondsRemaining - left) > 1) { secondsRemaining = left; if (typeof updateTimerDisplay === 'function') updateTimerDisplay(); } // eslint-disable-line no-undef
          }
        } catch (e) { }
      }
    }
    var css = 'display:none!important';
    function addCss() {
      var s = document.createElement('style');
      s.textContent = '#btn-pause-timer,.dur-btn,[onclick*="ause"],[onclick*="setTimerDuration"],[onclick*="setDuration"],[onclick*="resetExamAttempt"],' +
        'button[aria-label*="pause" i],button[title*="pause" i]{' + css + '}' +
        'html.kpsi-locked [onclick*="retake" i],html.kpsi-locked [onclick*="restart" i],html.kpsi-locked [onclick*="tryAgain"]{' + css + '}';
      (document.head || document.documentElement).appendChild(s);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { addCss(); guard(); }); else { addCss(); guard(); }
    window.addEventListener('load', guard);
    setInterval(guard, 500);

    function visible(el) { return !!(el && el.offsetParent !== null && !el.disabled); }
    function clickBy(re) {
      var bs = document.querySelectorAll('button,[role=button],input[type=submit],input[type=button],a');
      for (var i = bs.length - 1; i >= 0; i--) {
        var b = bs[i], t = (b.textContent || b.value || '').trim();
        if (visible(b) && re.test(t)) { try { b.click(); return true; } catch (e) { } }
      }
      return false;
    }
    /* the portal asks the test to submit itself (warnings used up, or time over) */
    function forceSubmit() {
      autoYes = true;
      var names = ['kpsiSubmit', 'finalizeExam', 'submitQuiz', 'submitTest', 'submitExam', 'finishQuiz', 'finishTest', 'finishExam', 'endQuiz', 'endTest', 'endExam', 'showResults', 'showResult'];
      for (var i = 0; i < names.length; i++) {
        if (typeof window[names[i]] === 'function') { try { window[names[i]](true); return; } catch (e) { } }
      }
      if (clickBy(/^(submit|finish|end)\b/i)) setTimeout(function () { clickBy(/(confirm|yes|submit)/i); }, 400);
    }
    window.addEventListener('message', function (e) {
      if (e.source !== parent || !e.data || typeof e.data.kpsi !== 'string') return;
      if (e.data.kpsi === 'clock') { endsAt = Number(e.data.endsAt) || 0; guard(); }
      if (e.data.kpsi === 'forceSubmit') forceSubmit();
      if (e.data.kpsi === 'lock') { locked = true; endsAt = 0; document.documentElement.classList.add('kpsi-locked'); guard(); }
    });
  } + ')();';
  const tag = '<scr' + 'ipt data-kpsi-addon>' + addon + '</scr' + 'ipt>';
  html = stripOldHooks(html);
  const m = html.match(/<head[^>]*>/i);
  if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
  const h = html.match(/<html[^>]*>/i);
  if (h) return html.slice(0, h.index + h[0].length) + '<head>' + tag + '</head>' + html.slice(h.index + h[0].length);
  return tag + html;
}

/* ---------------- built-in quiz template (quiz-data JSON) ---------------- */
const ALLOWED = ['B', 'I', 'U', 'EM', 'STRONG', 'SUB', 'SUP', 'BR', 'CODE', 'PRE', 'P', 'UL', 'OL', 'LI', 'SPAN'];
const DROP = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META'];
export function sanitize(html) {
  const d = new DOMParser().parseFromString('<body>' + String(html == null ? '' : html) + '</body>', 'text/html');
  const out = document.createElement('div');
  (function walk(src, dst) {
    src.childNodes.forEach((n) => {
      if (n.nodeType === 3) dst.appendChild(document.createTextNode(n.nodeValue));
      else if (n.nodeType === 1) {
        if (ALLOWED.includes(n.tagName)) { const el = document.createElement(n.tagName.toLowerCase()); walk(n, el); dst.appendChild(el); }
        else if (!DROP.includes(n.tagName)) walk(n, dst);
      }
    });
  })(d.body, out);
  return out.innerHTML;
}
export function toText(html) {
  const d = document.createElement('div'); d.innerHTML = sanitize(html);
  return d.textContent.replace(/\s+/g, ' ').trim();
}
export function parseQuiz(htmlText) {
  const d = new DOMParser().parseFromString(htmlText, 'text/html');
  const node = d.getElementById('quiz-data');
  if (!node) throw new Error('This file has no quiz-data block.');
  let data;
  try { data = JSON.parse(node.textContent); }
  catch (e) { throw new Error('The quiz data is not valid JSON (' + e.message + '). Check commas and quotation marks.'); }
  if (!data || !Array.isArray(data.questions) || !data.questions.length) throw new Error('The quiz has no questions.');
  const letters = 'ABCDEF';
  const defMarks = Number(data.marksPerQuestion) > 0 ? Number(data.marksPerQuestion) : 1;
  let total = 0;
  const questions = data.questions.map((q, i) => {
    const n = i + 1;
    if (!q || typeof q.q !== 'string' || !q.q.trim()) throw new Error('Question ' + n + ' has no question text ("q").');
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) throw new Error('Question ' + n + ' must have 2 to 6 options.');
    if (typeof q.answer !== 'string' || !/^[A-Fa-f]$/.test(q.answer.trim())) throw new Error('Question ' + n + ': "answer" must be a letter such as "A", "B", "C" or "D".');
    const idx = letters.indexOf(q.answer.trim().toUpperCase());
    if (idx >= q.options.length) throw new Error('Question ' + n + ': the answer letter does not match any option.');
    const marks = Number(q.marks) > 0 ? Number(q.marks) : defMarks;
    total += marks;
    return { q: q.q, options: q.options.map(String), answer: idx, explanation: q.explanation ? String(q.explanation) : '', marks };
  });
  return {
    title: String(data.title || 'Untitled Quiz'),
    durationMinutes: Number(data.durationMinutes) > 0 ? Number(data.durationMinutes) : questions.length,
    negativeMarks: Math.max(0, Number(data.negativeMarks) || 0),
    instructions: Array.isArray(data.instructions) ? data.instructions.map(String) : [],
    questions, totalMarks: round2(total)
  };
}

/* ---------------- CSV / Excel export ---------------- */
export function downloadCsv(filename, rows) {
  const csv = rows.map((r) => r.map((v) => {
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    v = v == null ? '' : String(v);
    // stop Excel treating text as a formula (anything starting with = + - @ tab or CR that is not a plain number)
    if (/^[=+\-@\t\r]/.test(v) && !/^[+-]?\d+(\.\d+)?$/.test(v)) v = "'" + v;
    return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* SheetJS is loaded only when an Excel file is read */
export function loadSheetJs() {
  return new Promise((resolve, reject) => {
    if (window.XLSX) return resolve(window.XLSX);
    const s = document.createElement('script');
    s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
    s.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(new Error('Excel reader missing')));
    s.onerror = () => reject(new Error('Could not load the Excel reader. Check your internet connection or save the sheet as CSV.'));
    document.head.appendChild(s);
  });
}
