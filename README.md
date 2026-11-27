# Password Manager

https://github.com/jamieduk/Secure-Password-Manager

A self-contained password manager built with plain HTML, CSS, and JavaScript. Entries are stored in the browser's `localStorage` and encrypted with a master password using the Web Crypto API.

<img width="1492" height="488" alt="Screenshot From 2026-11-27 08-12-13" src="https://github.com/user-attachments/assets/0e2236dc-5c05-4f27-aed2-915a0b8c88a5" />

Default master password: **12345678**

## Features

- Store site name, site URL, username, password, and notes.
- Master password gate with a stored verification hash (the password itself is never stored).
- AES-GCM 256-bit encryption at rest, keyed with PBKDF2-SHA-256.
- Add, edit, and delete entries. Deletion requires confirmation.
- Live search across site name, URL, username, and notes.
- Show/hide and copy buttons for usernames and passwords.
- Encrypted export to a JSON file and encrypted import back into the vault.
- Imports merge into the existing vault; existing entries are never overwritten or removed. Exact duplicates are skipped.
- Change master password while unlocked. The entire vault is re-encrypted with the new password.
- Responsive dark UI.
- **Back** button in the top-left that returns to `/apps/`.

## Running it

The app is fully static. For Web Crypto and clipboard access, serve it from HTTPS or `localhost`:

```sh
cd /path/to/Password-Manager
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

Opening `index.html` directly with `file://` may work in some browsers, but a local server is recommended.

## Usage

1. Open the app and enter the master password. The default is `12345678`.
2. Select **+ Add entry** to create a record.
3. Use the search bar to filter by site, URL, username, or notes.
4. Use **Show** / **Hide** to reveal a password and **Copy** to place a value on the clipboard.
5. Use **Edit** to update an entry or **Delete** to remove it (with confirmation).
6. **Lock** clears the unlocked session and returns to the login screen.
7. Use **Change password** while unlocked to set a new master password. Enter the current password, then the new password twice. The vault is re-encrypted and you stay signed in.

## Import and export

- **Export** downloads `password-vault-YYYY-MM-DD.json`. The file is encrypted, not plaintext.
- **Import** accepts an exported JSON file and asks for the password used when that file was exported. It decrypts the file, then merges entries into the current vault. Duplicate entries are skipped; nothing is overwritten.

Keep encrypted exports as backups. Browser storage can be cleared by the browser or the user.

## Security notes

- The master password is never written to storage. A PBKDF2-SHA-256 hash (250,000 iterations, random salt) is used only to verify login.
- A separate random salt derives the AES-GCM 256-bit encryption key.
- The vault is re-encrypted with a fresh random IV every time it is saved.
- Changing the master password generates new salts and a new verification hash, then re-encrypts every entry with a key derived from the new password before writing to `localStorage`. The old password no longer unlocks the vault.
- `localStorage` key `pm.v1` contains only salts, the verification hash, and ciphertext.
- Export files use the same PBKDF2 + AES-GCM scheme.
- There are no network requests; everything stays in the browser.
- If the master password is lost, the vault cannot be recovered.
- The default password is intentionally simple for first use. This app is intended as a local, personal tool, not a replacement for a hardened password manager.

### Reset the vault

Removing the `pm.v1` key resets the app to an empty vault protected by the default password. This permanently deletes all entries in that browser, so export a backup first.

```js
localStorage.removeItem('pm.v1');
```

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, login screen, vault UI, and dialogs |
| `style.css` | Dark theme, layout, and responsive styles |
| `app.js` | Encryption, storage, session handling, search, import/export, and UI logic |
| `PROMPT.md` | Original project brief |

## Browser support

A modern browser with Web Crypto (`crypto.subtle`) and the native `<dialog>` element is required. Recent Chrome, Edge, Firefox, and Safari versions all work. Clipboard access falls back to a legacy copy path when the Async Clipboard API is unavailable or denied.
