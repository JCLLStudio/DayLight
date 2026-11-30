import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, getDoc, onSnapshot, setDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { firebaseConfig } from '../firebase-config.js';

const cloudStyle = document.createElement('link');
cloudStyle.rel = 'stylesheet'; cloudStyle.href = new URL('../css/cloud-sync.css', import.meta.url).href;
document.head.appendChild(cloudStyle);

const app = initializeApp(firebaseConfig);
let db;
try {
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
} catch {
  db = getFirestore(app);
}
const auth = getAuth(app);
const status = { user: null, state: 'offline', error: '', unsub: [], timers: {}, applyingRemote: false, firstLogin: false };
const groups = ['app', 'bible'];
const belongs = (key, group) => !key.startsWith('daylight.firebase.') && (group === 'bible' ? key.startsWith('daylight.bible') : key.startsWith('daylight.') && !key.startsWith('daylight.bible'));
const dataFor = group => Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k && belongs(k, group)).map(k => [k, localStorage.getItem(k)]));
const refFor = (uid, group) => doc(db, 'users', uid, 'appData', group);

function notify() {
  window.dispatchEvent(new CustomEvent('daylight:sync-state', { detail: { ...status } }));
  updateControls();
}
function reportError(error) {
  status.error = error?.code || error?.message || 'Sync error';
  status.state = 'error';
  notify();
}
function saveGroup(group) {
  if (!status.user || status.applyingRemote) return;
  clearTimeout(status.timers[group]);
  status.timers[group] = setTimeout(async () => {
    try {
      status.state = navigator.onLine ? 'syncing' : 'offline'; notify();
      await setDoc(refFor(status.user.uid, group), { items: dataFor(group), updatedAt: serverTimestamp() });
      status.state = navigator.onLine ? 'synced' : 'offline'; status.error = ''; notify();
    } catch (error) { reportError(error); }
  }, 450);
}
function interceptLocalStorage() {
  const originalSet = Storage.prototype.setItem;
  const originalRemove = Storage.prototype.removeItem;
  const originalClear = Storage.prototype.clear;
  Storage.prototype.setItem = function(key, value) {
    originalSet.call(this, key, value);
    if (this === localStorage && String(key).startsWith('daylight.') && !String(key).startsWith('daylight.firebase.') && !status.applyingRemote) saveGroup(String(key).startsWith('daylight.bible') ? 'bible' : 'app');
  };
  Storage.prototype.removeItem = function(key) {
    originalRemove.call(this, key);
    if (this === localStorage && String(key).startsWith('daylight.') && !String(key).startsWith('daylight.firebase.') && !status.applyingRemote) saveGroup(String(key).startsWith('daylight.bible') ? 'bible' : 'app');
  };
  Storage.prototype.clear = function() {
    originalClear.call(this);
    if (this === localStorage && !status.applyingRemote) groups.forEach(saveGroup);
  };
}
interceptLocalStorage();

