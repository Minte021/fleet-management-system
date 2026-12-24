// Screen 10 — Routine Service Scheduling (UC-10, FR-20): plan servicing, see upcoming and overdue.
import { api } from '../api.js';
import { esc, table, badge, openModal, pageHeader, toast, today, fmtDate, options, confirmDialog } from '../ui.js';
import { recordMaintenanceModal } from './maintenance.js';

const TYPES = ['Oil change', 'Brake inspection', 'Tyre rotation', 'Full service', 'Annual inspection', 'Other'];

const dueText = (s) => {
  if (s.status === 'Completed') return badge('Completed');
  if (s.overdue) return `${badge('Overdue')} <small class="sub bad-text">${-s.days_until_due} day(s) late</small>`;
  if (s.days_until_due === 0) return `${badge('Pending')} <small class="sub warn-text">due today</small>`;
  return `${badge('Pending')} <small class="sub">in ${s.days_until_due} day(s)</small>`;
};

export default {
  async render(el) {
    const vehicles = await api.get('/vehicles');
    let services = [];
    let show = 'Pending';

    const load = async () => {
      services = await api.get('/services');
      draw();
    };

    const draw = () => {
      const pending = services.filter((s) => s.status === 'Pending');
      const overdue = pending.filter((s) => s.overdue);
      const week = pending.filter((s) => !s.overdue && s.days_until_due <= 7);
      el.querySelector('#stats').innerHTML = `
        <div class="stat bad"><b>${overdue.length}</b><span>Overdue</span></div>
        <div class="stat warn"><b>${week.length}</b><span>Due within 7 days</span></div>
        <div class="stat"><b>${pending.length}</b><span>Pending total</span></div>`;
      const rows = show === 'All' ? services : services.filter((s) => s.status === show);
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Due date', render: (s) => `<strong>${fmtDate(s.due_date)}</strong>` },
          { label: 'Vehicle', render: (s) => `${esc(s.plate_number)} <small class="sub">${esc(s.vehicle_type)}</small>` },
          { label: 'Service', render: (s) => esc(s.service_type) },
          { label: 'Status', render: dueText },
          {
            label: '', align: 'right',
            render: (s) => (s.status === 'Pending'
              ? `<div class="row-actions"><button class="btn sm primary" data-record="${s.service_id}">Record work</button><button class="btn sm ghost" data-complete="${s.service_id}">Mark done</button></div>`
              : ''),
          },
        ],
        rows,
        { empty: show === 'Pending' ? 'No pending services. Schedule one.' : 'Nothing here.', rowClass: (s) => (s.overdue ? 'row-bad' : '') },
      );
      el.querySelectorAll('[data-show]').forEach((b) => b.classList.toggle('on', b.dataset.show === show));
    };

    el.innerHTML = `${pageHeader('Routine Services', 'Plan servicing ahead so nothing is missed.', '<button class="btn primary" data-new>+ Schedule service</button>')}
      <div class="stats" id="stats"></div>
      <div class="card">
        <div class="toolbar"><div class="seg">${['Pending', 'Completed', 'All'].map((s) => `<button data-show="${s}">${s}</button>`).join('')}</div></div>
        <div id="list"></div>
      </div>`;

    el.querySelector('.seg').addEventListener('click', (e) => {
      const s = e.target.closest('[data-show]')?.dataset.show;
      if (s) { show = s; draw(); }
    });

    el.querySelector('[data-new]').addEventListener('click', () =>
      openModal({
        title: 'Schedule routine service',
        fields: [
          { name: 'vehicle_id', label: 'Vehicle', type: 'select', required: true, numeric: true, options: options(vehicles, 'vehicle_id', (v) => `${v.plate_number} · ${v.vehicle_type}`), full: true },
          { name: 'service_type', label: 'Service type', type: 'select', required: true, options: TYPES.map((t) => ({ value: t, label: t })) },
          { name: 'due_date', label: 'Due date', type: 'date', required: true, min: today() },
        ],
        submitLabel: 'Schedule',
        onSubmit: async (data) => {
          await api.post('/services', data);
          toast('Service scheduled.');
          await load();
        },
      }),
    );

    el.querySelector('#list').addEventListener('click', async (e) => {
      const recId = e.target.closest('[data-record]')?.dataset.record;
      const doneId = e.target.closest('[data-complete]')?.dataset.complete;
      if (recId) {
        const s = services.find((x) => x.service_id === Number(recId));
        recordMaintenanceModal({
          vehicles,
          services: services.filter((x) => x.status === 'Pending'),
          preset: { vehicle_id: s.vehicle_id, service_id: s.service_id, maintenance_type: TYPES.includes(s.service_type) ? s.service_type : 'Other' },
          onDone: load,
        });
      }
      if (doneId) {
        if (!(await confirmDialog('Mark this service as completed without recording maintenance details?', { okLabel: 'Mark done' }))) return;
        await api.patch(`/services/${doneId}/complete`);
        toast('Service marked completed.');
        load();
      }
    });

    await load();
  },
};
