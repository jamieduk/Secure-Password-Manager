'use strict';

const STORAGE_KEY='pm.v1';
const EXPORT_FORMAT='password-manager-export';
const EXPORT_VERSION=1;
const KDF_ITERATIONS=250000;
const DEFAULT_PASSWORD='12345678';
const PASSWORD_MASK='\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022';

const encoder=new TextEncoder();
const decoder=new TextDecoder();

const dom={};
let currentMeta=null;
let session=null;
let deleteTargetId=null;
let pendingImport=null;
let toastTimer=null;

document.addEventListener('DOMContentLoaded', init);

async function init() {
  cacheDom();
  bindEvents();

  if (!window.crypto || !crypto.subtle) {
    setLoginError('This app needs a secure context (HTTPS or localhost) to encrypt your vault.');
    return;
  }

  try {
    currentMeta=loadMeta();
    if (!currentMeta) {
      currentMeta=await createMeta(DEFAULT_PASSWORD, []);
      if (!saveMeta(currentMeta)) {
        setLoginError('The vault could not be saved in this browser. Check that local storage is available.');
      }
    }
  } catch (error) {
    console.error(error);
    setLoginError('The vault stored in this browser could not be read. Local storage may be corrupted.');
  }
}

function cacheDom() {
  dom.loginView=document.getElementById('login-view');
  dom.appView=document.getElementById('app-view');
  dom.loginForm=document.getElementById('login-form');
  dom.loginPassword=document.getElementById('master-password');
  dom.toggleLoginPassword=document.getElementById('toggle-login-password');
  dom.loginError=document.getElementById('login-error');

  dom.exportBtn=document.getElementById('export-btn');
  dom.importBtn=document.getElementById('import-btn');
  dom.lockBtn=document.getElementById('lock-btn');
  dom.searchInput=document.getElementById('search-input');
  dom.addBtn=document.getElementById('add-btn');
  dom.count=document.getElementById('count');
  dom.entryList=document.getElementById('entry-list');
  dom.emptyState=document.getElementById('empty-state');
  dom.toast=document.getElementById('toast');
  dom.importFile=document.getElementById('import-file');

  dom.entryDialog=document.getElementById('entry-dialog');
  dom.entryDialogTitle=document.getElementById('entry-dialog-title');
  dom.entryForm=document.getElementById('entry-form');
  dom.entryId=document.getElementById('entry-id');
  dom.entrySite=document.getElementById('entry-site');
  dom.entryUrl=document.getElementById('entry-url');
  dom.entryUsername=document.getElementById('entry-username');
  dom.entryPassword=document.getElementById('entry-password');
  dom.toggleEntryPassword=document.getElementById('toggle-entry-password');
  dom.entryNotes=document.getElementById('entry-notes');

  dom.deleteDialog=document.getElementById('delete-dialog');
  dom.deleteName=document.getElementById('delete-name');

  dom.importDialog=document.getElementById('import-dialog');
  dom.importForm=document.getElementById('import-form');
  dom.importPassword=document.getElementById('import-password');
  dom.toggleImportPassword=document.getElementById('toggle-import-password');
  dom.importError=document.getElementById('import-error');

  dom.changePasswordBtn=document.getElementById('change-password-btn');
  dom.changePasswordDialog=document.getElementById('change-password-dialog');
  dom.changePasswordForm=document.getElementById('change-password-form');
  dom.currentPassword=document.getElementById('current-password');
  dom.toggleCurrentPassword=document.getElementById('toggle-current-password');
  dom.currentPasswordError=document.getElementById('current-password-error');
  dom.newPassword=document.getElementById('new-password');
  dom.toggleNewPassword=document.getElementById('toggle-new-password');
  dom.newPasswordError=document.getElementById('new-password-error');
  dom.confirmPassword=document.getElementById('confirm-password');
  dom.toggleConfirmPassword=document.getElementById('toggle-confirm-password');
  dom.confirmPasswordError=document.getElementById('confirm-password-error');
  dom.changePasswordError=document.getElementById('change-password-error');
}

