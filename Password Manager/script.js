document.addEventListener('DOMContentLoaded', () => {
    const VAULT_KEY = 'vaultguard_encrypted_data';

    // Elements
    const lockScreen = document.getElementById('lockScreen');
    const lockTitle = document.getElementById('lockTitle');
    const lockSubtitle = document.getElementById('lockSubtitle');
    const lockForm = document.getElementById('lockForm');
    const lockSubmitBtn = document.getElementById('lockSubmitBtn');
    const lockError = document.getElementById('lockError');
    const masterPasswordInput = document.getElementById('masterPasswordInput');
    const appContainer = document.getElementById('appContainer');
    const lockVaultBtn = document.getElementById('lockVaultBtn');

    const form = document.getElementById('passwordForm');
    const formTitle = document.getElementById('formTitle');
    const editIdInput = document.getElementById('editId');
    const websiteInput = document.getElementById('website');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const saveBtn = document.getElementById('saveBtn');
    const cancelEditBtn = document.getElementById('cancelEditBtn');
    const generateBtn = document.getElementById('generatePassword');
    const toggleInputPassword = document.getElementById('toggleInputPassword');
    const strengthBar = document.getElementById('passwordStrength');
    const strengthLabel = document.getElementById('strengthLabel');

    const searchInput = document.getElementById('searchInput');
    const passwordList = document.getElementById('passwordList');
    const passwordCount = document.getElementById('passwordCount');
    const exportBtn = document.getElementById('exportBtn');
    const importBtn = document.getElementById('importBtn');
    const toastEl = document.getElementById('toast');

    let passwords = [];
    let currentMasterPassword = null;

    // --- Crypto Helpers (Web Crypto API: PBKDF2 + AES-GCM) ---
    async function deriveKey(masterPassword, salt) {
        const enc = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            enc.encode(masterPassword),
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );
        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt,
                iterations: 150000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }

    function bufferToBase64(buf) {
        return btoa(String.fromCharCode(...new Uint8Array(buf)));
    }

    function base64ToBuffer(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    async function encryptVault(dataObj, masterPassword) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveKey(masterPassword, salt);
        const encoded = new TextEncoder().encode(JSON.stringify(dataObj));
        const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

        return {
            version: 2,
            salt: bufferToBase64(salt),
            iv: bufferToBase64(iv),
            data: bufferToBase64(cipherBuffer)
        };
    }

    async function decryptVault(payload, masterPassword) {
        const salt = base64ToBuffer(payload.salt);
        const iv = base64ToBuffer(payload.iv);
        const encryptedBytes = base64ToBuffer(payload.data);
        const key = await deriveKey(masterPassword, salt);
        const decryptedBuffer = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv },
            key,
            encryptedBytes
        );
        return JSON.parse(new TextDecoder().decode(decryptedBuffer));
    }

    async function saveVault() {
        const encrypted = await encryptVault(passwords, currentMasterPassword);
        localStorage.setItem(VAULT_KEY, JSON.stringify(encrypted));
    }

    // --- UI Setup ---
    function initLockScreen() {
        const hasVault = Boolean(localStorage.getItem(VAULT_KEY));
        if (hasVault) {
            lockTitle.textContent = 'Unlock Your Vault';
            lockSubtitle.textContent = 'Enter your master password to decrypt your saved passwords.';
            lockSubmitBtn.textContent = 'Unlock Vault';
        } else {
            lockTitle.textContent = 'Create Your Master Password';
            lockSubtitle.textContent = 'This password encrypts your vault locally using AES-256-GCM.';
            lockSubmitBtn.textContent = 'Create Vault';
        }
        lockError.hidden = true;
        masterPasswordInput.value = '';
        lockScreen.hidden = false;
        appContainer.hidden = true;
    }

    initLockScreen();

    lockForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const inputPwd = masterPasswordInput.value;
        if (inputPwd.length < 4) {
            showLockError('Master password must be at least 4 characters.');
            return;
        }

        const existing = localStorage.getItem(VAULT_KEY);
        if (!existing) {
            currentMasterPassword = inputPwd;
            passwords = [];
            await saveVault();
            unlockApp();
            showToast('Vault created and encrypted!');
        } else {
            try {
                const payload = JSON.parse(existing);
                passwords = await decryptVault(payload, inputPwd);
                currentMasterPassword = inputPwd;
                unlockApp();
            } catch {
                showLockError('Incorrect master password. Please try again.');
            }
        }
    });

    function showLockError(msg) {
        lockError.textContent = msg;
        lockError.hidden = false;
    }

    function unlockApp() {
        lockScreen.hidden = true;
        appContainer.hidden = false;
        renderPasswords();
    }

    lockVaultBtn.addEventListener('click', () => {
        passwords = [];
        currentMasterPassword = null;
        searchInput.value = '';
        resetForm();
        initLockScreen();
    });

    // --- Toast ---
    let toastTimer;
    function showToast(message) {
        toastEl.textContent = message;
        toastEl.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => (toastEl.hidden = true), 2500);
    }

    // --- Password Generator (Crypto-Safe) ---
    generateBtn.addEventListener('click', () => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+';
        const length = 18;
        const randomValues = new Uint32Array(length);
        crypto.getRandomValues(randomValues);

        let generated = '';
        for (let i = 0; i < length; i++) {
            generated += chars[randomValues[i] % chars.length];
        }
        passwordInput.value = generated;
        passwordInput.type = 'text';
        updateStrengthUI(generated);
    });

    toggleInputPassword.addEventListener('click', () => {
        const isHidden = passwordInput.type === 'password';
        passwordInput.type = isHidden ? 'text' : 'password';
        toggleInputPassword.textContent = isHidden ? '🙈' : '👁️';
    });

    // --- Password Strength Meter ---
    passwordInput.addEventListener('input', (e) => updateStrengthUI(e.target.value));

    function updateStrengthUI(pwd) {
        const score = calculatePasswordStrength(pwd);
        strengthBar.style.width = `${score}%`;

        if (!pwd) {
            strengthBar.style.backgroundColor = 'transparent';
            strengthLabel.textContent = 'Strength: —';
        } else if (score < 40) {
            strengthBar.style.backgroundColor = '#ef4444';
            strengthLabel.textContent = 'Strength: Weak';
        } else if (score <= 75) {
            strengthBar.style.backgroundColor = '#f59e0b';
            strengthLabel.textContent = 'Strength: Medium';
        } else {
            strengthBar.style.backgroundColor = '#10b981';
            strengthLabel.textContent = 'Strength: Strong';
        }
    }

    function calculatePasswordStrength(pwd) {
        if (!pwd) return 0;
        let score = 0;
        if (pwd.length >= 8) score += 25;
        if (pwd.length >= 14) score += 15;
        if (/[A-Z]/.test(pwd)) score += 15;
        if (/[a-z]/.test(pwd)) score += 15;
        if (/[0-9]/.test(pwd)) score += 15;
        if (/[^A-Za-z0-9]/.test(pwd)) score += 15;
        return Math.min(score, 100);
    }

    // --- Add / Update Password ---
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const website = websiteInput.value.trim();
        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        if (!website || !username || !password) {
            showToast('Please fill in all fields.');
            return;
        }

        const editId = editIdInput.value;
        if (editId) {
            const idx = passwords.findIndex((p) => String(p.id) === editId);
            if (idx !== -1) {
                passwords[idx] = { ...passwords[idx], website, username, password };
                showToast('Password updated!');
            }
        } else {
            passwords.unshift({
                id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
                website,
                username,
                password
            });
            showToast('Password saved!');
        }

        await saveVault();
        resetForm();
        renderPasswords(searchInput.value);
    });

    cancelEditBtn.addEventListener('click', resetForm);

    function resetForm() {
        form.reset();
        editIdInput.value = '';
        formTitle.textContent = 'Add New Password';
        saveBtn.textContent = 'Save Password';
        cancelEditBtn.hidden = true;
        passwordInput.type = 'password';
        toggleInputPassword.textContent = '👁️';
        updateStrengthUI('');
    }

    // --- Search ---
    searchInput.addEventListener('input', (e) => {
        renderPasswords(e.target.value);
    });

    // --- Render List Safely (No XSS) ---
    function renderPasswords(filter = '') {
        const query = filter.trim().toLowerCase();
        const filtered = passwords.filter(
            (p) =>
                p.website.toLowerCase().includes(query) ||
                p.username.toLowerCase().includes(query)
        );

        passwordCount.textContent = passwords.length;
        passwordList.innerHTML = '';

        if (filtered.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'empty-state';
            empty.textContent = passwords.length === 0
                ? 'No saved passwords yet. Add your first one above!'
                : 'No matching passwords found.';
            passwordList.appendChild(empty);
            return;
        }

        filtered.forEach((entry) => {
            const item = document.createElement('div');
            item.className = 'password-item';

            const info = document.createElement('div');
            info.className = 'item-info';
            const title = document.createElement('h3');
            title.textContent = entry.website;
            const user = document.createElement('p');
            user.textContent = entry.username;
            info.append(title, user);

            const controls = document.createElement('div');
            controls.className = 'item-controls';

            const pwdSpan = document.createElement('span');
            pwdSpan.className = 'password-display';
            pwdSpan.textContent = '••••••••••';
            let visible = false;

            const showBtn = document.createElement('button');
            showBtn.className = 'btn-secondary btn-sm';
            showBtn.textContent = 'Show';
            showBtn.addEventListener('click', () => {
                visible = !visible;
                pwdSpan.textContent = visible ? entry.password : '••••••••••';
                showBtn.textContent = visible ? 'Hide' : 'Show';
            });

            const copyBtn = document.createElement('button');
            copyBtn.className = 'btn-primary btn-sm';
            copyBtn.textContent = 'Copy';
            copyBtn.addEventListener('click', async () => {
                await navigator.clipboard.writeText(entry.password);
                showToast(`Copied password for ${entry.website}`);
            });

            const editBtn = document.createElement('button');
            editBtn.className = 'btn-secondary btn-sm';
            editBtn.textContent = 'Edit';
            editBtn.addEventListener('click', () => {
                editIdInput.value = entry.id;
                websiteInput.value = entry.website;
                usernameInput.value = entry.username;
                passwordInput.value = entry.password;
                formTitle.textContent = 'Edit Password';
                saveBtn.textContent = 'Update Password';
                cancelEditBtn.hidden = false;
                updateStrengthUI(entry.password);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'btn-danger btn-sm';
            deleteBtn.textContent = 'Delete';
            deleteBtn.addEventListener('click', async () => {
                if (confirm(`Delete saved password for "${entry.website}"?`)) {
                    passwords = passwords.filter((p) => p.id !== entry.id);
                    await saveVault();
                    renderPasswords(searchInput.value);
                    showToast('Password deleted.');
                }
            });

            controls.append(pwdSpan, showBtn, copyBtn, editBtn, deleteBtn);
            item.append(info, controls);
            passwordList.appendChild(item);
        });
    }

    // --- Export Encrypted Backup ---
    exportBtn.addEventListener('click', async () => {
        const encrypted = localStorage.getItem(VAULT_KEY);
        if (!encrypted) return;
        const blob = new Blob([encrypted], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vaultguard-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Encrypted backup downloaded.');
    });

    // --- Import Backup (supports both new encrypted & old Base64 format) ---
    importBtn.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const parsed = JSON.parse(event.target.result);

                // New encrypted format
                if (parsed.version === 2 && parsed.salt && parsed.iv && parsed.data) {
                    const imported = await decryptVault(parsed, currentMasterPassword);
                    passwords = imported;
                    await saveVault();
                    renderPasswords(searchInput.value);
                    showToast(`Imported ${passwords.length} passwords!`);
                } 
                // Legacy array format from your old website
                else if (Array.isArray(parsed)) {
                    passwords = parsed.map((p) => ({
                        id: String(p.id || Date.now()),
                        website: p.website || '',
                        username: p.username || '',
                        password: tryDecodeLegacy(p.password || '')
                    }));
                    await saveVault();
                    renderPasswords(searchInput.value);
                    showToast(`Migrated ${passwords.length} legacy passwords!`);
                } else {
                    throw new Error('Unknown format');
                }
            } catch {
                alert('Could not import file. Make sure it uses the same master password or is a valid backup.');
            }
            importBtn.value = '';
        };
        reader.readAsText(file);
    });

    function tryDecodeLegacy(val) {
        try {
            return atob(val);
        } catch {
            return val;
        }
    }
});
