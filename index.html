<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Password Manager</title>
<link rel="icon" type="image/x-icon" href="./favicon.ico">
<link rel="stylesheet" href="style.css">
<script src="app.js" defer></script>
</head>
<body>
<a href="/apps/" class="back-btn">&#8592; Back</a>

<main id="login-view" class="auth-shell">
  <section class="auth-card" aria-labelledby="login-title">
    <span class="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="10" width="16" height="11" rx="2.5"></rect>
        <path d="M8 10V7a4 4 0 0 1 8 0v3"></path>
        <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none"></circle>
      </svg>
    </span>
    <h1 id="login-title">Password Manager</h1>
    <p class="auth-sub">Unlock your encrypted vault to continue.</p>

    <form id="login-form">
      <div class="field">
        <label for="master-password">Master password</label>
        <div class="input-with-action">
          <input type="password" id="master-password" name="master-password" autocomplete="current-password" required autofocus aria-describedby="login-error login-hint">
          <button type="button" class="ghost-btn" id="toggle-login-password" aria-pressed="false" aria-label="Show password">Show</button>
        </div>
      </div>
      <p id="login-error" class="error" role="status" aria-live="polite"></p>
      <button type="submit" class="btn primary wide">Unlock vault</button>
    </form>

    <p id="login-hint" class="hint">First time here? The default password is <code>12345678</code>.</p>
  </section>
</main>

<main id="app-view" class="app-shell" hidden>
  <header class="app-header">
    <div class="brand">
      <span class="brand-mark small" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="10" width="16" height="11" rx="2.5"></rect>
          <path d="M8 10V7a4 4 0 0 1 8 0v3"></path>
          <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none"></circle>
        </svg>
      </span>
      <div>
        <h1>Password Manager</h1>
        <p class="brand-sub">Encrypted vault</p>
      </div>
    </div>
    <div class="header-actions">
      <button type="button" class="btn" id="export-btn">Export</button>
      <button type="button" class="btn" id="import-btn">Import</button>
      <button type="button" class="btn" id="change-password-btn">Change password</button>
      <button type="button" class="btn" id="lock-btn">Lock</button>
    </div>
  </header>

  <section class="toolbar">
    <search class="search">
      <label class="visually-hidden" for="search-input">Search vault</label>
      <input type="search" id="search-input" name="q" placeholder="Search site, URL, username or notes" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="search">
    </search>
    <button type="button" class="btn primary" id="add-btn">+ Add entry</button>
  </section>

  <div class="list-head">
    <h2>Entries</h2>
    <p id="count" class="hint" aria-live="polite"></p>
  </div>

  <div id="entry-list" class="entry-list"></div>
  <p id="empty-state" class="empty" hidden></p>

  <p id="toast" class="toast" role="status" aria-live="polite"></p>

  <input type="file" id="import-file" accept="application/json,.json" hidden>
</main>

<dialog id="entry-dialog" aria-labelledby="entry-dialog-title">
  <form id="entry-form">
    <div class="dialog-head">
      <h2 id="entry-dialog-title">New entry</h2>
      <button type="button" class="icon-btn" data-close-dialog aria-label="Close dialog">&#215;</button>
    </div>

    <input type="hidden" id="entry-id" name="id">

    <div class="field">
      <label for="entry-site">Site name <span class="req" aria-hidden="true">*</span></label>
      <input id="entry-site" name="site" required maxlength="120" autocomplete="off" spellcheck="false" autofocus>
    </div>
    <div class="field">
      <label for="entry-url">Site URL</label>
      <input id="entry-url" name="url" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="https://example.com" maxlength="2048">
    </div>
    <div class="field">
      <label for="entry-username">Username</label>
      <input id="entry-username" name="username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="200">
    </div>
    <div class="field">
      <label for="entry-password">Password</label>
      <div class="input-with-action">
        <input id="entry-password" name="password" type="password" autocomplete="new-password" spellcheck="false" maxlength="512">
        <button type="button" class="ghost-btn" id="toggle-entry-password" aria-pressed="false" aria-label="Show password">Show</button>
      </div>
    </div>
    <div class="field">
      <label for="entry-notes">Notes</label>
      <textarea id="entry-notes" name="notes" rows="3" maxlength="4000"></textarea>
    </div>

    <footer class="dialog-actions">
      <button type="button" class="btn" data-close-dialog>Cancel</button>
      <button type="submit" class="btn primary">Save entry</button>
    </footer>
  </form>
