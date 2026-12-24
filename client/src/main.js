import './style.css';
import { session, api } from './api.js';
import { esc, toast } from './ui.js';
import loginPage from './pages/login.js';
import dashboard from './pages/dashboard.js';
import users from './pages/users.js';
import vehicles from './pages/vehicles.js';
import routes from './pages/routes.js';
import schedules from './pages/schedules.js';
import drivers from './pages/drivers.js';
import shifts from './pages/shifts.js';
import maintenance from './pages/maintenance.js';
import services from './pages/services.js';
import fuel from './pages/fuel.js';
import myShifts from './pages/myShifts.js';
import availability from './pages/availability.js';
import reports from './pages/reports.js';
import password from './pages/password.js';

const R = {
  ADMIN: 'Administrator', MANAGER: 'Transport Manager', DISPATCHER: 'Dispatcher',
  MAINT: 'Maintenance Staff', DRIVER: 'Driver',
};

// Screen list — Deliverable 2 §6.1. Each screen lists the roles that may open it.
const PAGES = [
  { path: 'dashboard', label: 'Dashboard', icon: 'grid', page: dashboard, roles: [R.MANAGER] },
  { path: 'availability', label: 'Schedules & Availability', icon: 'calendar', page: availability, roles: [R.MANAGER] },
  { path: 'users', label: 'User Management', icon: 'users', page: users, roles: [R.ADMIN] },
  { path: 'vehicles', label: 'Vehicles', icon: 'bus', page: vehicles, roles: [R.ADMIN] },
  { path: 'schedules', label: 'Schedules', icon: 'calendar', page: schedules, roles: [R.DISPATCHER] },
  { path: 'routes', label: 'Routes', icon: 'route', page: routes, roles: [R.DISPATCHER] },
  { path: 'drivers', label: 'Drivers', icon: 'id', page: drivers, roles: [R.DISPATCHER] },
  { path: 'shifts', label: 'Driver Shifts', icon: 'clock', page: shifts, roles: [R.DISPATCHER] },
  { path: 'maintenance', label: 'Maintenance Records', icon: 'wrench', page: maintenance, roles: [R.MAINT, R.MANAGER] },
  { path: 'services', label: 'Routine Services', icon: 'check', page: services, roles: [R.MAINT] },
  { path: 'my-shifts', label: 'My Shifts', icon: 'clock', page: myShifts, roles: [R.DRIVER] },
  { path: 'fuel', label: 'Record Fuel', icon: 'fuel', page: fuel, roles: [R.DRIVER] },
  { path: 'reports', label: 'Reports', icon: 'chart', page: reports, roles: [R.MANAGER] },
  { path: 'password', label: 'Change Password', icon: 'key', page: password, roles: Object.values(R), hidden: true },
];

const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M8 21v-3M16 21v-3"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16a3 3 0 0 1 6 0M14 10h4M14 14h3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.8-.7-.7-2.8z"/>',
  check: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 12l3 3 5-6"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3M7 7h5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
};
export const icon = (name) =>
  `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

const app = document.getElementById('app');

const allowed = (user) => PAGES.filter((p) => p.roles.includes(user.role_name));
const homeFor = (user) => allowed(user).find((p) => !p.hidden)?.path || 'password';

function renderShell(user, current) {
  const nav = allowed(user)
    .filter((p) => !p.hidden)
    .map((p) => `<a href="#/${p.path}" class="${p.path === current ? 'active' : ''}">${icon(p.icon)}<span>${esc(p.label)}</span></a>`)
    .join('');
  const initials = user.full_name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div class="brand">${icon('bus')}<div><strong>FleetOps</strong><small>Maintenance & Scheduling</small></div></div>
        <nav>${nav}</nav>
        <div class="sidebar-foot">Group 07 · SEng 2206</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="icon-btn menu-toggle" aria-label="Menu">${icon('menu')}</button>
          <div class="spacer"></div>
          <div class="who"><span class="avatar">${esc(initials)}</span><div><strong>${esc(user.full_name)}</strong><small>${esc(user.role_name)}</small></div></div>
          <a class="btn ghost sm" href="#/password">${icon('key')}<span>Change Password</span></a>
          <button class="btn ghost sm" data-logout>${icon('logout')}<span>Logout</span></button>
        </header>
        <main id="page" class="page"></main>
      </div>
    </div>`;
  app.querySelector('[data-logout]').addEventListener('click', logout);
  app.querySelector('.menu-toggle').addEventListener('click', () => app.querySelector('.shell').classList.toggle('nav-open'));
  app.querySelector('.sidebar nav').addEventListener('click', () => app.querySelector('.shell').classList.remove('nav-open'));
}

async function logout() {
  try { await api.post('/auth/logout'); } catch { /* token may already be invalid */ }
  session.clear();
  location.hash = '#/login';
  route();
}

let renderId = 0;
async function route() {
  const user = session.user;
  const path = location.hash.replace(/^#\/?/, '').split('?')[0];

  if (!user || !session.token) {
    if (path !== 'login') { location.hash = '#/login'; }
    app.innerHTML = '';
    loginPage.render(app, {
      onLogin: (u) => { location.hash = `#/${homeFor(u)}`; route(); },
    });
    return;
  }

  const entry = PAGES.find((p) => p.path === path);
  if (!entry || !entry.roles.includes(user.role_name)) {
    if (entry) toast('You do not have access to that screen.', 'bad');
    location.hash = `#/${homeFor(user)}`;
    return;
  }

  renderShell(user, entry.path);
  document.title = `${entry.label} · FleetOps`;
  const el = document.getElementById('page');
  el.innerHTML = '<div class="loading">Loading…</div>';
  const id = ++renderId;
  try {
    await entry.page.render(el, { user, isCurrent: () => id === renderId });
  } catch (err) {
    if (id === renderId) el.innerHTML = `<div class="alert bad">${esc(err.message)}</div>`;
  }
}

window.addEventListener('hashchange', route);
window.addEventListener('fleet:logout', () => {
  toast('Your session has ended. Please log in again.', 'warn');
  route();
});
route();
