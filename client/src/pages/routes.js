// Screen 5 — Route Management (UC-04, FR-06).
import { api } from '../api.js';
import { esc, table, openModal, pageHeader, toast } from '../ui.js';

const fields = [
  { name: 'route_name', label: 'Route name', required: true, maxlength: 100, full: true, placeholder: 'e.g. R5 Adama – Bishoftu' },
  { name: 'start_point', label: 'Start point', required: true, maxlength: 100 },
  { name: 'end_point', label: 'End point', required: true, maxlength: 100 },
];

export default {
  async render(el) {
    const routes = await api.get('/routes');

    const draw = () => {
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Route', render: (r) => `<strong>${esc(r.route_name)}</strong>` },
          { label: 'From', render: (r) => esc(r.start_point) },
          { label: 'To', render: (r) => esc(r.end_point) },
          { label: 'Schedules', align: 'right', render: (r) => esc(r.schedule_count ?? 0) },
          { label: '', align: 'right', render: (r) => `<button class="btn sm ghost" data-edit="${r.route_id}">Edit</button>` },
        ],
        routes,
        { empty: 'No routes yet. Add the first one.' },
      );
    };

    el.innerHTML = `${pageHeader('Routes', 'Transportation routes that schedules run on.', '<button class="btn primary" data-new>+ New route</button>')}
      <div class="card"><div id="list"></div></div>`;
    draw();

    el.querySelector('[data-new]').addEventListener('click', () =>
      openModal({
        title: 'New route',
        fields,
        submitLabel: 'Create route',
        onSubmit: async (data) => {
          routes.push({ ...(await api.post('/routes', data)), schedule_count: 0 });
          routes.sort((a, b) => a.route_name.localeCompare(b.route_name));
          draw();
          toast('Route created.');
        },
      }),
    );

    el.querySelector('#list').addEventListener('click', (e) => {
      const id = e.target.closest('[data-edit]')?.dataset.edit;
      if (!id) return;
      const r = routes.find((x) => x.route_id === Number(id));
      openModal({
        title: `Edit ${r.route_name}`,
        fields,
        values: r,
        onSubmit: async (data) => {
          Object.assign(r, await api.put(`/routes/${r.route_id}`, data));
          draw();
          toast('Route updated.');
        },
      });
    });
  },
};
