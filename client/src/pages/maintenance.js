// Screen 9 — Maintenance Records (UC-11, UC-12; FR-05, FR-17 to FR-19). Transport Manager: view only.
import { api, qs } from '../api.js';
import { esc, table, badge, openModal, pageHeader, toast, today, fmtDate, money, options } from '../ui.js';

const STATUSES = ['Available', 'In Service', 'Under Maintenance', 'Retired'];
const TYPES = ['Oil change', 'Brake inspection', 'Tyre replacement', 'Tyre rotation', 'Engine repair', 'Full service', 'Electrical repair', 'Body work', 'Other'];

/** Shared "record maintenance" modal (also used from Routine Services). */
export function recordMaintenanceModal({ vehicles, services = [], preset = {}, onDone }) {
  const fields = [
    { name: 'vehicle_id', label: 'Vehicle', type: 'select', required: true, numeric: true, options: options(vehicles, 'vehicle_id', (v) => `${v.plate_number} · ${v.vehicle_type} (${v.status})`) },
    { name: 'maintenance_date', label: 'Date', type: 'date', required: true, max: today() },
    { name: 'maintenance_type', label: 'Type', type: 'select', required: true, options: TYPES.map((t) => ({ value: t, label: t })) },
    { name: 'cost', label: 'Cost (ETB)', type: 'number', required: true, min: 0, step: '0.01' },
    { name: 'notes', label: 'Notes', type: 'textarea', full: true, maxlength: 2000 },
    { name: 'new_status', label: 'Set vehicle status to', type: 'select', placeholder: '— Leave unchanged —', options: STATUSES.map((s) => ({ value: s, label: s })) },
  ];
  if (services.length) {
    fields.push({
      name: 'service_id', label: 'Completes routine service', type: 'select', numeric: true, placeholder: '— None —',
      options: services.map((s) => ({ value: s.service_id, label: `${s.plate_number}: ${s.service_type} (due ${s.due_date})` })),
    });
  }
  openModal({
    title: 'Record maintenance',
    fields,
    values: { maintenance_date: today(), ...preset },
    submitLabel: 'Save record',
    wide: true,
    onSubmit: async (data) => {
      await api.post('/maintenance', data);
      toast('Maintenance recorded.');
      await onDone?.();
    },
  });
}

export default {
  async render(el, { user }) {
    const canEdit = user.role_name === 'Maintenance Staff';
    let vehicles = await api.get('/vehicles');
    let vehicleFilter = '';
    let records = [];

    const loadRecords = async () => {
      records = await api.get(`/maintenance${qs({ vehicle_id: vehicleFilter })}`);
      drawRecords();
    };

    const drawRecords = () => {
      const total = records.reduce((a, r) => a + r.cost, 0);
      el.querySelector('#total').textContent = `${records.length} record(s) · ${money(total)}`;
      el.querySelector('#records').innerHTML = table(
        [
          { label: 'Date', render: (r) => fmtDate(r.maintenance_date) },
          { label: 'Vehicle', render: (r) => `<strong>${esc(r.plate_number)}</strong>` },
          { label: 'Type', render: (r) => esc(r.maintenance_type) },
          { label: 'Cost', align: 'right', render: (r) => money(r.cost) },
          { label: 'Notes', cls: 'wrap', render: (r) => esc(r.notes || '') },
        ],
        records,
        { empty: 'No maintenance records for this selection.' },
      );
    };

    const drawStatus = () => {
      const box = el.querySelector('#status');
      if (!box) return;
      box.innerHTML = table(
        [
          { label: 'Vehicle', render: (v) => `<strong>${esc(v.plate_number)}</strong> <small class="sub">${esc(v.vehicle_type)}</small>` },
          { label: 'Status', render: (v) => badge(v.status) },
          {
            label: 'Change status', align: 'right',
            render: (v) => `<select data-vid="${v.vehicle_id}" class="sm">${STATUSES.map((s) => `<option ${s === v.status ? 'selected' : ''}>${s}</option>`).join('')}</select>`,
          },
        ],
        vehicles,
      );
    };

    el.innerHTML = `${pageHeader(
      'Maintenance Records',
      canEdit ? 'Record completed work and keep vehicle status up to date.' : 'Maintenance history for every vehicle (view only).',
      canEdit ? '<button class="btn primary" data-new>+ Record maintenance</button>' : '',
    )}
      <div class="${canEdit ? 'grid-2-1' : ''}">
        <div class="card">
          <div class="toolbar">
            <select data-filter><option value="">All vehicles</option>${vehicles.map((v) => `<option value="${v.vehicle_id}">${esc(v.plate_number)}</option>`).join('')}</select>
            <span class="muted" id="total"></span>
          </div>
          <div id="records"></div>
        </div>
        ${canEdit ? '<div class="card"><h3>Vehicle status</h3><p class="muted small">Vehicles Under Maintenance or Retired cannot be scheduled.</p><div id="status"></div></div>' : ''}
      </div>`;

    drawStatus();
    el.querySelector('[data-filter]').addEventListener('change', (e) => { vehicleFilter = e.target.value; loadRecords(); });

    if (canEdit) {
      el.querySelector('[data-new]').addEventListener('click', async () => {
        const services = await api.get('/services?status=Pending');
        recordMaintenanceModal({
          vehicles, services,
          preset: vehicleFilter ? { vehicle_id: vehicleFilter } : {},
          onDone: async () => { vehicles = await api.get('/vehicles'); drawStatus(); await loadRecords(); },
        });
      });
      el.querySelector('#status').addEventListener('change', async (e) => {
        const sel = e.target.closest('[data-vid]');
        if (!sel) return;
        const v = vehicles.find((x) => x.vehicle_id === Number(sel.dataset.vid));
        try {
          const res = await api.patch(`/vehicles/${v.vehicle_id}/status`, { status: sel.value });
          Object.assign(v, res.vehicle);
          toast(`${v.plate_number} is now ${v.status}.`);
          res.warnings.forEach((w) => toast(w, 'warn'));
        } catch (err) {
          toast(err.message, 'bad');
        }
        drawStatus();
      });
    }

    await loadRecords();
  },
};
