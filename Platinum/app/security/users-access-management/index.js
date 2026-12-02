/* ==================================================================
   Manage Users — listing page behavior
   PROTOTYPE ONLY. Reads users/roles/permissions/departments from
   MockData, renders the list, and handles New User / Delete User.
   In Angular this is UsersAccessManagement + UserAccessStore/Service.
   ================================================================== */
(function () {
  let db, nextUserId, pendingDeleteId;

  function rolesForUser(userId) {
    return db.where('user-roles', 'userId', userId)
      .map(ur => db.find('roles', ur.roleId))
      .filter(Boolean);
  }

  function overridesForUser(userId) {
    return db.where('user-permission-overrides', 'userId', userId);
  }

  function flagsFor(user) {
    const flags = [];
    if (user.isSalesman) flags.push({ label: 'Sales' });
    if (user.enableDUO2Factor) flags.push({ label: 'DUO' });
    if (user.trelloUser) flags.push({ label: 'Trello' });
    return flags;
  }

  function viewModel(user) {
    const overrides = overridesForUser(user.id);
    return {
      id: user.id,
      displayName: user.displayName,
      roles: rolesForUser(user.id),
      flags: flagsFor(user),
      overridesCount: overrides.length,
    };
  }

  function matches(vm, term) {
    if (!term) return true;
    const haystack = (vm.displayName + ' ' + vm.roles.map(r => r.name).join(' ')).toLowerCase();
    return haystack.includes(term);
  }

  function renderRow(node, vm) {
    node.dataset.userId = vm.id;

    const rolesEl = node.querySelector('[data-roles]');
    rolesEl.className = 'uam-roles';
    rolesEl.removeAttribute('data-roles');
    rolesEl.innerHTML = vm.roles.map(r => `<span class="pill pill-info">${r.name}</span>`).join('') || '<span class="type-body-sm uam-count">No roles</span>';

    const flagsEl = node.querySelector('[data-flags]');
    flagsEl.innerHTML = vm.flags.map(f => `<span class="pill pill-success" title="${f.label}">${f.label}</span>`).join('');
    if (vm.overridesCount > 0) {
      flagsEl.innerHTML += `<span class="pill pill-warning" title="${vm.overridesCount} permission override${vm.overridesCount === 1 ? '' : 's'}">${vm.overridesCount} override${vm.overridesCount === 1 ? '' : 's'}</span>`;
    }

    node.querySelector('[data-action="badge"]').setAttribute('aria-label', 'Print Badge for ' + vm.displayName);
    node.querySelector('[data-action="edit"]').setAttribute('aria-label', 'Edit User ' + vm.displayName);
    node.querySelector('[data-action="delete"]').setAttribute('aria-label', 'Delete ' + vm.displayName);
  }

  function uamRender() {
    const term = document.getElementById('uam-search').value.trim().toLowerCase();
    const all = db.all('users').map(viewModel);
    const shown = all.filter(vm => matches(vm, term));

    const container = document.getElementById('uam-list');
    Proto.list(container, container.querySelector('template'), shown, renderRow);

    document.getElementById('uam-count').textContent = all.length + (all.length === 1 ? ' user' : ' users');
    document.getElementById('uam-footer-count').textContent =
      shown.length === all.length ? (all.length + ' total') : (shown.length + ' of ' + all.length);
  }
  window.uamRender = uamRender;

  document.getElementById('uam-list').addEventListener('click', e => {
    const row = e.target.closest('.list-item');
    if (!row) return;
    const userId = Number(row.dataset.userId);
    const actionBtn = e.target.closest('[data-action]');
    if (!actionBtn) return;

    const action = actionBtn.dataset.action;
    const user = db.find('users', userId);

    if (action === 'edit') {
      uamOpenEditUser(userId);
    } else if (action === 'badge') {
      Toastr.success(user.displayName + '’s employee badge.', 'Badge sent to printer');
    } else if (action === 'delete') {
      pendingDeleteId = userId;
      document.getElementById('uam-delete-title').textContent = 'Delete ' + user.displayName + '?';
      openModal('deleteUser');
    }
  });

  /* ── User aside (New User + Edit User) ───────────────────────────
     One aside for both. editUser is null when creating; create mode
     adds the Temporary Password field. Roles and overrides are edited
     on a draft; Save writes it back, Cancel / close drops it. */
  let editUser, draftRoleIds, draftOverrides;

  function setToggle(id, value) {
    const input = document.getElementById(id);
    input.checked = !!value;
    input.closest('.toggle-row').classList.toggle('on', input.checked);
  }

  function syncEditBoardField() {
    document.getElementById('eu-board-field').classList.toggle('collapsed', !document.getElementById('eu-trello').checked);
  }
  document.getElementById('eu-trello').addEventListener('change', syncEditBoardField);

  function showEditTab(tab) {
    const aside = document.getElementById('modal-editUser');
    aside.querySelectorAll('[data-eu-tab]').forEach(b => b.classList.toggle('active', b.dataset.euTab === tab));
    aside.querySelectorAll('[data-eu-panel]').forEach(p => Proto.show(p, p.dataset.euPanel === tab));
    aside.querySelector('.aside-body').scrollTop = 0;
  }
  document.querySelectorAll('#modal-editUser [data-eu-tab]').forEach(b =>
    b.addEventListener('click', () => showEditTab(b.dataset.euTab)));

  // userId null = New User.
  function uamOpenEditUser(userId) {
    editUser = userId == null ? null : db.find('users', userId);
    if (userId != null && !editUser) return;
    const u = editUser || {};

    draftRoleIds = new Set(editUser ? db.where('user-roles', 'userId', userId).map(ur => ur.roleId) : []);
    draftOverrides = new Map(editUser ? overridesForUser(userId).map(o => [o.permissionId, { add: !!o.addFlag, remove: !!o.removeFlag }]) : []);

    document.getElementById('eu-title').textContent = editUser ? editUser.displayName : 'New User';
    document.getElementById('eu-save-btn').textContent = editUser ? 'Save Changes' : 'Create User';
    Proto.show(document.getElementById('eu-password-field'), !editUser);
    document.getElementById('eu-password').value = '';

    document.getElementById('eu-fn').value = u.firstName || '';
    document.getElementById('eu-ln').value = u.lastName || '';
    document.getElementById('eu-position').value = u.position || '';
    document.getElementById('eu-dept').value = u.departmentId || '';
    document.getElementById('eu-email').value = u.email || '';
    document.getElementById('eu-auth').value = u.authType || 'Standard Login';
    document.getElementById('eu-board').value = u.trelloBoardId || '';
    setToggle('eu-salesman', u.isSalesman);
    setToggle('eu-duo', u.enableDUO2Factor);
    setToggle('eu-trello', u.trelloUser);
    syncEditBoardField();
    uamValidateUser();

    document.getElementById('eu-roles-search').value = '';
    document.getElementById('eu-perms-search').value = '';
    uamRenderEditRoles();
    uamRenderEditPermissions();
    showEditTab('account');
    openModal('editUser');
  }

  function uamOpenNewUser() { uamOpenEditUser(null); }
  window.uamOpenNewUser = uamOpenNewUser;

  // First and last name are required (Core's allowNewUserSaveBtn).
  function uamValidateUser() {
    const ok = document.getElementById('eu-fn').value.trim() && document.getElementById('eu-ln').value.trim();
    document.getElementById('eu-save-btn').disabled = !ok;
  }
  window.uamValidateUser = uamValidateUser;

  function uamRenderEditRoles() {
    const term = document.getElementById('eu-roles-search').value.trim().toLowerCase();
    const roles = db.all('roles')
      .filter(r => r.name.toLowerCase().includes(term))
      .sort((a, b) => (draftRoleIds.has(b.id) - draftRoleIds.has(a.id)) || a.name.localeCompare(b.name));

    document.getElementById('eu-roles-list').innerHTML = roles.map(r => `
      <label class="check-option">
        <input type="checkbox" data-role-id="${r.id}" ${draftRoleIds.has(r.id) ? 'checked' : ''} />
        <span>${r.name}</span>
      </label>
    `).join('');
    document.getElementById('eu-roles-count').textContent = draftRoleIds.size + ' assigned';
  }
  window.uamRenderEditRoles = uamRenderEditRoles;

  document.getElementById('eu-roles-list').addEventListener('change', e => {
    const input = e.target.closest('input[data-role-id]');
    if (!input) return;
    const id = Number(input.dataset.roleId);
    if (input.checked) draftRoleIds.add(id); else draftRoleIds.delete(id);
    document.getElementById('eu-roles-count').textContent = draftRoleIds.size + ' assigned';
    uamRenderEditPermissions(); // role changes change which permissions are granted
  });

  /* ── Permission Overrides tab ─────────────────────────────────────
     Same rules as Core (PlatinumUserService.userHasPermission): a user
     has a permission if one of their roles carries it, unless a remove
     override denies it; an add override grants one no role carries.
     So: permissions from the user's roles, grouped by role, on by
     default (off = remove override); then every other permission, off
     by default (on = add override). */

  const byName = (a, b) => a.name.localeCompare(b.name);

  function permissionsForRole(roleId) {
    return db.where('role-permissions', 'roleId', roleId)
      .map(rp => db.find('permissions', rp.permissionId))
      .filter(Boolean)
      .sort(byName);
  }

  function grantedPermissionIds() {
    const ids = new Set();
    draftRoleIds.forEach(roleId => permissionsForRole(roleId).forEach(p => ids.add(p.id)));
    return ids;
  }

  // Only overrides that change something: remove on a granted
  // permission, add on one no role grants.
  function effectiveOverrides() {
    const granted = grantedPermissionIds();
    return [...draftOverrides].filter(([id, o]) => granted.has(id) ? o.remove : o.add);
  }

  // Same checkbox row as the Roles tab (.check-option, forms.css).
  function permissionCheckbox(p, on) {
    return `
      <label class="check-option">
        <input type="checkbox" data-permission-id="${p.id}" ${on ? 'checked' : ''} />
        <span>${p.name}</span>
      </label>`;
  }

  function permissionSection(title, rows) {
    return `
      <div class="form-section">
        <div class="form-section-header">${title}</div>
        <div class="check-list">${rows.join('')}</div>
      </div>`;
  }

  function uamRenderEditPermissions() {
    const term = document.getElementById('eu-perms-search').value.trim().toLowerCase();
    const matches = p => p.name.toLowerCase().includes(term);
    const granted = grantedPermissionIds();
    const removed = id => !!draftOverrides.get(id)?.remove;
    const added = id => !!draftOverrides.get(id)?.add;

    const roleSections = db.all('roles').filter(r => draftRoleIds.has(r.id)).sort(byName)
      .map(r => [r, permissionsForRole(r.id).filter(matches)])
      .filter(([, perms]) => perms.length)
      .map(([r, perms]) => permissionSection(r.name, perms.map(p => permissionCheckbox(p, !removed(p.id)))));

    const additional = db.all('permissions').filter(p => !granted.has(p.id) && matches(p)).sort(byName);
    const additionalSection = additional.length
      ? permissionSection('Additional permissions', additional.map(p => permissionCheckbox(p, added(p.id))))
      : '';

    document.getElementById('eu-perms-list').innerHTML =
      roleSections.join('') + additionalSection || '<p class="form-help">No permissions match.</p>';

    const n = effectiveOverrides().length;
    document.getElementById('eu-overrides-count').textContent = n + (n === 1 ? ' override' : ' overrides');
  }
  window.uamRenderEditPermissions = uamRenderEditPermissions;

  document.getElementById('eu-perms-list').addEventListener('change', e => {
    const input = e.target.closest('input[data-permission-id]');
    if (!input) return;
    const id = Number(input.dataset.permissionId);
    const fromRole = grantedPermissionIds().has(id);
    // Matches what the role gives (or doesn't) → no override needed.
    if (input.checked === fromRole) draftOverrides.delete(id);
    else draftOverrides.set(id, { add: input.checked, remove: !input.checked });
    // Re-render: a permission shared by two roles shows twice and must stay in sync.
    uamRenderEditPermissions();
  });

  function uamSaveEditUser() {
    const creating = !editUser;
    const u = editUser || { id: nextUserId++, isDesigner: false };
    u.firstName = document.getElementById('eu-fn').value.trim();
    u.lastName = document.getElementById('eu-ln').value.trim();
    if (!u.firstName || !u.lastName) return;
    u.displayName = u.firstName + ' ' + u.lastName;
    if (creating) u.shortName = u.displayName;
    u.position = document.getElementById('eu-position').value.trim();
    u.departmentId = Number(document.getElementById('eu-dept').value) || null;
    u.isSalesman = document.getElementById('eu-salesman').checked;
    u.email = document.getElementById('eu-email').value.trim();
    u.authType = document.getElementById('eu-auth').value;
    u.enableDUO2Factor = document.getElementById('eu-duo').checked;
    u.trelloUser = document.getElementById('eu-trello').checked;
    u.trelloBoardId = document.getElementById('eu-board').value.trim() || null;
    if (creating) db.tables.users.push(u);

    db.tables['user-roles'] = db.tables['user-roles'].filter(ur => ur.userId !== u.id)
      .concat([...draftRoleIds].map(roleId => ({ userId: u.id, roleId })));

    let nextId = Math.max(0, ...db.tables['user-permission-overrides'].map(o => o.id)) + 1;
    db.tables['user-permission-overrides'] = db.tables['user-permission-overrides'].filter(o => o.userId !== u.id)
      .concat(effectiveOverrides().map(([permissionId, o]) => ({ id: nextId++, userId: u.id, permissionId, addFlag: o.add, removeFlag: o.remove })));

    closeModal('editUser');
    if (creating) Toastr.success(u.displayName + ' can now sign in to Platinum.', 'User created');
    else Toastr.success('Changes to ' + u.displayName + ' were saved.', 'User updated');
    uamRender();
  }
  window.uamSaveEditUser = uamSaveEditUser;

  function uamConfirmDelete() {
    if (pendingDeleteId == null) return;
    const user = db.find('users', pendingDeleteId);
    db.tables.users = db.tables.users.filter(u => u.id !== pendingDeleteId);
    db.tables['user-roles'] = db.tables['user-roles'].filter(ur => ur.userId !== pendingDeleteId);
    db.tables['user-permission-overrides'] = db.tables['user-permission-overrides'].filter(o => o.userId !== pendingDeleteId);
    pendingDeleteId = null;

    closeModal('deleteUser');
    Toastr.success((user ? user.displayName : 'The user') + ' no longer has access.', 'User deleted');
    uamRender();
  }
  window.uamConfirmDelete = uamConfirmDelete;

  document.addEventListener('DOMContentLoaded', () => {
    MockData.ready.then(loaded => {
      db = loaded;
      nextUserId = Math.max(...db.all('users').map(u => u.id)) + 1;

      const deptSelect = document.getElementById('eu-dept');
      db.all('departments').forEach(dept => {
        const opt = document.createElement('option');
        opt.value = dept.id;
        opt.textContent = dept.name;
        deptSelect.appendChild(opt);
      });

      uamRender();
    });
  }, { once: true });
})();
