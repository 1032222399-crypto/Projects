/* =========================================
   TaskCloud — Frontend Application Logic
   ========================================= */

const API = '';   // Empty = same origin (NGINX proxies /api/*)

// ── State ────────────────────────────────
let token = localStorage.getItem('ctm_token') || null;
let userInfo = JSON.parse(localStorage.getItem('ctm_user') || 'null');
let allTasks = [];
let activeFilter = 'all';

// ── Bootstrap ────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    if (token && userInfo) {
        showDashboard();
        loadTasks();
    } else {
        showAuth();
    }
});

// ── Auth helpers ─────────────────────────
function parseJwt(t) {
    try {
        return JSON.parse(atob(t.split('.')[1]));
    } catch {
        return null;
    }
}

function saveSession(accessToken) {
    token = accessToken;
    userInfo = parseJwt(accessToken);
    localStorage.setItem('ctm_token', token);
    localStorage.setItem('ctm_user', JSON.stringify(userInfo));
}

function clearSession() {
    token = null;
    userInfo = null;
    localStorage.removeItem('ctm_token');
    localStorage.removeItem('ctm_user');
}

// ── View switching ────────────────────────
function showAuth() {
    document.getElementById('auth-section').classList.remove('hidden');
    document.getElementById('dashboard-section').classList.add('hidden');
}

function showDashboard() {
    document.getElementById('auth-section').classList.add('hidden');
    document.getElementById('dashboard-section').classList.remove('hidden');

    // Populate sidebar user info
    const name = userInfo?.username || userInfo?.email?.split('@')[0] || 'User';
    const email = userInfo?.email || '';
    document.getElementById('sidebar-username').textContent = name;
    document.getElementById('sidebar-email').textContent = email;
    document.getElementById('sidebar-avatar').textContent = name[0].toUpperCase();
}

// ── Tab switching ─────────────────────────
function switchTab(tab) {
    const loginForm = document.getElementById('form-login');
    const regForm = document.getElementById('form-register');
    const tabLogin = document.getElementById('tab-login');
    const tabReg = document.getElementById('tab-register');
    const slider = document.getElementById('tab-slider');

    clearErrors();

    if (tab === 'login') {
        loginForm.classList.remove('hidden');
        regForm.classList.add('hidden');
        tabLogin.classList.add('active');
        tabReg.classList.remove('active');
        slider.classList.remove('right');
    } else {
        loginForm.classList.add('hidden');
        regForm.classList.remove('hidden');
        tabLogin.classList.remove('active');
        tabReg.classList.add('active');
        slider.classList.add('right');
    }
}

function clearErrors() {
    ['login-error', 'register-error', 'task-error'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.textContent = ''; el.classList.add('hidden'); }
    });
}

function showError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
}

// ── Toggle password visibility ────────────
function togglePwd(inputId, btn) {
    const input = document.getElementById(inputId);
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.style.opacity = input.type === 'text' ? '1' : '';
}

