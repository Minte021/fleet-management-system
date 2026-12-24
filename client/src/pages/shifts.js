// Screen 8 — Driver Shift Assignment (UC-08, UC-18; FR-13, FR-14, FR-16).
import { api, qs } from '../api.js';
import { esc, table, badge, openModal, confirmDialog, pageHeader, toast, today, addDays, fmtDate } from '../ui.js';
import { licenceState } from './drivers.js';

export default {
  async render(el) {
    const drivers = await api.get('/drivers');
    let date = today();
    let schedules = [];
    let shifts = [];

    const load = async () => {
      [schedules, shifts] = await Promise.all([
        api.get(`/schedules${qs({ from: date, to: date })}`),
        api.get(`/shifts${qs({ from: date, to: date })}`),
      ]);
      draw();
    };

    // Busy windows per driver for the selected day, used to label options.
    const driverNote = (d, s) => {
      if (d.licence_expiry_date < s.schedule_date) return 'licence expired';
      if (!d.is_active) return 'inactive';
      const clash = shifts.find(
        (x) => x.driver_id === d.driver_id && x.schedule_id !== s.schedule_id && x.start_time < s.end_time && x.end_time > s.start_time,
      );
      if (clash) return `busy ${clash.start_time}–${clash.end_time}`;
      if (s.drivers.some((x) => x.driver_id === d.driver_id)) return 'already on this schedule';
      return '';
    };

    const draw = () => {
      el.querySelector('#day').value = date;
      el.querySelector('#day-label').textContent = date === today() ? 'Today' : fmtDate(date);
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Time', render: (s) => `<strong>${esc(s.start_time)}–${esc(s.end_time)}</strong>` },
          { label: 'Route', render: (s) => esc(s.route_name) },
          { label: 'Vehicle', render: (s) => (s.plate_number ? esc(s.plate_number) : badge('Unassigned')) },
          {
            label: 'Driver(s)',
            render: (s) =>
              s.drivers.length
                ? s.drivers.map((d) => `<span class="pill">${esc(d.full_name)} <button class="x" title="Remove" data-remove="${d.shift_id}">×</button></span>`).join(' ')
                : badge('Unassigned'),
          },
          { label: '', align: 'right', render: (s) => `<button class="btn sm ${s.drivers.length ? 'ghost' : 'primary'}" data-assign="${s.schedule_id}">Assign driver</button>` },
        ],
        schedules,
        { empty: 'No schedules on this day. Create schedules first on the Schedules screen.' },
      );
    };

    const expired = drivers.filter((d) => licenceState(d) === 'Expired');
    el.innerHTML = `${pageHeader('Driver Shift Assignment', 'Assign drivers to schedules. Overlapping shifts and expired licences are refused.')}
      ${expired.length ? `<div class="alert warn">Licence expired — cannot be assigned: ${expired.map((d) => esc(d.full_name)).join(', ')}.</div>` : ''}
      <div class="card">
        <div class="toolbar">
          <div class="day-nav">
            <button class="btn ghost sm" data-shift="-1">‹</button>
            <input type="date" id="day" />
            <button class="btn ghost sm" data-shift="1">›</button>
            <button class="btn ghost sm" data-today>Today</button>
            <strong id="day-label"></strong>
          </div>
        </div>
        <div id="list"></div>
      </div>`;

    el.querySelector('#day').addEventListener('change', (e) => { if (e.target.value) { date = e.target.value; load(); } });
    el.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => { date = addDays(date, Number(b.dataset.shift)); load(); }));
    el.querySelector('[data-today]').addEventListener('click', () => { date = today(); load(); });

    el.querySelector('#list').addEventListener('click', async (e) => {
      const removeId = e.target.closest('[data-remove]')?.dataset.remove;
      if (removeId) {
        const shift = shifts.find((x) => x.shift_id === Number(removeId));
        if (!(await confirmDialog(`Remove ${shift?.driver_name || 'this driver'} from the shift?`, { okLabel: 'Remove', danger: true }))) return;
        await api.del(`/shifts/${removeId}`);
        toast('Driver removed from shift.');
        return load();
      }
      const sid = e.target.closest('[data-assign]')?.dataset.assign;
      if (!sid) return;
      const s = schedules.find((x) => x.schedule_id === Number(sid));
      openModal({
        title: `Assign driver — ${s.route_name}`,
        intro: `<p>${fmtDate(s.schedule_date)}, ${esc(s.start_time)}–${esc(s.end_time)}${s.plate_number ? ` · ${esc(s.plate_number)}` : ''}</p>`,
        fields: [
          {
            name: 'driver_id', label: 'Driver', type: 'select', required: true, numeric: true, full: true,
            options: drivers.map((d) => {
              const note = driverNote(d, s);
              return { value: d.driver_id, label: `${d.full_name}${note ? ` (${note})` : ''}`, disabled: !!note };
            }),
            hint: 'Drivers who are busy or whose licence has expired cannot be selected.',
          },
        ],
        submitLabel: 'Assign',
        onSubmit: async ({ driver_id }) => {
          await api.post('/shifts', { schedule_id: s.schedule_id, driver_id });
          toast('Driver assigned.');
          await load();
        },
      });
    });

    await load();
  },
};