function bindEvents() {
  dom.loginForm.addEventListener('submit', handleLogin);
  bindPasswordToggle(dom.loginPassword, dom.toggleLoginPassword);

  dom.addBtn.addEventListener('click', () => openEntryDialog(null));
  dom.exportBtn.addEventListener('click', exportVault);
  dom.importBtn.addEventListener('click', () => dom.importFile.click());
  dom.lockBtn.addEventListener('click', lockVault);
  dom.searchInput.addEventListener('input', render);

  dom.entryForm.addEventListener('submit', handleEntrySubmit);
  bindPasswordToggle(dom.entryPassword, dom.toggleEntryPassword);

  dom.importForm.addEventListener('submit', handleImportSubmit);
  bindPasswordToggle(dom.importPassword, dom.toggleImportPassword);
  dom.importFile.addEventListener('change', handleImportFile);
  dom.importDialog.addEventListener('close', () => {
    pendingImport=null;
    dom.importError.textContent='';
  });

  dom.changePasswordBtn.addEventListener('click', openChangePasswordDialog);
  dom.changePasswordForm.addEventListener('submit', handleChangePasswordSubmit);
  bindPasswordToggle(dom.currentPassword, dom.toggleCurrentPassword);
  bindPasswordToggle(dom.newPassword, dom.toggleNewPassword);
  bindPasswordToggle(dom.confirmPassword, dom.toggleConfirmPassword);
  for (const [input, errorElement] of changePasswordFields()) {
    input.addEventListener('input', () => {
      setFieldError(input, errorElement, '');
      dom.changePasswordError.textContent='';
    });
  }
  dom.changePasswordDialog.addEventListener('close', resetChangePasswordDialog);

  dom.entryList.addEventListener('click', handleEntryListClick);

  dom.deleteDialog.addEventListener('close', () => {
    const value=dom.deleteDialog.returnValue;
    dom.deleteDialog.returnValue='';
    if (value === 'delete' && deleteTargetId) {
      removeItem(deleteTargetId);
    }
    deleteTargetId=null;
  });

  document.addEventListener('click', (event) => {
    const closer=event.target.closest('[data-close-dialog]');
    if (!closer) return;
    const dialog=closer.closest('dialog');
    if (dialog) dialog.close();
  });
}

/* ---------- Crypto helpers ---------- */

function bytesToB64(value) {
  const bytes=value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary='';
  for (let index=0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function b64ToBytes(value) {
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for (let index=0; index < binary.length; index += 1) {
    bytes[index]=binary.charCodeAt(index);
  }
  return bytes;
}

async function deriveHash(password, salt, iterations) {
  const material=await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits=await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    256
  );
  return new Uint8Array(bits);
}

async function deriveKey(password, salt, iterations) {
  const material=await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptItems(key, items) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const plaintext=encoder.encode(JSON.stringify(items));
  const ciphertext=await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return { iv: bytesToB64(iv), data: bytesToB64(ciphertext) };
}

async function decryptItems(key, vault) {
  const iv=b64ToBytes(vault.iv);
  const data=b64ToBytes(vault.data);
  const plaintext=await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
  return JSON.parse(decoder.decode(plaintext));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference=0;
  for (let index=0; index < a.length; index += 1) {
    difference |= a[index] ^ b[index];
  }
  return difference === 0;
}

/* ---------- Vault metadata ---------- */

function loadMeta() {
  let raw;
  try {
    raw=localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    throw new Error('localStorage is not available');
  }
  if (!raw) return null;
  const parsed=JSON.parse(raw);
  if (!isValidMeta(parsed)) throw new Error('Vault metadata is invalid');
  return parsed;
}

function saveMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

function isValidMeta(meta) {
  return Boolean(
    meta &&
    meta.v === 1 &&
    meta.kdf &&
    typeof meta.kdf.verifySalt === 'string' &&
    typeof meta.kdf.verifyHash === 'string' &&
    typeof meta.kdf.encSalt === 'string' &&
    Number.isFinite(meta.kdf.iterations) &&
    meta.vault &&
    typeof meta.vault.iv === 'string' &&
    typeof meta.vault.data === 'string'
  );
}

async function createMeta(password, items) {
  const iterations=KDF_ITERATIONS;
  const verifySalt=crypto.getRandomValues(new Uint8Array(16));
  const encSalt=crypto.getRandomValues(new Uint8Array(16));
  const verifyHash=await deriveHash(password, verifySalt, iterations);
  const key=await deriveKey(password, encSalt, iterations);
  const vault=await encryptItems(key, items);

  return {
    v: 1,
    createdAt: new Date().toISOString(),
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      verifySalt: bytesToB64(verifySalt),
      verifyHash: bytesToB64(verifyHash),
      encSalt: bytesToB64(encSalt)
    },
    vault
  };
}

