// Screen 14 — Reports (UC-16; FR-23, FR-25, FR-26): fuel, maintenance and schedule reports with CSV/PDF export.
import { api, qs, download } from '../api.js';
import { esc, pageHeader, today, addDays, money, toast } from '../ui.js';

const TYPES = [
  { value: 'fuel', label: 'Fuel expenses by vehicle' },
  { value: 'fuel-detail', label: 'Fuel purchases (detail)' },
  { value: 'maintenance', label: 'Maintenance records' },
  { value: 'schedules', label: 'Schedules' },
];

const PRESETS = [
  ['7d', 'Last 7 days', () => [addDays(today(), -6), today()]],
  ['30d', 'Last 30 days', () => [addDays(today(), -29), today()]],
  ['month', 'This month', () => [`${today().slice(0, 7)}-01`, today()]],
  ['all', 'All time', () => ['', '']],
];

export default {
  async render(el) {
    const vehicles = await api.get('/vehicles?all=1');
    const state = { type: 'fuel', from: addDays(today(), -29), to: today(), vehicle_id: '' };

    el.innerHTML = `${pageHeader('Reports', 'Operational reports on fuel, maintenance and schedules. Export to CSV or PDF.')}
      <div class="card">
        <div class="filters">
          <label class="field"><span>Report</span><select id="type">${TYPES.map((t) => `<option value="${t.value}">${t.label}</option>`).join('')}</select></label>
          <label class="field"><span>From</span><input type="date" id="from" /></label>
          <label class="field"><span>To</span><input type="date" id="to" /></label>
          <label class="field" id="veh-wrap"><span>Vehicle</span><select id="vehicle"><option value="">All vehicles</option>${vehicles.map((v) => `<option value="${v.vehicle_id}">${esc(v.plate_number)}</option>`).join('')}</select></label>
          <div class="seg presets">${PRESETS.map(([k, l]) => `<button data-preset="${k}">${l}</button>`).join('')}</div>
        </div>
      </div>
      <div class="card">
        <div class="card-head">
          <div><h3 id="title"></h3><span class="muted small" id="period"></span></div>
          <div class="actions">
            <button class="btn ghost" data-export="csv">Export CSV</button>
            <button class="btn primary" data-export="pdf">Export PDF</button>
          </div>
        </div>
        <div id="report"></div>
      </div>`;

    const $ = (id) => el.querySelector(`#${id}`);
    const sync = () => {
      $('type').value = state.type;
      $('from').value = state.from;
      $('to').value = state.to;
      $('vehicle').value = state.vehicle_id;
      $('veh-wrap').hidden = state.type === 'schedules';
    };

    const params = () => ({ from: state.from, to: state.to, vehicle_id: state.type === 'schedules' ? '' : state.vehicle_id });

    const load = async () => {
      sync();
      if (state.from && state.to && state.from > state.to) {
        $('report').innerHTML = '<div class="alert warn">"From" must be before "To".</div>';
        return;
      }
      $('report').innerHTML = '<div class="loading">Loading…</div>';
      try {
        const r = await api.get(`/reports/${state.type}${qs(params())}`);
        $('title').textContent = r.title;
        $('period').textContent = `Period: ${r.period}`;
        const cell = (c, row) => {
          const v = row[c.key];
          if (v === undefined || v === null) return '';
          return c.money ? (c.key.includes('litre') ? Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 }) : money(v)) : esc(v);
        };
        $('report').innerHTML = r.rows.length
          ? `<div class="table-wrap"><table>
              <thead><tr>${r.columns.map((c) => `<th class="${c.align === 'right' ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead>
              <tbody>${r.rows.map((row) => `<tr>${r.columns.map((c) => `<td class="${c.align === 'right' ? 'num' : ''} ${c.key === 'notes' ? 'wrap' : ''}">${cell(c, row)}</td>`).join('')}</tr>`).join('')}</tbody>
              ${r.totals ? `<tfoot><tr>${r.columns.map((c) => `<td class="${c.align === 'right' ? 'num' : ''}">${cell(c, r.totals)}</td>`).join('')}</tr></tfoot>` : ''}
            </table></div>`
          : '<div class="empty">No records for this period.</div>';
      } catch (err) {
        $('report').innerHTML = `<div class="alert bad">${esc(err.message)}</div>`;
      }
    };

    $('type').addEventListener('change', (e) => { state.type = e.target.value; load(); });
    $('from').addEventListener('change', (e) => { state.from = e.target.value; load(); });
    $('to').addEventListener('change', (e) => { state.to = e.target.value; load(); });
    $('vehicle').addEventListener('change', (e) => { state.vehicle_id = e.target.value; load(); });
    el.querySelector('.presets').addEventListener('click', (e) => {
      const k = e.target.closest('[data-preset]')?.dataset.preset;
      if (!k) return;
      [state.from, state.to] = PRESETS.find((p) => p[0] === k)[2]();
      load();
    });
    el.querySelectorAll('[data-export]').forEach((b) =>
      b.addEventListener('click', async () => {
        const fmt = b.dataset.export;
        b.disabled = true;
        try {
          await download(`/reports/${state.type}${qs({ ...params(), format: fmt })}`, `${state.type}-report.${fmt}`);
        } catch (err) {
          toast(err.message, 'bad');
        } finally {
          b.disabled = false;
        }
      }),
    );

    await load();
  },
};
