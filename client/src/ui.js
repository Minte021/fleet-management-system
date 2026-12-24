// Small UI helpers shared by all screens: escaping, tables, forms, modals, toasts.

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const pad = (n) => String(n).padStart(2, '0');
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const addDays = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const fmtDate = (s) => {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
export const money = (n) =>
  `ETB ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const num = (n, d = 1) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: d });

const STATUS_CLASS = {
  Available: 'ok', 'In Service': 'info', 'Under Maintenance': 'warn', Retired: 'muted',
  Pending: 'info', Completed: 'ok', Overdue: 'bad', Active: 'ok', Inactive: 'muted', Expired: 'bad',
  'Expiring soon': 'warn', Valid: 'ok', Unassigned: 'warn',
};
export const badge = (text) => `<span class="badge ${STATUS_CLASS[text] || ''}">${esc(text)}</span>`;

// ---- toasts ----
export function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  document.getElementById('toasts').append(el);
  setTimeout(() => el.classList.add('hide'), 3800);
  setTimeout(() => el.remove(), 4200);
}

// ---- tables ----
/** cols: [{ label, render: row => html, align, cls }] */
export function table(cols, rows, { empty = 'No records yet.', rowClass } = {}) {
  if (!rows.length) return `<div class="empty">${esc(empty)}</div>`;
  return `<div class="table-wrap"><table>
    <thead><tr>${cols.map((c) => `<th class="${c.align === 'right' ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map(
        (r, i) => `<tr class="${rowClass ? rowClass(r) : ''}" data-i="${i}">${cols
          .map((c) => `<td class="${c.align === 'right' ? 'num' : ''} ${c.cls || ''}">${c.render(r)}</td>`)
          .join('')}</tr>`,
      )
      .join('')}</tbody></table></div>`;
}

// ---- forms ----
/**
 * fields: [{ name, label, type: text|number|date|time|select|textarea|password,
 *            options: [{value,label}], required, min, max, step, placeholder, hint, full }]
 */
export function formFields(fields, values = {}) {
  return fields
    .map((f) => {
      const v = values[f.name] ?? f.value ?? '';
      const req = f.required ? 'required' : '';
      const attrs = ['min', 'max', 'step', 'placeholder', 'maxlength', 'autocomplete']
        .filter((a) => f[a] !== undefined)
        .map((a) => `${a}="${esc(f[a])}"`)
        .join(' ');
      let input;
      if (f.type === 'select') {
        input = `<select name="${f.name}" ${req}>
          ${f.placeholder !== false ? `<option value="">${esc(f.placeholder || 'Select…')}</option>` : ''}
          ${f.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''} ${o.disabled ? 'disabled' : ''}>${esc(o.label)}</option>`).join('')}
        </select>`;
      } else if (f.type === 'textarea') {
        input = `<textarea name="${f.name}" rows="3" ${req} ${attrs}>${esc(v)}</textarea>`;
      } else {
        input = `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(v)}" ${req} ${attrs} />`;
      }
      return `<label class="field ${f.full ? 'full' : ''}"><span>${esc(f.label)}${f.required ? ' <i>*</i>' : ''}</span>${input}${
        f.hint ? `<small>${esc(f.hint)}</small>` : ''
      }</label>`;
    })
    .join('');
}

export function readForm(form, fields) {
  const fd = new FormData(form);
  const out = {};
  for (const f of fields) {
    let v = fd.get(f.name);
    if (v === null) continue;
    v = typeof v === 'string' ? v.trim() : v;
    if (v === '') { out[f.name] = null; continue; }
    if (f.type === 'number' || f.numeric) v = Number(v);
    out[f.name] = v;
  }
  return out;
}

// ---- modal ----
/**
 * openModal({ title, fields, values, submitLabel, intro, onSubmit(data) }) — onSubmit may throw;
 * the error message is shown inside the modal and the modal stays open.
 */
export function openModal({ title, fields, values, submitLabel = 'Save', intro = '', onSubmit, wide = false }) {
  const root = document.createElement('div');
  root.className = 'modal-backdrop';
  root.innerHTML = `
    <form class="modal ${wide ? 'wide' : ''}" novalidate>
      <header><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">×</button></header>
      ${intro ? `<div class="modal-intro">${intro}</div>` : ''}
      <div class="form-grid">${formFields(fields, values)}</div>
      <div class="form-error" hidden></div>
      <footer>
        <button type="button" class="btn ghost" data-close>Cancel</button>
        <button type="submit" class="btn primary">${esc(submitLabel)}</button>
      </footer>
    </form>`;
  const form = root.querySelector('form');
  const errBox = root.querySelector('.form-error');
  const close = () => root.remove();
  root.addEventListener('click', (e) => { if (e.target === root || e.target.closest('[data-close]')) close(); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.hidden = true;
    if (!form.checkValidity()) {
      const bad = form.querySelector(':invalid');
      const label = bad.closest('.field')?.querySelector('span')?.textContent.replace(' *', '') || 'A field';
      errBox.textContent = `${label}: ${bad.validationMessage}`;
      errBox.hidden = false;
      bad.focus();
      return;
    }
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      await onSubmit(readForm(form, fields), form);
      close();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });
  document.body.append(root);
  form.querySelector('input, select, textarea')?.focus();
  return { root, form, close };
}

export function confirmDialog(message, { okLabel = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'modal-backdrop';
    root.innerHTML = `<div class="modal small" role="dialog">
      <p>${esc(message)}</p>
      <footer><button class="btn ghost" data-no>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(okLabel)}</button></footer>
    </div>`;
    const done = (v) => { root.remove(); resolve(v); };
    root.addEventListener('click', (e) => {
      if (e.target === root || e.target.closest('[data-no]')) done(false);
      if (e.target.closest('[data-yes]')) done(true);
    });
    document.body.append(root);
    root.querySelector('[data-yes]').focus();
  });
}

/** Standard page shell: header with title, subtitle and action buttons. */
export function pageHeader(title, subtitle = '', actions = '') {
  return `<div class="page-head"><div><h1>${esc(title)}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div><div class="actions">${actions}</div></div>`;
}

export const options = (rows, value, label) => rows.map((r) => ({ value: r[value], label: typeof label === 'function' ? label(r) : r[label] }));

export function errorBlock(err) {
  return `<div class="alert bad">${esc(err.message || err)}</div>`;
}