async function persist() {
  if (!session) return false;
  try {
    const vault=await encryptItems(session.key, session.items);
    const nextMeta={ ...currentMeta, vault, updatedAt: new Date().toISOString() };
    if (!saveMeta(nextMeta)) {
      showToast('Could not save the vault in this browser.');
      return false;
    }
    currentMeta=nextMeta;
    return true;
  } catch (error) {
    console.error(error);
    showToast('Could not encrypt or save the vault.');
    return false;
  }
}

/* ---------- Login / session ---------- */

async function handleLogin(event) {
  event.preventDefault();
  if (!currentMeta) {
    setLoginError('The vault is not available. Reload the page and try again.');
    return;
  }

  const password=dom.loginPassword.value;
  setLoginError('');

  try {
    const hash=await deriveHash(
      password,
      b64ToBytes(currentMeta.kdf.verifySalt),
      currentMeta.kdf.iterations
    );

    if (!timingSafeEqual(hash, b64ToBytes(currentMeta.kdf.verifyHash))) {
      setLoginError('Incorrect master password. Try again.');
      dom.loginPassword.select();
      return;
    }

    const key=await deriveKey(
      password,
      b64ToBytes(currentMeta.kdf.encSalt),
      currentMeta.kdf.iterations
    );
    const items=await decryptItems(key, currentMeta.vault);

    session={ key, items: normalizeItems(items) };
    dom.loginPassword.value='';
    showApp();
  } catch (error) {
    console.error(error);
    setLoginError('Unable to unlock the vault. The stored data may be corrupted.');
  }
}

function showApp() {
  dom.loginView.hidden=true;
  dom.appView.hidden=false;
  dom.searchInput.value='';
  setLoginError('');
  render();
}

function lockVault() {
  session=null;
  dom.appView.hidden=true;
  dom.loginView.hidden=false;
  dom.entryList.replaceChildren();
  dom.searchInput.value='';
  dom.loginPassword.value='';
  resetPasswordToggle(dom.loginPassword, dom.toggleLoginPassword);
  setLoginError('');
  dom.loginPassword.focus({ preventScroll: true });
}

function setLoginError(message) {
  dom.loginError.textContent=message;
}

/* ---------- Change master password ---------- */

function changePasswordFields() {
  return [
    [dom.currentPassword, dom.currentPasswordError],
    [dom.newPassword, dom.newPasswordError],
    [dom.confirmPassword, dom.confirmPasswordError]
  ];
}

function openChangePasswordDialog() {
  if (!session) return;
  resetChangePasswordDialog();
  dom.changePasswordDialog.showModal();
  requestAnimationFrame(() => dom.currentPassword.focus({ preventScroll: true }));
}

function resetChangePasswordDialog() {
  dom.changePasswordForm.reset();
  for (const [input, errorElement] of changePasswordFields()) {
    setFieldError(input, errorElement, '');
  }
  resetPasswordToggle(dom.currentPassword, dom.toggleCurrentPassword);
  resetPasswordToggle(dom.newPassword, dom.toggleNewPassword);
  resetPasswordToggle(dom.confirmPassword, dom.toggleConfirmPassword);
  dom.changePasswordError.textContent='';
}

function setFieldError(input, errorElement, message) {
  if (message) {
    errorElement.textContent=message;
    errorElement.hidden=false;
    input.setAttribute('aria-invalid', 'true');
    const ids=new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(errorElement.id);
    input.setAttribute('aria-describedby', [...ids].join(' '));
    return;
  }

  errorElement.textContent='';
  errorElement.hidden=true;
  input.setAttribute('aria-invalid', 'false');
  const ids=(input.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorElement.id);
  if (ids.length > 0) input.setAttribute('aria-describedby', ids.join(' '));
  else input.removeAttribute('aria-describedby');
}

