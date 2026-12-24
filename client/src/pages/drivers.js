// Screen 7 — Driver Management (UC-07, FR-12, FR-16 warning).
import { api } from '../api.js';
import { esc, table, badge, openModal, pageHeader, toast, today, addDays, fmtDate } from '../ui.js';

export const licenceState = (d) => {
  if (d.licence_expiry_date < today()) return 'Expired';
  if (d.licence_expiry_date <= addDays(today(), 30)) return 'Expiring soon';
  return 'Valid';
};

export default {
  async render(el) {
    const drivers = await api.get('/drivers');

    const licenceFields = [
      { name: 'licence_number', label: 'Licence number', required: true, maxlength: 30 },
      { name: 'licence_expiry_date', label: 'Licence expiry date', type: 'date', required: true },
      { name: 'phone', label: 'Phone', type: 'tel', maxlength: 20, placeholder: '+251 9..' },
    ];

    const draw = () => {
      const expired = drivers.filter((d) => licenceState(d) === 'Expired');
      el.querySelector('#warn').innerHTML = expired.length
        ? `<div class="alert bad"><strong>Licence expired:</strong> ${expired.map((d) => esc(d.full_name)).join(', ')}. These drivers cannot be assigned to shifts until their licence is renewed.</div>`
        : '';
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Name', render: (d) => `<strong>${esc(d.full_name)}</strong><small class="sub">${esc(d.username)}</small>` },
          { label: 'Phone', render: (d) => esc(d.phone || '—') },
          { label: 'Licence no.', render: (d) => `<code>${esc(d.licence_number)}</code>` },
          { label: 'Expiry', render: (d) => `${fmtDate(d.licence_expiry_date)} ${badge(licenceState(d))}` },
          { label: 'Account', render: (d) => badge(d.is_active ? 'Active' : 'Inactive') },
          { label: '', align: 'right', render: (d) => `<button class="btn sm ghost" data-edit="${d.driver_id}">Edit</button>` },
        ],
        drivers,
        { empty: 'No drivers registered yet.', rowClass: (d) => (licenceState(d) === 'Expired' ? 'row-bad' : '') },
      );
    };

    el.innerHTML = `${pageHeader('Driver Management', 'Driver records and licence details. Expired licences block shift assignment.', '<button class="btn primary" data-new>+ Register driver</button>')}
      <div id="warn"></div>
      <div class="card"><div id="list"></div></div>`;
    draw();

    el.querySelector('[data-new]').addEventListener('click', async () => {
      const users = await api.get('/drivers/unlinked-users');
      if (!users.length) {
        toast('Every Driver account already has a driver record. Ask the administrator to create a new Driver account first.', 'warn');
        return;
      }
      openModal({
        title: 'Register driver',
        intro: '<p class="muted">Choose a user account with the Driver role, then enter the licence details.</p>',
        fields: [
          { name: 'user_id', label: 'Driver account', type: 'select', required: true, numeric: true, full: true, options: users.map((u) => ({ value: u.user_id, label: `${u.full_name} (${u.username})` })) },
          ...licenceFields,
        ],
        submitLabel: 'Register',
        onSubmit: async (data) => {
          drivers.push(await api.post('/drivers', data));
          drivers.sort((a, b) => a.full_name.localeCompare(b.full_name));
          draw();
          toast('Driver registered.');
        },
      });
    });

    el.querySelector('#list').addEventListener('click', (e) => {
      const id = e.target.closest('[data-edit]')?.dataset.edit;
      if (!id) return;
      const d = drivers.find((x) => x.driver_id === Number(id));
      openModal({
        title: `Edit ${d.full_name}`,
        fields: licenceFields,
        values: d,
        onSubmit: async (data) => {
          Object.assign(d, await api.put(`/drivers/${d.driver_id}`, data));
          draw();
          toast('Driver updated.');
        },
      });
    });
  },
};
