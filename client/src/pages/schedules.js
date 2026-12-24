// Screen 6 — Schedules and Vehicle Assignment (UC-05, UC-06, UC-17; FR-07 to FR-10).
import { api, qs } from '../api.js';
import { esc, table, badge, openModal, confirmDialog, pageHeader, toast, options, today, addDays, fmtDate } from '../ui.js';

/** Fill a vehicle <select> with availability for the window; unavailable vehicles are shown but disabled. */
export async function fillVehicleSelect(select, { date, start, end, current }) {
  if (!date || !start || !end || end <= start) {
    select.innerHTML = '<option value="">Set date and times first</option>';
    return;
  }
  const list = await api.get(`/schedules/availability${qs({ date, start, end })}`);
  const reason = (v) => {
    if (v.status === 'Under Maintenance' || v.status === 'Retired') return v.status;
    if (v.busy) return 'booked: ' + v.bookings.map((b) => `${b.start_time.slice(0, 5)}–${b.end_time.slice(0, 5)}`).join(', ');
    return '';
  };
  select.innerHTML =
    '<option value="">— No vehicle yet —</option>' +
    list
      .map((v) => {
        const mine = current && v.vehicle_id === current;
        const ok = v.available || mine;
        const r = mine ? 'current' : reason(v);
        return `<option value="${v.vehicle_id}" ${ok ? '' : 'disabled'} ${mine ? 'selected' : ''}>${esc(v.plate_number)} · ${esc(v.vehicle_type)} ${v.capacity} seats${r ? ` (${esc(r)})` : ''}</option>`;
      })
      .join('');
}