function validateChangePasswordForm() {
  const current=dom.currentPassword.value;
  const next=dom.newPassword.value;
  const confirm=dom.confirmPassword.value;

  const checks=[
    [dom.currentPassword, dom.currentPasswordError, current ? '' : 'Enter your current password.'],
    [dom.newPassword, dom.newPasswordError,
      !next ? 'Enter a new password.'
        : next.length < 8 ? 'Use at least 8 characters.'
          : next === current ? 'Choose a password different from your current one.'
            : ''],
    [dom.confirmPassword, dom.confirmPasswordError,
      !confirm ? 'Confirm your new password.'
        : confirm !== next ? 'Passwords do not match.'
          : '']
  ];

  let firstInvalid=null;
  for (const [input, errorElement, message] of checks) {
    setFieldError(input, errorElement, message);
    if (message && !firstInvalid) firstInvalid=input;
  }

  if (firstInvalid) {
    firstInvalid.focus({ preventScroll: true });
    firstInvalid.select();
    return false;
  }

  return true;
}

async function handleChangePasswordSubmit(event) {
  event.preventDefault();
  if (!session || !currentMeta) return;

  dom.changePasswordError.textContent='';
  if (!validateChangePasswordForm()) return;

  try {
    const currentHash=await deriveHash(
      dom.currentPassword.value,
      b64ToBytes(currentMeta.kdf.verifySalt),
      currentMeta.kdf.iterations
    );

    if (!timingSafeEqual(currentHash, b64ToBytes(currentMeta.kdf.verifyHash))) {
      dom.changePasswordError.textContent='Current password is incorrect.';
      dom.currentPassword.select();
      return;
    }

    const iterations=currentMeta.kdf.iterations;
    const verifySalt=crypto.getRandomValues(new Uint8Array(16));
    const encSalt=crypto.getRandomValues(new Uint8Array(16));
    const verifyHash=await deriveHash(dom.newPassword.value, verifySalt, iterations);
    const key=await deriveKey(dom.newPassword.value, encSalt, iterations);

    // Re-encrypt the whole vault with a key derived from the new password.
    const vault=await encryptItems(key, session.items);

    const nextMeta={
      ...currentMeta,
      kdf: {
        name: 'PBKDF2',
        hash: 'SHA-256',
        iterations,
        verifySalt: bytesToB64(verifySalt),
        verifyHash: bytesToB64(verifyHash),
        encSalt: bytesToB64(encSalt)
      },
      vault,
      updatedAt: new Date().toISOString()
    };

    if (!saveMeta(nextMeta)) {
      dom.changePasswordError.textContent='Could not save the new password in this browser. Your old password is unchanged.';
      return;
    }

    currentMeta=nextMeta;
    session.key=key;
    dom.changePasswordDialog.close();
    showToast('Master password updated. Vault re-encrypted.');
  } catch (error) {
    console.error(error);
    dom.changePasswordError.textContent='Could not update the password. Try again.';
  }
}

/* ---------- Rendering ---------- */

function render() {
  if (!session) return;

  const query=dom.searchInput.value.trim().toLowerCase();
  const all=session.items;
  const visible=all
    .filter((item) => matchesQuery(item, query))
    .sort((a, b) => a.site.localeCompare(b.site, undefined, { sensitivity: 'base' }));

  dom.entryList.replaceChildren(...visible.map(createEntryCard));

  if (all.length === 0) {
    setEmpty('Your vault is empty. Add your first entry to get started.');
  } else if (visible.length === 0) {
    setEmpty(`No entries match \u201c${dom.searchInput.value.trim()}\u201d.`);
  } else {
    setEmpty(null);
  }

  const total=all.length;
  const label=query
    ? `${visible.length} of ${total} ${plural(total, 'entry', 'entries')}`
    : `${total} ${plural(total, 'entry', 'entries')}`;
  dom.count.textContent=label;
}

function setEmpty(message) {
  if (!message) {
    dom.emptyState.hidden=true;
    dom.emptyState.textContent='';
    return;
  }
  dom.emptyState.textContent=message;
  dom.emptyState.hidden=false;
}

function matchesQuery(item, query) {
  if (!query) return true;
  const haystack=[item.site, item.url, item.username, item.notes].join('\n').toLowerCase();
  return haystack.includes(query);
}