</dialog>

<dialog id="delete-dialog" aria-labelledby="delete-title">
  <form method="dialog">
    <h2 id="delete-title">Delete entry?</h2>
    <p class="dialog-text">This permanently removes <strong id="delete-name"></strong> from your vault. This cannot be undone.</p>
    <div class="dialog-actions">
      <button class="btn" value="cancel" autofocus>Cancel</button>
      <button class="btn danger-solid" value="delete">Delete</button>
    </div>
  </form>
</dialog>

<dialog id="import-dialog" aria-labelledby="import-title">
  <form id="import-form">
    <div class="dialog-head">
      <h2 id="import-title">Import encrypted data</h2>
      <button type="button" class="icon-btn" data-close-dialog aria-label="Close dialog">&#215;</button>
    </div>
    <p class="dialog-text">Enter the master password that was used when this file was exported. Your current entries are kept and merged with the imported ones.</p>

    <div class="field">
      <label for="import-password">Export password</label>
      <div class="input-with-action">
        <input type="password" id="import-password" name="import-password" autocomplete="current-password" required autofocus aria-describedby="import-error">
        <button type="button" class="ghost-btn" id="toggle-import-password" aria-pressed="false" aria-label="Show password">Show</button>
      </div>
    </div>
    <p id="import-error" class="error" role="status" aria-live="polite"></p>

    <footer class="dialog-actions">
      <button type="button" class="btn" data-close-dialog>Cancel</button>
      <button type="submit" class="btn primary">Import &amp; merge</button>
    </footer>
  </form>
</dialog>

<dialog id="change-password-dialog" aria-labelledby="change-password-title">
  <form id="change-password-form" novalidate>
    <div class="dialog-head">
      <h2 id="change-password-title">Change master password</h2>
      <button type="button" class="icon-btn" data-close-dialog aria-label="Close dialog">&#215;</button>
    </div>
    <p class="dialog-text">Your vault is re-encrypted with the new password. You will stay unlocked after the change.</p>

    <div class="field">
      <label for="current-password">Current password</label>
      <div class="input-with-action">
        <input type="password" id="current-password" name="current-password" autocomplete="current-password" required autofocus>
        <button type="button" class="ghost-btn" id="toggle-current-password" aria-pressed="false" aria-label="Show password">Show</button>
      </div>
      <p class="field-error" id="current-password-error" hidden></p>
    </div>

    <div class="field">
      <label for="new-password">New password</label>
      <p id="new-password-hint" class="hint">Use at least 8 characters.</p>
      <div class="input-with-action">
        <input type="password" id="new-password" name="new-password" autocomplete="new-password" required minlength="8" aria-describedby="new-password-hint">
        <button type="button" class="ghost-btn" id="toggle-new-password" aria-pressed="false" aria-label="Show password">Show</button>
      </div>
      <p class="field-error" id="new-password-error" hidden></p>
    </div>

    <div class="field">
      <label for="confirm-password">Confirm new password</label>
      <div class="input-with-action">
        <input type="password" id="confirm-password" name="confirm-password" autocomplete="new-password" required minlength="8">
        <button type="button" class="ghost-btn" id="toggle-confirm-password" aria-pressed="false" aria-label="Show password">Show</button>
      </div>
      <p class="field-error" id="confirm-password-error" hidden></p>
    </div>

    <p id="change-password-error" class="error" role="status" aria-live="polite"></p>

    <footer class="dialog-actions">
      <button type="button" class="btn" data-close-dialog>Cancel</button>
      <button type="submit" class="btn primary">Update password</button>
    </footer>
  </form>
</dialog>

</body>
</html>
