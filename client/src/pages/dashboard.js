// Screen 2 — Dashboard (UC-15, FR-24): vehicles by status, today's schedules, upcoming maintenance, fuel spending.
import { api } from '../api.js';
import { esc, table, badge, pageHeader, fmtDate, money } from '../ui.js';

const STATUS_ORDER = ['Available', 'In Service', 'Under Maintenance', 'Retired'];

/** Single-series bar chart of daily fuel spend, with hover tooltips (SVG). */
function fuelChart(days) {
  const W = 640, H = 220, padL = 56, padR = 8, padT = 12, padB = 28;
  const max = Math.max(...days.map((d) => d.total_cost), 1);
  const nice = (() => {
    const p = 10 ** Math.floor(Math.log10(max));
    return Math.ceil(max / p / (max / p > 5 ? 2 : 1)) * p * (max / p > 5 ? 2 : 1);
  })();
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const slot = plotW / days.length;
  const barW = Math.max(4, slot - 2 - slot * 0.3);
  const y = (v) => padT + plotH - (v / nice) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * nice);
  const short = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : String(v));

  const bars = days
    .map((d, i) => {
      const x = padL + i * slot + (slot - barW) / 2;
      const h = Math.max(0, padT + plotH - y(d.total_cost));
      const r = Math.min(4, h, barW / 2);
      const top = padT + plotH - h;
      // Rounded top only; anchored flat to the baseline.
      const path = h > 0
        ? `M${x},${padT + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${padT + plotH} Z`
        : '';
      const label = i % 2 === (days.length - 1) % 2 ? `<text x="${x + barW / 2}" y="${H - 8}" class="axis" text-anchor="middle">${Number(d.day.slice(8))}</text>` : '';
      return `<g class="bar-g" data-i="${i}">
        <rect class="hit" x="${padL + i * slot}" y="${padT}" width="${slot}" height="${plotH}" fill="transparent"/>
        ${path ? `<path d="${path}" class="bar"/>` : ''}
        ${label}
      </g>`;
    })
    .join('');

  return `<div class="chart-wrap">
    <svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Daily fuel spending, last 14 days">
      ${ticks.map((t) => `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${padL - 8}" y="${y(t) + 4}" class="axis" text-anchor="end">${short(t)}</text>`).join('')}
      ${bars}
    </svg>
    <div class="tooltip" hidden></div>
  </div>`;
}

function wireTooltip(root, days) {
  const wrap = root.querySelector('.chart-wrap');
  if (!wrap) return;
  const tip = wrap.querySelector('.tooltip');
  wrap.addEventListener('mousemove', (e) => {
    const g = e.target.closest('.bar-g');
    wrap.querySelectorAll('.bar-g.on').forEach((x) => x !== g && x.classList.remove('on'));
    if (!g) { tip.hidden = true; return; }
    g.classList.add('on');
    const d = days[Number(g.dataset.i)];
    tip.innerHTML = `<strong>${fmtDate(d.day)}</strong><span>${money(d.total_cost)}</span>`;
    tip.hidden = false;
    const r = wrap.getBoundingClientRect();
    const x = Math.min(e.clientX - r.left + 12, r.width - tip.offsetWidth - 4);
    tip.style.left = `${x}px`;
    tip.style.top = `${e.clientY - r.top - 44}px`;
  });
  wrap.addEventListener('mouseleave', () => {
    tip.hidden = true;
    wrap.querySelectorAll('.bar-g.on').forEach((x) => x.classList.remove('on'));
  });
}

export default {
  async render(el) {
    const d = await api.get('/dashboard');
    const fuelTotal14 = d.fuel_last_14_days.reduce((a, x) => a + x.total_cost, 0);
    const unassigned = d.todays_schedules.filter((s) => !s.vehicle_id || !s.drivers.length).length;

    el.innerHTML = `${pageHeader('Dashboard', `Fleet overview for ${fmtDate(d.date)}`, '<a class="btn ghost" href="#/reports">Open reports</a>')}
      <div class="tiles">
        ${STATUS_ORDER.map((s) => `<div class="tile"><span class="tile-label">${badge(s)}</span><b>${d.vehicles_by_status[s] || 0}</b><small>of ${d.total_vehicles} vehicles</small></div>`).join('')}
      </div>
      <div class="tiles three">
        <div class="tile hero"><span class="tile-label">Fuel spend this month</span><b>${money(d.fuel_this_month.total_cost)}</b><small>${Number(d.fuel_this_month.total_litres).toLocaleString()} litres</small></div>
        <div class="tile hero"><span class="tile-label">Schedules today</span><b>${d.schedule_counts.total}</b><small>${unassigned ? `<span class="warn-text">${unassigned} missing vehicle or driver</span>` : 'all fully assigned'}</small></div>
        <div class="tile hero ${d.overdue_count ? 'alert-tile' : ''}"><span class="tile-label">Overdue services</span><b>${d.overdue_count}</b><small>${d.upcoming_services.length - d.overdue_count} more due in 14 days</small></div>
      </div>

      <div class="grid-2-1">
        <div class="card">
          <div class="card-head"><h3>Fuel spending — last 14 days</h3>
            <div class="seg small"><button class="on" data-view="chart">Chart</button><button data-view="table">Table</button></div></div>
          <p class="muted small">ETB per day · ${money(fuelTotal14)} total</p>
          <div id="fuel-view"></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Upcoming maintenance</h3><span class="muted small">next 14 days</span></div>
          ${d.upcoming_services.length
            ? `<ul class="list">${d.upcoming_services
                .map((s) => `<li class="${s.overdue ? 'bad' : ''}"><div><strong>${esc(s.plate_number)}</strong> · ${esc(s.service_type)}</div>
                  <span>${s.overdue ? badge('Overdue') : ''} ${fmtDate(s.due_date)}</span></li>`)
                .join('')}</ul>`
            : '<div class="empty">Nothing due.</div>'}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Today's schedules</h3><a href="#/availability" class="small">Schedules & availability →</a></div>
        ${table(
          [
            { label: 'Time', render: (s) => `<strong>${esc(s.start_time)}–${esc(s.end_time)}</strong>` },
            { label: 'Route', render: (s) => esc(s.route_name) },
            { label: 'Vehicle', render: (s) => (s.plate_number ? esc(s.plate_number) : badge('Unassigned')) },
            { label: 'Driver(s)', render: (s) => (s.drivers.length ? s.drivers.map((x) => esc(x.full_name)).join(', ') : badge('Unassigned')) },
          ],
          d.todays_schedules,
          { empty: 'No schedules today.' },
        )}
      </div>`;

    const view = el.querySelector('#fuel-view');
    const show = (mode) => {
      view.innerHTML = mode === 'chart'
        ? fuelChart(d.fuel_last_14_days)
        : table(
            [
              { label: 'Date', render: (x) => fmtDate(x.day) },
              { label: 'Fuel spend', align: 'right', render: (x) => money(x.total_cost) },
            ],
            d.fuel_last_14_days,
          );
      if (mode === 'chart') wireTooltip(view, d.fuel_last_14_days);
      el.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === mode));
    };
    el.querySelector('.seg').addEventListener('click', (e) => {
      const m = e.target.closest('[data-view]')?.dataset.view;
      if (m) show(m);
    });
    show('chart');
  },
};