function createEntryCard(item) {
  const article=document.createElement('article');
  article.className='entry';
  article.dataset.id=item.id;

  const monogram=document.createElement('span');
  monogram.className='monogram';
  monogram.setAttribute('aria-hidden', 'true');
  monogram.textContent=item.site.trim().charAt(0) || '?';

  const body=document.createElement('div');
  body.className='entry-body';

  const top=document.createElement('div');
  top.className='entry-top';

  const title=document.createElement('h3');
  title.className='entry-site';
  title.textContent=item.site;
  top.append(title);

  if (item.url) {
    const href=safeHref(item.url);
    if (href) {
      const link=document.createElement('a');
      link.className='entry-url';
      link.href=href;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.textContent=item.url;
      top.append(link);
    } else {
      const text=document.createElement('span');
      text.className='entry-url plain';
      text.textContent=item.url;
      top.append(text);
    }
  }

  body.append(top);

  const credentials=document.createElement('div');
  credentials.className='cred-list';

  if (item.username) {
    credentials.append(createCredentialRow(item, 'username', 'Username', false));
  }

  if (item.password) {
    credentials.append(createCredentialRow(item, 'password', 'Password', true));
  }

  body.append(credentials);

  if (item.notes) {
    const notes=document.createElement('p');
    notes.className='entry-notes';
    notes.textContent=item.notes;
    body.append(notes);
  }

  const actions=document.createElement('div');
  actions.className='entry-actions';

  const editButton=document.createElement('button');
  editButton.type='button';
  editButton.className='btn';
  editButton.dataset.action='edit';
  editButton.textContent='Edit';
  editButton.setAttribute('aria-label', `Edit ${item.site}`);

  const deleteButton=document.createElement('button');
  deleteButton.type='button';
  deleteButton.className='btn delete';
  deleteButton.dataset.action='delete';
  deleteButton.textContent='Delete';
  deleteButton.setAttribute('aria-label', `Delete ${item.site}`);

  actions.append(editButton, deleteButton);
  article.append(monogram, body, actions);

  return article;
}

function createCredentialRow(item, field, labelText, masked) {
  const row=document.createElement('div');
  row.className='cred-row';

  const label=document.createElement('span');
  label.className='cred-label';
  label.textContent=labelText;
  row.append(label);

  const value=document.createElement('span');
  value.className='cred-value';
  const text=item[field] || '';

  if (masked) {
    value.classList.add('masked');
    value.textContent=PASSWORD_MASK;
  } else {
    value.textContent=text;
  }

  row.append(value);

  const actions=document.createElement('span');
  actions.className='row-actions';

  if (masked) {
    const reveal=document.createElement('button');
    reveal.type='button';
    reveal.className='btn btn-sm';
    reveal.dataset.action='reveal';
    reveal.dataset.field=field;
    reveal.setAttribute('aria-pressed', 'false');
    reveal.setAttribute('aria-label', `Show password for ${item.site}`);
    reveal.textContent='Show';
    actions.append(reveal);
  }

  const copy=document.createElement('button');
  copy.type='button';
  copy.className='btn btn-sm';
  copy.dataset.action='copy';
  copy.dataset.field=field;
  copy.setAttribute('aria-label', `Copy ${labelText.toLowerCase()} for ${item.site}`);
  copy.textContent='Copy';
  actions.append(copy);

  row.append(actions);
  return row;
}

/* ---------- Entry interactions ---------- */

function handleEntryListClick(event) {
  const button=event.target.closest('button[data-action]');
  if (!button) return;

  const card=button.closest('.entry');
  const item=card ? findItem(card.dataset.id) : null;
  if (!item) return;

  const action=button.dataset.action;
  if (action === 'edit') {
    openEntryDialog(item);
  } else if (action === 'delete') {
    openDeleteDialog(item);
  } else if (action === 'copy') {
    copyField(item, button.dataset.field);
  } else if (action === 'reveal') {
    toggleReveal(button, item);
  }
}

function toggleReveal(button, item) {
  const row=button.closest('.cred-row');
  const value=row ? row.querySelector('.cred-value') : null;
  if (!value) return;

  const revealed=button.getAttribute('aria-pressed') === 'true';

  if (revealed) {
    value.textContent=PASSWORD_MASK;
    value.classList.add('masked');
    button.textContent='Show';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `Show password for ${item.site}`);
  } else {
    value.textContent=item.password || '';
    value.classList.remove('masked');
    button.textContent='Hide';
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', `Hide password for ${item.site}`);
  }
}

