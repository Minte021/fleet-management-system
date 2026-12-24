// Screen 15 — Change Password (UC-01, FR-03).
import { api } from '../api.js';
import { pageHeader, formFields, toast } from '../ui.js';

const fields = [
  { name: 'current_password', label: 'Current password', type: 'password', required: true, autocomplete: 'current-password', full: true },
  { name: 'new_password', label: 'New password', type: 'password', required: true, autocomplete: 'new-password', hint: 'At least 8 characters, with letters and numbers.', full: true },
  { name: 'confirm', label: 'Confirm new password', type: 'password', required: true, autocomplete: 'new-password', full: true },
];

export default {
  render(el) {
    el.innerHTML = `${pageHeader('Change Password', 'Keep your account protected.')}
      <form class="card narrow" novalidate>
        <div class="form-grid">${formFields(fields)}</div>
        <div class="form-error" hidden></div>
        <div class="form-actions"><button class="btn primary" type="submit">Update password</button></div>
      </form>`;
    const form = el.querySelector('form');
    const err = el.querySelector('.form-error');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      const cur = form.current_password.value;
      const nw = form.new_password.value;
      let msg = null;
      if (!cur || !nw) msg = 'Fill in all fields.';
      else if (nw !== form.confirm.value) msg = 'The new passwords do not match.';
      else if (nw.length < 8 || !/[A-Za-z]/.test(nw) || !/\d/.test(nw)) msg = 'Password must be at least 8 characters with letters and numbers.';
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      try {
        await api.put('/auth/password', { current_password: cur, new_password: nw });
        form.reset();
        toast('Password changed.');
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      }
    });
  },
};
