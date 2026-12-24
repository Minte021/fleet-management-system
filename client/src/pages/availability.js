// Screen 13 — Schedules and Vehicle Availability (UC-14, FR-11). Transport Manager, read only.
import { api, qs } from '../api.js';
import { esc, table, badge, pageHeader, today, addDays, fmtDate } from '../ui.js';

export default {
  async render(el) {
    let date = today();
    let start = '06:00';
    let end = '22:00';

    const load = async () => {
      if (end <= start) {
        el.querySelector('#avail').innerHTML = '<div class="alert warn">End time must be after start time.</div>';
        return;
      }
      const [schedules, vehicles] = await Promise.all([
        api.get(`/schedules${qs({ from: date, to: date })}`),
        api.get(`/schedules/availability${qs({ date, start, end })}`),
      ]);
      el.querySelector('#day').value = date;
      el.querySelector('#day-label').textContent = date === today() ? 'Today' : fmtDate(date);

      const free = vehicles.filter((v) => v.available).length;
      el.querySelector('#avail-sum').textContent = `${free} of ${vehicles.length} vehicles free ${start}–${end}`;
      el.querySelector('#avail').innerHTML = table(
        [
          { label: 'Vehicle', render: (v) => `<strong>${esc(v.plate_number)}</strong> <small class="sub">${esc(v.vehicle_type)} · ${v.capacity} seats</small>` },
          { label: 'Status', render: (v) => badge(v.status) },
          {
            label: 'Bookings this day',
            render: (v) => (v.bookings.length
              ? v.bookings.map((b) => `<span class="pill">${esc(b.start_time.slice(0, 5))}–${esc(b.end_time.slice(0, 5))} ${esc(b.route_name)}</span>`).join(' ')
              : '<span class="muted">none</span>'),
          },
          { label: 'In window', render: (v) => (v.available ? '<span class="ok-text">● Free</span>' : '<span class="bad-text">● Unavailable</span>') },
        ],
        vehicles,
      );

      el.querySelector('#sched').innerHTML = table(
        [
          { label: 'Time', render: (s) => `<strong>${esc(s.start_time)}–${esc(s.end_time)}</strong>` },
          { label: 'Route', render: (s) => esc(s.route_name) },
          { label: 'Vehicle', render: (s) => (s.plate_number ? esc(s.plate_number) : badge('Unassigned')) },
          { label: 'Driver(s)', render: (s) => (s.drivers.length ? s.drivers.map((d) => esc(d.full_name)).join(', ') : badge('Unassigned')) },
        ],
        schedules,
        { empty: 'No schedules on this day.' },
      );
    };

    el.innerHTML = `${pageHeader('Schedules & Availability', 'See which vehicles are free and how the day is covered.')}
      <div class="card">
        <div class="toolbar">
          <div class="day-nav">
            <button class="btn ghost sm" data-shift="-1">‹</button>
            <input type="date" id="day" />
            <button class="btn ghost sm" data-shift="1">›</button>
            <button class="btn ghost sm" data-today>Today</button>
            <strong id="day-label"></strong>
          </div>
          <div class="day-nav">
            <label class="inline">From <input type="time" id="start" value="${start}"/></label>
            <label class="inline">to <input type="time" id="end" value="${end}"/></label>
          </div>
        </div>
        <div class="card-head"><h3>Vehicle availability</h3><span class="muted small" id="avail-sum"></span></div>
        <div id="avail"></div>
      </div>
      <div class="card"><h3>Schedules</h3><div id="sched"></div></div>`;

    el.querySelector('#day').addEventListener('change', (e) => { if (e.target.value) { date = e.target.value; load(); } });
    el.querySelectorAll('[data-shift]').forEach((b) => b.addEventListener('click', () => { date = addDays(date, Number(b.dataset.shift)); load(); }));
    el.querySelector('[data-today]').addEventListener('click', () => { date = today(); load(); });
    el.querySelector('#start').addEventListener('change', (e) => { start = e.target.value; load(); });
    el.querySelector('#end').addEventListener('change', (e) => { end = e.target.value; load(); });
    await load();
  },
};