export default {
  async render(el) {
    const routes = await api.get('/routes');
    let date = today();
    let schedules = [];

    const scheduleFields = [
      { name: 'route_id', label: 'Route', type: 'select', required: true, numeric: true, options: options(routes, 'route_id', 'route_name'), full: true },
      { name: 'schedule_date', label: 'Date', type: 'date', required: true },
      { name: 'start_time', label: 'Start', type: 'time', required: true },
      { name: 'end_time', label: 'End', type: 'time', required: true },
      { name: 'vehicle_id', label: 'Vehicle', type: 'select', numeric: true, options: [], placeholder: 'Set date and times first', full: true, hint: 'Only vehicles that are free and not under maintenance can be chosen.' },
    ];

    const wireVehiclePicker = (form, current) => {
      const refresh = () =>
        fillVehicleSelect(form.vehicle_id, {
          date: form.schedule_date.value, start: form.start_time.value, end: form.end_time.value, current,
        }).catch(() => {});
      ['schedule_date', 'start_time', 'end_time'].forEach((n) => form[n].addEventListener('change', refresh));
      refresh();
    };

    const load = async () => {
      schedules = await api.get(`/schedules${qs({ from: date, to: date })}`);
      draw();
    };

    const draw = () => {
      el.querySelector('#day').value = date;
      el.querySelector('#day-label').textContent = date === today() ? 'Today' : fmtDate(date);
      const unassigned = schedules.filter((s) => !s.vehicle_id).length;
      el.querySelector('#summary').innerHTML = `${schedules.length} schedule(s) · ${unassigned ? `<span class="warn-text">${unassigned} without vehicle</span>` : 'all have vehicles'}`;
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Time', render: (s) => `<strong>${esc(s.start_time)}–${esc(s.end_time)}</strong>` },
          { label: 'Route', render: (s) => `${esc(s.route_name)}<small class="sub">${esc(s.start_point)} → ${esc(s.end_point)}</small>` },
          { label: 'Vehicle', render: (s) => (s.plate_number ? `<strong>${esc(s.plate_number)}</strong> <small class="sub">${esc(s.vehicle_type)}</small>` : badge('Unassigned')) },
          { label: 'Driver(s)', render: (s) => (s.drivers.length ? s.drivers.map((d) => esc(d.full_name)).join(', ') : '<span class="muted">—</span>') },
          {
            label: '', align: 'right',
            render: (s) => `<div class="row-actions">
              <button class="btn sm ${s.vehicle_id ? 'ghost' : 'primary'}" data-assign="${s.schedule_id}">${s.vehicle_id ? 'Change vehicle' : 'Assign vehicle'}</button>
              <button class="btn sm ghost" data-edit="${s.schedule_id}">Edit</button>
              <button class="btn sm ghost danger-text" data-del="${s.schedule_id}">Delete</button>
            </div>`,
          },
        ],
        schedules,
        { empty: 'No schedules on this day.' },
      );
    };

    el.innerHTML = `${pageHeader('Schedules & Vehicle Assignment', 'Create schedules and assign vehicles. Overlaps and unavailable vehicles are blocked automatically.', '<button class="btn primary" data-new>+ New schedule</button>')}
      <div class="card">
        <div class="toolbar">
          <div class="day-nav">
            <button class="btn ghost sm" data-shift="-1" aria-label="Previous day">‹</button>
            <input type="date" id="day" />
            <button class="btn ghost sm" data-shift="1" aria-label="Next day">›</button>
            <button class="btn ghost sm" data-today>Today</button>
            <strong id="day-label"></strong>
          </div>
          <span class="muted" id="summary"></span>
        </div>
        <div id="list"></div>
      </div>`;

    el.querySelector('#day').addEventListener('change', (e) => { if (e.target.value) { date = e.target.value; load(); } });
    el.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => { date = addDays(date, Number(b.dataset.shift)); load(); }));
    el.querySelector('[data-today]').addEventListener('click', () => { date = today(); load(); });

    el.querySelector('[data-new]').addEventListener('click', () => {
      const { form } = openModal({
        title: 'New schedule',
        fields: scheduleFields,
        values: { schedule_date: date, start_time: '08:00', end_time: '10:00' },
        submitLabel: 'Create schedule',
        onSubmit: async (data) => {
          const s = await api.post('/schedules', data);
          toast(`Schedule created${s.plate_number ? ` with ${s.plate_number}` : ''}.`);
          date = s.schedule_date;
          await load();
        },
      });
      wireVehiclePicker(form);
    });

    el.querySelector('#list').addEventListener('click', async (e) => {
      const find = (attr) => schedules.find((s) => s.schedule_id === Number(e.target.closest(`[${attr}]`)?.getAttribute(attr)));
      const assign = find('data-assign');
      const edit = find('data-edit');
      const del = find('data-del');

      if (assign) {
        const { form } = openModal({
          title: `Assign vehicle — ${assign.route_name}`,
          intro: `<p>${fmtDate(assign.schedule_date)}, ${esc(assign.start_time)}–${esc(assign.end_time)}</p>`,
          fields: [{ name: 'vehicle_id', label: 'Vehicle', type: 'select', required: true, numeric: true, options: [], full: true }],
          submitLabel: 'Assign',
          onSubmit: async ({ vehicle_id }) => {
            await api.put(`/schedules/${assign.schedule_id}/vehicle`, { vehicle_id });
            toast('Vehicle assigned.');
            await load();
          },
        });
        await fillVehicleSelect(form.vehicle_id, { date: assign.schedule_date, start: assign.start_time, end: assign.end_time, current: assign.vehicle_id });
        if (assign.vehicle_id) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn ghost danger-text';
          btn.textContent = 'Remove vehicle';
          btn.style.marginRight = 'auto';
          btn.addEventListener('click', async () => {
            await api.del(`/schedules/${assign.schedule_id}/vehicle`);
            form.closest('.modal-backdrop').remove();
            toast('Vehicle removed from schedule.');
            load();
          });
          form.querySelector('footer').prepend(btn);
        }
      }

      if (edit) {
        const { form } = openModal({
          title: 'Edit schedule',
          fields: scheduleFields,
          values: edit,
          onSubmit: async (data) => {
            await api.put(`/schedules/${edit.schedule_id}`, data);
            toast('Schedule updated.');
            await load();
          },
        });
        wireVehiclePicker(form, edit.vehicle_id);
      }

      if (del) {
        const extra = del.vehicle_id || del.drivers.length ? ' Its vehicle and driver assignments will also be removed.' : '';
        if (!(await confirmDialog(`Delete the ${del.start_time} ${del.route_name} schedule?${extra}`, { okLabel: 'Delete', danger: true }))) return;
        try {
          await api.del(`/schedules/${del.schedule_id}`);
          toast('Schedule deleted.');
          load();
        } catch (err) { toast(err.message, 'bad'); }
      }
    });

    await load();
  },
};
