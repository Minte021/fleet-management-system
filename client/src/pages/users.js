// Screen 3 — User Management (UC-02, FR-02).
import { api } from '../api.js';
import { esc, table, badge, openModal, confirmDialog, pageHeader, toast, options } from '../ui.js';

export default {
  async render(el, { user: me }) {
    const [users, roles] = await Promise.all([api.get('/users'), api.get('/users/roles')]);
    let filter = '';

    const fields = (editing) => [
      { name: 'full_name', label: 'Full name', required: true, maxlength: 100, full: true },
      { name: 'username', label: 'Username', required: true, maxlength: 50, hint: 'Letters, numbers, dots, dashes, underscores.' },
      { name: 'role_id', label: 'Role', type: 'select', required: true, numeric: true, options: options(roles, 'role_id', 'role_name') },
      {
        name: 'password', label: editing ? 'New password (optional)' : 'Initial password', type: 'password',
        required: !editing, autocomplete: 'new-password', hint: 'At least 8 characters with letters and numbers.', full: true,
      },
    ];

    const draw = () => {
      const q = filter.toLowerCase();
      const rows = users.filter((u) => !q || `${u.full_name} ${u.username} ${u.role_name}`.toLowerCase().includes(q));
      el.querySelector('#list').innerHTML = table(
        [
          { label: 'Name', render: (u) => `<strong>${esc(u.full_name)}</strong>` },
          { label: 'Username', render: (u) => `<code>${esc(u.username)}</code>` },
          { label: 'Role', render: (u) => esc(u.role_name) },
          { label: 'Status', render: (u) => badge(u.is_active ? 'Active' : 'Inactive') },
          {
            label: '', align: 'right',
            render: (u) => `<div class="row-actions">
              <button class="btn sm ghost" data-edit="${u.user_id}">Edit</button>
              ${u.user_id === me.user_id ? '' : `<button class="btn sm ${u.is_active ? 'ghost danger-text' : 'ghost'}" data-toggle="${u.user_id}">${u.is_active ? 'Deactivate' : 'Activate'}</button>`}
            </div>`,
          },
        ],
        rows,
        { empty: 'No users match.', rowClass: (u) => (u.is_active ? '' : 'dim') },
      );
    };

    el.innerHTML = `${pageHeader('User Management', 'Create accounts and assign roles. Deactivated users cannot log in.', '<button class="btn primary" data-new>+ New user</button>')}
      <div class="card">
        <div class="toolbar"><input type="search" placeholder="Search name, username or role…" class="search" /></div>
        <div id="list"></div>
      </div>`;
    draw();

    el.querySelector('.search').addEventListener('input', (e) => { filter = e.target.value; draw(); });

    el.querySelector('[data-new]').addEventListener('click', () =>
      openModal({
        title: 'New user',
        fields: fields(false),
        submitLabel: 'Create user',
        onSubmit: async (data) => {
          const u = await api.post('/users', data);
          users.unshift(u);
          draw();
          toast(`User ${u.username} created.`);
        },
      }),
    );

    el.querySelector('#list').addEventListener('click', async (e) => {
      const editId = e.target.closest('[data-edit]')?.dataset.edit;
      const toggleId = e.target.closest('[data-toggle]')?.dataset.toggle;
      if (editId) {
        const u = users.find((x) => x.user_id === Number(editId));
        openModal({
          title: `Edit ${u.full_name}`,
          fields: fields(true),
          values: u,
          onSubmit: async (data) => {
            if (!data.password) delete data.password;
            if (u.user_id === me.user_id) delete data.role_id;
            Object.assign(u, await api.put(`/users/${u.user_id}`, data));
            draw();
            toast('User updated.');
          },
        });
      }
      if (toggleId) {
        const u = users.find((x) => x.user_id === Number(toggleId));
        const ok = await confirmDialog(
          u.is_active ? `Deactivate ${u.full_name}? They will no longer be able to log in.` : `Reactivate ${u.full_name}?`,
          { okLabel: u.is_active ? 'Deactivate' : 'Activate', danger: u.is_active },
        );
        if (!ok) return;
        try {
          Object.assign(u, await api.put(`/users/${u.user_id}`, { is_active: !u.is_active }));
          draw();
          toast(u.is_active ? 'User activated.' : 'User deactivated.');
        } catch (err) { toast(err.message, 'bad'); }
      }
    });
  },
};
