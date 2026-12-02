/* ==================================================================
   CustomerManagementPage — prototype behavior. PROTOTYPE ONLY.
   In Angular: CustomerManagementPage + its section components reading
   the customer stores. Here: shared/prototype/data.

   Simulated: loading the customer (?custId=), selecting a contact,
   list searches, opening asides (filled from the clicked row),
   add/remove email and phone rows, copy buttons.
   ================================================================== */
MockData.ready.then(db => {
  const $ = sel => document.querySelector(sel);
  const listIn = (container, items, each) => {
    Proto.list(container, container.querySelector(':scope > template'), items, each);
    Proto.show(container.querySelector(':scope > [data-empty]'), items.length === 0);
  };
  const searchable = (input, render) => input.addEventListener('input', () => render(input.value.toLowerCase()));

  /* ── Load the customer ── */
  const customer = db.find('customers', Proto.param('custId')) || db.find('customers', 10234);
  const group = customer.managementGroupId ? db.find('customers', customer.managementGroupId) : null;
  const isGroup = customer.managementGroupFlag;
  const properties = isGroup ? db.where('customers', 'managementGroupId', customer.id) : [];
  const contacts = db.where('customer-contacts', 'customerId', customer.id);

  document.title = `${customer.name} — Platinum`;
  Proto.fill(document.body, {
    customer,
    acctTitle: `(${customer.id}) ${customer.name}`,
    customerType: db.find('customer-types', customer.customerTypeId) || {},
    propertyCount: properties.length === 1 ? '1 Property' : `${properties.length} Properties`,
    contactCountLabel: contacts.length === 1 ? '1 CONTACT' : `${contacts.length} CONTACTS`,
  });

  /* ── Breadcrumbs ── */
  const crumb = name => $(`[data-crumb="${name}"]`);
  Proto.show(crumb('group'), !!group);
  if (group) {
    crumb('group').querySelector('a').href = Proto.url('customer', { custId: group.id });
    crumb('group').querySelector('.breadcrumb-bar__label').textContent = `(${group.id}) ${group.name}`;
  }
  crumb('customer').querySelector('.breadcrumb-bar__label').textContent = `(${customer.id}) ${customer.name}`;

  /* ── General data card ── */
  const dot = $('[data-active-dot]');
  dot.classList.add(customer.isActiveFlag ? 'status-dot--success' : 'status-dot--error');
  dot.title = customer.isActiveFlag ? 'Active account' : 'Inactive account';
  Proto.show($('[data-tags="group"]'), isGroup);
  Proto.show($('[data-tags="customer"]'), !isGroup && !!customer.customerTypeId);
  Proto.show($('[data-rooms]'), customer.customerTypeId === 5);
  Proto.show($('[data-manage-properties]'), isGroup && properties.length > 0);
  Proto.show($('[data-avatar="sales"]'), !!customer.salesPerson);
  Proto.show($('[data-avatar="billing"]'), !!customer.billingAssociation);
  $('[data-view-jobs]').addEventListener('click', () => { location.href = Proto.url('customer-jobs', { custId: customer.id }); });

  /* ── Contacts ── */
  const METHOD = { EM: ['Email', 'fa-envelope'], MO: ['Mobile Phone', 'fa-phone'], WK: ['Work Phone', 'fa-phone'] };
  const contactList = $('[data-list="contacts"]');
  const generalItem = $('[data-general-contact]');
  const contactDetail = $('[data-contact-detail]');
  const generalDetail = $('[data-general-detail]');

  let currentContact = null;
  function selectContact(contact, row) {
    currentContact = contact;
    contactList.querySelectorAll('.list-item').forEach(el => el.classList.toggle('active', el === row));
    Proto.show(contactDetail, !!contact);
    Proto.show(generalDetail, !contact);
    if (!contact) return;
    Proto.fill(contactDetail, contact);
    const methods = db.where('customer-contact-methods', 'contactId', contact.id)
      .filter(m => METHOD[m.contactMethodCd])
      .sort((a, b) => Object.keys(METHOD).indexOf(a.contactMethodCd) - Object.keys(METHOD).indexOf(b.contactMethodCd))
      .map(m => ({ ...m, label: METHOD[m.contactMethodCd][0] }));
    listIn(contactDetail.querySelector('[data-list="contactMethods"]'), methods, (field, m) => {
      field.querySelector('[data-method-icon]').classList.add(METHOD[m.contactMethodCd][1]);
    });
  }
  const renderContacts = term => listIn(contactList,
    contacts.filter(c => !term || `${c.firstName} ${c.lastName} ${c.position}`.toLowerCase().includes(term)),
    (row, contact) => row.addEventListener('click', () => selectContact(contact, row)));
  renderContacts('');
  searchable($('[data-contact-search]'), renderContacts);
  generalItem.addEventListener('click', () => selectContact(null, generalItem));

  /* ── Shipping accounts ── */
  const accounts = db.where('customer-shipping-accounts', 'customerId', customer.id).map(a => ({
    ...a, providerLabel: (db.all('shipping-providers').find(p => p.code === a.shippingProviderCd) || {}).label,
  }));
  const renderAccounts = term => listIn($('[data-list="accounts"]'),
    accounts.filter(a => !term || `${a.accountName} ${a.accountNumber}`.toLowerCase().includes(term)),
    (row, a) => { row.dataset.id = a.id; });
  renderAccounts('');
  searchable($('[data-account-search]'), renderAccounts);

  /* ── Addresses (a management group also lists its properties') ── */
  const addressRows = [customer, ...properties].flatMap(c => db.where('addresses', 'custId', c.id).map(a => ({
    ...a,
    line: `${a.streetAddr}, ${a.city}, ${a.stateId} ${a.zipCode}`,
    propertyName: c.id === customer.id ? '' : c.name,
  })));
  const renderAddresses = term => listIn($('[data-list="addresses"]'),
    addressRows.filter(a => !term || `${a.description} ${a.line} ${a.propertyName}`.toLowerCase().includes(term)),
    (row, a) => { row.dataset.id = a.id; Proto.show(row.querySelector('[data-property-tag]'), !!a.propertyName); });
  renderAddresses('');
  searchable($('[data-address-search]'), renderAddresses);

  const counts = { accounts: accounts.length, addresses: addressRows.length };
  document.querySelectorAll('[data-count]').forEach(el => { el.textContent = counts[el.dataset.count]; });

  /* ── Manage Properties ── */
  const renderProperties = term => listIn($('[data-list="properties"]'),
    properties.filter(p => !term || p.name.toLowerCase().includes(term)),
    (item, p) => { item.href = Proto.url('customer', { custId: p.id }); });
  renderProperties('');
  searchable($('[data-property-search]'), renderProperties);

  /* ── Asides + copy ── */
  document.querySelectorAll('[data-open-aside]').forEach(el => el.addEventListener('click', () => openModal(el.dataset.openAside)));
  ['editCustomer', 'billingInfo', 'editGeneralContact'].forEach(name => Proto.fillInputs($('#modal-' + name), customer));

  /* ── Edit asides for a row (Core: currentContact / editingShippingAccount / currentAddress) ── */
  // Lookup options
  db.all('shipping-providers').forEach(p => $('[data-provider-options]').add(new Option(p.label, p.code)));
  addressRows.forEach(a => $('[data-address-options]').add(new Option(a.description, a.id)));

  // Edit Contact: emails + phones are repeatable rows
  const contactRows = {
    contactEmails: () => ({ contactMethodCd: 'EM', contactValue: '' }),
    contactPhones: () => ({ contactMethodCd: 'WK', contactValue: '' }),
  };
  const renderMethodRows = (listName, items) =>
    listIn($(`#modal-editContact [data-list="${listName}"]`), items, (row, m) => Proto.fillInputs(row, m));
  const readMethodRows = listName => [...document.querySelectorAll(`#modal-editContact [data-list="${listName}"] > [data-proto-clone]`)]
    .map(row => ({ contactMethodCd: row.querySelector('[data-input="contactMethodCd"]')?.value, contactValue: row.querySelector('[data-input="contactValue"]').value }));

  function openEditContact(contact) {
    const methods = db.where('customer-contact-methods', 'contactId', contact.id);
    Proto.fillInputs($('#modal-editContact'), contact);
    renderMethodRows('contactEmails', methods.filter(m => m.contactMethodCd === 'EM'));
    renderMethodRows('contactPhones', methods.filter(m => m.contactMethodCd === 'WK' || m.contactMethodCd === 'MO'));
    openModal('editContact');
  }
  $('#modal-editContact').addEventListener('click', e => {
    const add = e.target.closest('[data-add-row]');
    if (add) {
      const name = add.dataset.addRow;
      renderMethodRows(name, [...readMethodRows(name), contactRows[name]()]);
    }
    e.target.closest('[data-remove-row]')?.closest('[data-proto-clone]').remove();
  });

  $('[data-edit-contact]').addEventListener('click', () => currentContact && openEditContact(currentContact));

  // Row edit buttons live inside list templates, so listen on the lists
  $('[data-list="accounts"]').addEventListener('click', e => {
    const row = e.target.closest('[data-edit-account]')?.closest('.list-item');
    if (!row) return;
    Proto.fillInputs($('#modal-editShippingAccount'), accounts.find(a => String(a.id) === row.dataset.id));
    openModal('editShippingAccount');
  });
  $('[data-list="addresses"]').addEventListener('click', e => {
    const row = e.target.closest('[data-edit-address]')?.closest('.list-item');
    if (!row) return;
    Proto.fillInputs($('#modal-editAddress'), addressRows.find(a => String(a.id) === row.dataset.id));
    openModal('editAddress');
  });
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    navigator.clipboard?.writeText(btn.parentElement.textContent.trim());
    Toastr.success('Copied');
  });
  document.addEventListener('modal:saved', e => {
    if (e.detail.name === 'editCustomer') Toastr.success('Account information saved');
    if (e.detail.name === 'billingInfo') Toastr.success('Billing information saved');
    if (e.detail.name === 'editContact') Toastr.success('Contact saved');
    if (e.detail.name === 'editGeneralContact') Toastr.success('General contact data saved');
    if (e.detail.name === 'editShippingAccount') Toastr.success('Shipping account saved');
    if (e.detail.name === 'editAddress') Toastr.success('Address saved');
  });
});
