// Screen 1 — Login (UC-01, FR-01).
import { api, session } from '../api.js';
import { esc } from '../ui.js';

const DEMO = [
  ['admin', 'Administrator'],
  ['manager', 'Transport Manager'],
  ['dispatcher', 'Dispatcher'],
  ['mechanic', 'Maintenance Staff'],
  ['driver1', 'Driver'],
];

export default {
  render(el, { onLogin }) {
    el.innerHTML = `
      <div class="login-wrap">
        <section class="login-art">
          <div class="brand big"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M8 21v-3M16 21v-3"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/></svg><strong>FleetOps</strong></div>
          <h1>Public Transport Fleet Maintenance & Scheduling</h1>
          <p>Schedules, vehicle assignments, driver shifts, maintenance and fuel — in one place, with conflicts caught before they happen.</p>
        </section>
        <section class="login-card">
          <form novalidate>
            <h2>Sign in</h2>
            <p class="muted">Use your company account.</p>
            <label class="field"><span>Username</span><input name="username" autocomplete="username" required autofocus /></label>
            <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required /></label>
            <div class="form-error" hidden></div>
            <button class="btn primary block" type="submit">Log in</button>
          </form>
          <details class="demo">
            <summary>Demo accounts</summary>
            <p class="muted">All use password <code>Password123!</code></p>
            <div class="demo-list">${DEMO.map(([u, r]) => `<button type="button" data-user="${u}"><strong>${esc(u)}</strong><span>${esc(r)}</span></button>`).join('')}</div>
          </details>
        </section>
      </div>`;

    const form = el.querySelector('form');
    const err = el.querySelector('.form-error');
    el.querySelectorAll('[data-user]').forEach((b) =>
      b.addEventListener('click', () => {
        form.username.value = b.dataset.user;
        form.password.value = 'Password123!';
        form.requestSubmit();
      }),
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      const username = form.username.value.trim();
      const password = form.password.value;
      if (!username || !password) {
        err.textContent = 'Enter your username and password.';
        err.hidden = false;
        return;
      }
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.textContent = 'Signing in…';
      try {
        const { token, user } = await api.post('/auth/login', { username, password });
        session.save(token, user);
        onLogin(user);
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
        btn.disabled = false;
        btn.textContent = 'Log in';
      }
    });
  },
};