// ── Login ─────────────────────────────────
async function handleLogin(e) {
    e.preventDefault();
    clearErrors();
    const btn = document.getElementById('btn-login');
    const email = document.getElementById('login-email').value.trim();
    const pwd = document.getElementById('login-password').value;

    setLoading(btn, true, 'Signing in…');
    try {
        const res = await fetch(`${API}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: pwd }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Login failed');

        saveSession(data.access_token);
        showDashboard();
        await loadTasks();
        showToast('Welcome back! 👋', 'success');
    } catch (err) {
        showError('login-error', err.message);
    } finally {
        setLoading(btn, false, 'Sign In');
    }
}

// ── Register ──────────────────────────────
async function handleRegister(e) {
    e.preventDefault();
    clearErrors();
    const btn = document.getElementById('btn-register');
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const pwd = document.getElementById('reg-password').value;

    setLoading(btn, true, 'Creating account…');
    try {
        const res = await fetch(`${API}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password: pwd }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Registration failed');

        // Auto-login after successful registration
        const loginRes = await fetch(`${API}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: pwd }),
        });
        const loginData = await loginRes.json();
        if (!loginRes.ok) throw new Error('Registered! Please sign in.');

        saveSession(loginData.access_token);
        showDashboard();
        await loadTasks();
        showToast('Account created! Welcome 🎉', 'success');
    } catch (err) {
        showError('register-error', err.message);
    } finally {
        setLoading(btn, false, 'Create Account');
    }
}

// ── Logout ────────────────────────────────
function handleLogout() {
    clearSession();
    allTasks = [];
    document.getElementById('form-login').reset();
    switchTab('login');
    showAuth();
    showToast('Signed out successfully.', 'success');
}

// ── Load Tasks ────────────────────────────
async function loadTasks() {
    try {
        const res = await fetch(`${API}/api/tasks`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) { handleLogout(); return; }
        const data = await res.json();
        allTasks = data.tasks || [];
        renderAll();
    } catch {
        showToast('Could not load tasks. Check connection.', 'error');
    }
}

// ── Filter ────────────────────────────────
function setFilter(filter) {
    activeFilter = filter;
    ['all', 'pending', 'done'].forEach(f => {
        document.getElementById(`nav-${f}`).classList.toggle('active', f === filter);
    });
    const titles = { all: 'All Tasks', pending: 'Pending Tasks', done: 'Completed Tasks' };
    document.getElementById('main-title').textContent = titles[filter];
    renderTasks();
}

// ── Render ────────────────────────────────
function renderAll() {
    renderStats();
    renderTasks();
}

function renderStats() {
    const total = allTasks.length;
    const done = allTasks.filter(t => t.completed).length;
    const pending = total - done;

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-pending').textContent = pending;
    document.getElementById('stat-done').textContent = done;

    document.getElementById('badge-all').textContent = total;
    document.getElementById('badge-pending').textContent = pending;
    document.getElementById('badge-done').textContent = done;

    const count = activeFilter === 'all' ? total : activeFilter === 'pending' ? pending : done;
    document.getElementById('main-sub').textContent =
        count === 0 ? 'No tasks here' : `${count} task${count !== 1 ? 's' : ''}`;
}

function renderTasks() {
    const grid = document.getElementById('task-grid');
    const empty = document.getElementById('empty-state');
    let filtered = allTasks;

    if (activeFilter === 'pending') filtered = allTasks.filter(t => !t.completed);
    if (activeFilter === 'done') filtered = allTasks.filter(t => t.completed);

    if (filtered.length === 0) {
        grid.innerHTML = '';
        empty.classList.remove('hidden');
        return;
    }
    empty.classList.add('hidden');
    grid.innerHTML = filtered.map(taskCard).join('');
}

function taskCard(task) {
    const date = new Date(task.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const checked = task.completed ? 'checked' : '';
    const done = task.completed ? 'done' : '';
    const checkSvg = task.completed
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`
        : '';

    return `
    <article class="task-card ${done}" id="task-${task.id}">
      <div class="task-header">
        <button class="task-check ${checked}" onclick="toggleTask(${task.id}, ${task.completed})" aria-label="Toggle complete">
          ${checkSvg}
        </button>
        <span class="task-title">${escHtml(task.title)}</span>
      </div>
      ${task.description ? `<p class="task-desc">${escHtml(task.description)}</p>` : ''}
      <div class="task-footer">
        <span class="task-date">${date}</span>
        <button class="task-delete" onclick="deleteTask(${task.id})" aria-label="Delete task">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>
    </article>`;
}

function escHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
}

// ── Create Task ───────────────────────────
function openModal() {
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.getElementById('task-title').focus();
}

function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('task-title').value = '';
    document.getElementById('task-desc').value = '';
    clearErrors();
}

function closeModalOutside(e) {
    if (e.target === document.getElementById('modal-overlay')) closeModal();
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
});

async function handleCreateTask(e) {
    e.preventDefault();
    clearErrors();
    const btn = document.getElementById('btn-create-task');
    const title = document.getElementById('task-title').value.trim();
    const desc = document.getElementById('task-desc').value.trim();

    if (!title) { showError('task-error', 'Title is required.'); return; }

    setLoading(btn, true, 'Creating…');
    try {
        const res = await fetch(`${API}/api/tasks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ title, description: desc || null }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Failed to create task');

        allTasks.unshift(data);
        renderAll();
        closeModal();
        showToast('Task created! ✅', 'success');
    } catch (err) {
        showError('task-error', err.message);
    } finally {
        setLoading(btn, false, 'Create Task');
    }
}

// ── Toggle Complete ───────────────────────
async function toggleTask(id, currentlyCompleted) {
    try {
        const res = await fetch(`${API}/api/tasks/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ completed: !currentlyCompleted }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Update failed');

        const idx = allTasks.findIndex(t => t.id === id);
        if (idx !== -1) allTasks[idx] = data;
        renderAll();
        showToast(data.completed ? 'Task completed! 🎉' : 'Marked as pending.', 'success');
    } catch {
        showToast('Could not update task.', 'error');
    }
}

// ── Delete Task ───────────────────────────
async function deleteTask(id) {
    try {
        const res = await fetch(`${API}/api/tasks/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok && res.status !== 204) throw new Error('Delete failed');

        allTasks = allTasks.filter(t => t.id !== id);
        renderAll();
        showToast('Task deleted.', 'success');
    } catch {
        showToast('Could not delete task.', 'error');
    }
}

// ── Helpers ───────────────────────────────
function setLoading(btn, loading, label) {
    btn.disabled = loading;
    btn.querySelector('span').textContent = label;
}

let toastTimer;
function showToast(msg, type = 'success') {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = `toast ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}