async function copyField(item, field) {
  const value=item[field] || '';
  if (!value) {
    showToast('Nothing to copy.');
    return;
  }

  const label=field === 'password' ? 'Password' : field === 'username' ? 'Username' : 'Value';

  try {
    await copyText(value);
    showToast(`${label} copied.`);
  } catch (error) {
    console.error(error);
    showToast('Copy failed. Clipboard access was blocked.');
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      // Fall through to the legacy path when permission is denied.
    }
  }
  if (!legacyCopy(text)) throw new Error('Copy failed');
}

function legacyCopy(text) {
  const previousFocus=document.activeElement;
  const field=document.createElement('textarea');
  field.value=text;
  field.setAttribute('readonly', '');
  field.style.cssText='position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch (error) {
    return false;
  } finally {
    field.remove();
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus({ preventScroll: true });
    }
  }
}

function openEntryDialog(item) {
  dom.entryForm.reset();
  dom.entryId.value=item ? item.id : '';
  dom.entrySite.value=item ? item.site : '';
  dom.entryUrl.value=item ? item.url : '';
  dom.entryUsername.value=item ? item.username : '';
  dom.entryPassword.value=item ? item.password : '';
  dom.entryNotes.value=item ? item.notes : '';
  resetPasswordToggle(dom.entryPassword, dom.toggleEntryPassword);
  dom.entryDialogTitle.textContent=item ? 'Edit entry' : 'New entry';
  dom.entryDialog.showModal();
  requestAnimationFrame(() => dom.entrySite.focus({ preventScroll: true }));
}

async function handleEntrySubmit(event) {
  event.preventDefault();
  if (!session) return;

  const id=dom.entryId.value;
  const data={
    site: dom.entrySite.value.trim(),
    url: dom.entryUrl.value.trim(),
    username: dom.entryUsername.value.trim(),
    password: dom.entryPassword.value,
    notes: dom.entryNotes.value.trim()
  };

  if (!data.site) {
    dom.entrySite.focus();
    return;
  }

  if (id) {
    const item=findItem(id);
    if (!item) return;
    Object.assign(item, data);
  } else {
    session.items.push({ id: newId(), ...data });
  }

  const saved=await persist();
  dom.entryDialog.close();
  render();
  showToast(saved ? (id ? 'Entry updated.' : 'Entry added.') : 'Entry changed, but saving to browser storage failed.');
}

function openDeleteDialog(item) {
  deleteTargetId=item.id;
  dom.deleteName.textContent=item.site;
  dom.deleteDialog.returnValue='';
  dom.deleteDialog.showModal();
}

async function removeItem(id) {
  if (!session) return;
  const index=session.items.findIndex((item) => item.id === id);
  if (index === -1) return;

  const name=session.items[index].site;
  session.items.splice(index, 1);
  const saved=await persist();
  render();
  showToast(saved ? `Deleted \u201c${name}\u201d.` : 'Entry removed, but saving to browser storage failed.');
}

/* ---------- Import / export ---------- */

