// Screen 11 — Record Fuel Expense (UC-13; FR-21, FR-22).
import { api } from '../api.js';
import { esc, table, pageHeader, formFields, readForm, toast, today, fmtDate, money, num, options } from '../ui.js';

export default {
  async render(el) {
    const [vehicles, records, mine] = await Promise.all([
      api.get('/vehicles'),
      api.get('/fuel'),
      api.get('/shifts/mine').catch(() => ({ shifts: [] })),
    ]);
    // Pre-select the vehicle from today's shift, if any.
    const todays = mine.shifts.find((s) => s.schedule_date === today() && s.plate_number);
    const preVehicle = todays ? vehicles.find((v) => v.plate_number === todays.plate_number)?.vehicle_id : '';

    const fields = [
      { name: 'vehicle_id', label: 'Vehicle', type: 'select', required: true, numeric: true, options: options(vehicles, 'vehicle_id', (v) => `${v.plate_number} · ${v.vehicle_type}`), full: true },
      { name: 'fuel_date', label: 'Date', type: 'date', required: true, max: today() },
      { name: 'litres', label: 'Litres', type: 'number', required: true, min: '0.01', step: '0.01' },
      { name: 'total_cost', label: 'Total cost (ETB)', type: 'number', required: true, min: 0, step: '0.01' },
    ];

    const draw = () => {
      el.querySelector('#history').innerHTML = table(
        [
          { label: 'Date', render: (r) => fmtDate(r.fuel_date) },
          { label: 'Vehicle', render: (r) => `<strong>${esc(r.plate_number)}</strong>` },
          { label: 'Litres', align: 'right', render: (r) => num(r.litres, 2) },
          { label: 'Cost', align: 'right', render: (r) => money(r.total_cost) },
          { label: 'Per litre', align: 'right', render: (r) => money(r.price_per_litre) },
        ],
        records.slice(0, 15),
        { empty: 'You have not recorded any fuel purchases yet.' },
      );
    };

    el.innerHTML = `${pageHeader('Record Fuel Expense', 'Enter each fuel purchase so vehicle costs are tracked.')}
      <div class="grid-1-2">
        <form class="card" novalidate>
          <h3>New fuel purchase</h3>
          <div class="form-grid">${formFields(fields, { fuel_date: today(), vehicle_id: preVehicle })}</div>
          <p class="muted small" id="ppl">&nbsp;</p>
          <div class="form-error" hidden></div>
          <div class="form-actions"><button class="btn primary block" type="submit">Save fuel record</button></div>
        </form>
        <div class="card"><h3>My recent purchases</h3><div id="history"></div></div>
      </div>`;
    draw();

    const form = el.querySelector('form');
    const err = el.querySelector('.form-error');
    const ppl = el.querySelector('#ppl');
    const updatePpl = () => {
      const l = Number(form.litres.value);
      const c = Number(form.total_cost.value);
      ppl.innerHTML = l > 0 && c >= 0 && form.total_cost.value ? `Price per litre: <strong>${money(c / l)}</strong>` : '&nbsp;';
    };
    form.litres.addEventListener('input', updatePpl);
    form.total_cost.addEventListener('input', updatePpl);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      if (!form.checkValidity()) {
        const bad = form.querySelector(':invalid');
        err.textContent = `${bad.closest('.field').querySelector('span').textContent.replace(' *', '')}: ${bad.validationMessage}`;
        err.hidden = false;
        return;
      }
      try {
        const data = readForm(form, fields);
        const rec = await api.post('/fuel', data);
        const v = vehicles.find((x) => x.vehicle_id === rec.vehicle_id);
        records.unshift({ ...rec, plate_number: v.plate_number, price_per_litre: rec.total_cost / rec.litres });
        draw();
        form.litres.value = '';
        form.total_cost.value = '';
        updatePpl();
        toast('Fuel purchase saved.');
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      }
    });
  },
};
