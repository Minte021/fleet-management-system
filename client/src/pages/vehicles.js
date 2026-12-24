// Screen 4 — Vehicle Management (UC-03, FR-04, FR-05).
import { api } from '../api.js';
import { esc, table, badge, openModal, confirmDialog, pageHeader, toast } from '../ui.js';

const STATUSES = ['Available', 'In Service', 'Under Maintenance', 'Retired'];

export default {
  async render(el) {
    let vehicles = await api.get('/vehicles?all=1');
    let typeFilter = '';
    let statusFilter = '';

    const fields = [
      { name: 'plate_number', label: 'Plate number', required: true, maxlength: 20, placeholder: 'e.g. 3-A12345' },
      { name: 'vehicle_type', label: 'Type', type: 'select', required: true, options: [{ value: 'Bus', label: 'Bus' }, { value: 'Taxi', label: 'Taxi' }] },
      { name: 'capacity', label: 'Capacity (seats)', type: 'number', required: true, min: 1, step: 1 },
      { name: 'status', label: 'Status', type: 'select', required: true, placeholder: false, options: STATUSES.map((s) => ({ value: s, label: s })) },
    ];

    const draw = () => {
      const rows = vehicles.filter((v) => (!typeFilter || v.vehicle_type === typeFilter) && (!statusFilter || v.status === statusFilter));
      el.querySelector('#counts').innerHTML = STATUSES.map(
        (s) => `<button class="chip ${statusFilter === s ? 'on' : ''}" data-status="${s}">${badge(s)} <b>${vehicles.filter((v) => v.status === s && v.is_active).length}</b></button>`,
      ).join('');
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Plate', render: (v) => `<strong>${esc(v.plate_number)}</strong>` },
          { label: 'Type', render: (v) => esc(v.vehicle_type) },
          { label: 'Capacity', align: 'right', render: (v) => esc(v.capacity) },
          { label: 'Status', render: (v) => badge(v.status) + (v.is_active ? '' : ' ' + badge('Inactive')) },
          {
            label: '', align: 'right',
            render: (v) => `<div class="row-actions">
              <button class="btn sm ghost" data-edit="${v.vehicle_id}">Edit</button>
              <button class="btn sm ghost ${v.is_active ? 'danger-text' : ''}" data-toggle="${v.vehicle_id}">${v.is_active ? 'Deactivate' : 'Reactivate'}</button>
            </div>`,
          },
        ],
        rows,
        { empty: 'No vehicles match the filter.', rowClass: (v) => (v.is_active ? '' : 'dim') },
      );
    };

    el.innerHTML = `${pageHeader('Vehicle Management', 'Register buses and taxis and keep their status current.', '<button class="btn primary" data-new>+ Register vehicle</button>')}
      <div class="chips" id="counts"></div>
      <div class="card">
        <div class="toolbar">
          <select data-type><option value="">All types</option><option>Bus</option><option>Taxi</option></select>
        </div>
        <div id="list"></div>
      </div>`;
    draw();

    el.querySelector('[data-type]').addEventListener('change', (e) => { typeFilter = e.target.value; draw(); });
    el.querySelector('#counts').addEventListener('click', (e) => {
      const s = e.target.closest('[data-status]')?.dataset.status;
      if (s) { statusFilter = statusFilter === s ? '' : s; draw(); }
    });

    el.querySelector('[data-new]').addEventListener('click', () =>
      openModal({
        title: 'Register vehicle',
        fields,
        values: { status: 'Available' },
        submitLabel: 'Register',
        onSubmit: async (data) => {
          const v = await api.post('/vehicles', data);
          vehicles.unshift(v);
          draw();
          toast(`Vehicle ${v.plate_number} registered.`);
        },
      }),
    );

    el.querySelector('#list').addEventListener('click', async (e) => {
      const editId = e.target.closest('[data-edit]')?.dataset.edit;
      const toggleId = e.target.closest('[data-toggle]')?.dataset.toggle;
      if (editId) {
        const v = vehicles.find((x) => x.vehicle_id === Number(editId));
        openModal({
          title: `Edit ${v.plate_number}`,
          fields,
          values: v,
          onSubmit: async (data) => {
            Object.assign(v, await api.put(`/vehicles/${v.vehicle_id}`, data));
            draw();
            toast('Vehicle updated.');
          },
        });
      }
      if (toggleId) {
        const v = vehicles.find((x) => x.vehicle_id === Number(toggleId));
        const ok = await confirmDialog(
          v.is_active
            ? `Deactivate ${v.plate_number}? It will be marked Retired and can no longer be scheduled. Its history is kept.`
            : `Reactivate ${v.plate_number}? Set its status afterwards.`,
          { okLabel: v.is_active ? 'Deactivate' : 'Reactivate', danger: v.is_active },
        );
        if (!ok) return;
        try {
          Object.assign(v, await api.patch(`/vehicles/${v.vehicle_id}/active`, { is_active: !v.is_active }));
          draw();
        } catch (err) { toast(err.message, 'bad'); }
      }
    });
  },
};