function exportVault() {
  if (!session) return;

  const payload={
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: currentMeta.kdf.iterations,
      salt: currentMeta.kdf.encSalt
    },
    cipher: {
      name: 'AES-GCM',
      iv: currentMeta.vault.iv,
      data: currentMeta.vault.data
    }
  };

  const blob=new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=`password-vault-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast('Encrypted export downloaded.');
}

async function handleImportFile(event) {
  const file=event.target.files && event.target.files[0];
  event.target.value='';
  if (!file) return;

  let payload;
  try {
    payload=JSON.parse(await file.text());
  } catch (error) {
    showToast('That file is not valid JSON.');
    return;
  }

  if (!isValidExport(payload)) {
    showToast('That file is not a valid password vault export.');
    return;
  }

  pendingImport=payload;
  dom.importForm.reset();
  dom.importError.textContent='';
  resetPasswordToggle(dom.importPassword, dom.toggleImportPassword);
  dom.importDialog.showModal();
  requestAnimationFrame(() => dom.importPassword.focus({ preventScroll: true }));
}

function isValidExport(payload) {
  return Boolean(
    payload &&
    typeof payload === 'object' &&
    payload.format === EXPORT_FORMAT &&
    payload.version === EXPORT_VERSION &&
    payload.kdf &&
    typeof payload.kdf.salt === 'string' &&
    Number.isFinite(payload.kdf.iterations) &&
    payload.cipher &&
    typeof payload.cipher.iv === 'string' &&
    typeof payload.cipher.data === 'string'
  );
}

async function handleImportSubmit(event) {
  event.preventDefault();
  if (!pendingImport || !session) return;

  const payload=pendingImport;
  dom.importError.textContent='';

  try {
    const key=await deriveKey(
      dom.importPassword.value,
      b64ToBytes(payload.kdf.salt),
      payload.kdf.iterations
    );
    const plaintext=await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(payload.cipher.iv) },
      key,
      b64ToBytes(payload.cipher.data)
    );
    const parsed=JSON.parse(decoder.decode(plaintext));
    const rawItems=Array.isArray(parsed) ? parsed : parsed && parsed.items;
    if (!Array.isArray(rawItems)) throw new Error('Unexpected vault payload');

    const { added, skipped }=mergeImported(rawItems);
    const saved=await persist();

    dom.importDialog.close();
    render();

    const parts=[`Imported ${added} ${plural(added, 'entry', 'entries')}`];
    if (skipped > 0) {
      parts.push(`${skipped} duplicate${skipped === 1 ? '' : 's'} skipped`);
    }
    const summary=`${parts.join(', ')}.`;
    showToast(saved ? summary : `${summary} Saving to browser storage failed.`);
  } catch (error) {
    console.error(error);
    dom.importError.textContent='Could not decrypt this file. Check the password and try again.';
    dom.importPassword.select();
  }
}

function mergeImported(rawItems) {
  const signature=(item) => [item.site, item.url, item.username, item.password, item.notes]
    .map((value) => (value || '').trim())
    .join('\u0000');

  const seen=new Set(session.items.map(signature));
  let added=0;
  let skipped=0;

  for (const raw of rawItems) {
    const item=normalizeItem(raw);
    if (!item) {
      skipped += 1;
      continue;
    }

    const sig=signature(item);
    if (seen.has(sig)) {
      skipped += 1;
      continue;
    }

    seen.add(sig);
    session.items.push(item);
    added += 1;
  }

  return { added, skipped };
}

/* ---------- Data helpers ---------- */

function findItem(id) {
  if (!session) return null;
  return session.items.find((item) => item.id === id) || null;
}

function normalizeItems(raw) {
  if (!Array.isArray(raw)) return [];
  const items=[];
  for (const entry of raw) {
    const item=normalizeItem(entry, true);
    if (item) items.push(item);
  }
  return items;
}

function normalizeItem(raw, keepId=false) {
  if (!raw || typeof raw !== 'object') return null;

  const site=toText(raw.site !== undefined ? raw.site : raw.name, 120).trim();
  if (!site) return null;

  const id=keepId && typeof raw.id === 'string' && raw.id ? raw.id : newId();

  return {
    id,
    site,
    url: toText(raw.url, 2048).trim(),
    username: toText(raw.username, 200).trim(),
    password: toText(raw.password, 512),
    notes: toText(raw.notes, 4000)
  };
}

function toText(value, maxLength) {
  if (value === undefined || value === null) return '';
  return String(value).slice(0, maxLength);
}

function safeHref(raw) {
  let value=String(raw || '').trim();
  if (!value) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    value=`https://${value}`;
  }
  try {
    const url=new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch (error) {
    return null;
  }
  return null;
}

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function plural(count, one, many) {
  return count === 1 ? one : many;
}

/* ---------- UI helpers ---------- */

function bindPasswordToggle(input, button) {
  button.addEventListener('click', () => {
    const show=input.type === 'password';
    input.type=show ? 'text' : 'password';
    button.textContent=show ? 'Hide' : 'Show';
    button.setAttribute('aria-pressed', String(show));
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    input.focus({ preventScroll: true });
  });
}

function resetPasswordToggle(input, button) {
  input.type='password';
  button.textContent='Show';
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', 'Show password');
}

function showToast(message) {
  clearTimeout(toastTimer);
  dom.toast.textContent=message;
  dom.toast.classList.add('show');
  toastTimer=setTimeout(() => {
    dom.toast.classList.remove('show');
    toastTimer=setTimeout(() => {
      dom.toast.textContent='';
    }, 250);
  }, 2400);
}