async function applyRemote(group, remoteItems) {
  let changed = false;
  status.applyingRemote = true;
  try {
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(k => k && belongs(k, group));
    for (const key of keys) if (!(key in remoteItems)) { localStorage.removeItem(key); changed = true; }
    for (const [key, value] of Object.entries(remoteItems)) if (belongs(key, group) && typeof value === 'string' && localStorage.getItem(key) !== value) { localStorage.setItem(key, value); changed = true; }
  } finally { status.applyingRemote = false; }
  return changed;
}
async function connectUser(user) {
  status.unsub.forEach(unsub => unsub()); status.unsub = []; status.user = user; status.error = '';
  if (!user) { status.state = 'signed-out'; status.firstLogin = false; notify(); return; }
  status.state = 'syncing'; notify();
  try {
    const previousUid = localStorage.getItem('daylight.firebase.activeUid');
    const snapshots = await Promise.all(groups.map(group => getDoc(refFor(user.uid, group))));
    const anyRemote = snapshots.some(snapshot => snapshot.exists());
    status.firstLogin = !anyRemote && (!previousUid || previousUid === user.uid);
    for (let i = 0; i < groups.length; i++) {
      const group = groups[i], snapshot = snapshots[i];
      if (snapshot.exists()) await applyRemote(group, snapshot.data().items || {});
      else if (!anyRemote && (!previousUid || previousUid === user.uid)) await setDoc(refFor(user.uid, group), { items: dataFor(group), updatedAt: serverTimestamp() });
      else {
        const items = previousUid === user.uid ? dataFor(group) : {};
        if (previousUid !== user.uid) await applyRemote(group, items);
        await setDoc(refFor(user.uid, group), { items, updatedAt: serverTimestamp() });
      }
    }
    if (status.firstLogin) {
      status.firstLogin = false;
    }
    localStorage.setItem('daylight.firebase.activeUid', user.uid);
    status.unsub = groups.map(group => onSnapshot(refFor(user.uid, group), snapshot => {
      if (snapshot.exists()) applyRemote(group, snapshot.data().items || {}).then(changed => {
        if (changed && document.visibilityState === 'visible' && !document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')) setTimeout(() => location.reload(), 180);
      }).catch(reportError);
      status.state = 'synced'; status.error = ''; notify();
    }, reportError));
  } catch (error) { reportError(error); }
}
onAuthStateChanged(auth, connectUser);

function syncLabel() {
  if (status.state === 'synced') return 'Synced across devices';
  if (status.state === 'syncing') return 'Syncing…';
  if (status.state === 'offline') return 'Offline · saved on this device';
  if (status.state === 'error') return status.error.includes('permission-denied') ? 'Firestore rules need setup' : `Sync issue · ${status.error}`;
  return 'Not signed in · saved on this device';
}
function modal() {
  let el = document.getElementById('cloudSyncDialog');
  if (!el) {
    el = document.createElement('div'); el.id = 'cloudSyncDialog'; el.className = 'dialog-backdrop';
    el.innerHTML = `<section class="dialog-card cloud-dialog" role="dialog" aria-modal="true" aria-labelledby="cloudDialogTitle"><button class="cloud-close" type="button" aria-label="Close">×</button><h2 id="cloudDialogTitle">Sync DayLight across devices</h2><p class="muted">Sign in to securely sync your planner, journal, notebook, budget, and Bible study data.</p><p class="cloud-status" role="status"></p><div class="cloud-actions"><button class="btn" type="button" data-google>Continue with Google</button><form class="dialog-form" data-email><label>Email<input name="email" type="email" autocomplete="email" required></label><label>Password<input name="password" type="password" autocomplete="current-password" minlength="6" required></label><div class="dialog-actions"><button class="btn light" type="button" data-create>Create account</button><button class="btn" type="submit">Sign in</button></div></form><button class="btn light cloud-signout" type="button" data-signout>Sign out</button></div><p class="cloud-footnote">Your data remains available offline on this device. Once you sign in, DayLight syncs it to your private Firebase account.</p></section>`;
    document.body.appendChild(el);
    el.querySelector('.cloud-close').onclick = () => { el.hidden = true; };
    el.onclick = event => { if (event.target === el) el.hidden = true; };
    el.querySelector('[data-google]').onclick = async () => { try { await signInWithPopup(auth, new GoogleAuthProvider()); el.hidden = true; } catch (error) { status.error = error.code || error.message; notify(); } };
    const form = el.querySelector('[data-email]');
    form.onsubmit = async event => { event.preventDefault(); try { await signInWithEmailAndPassword(auth, form.elements.email.value.trim(), form.elements.password.value); el.hidden = true; } catch (error) { status.error = error.code || error.message; notify(); } };
    el.querySelector('[data-create]').onclick = async () => { try { await createUserWithEmailAndPassword(auth, form.elements.email.value.trim(), form.elements.password.value); el.hidden = true; } catch (error) { status.error = error.code || error.message; notify(); } };
    el.querySelector('[data-signout]').onclick = async () => { await signOut(auth); el.hidden = true; };
    el.addEventListener('keydown', event => { if (event.key === 'Escape') el.hidden = true; });
  }
  return el;
}
function openDialog() { const el = modal(); el.hidden = false; updateControls(); el.querySelector('[data-google]').focus(); }
function updateControls() {
  const label = syncLabel();
  document.querySelectorAll('[data-cloud-sync]').forEach(button => { button.textContent = status.user ? `☁ ${label}` : '☁ Connect & sync'; button.title = label; });
  const dialog = document.getElementById('cloudSyncDialog');
  if (dialog) {
    dialog.querySelector('.cloud-status').textContent = status.user ? `${label} · ${status.user.email || status.user.displayName || 'Signed in'}` : label;
    dialog.querySelector('[data-google]').hidden = !!status.user;
    dialog.querySelector('[data-email]').hidden = !!status.user;
    dialog.querySelector('[data-signout]').hidden = !status.user;
    if (status.error) dialog.querySelector('.cloud-status').textContent = `Could not sync: ${status.error}`;
  }
  document.querySelectorAll('[data-cloud-sync]').forEach(button => button.setAttribute('aria-label', label));
}
function mount() {
  const side = document.querySelector('.side');
  if (side && !side.querySelector('[data-cloud-sync]')) {
    const wrap = document.createElement('div'); wrap.className = 'cloud-connect-wrap';
    wrap.innerHTML = '<button class="cloud-connect" type="button" data-cloud-sync>☁ Connect &amp; sync</button><small class="cloud-caption">Private sync across your devices</small>';
    const footer = side.querySelector('.side-bottom');
    if (footer) footer.prepend(wrap);
    else {
      const navs = side.querySelectorAll('.nav');
      if (navs.length) navs[navs.length - 1].insertAdjacentElement('afterend', wrap);
      else side.appendChild(wrap);
    }
    wrap.querySelector('button').onclick = openDialog;
  }
  document.querySelectorAll('[data-cloud-sync]').forEach(button => { if (!button.dataset.bound) { button.dataset.bound = 'true'; button.onclick = openDialog; } });
  const cloudGroup = [...document.querySelectorAll('.settings .group')].find(group => group.querySelector('h2')?.textContent.includes('Calendar & cloud sync'));
  if (cloudGroup) {
    cloudGroup.querySelector('p')?.remove();
    const oldStatus = cloudGroup.querySelector('[role="status"]');
    if (oldStatus) oldStatus.textContent = 'Connect to sync DayLight across devices.';
    let button = cloudGroup.querySelector('[data-cloud-sync]');
    if (!button) { button = document.createElement('button'); button.className = 'btn'; button.type = 'button'; button.dataset.cloudSync = ''; button.textContent = '☁ Connect & sync'; cloudGroup.append(button); }
    button.onclick = openDialog;
  }
  updateControls();
}
document.addEventListener('DOMContentLoaded', mount);
mount();
window.DaylightSync = { getState: () => ({ ...status }), open: openDialog, syncLabel };
window.addEventListener('online', () => { if (status.user) { status.state = 'syncing'; notify(); } });
window.addEventListener('offline', () => { status.state = 'offline'; notify(); });
