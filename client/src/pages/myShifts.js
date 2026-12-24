// Screen 12 — My Shifts (UC-09, FR-15).
import { api, qs } from '../api.js';
import { esc, pageHeader, today, addDays, fmtDate, badge } from '../ui.js';
import { licenceState } from './drivers.js';

export default {
  async render(el) {
    let range = 'upcoming';

    const load = async () => {
      const t = today();
      const params = range === 'upcoming' ? { from: t, to: addDays(t, 30) } : { from: addDays(t, -30), to: addDays(t, -1) };
      const { driver, shifts } = await api.get(`/shifts/mine${qs(params)}`);
      draw(driver, range === 'past' ? shifts.reverse() : shifts);
    };

    const draw = (driver, shifts) => {
      const lic = licenceState(driver);
      el.querySelector('#licence').innerHTML =
        lic === 'Valid'
          ? `<span class="muted">Licence ${esc(driver.licence_number)} valid until ${fmtDate(driver.licence_expiry_date)}</span>`
          : `<div class="alert ${lic === 'Expired' ? 'bad' : 'warn'}">Your licence ${lic === 'Expired' ? 'expired' : 'expires'} on ${fmtDate(driver.licence_expiry_date)}. ${lic === 'Expired' ? 'You cannot be assigned new shifts until it is renewed.' : 'Renew it soon.'}</div>`;

      const byDay = {};
      for (const s of shifts) (byDay[s.schedule_date] ||= []).push(s);
      const days = Object.keys(byDay);
      el.querySelector('#list').innerHTML = days.length
        ? days
            .map(
              (d) => `<section class="day-group">
                <h3>${d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : ''} <span class="muted">${fmtDate(d)}</span></h3>
                ${byDay[d]
                  .map(
                    (s) => `<div class="shift-card">
                      <div class="shift-time">${esc(s.start_time)}<small>to ${esc(s.end_time)}</small></div>
                      <div class="shift-body"><strong>${esc(s.route_name)}</strong><span class="muted">${esc(s.start_point)} → ${esc(s.end_point)}</span></div>
                      <div class="shift-vehicle">${s.plate_number ? `<strong>${esc(s.plate_number)}</strong><small>${esc(s.vehicle_type)}</small>` : badge('Unassigned')}</div>
                    </div>`,
                  )
                  .join('')}
              </section>`,
            )
            .join('')
        : `<div class="empty">${range === 'upcoming' ? 'No shifts assigned in the next 30 days.' : 'No shifts in the last 30 days.'}</div>`;
      el.querySelectorAll('[data-range]').forEach((b) => b.classList.toggle('on', b.dataset.range === range));
    };

    el.innerHTML = `${pageHeader('My Shifts', 'Your assigned working schedule.')}
      <div id="licence"></div>
      <div class="card">
        <div class="toolbar"><div class="seg"><button data-range="upcoming">Upcoming</button><button data-range="past">Past 30 days</button></div></div>
        <div id="list"></div>
      </div>`;
    el.querySelector('.seg').addEventListener('click', (e) => {
      const r = e.target.closest('[data-range]')?.dataset.range;
      if (r) { range = r; load(); }
    });
    await load();
  },
};
