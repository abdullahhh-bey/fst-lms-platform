import { React, useEffect, useState, ConfirmAction, Modal, PageHead, errorText, today } from './shared.jsx';
import { authApi } from '../../../lib/authApi.js';
import { adminApi } from '../../../lib/adminApi.js';

const SETTINGS_TABS = ['General', 'Registration Form', 'Notifications', 'Admin Roles', 'API & Integrations'];

function Demos({ go }) {
  const [registrations, setRegistrations] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [modules, setModules] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [convert, setConvert] = useState(null);
  const [moduleId, setModuleId] = useState('');
  const [convertPassword, setConvertPassword] = useState('');
  const [convertConfirm, setConvertConfirm] = useState('');
  const [showSession, setShowSession] = useState(false);
  const [sessionForm, setSessionForm] = useState({ title: '', date: today(), time: '18:00', cap: '30', lead: '', room: '', link: '' });
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  async function refresh() {
    try {
      const [nextRegistrations, nextSessions, nextModules, nextTeachers] = await Promise.all([
        adminApi.demos(), adminApi.demoSessions(), adminApi.modules(), adminApi.teachers()
      ]);
      setRegistrations(nextRegistrations);
      setSessions(nextSessions);
      setModules(nextModules);
      setTeachers(nextTeachers.filter((teacher) => teacher.active));
      setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load demo registrations.')); }
  }
  useEffect(() => { refresh(); }, []);
  async function status(id, value) {
    try {
      const result = await adminApi.setDemoStatus(id, value);
      setNotice(result.message || 'Registration updated.');
      await refresh();
    } catch (actionError) { setError(errorText(actionError, 'Could not update this registration.')); }
  }
  async function enroll(event) {
    event.preventDefault();
    if (convertPassword.length < 8 || convertPassword.length > 128 || !/[A-Z]/.test(convertPassword) || !/[a-z]/.test(convertPassword) || !/\d/.test(convertPassword)) {
      setError('Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number.');
      return;
    }
    if (convertPassword !== convertConfirm) { setError('The two passwords do not match.'); return; }
    setSaving(true);
    try {
      const result = await adminApi.convertDemo(convert.id, {
        sectionId: moduleId, password: convertPassword, confirmPassword: convertConfirm
      });
      setConvert(null); setConvertPassword(''); setConvertConfirm(''); setModuleId('');
      setNotice(result.message || 'Student created. The welcome email was sent.');
      await refresh();
    } catch (convertError) { setError(errorText(convertError, 'Could not convert this registration. Check for duplicate email or module capacity.')); }
    finally { setSaving(false); }
  }
  async function createSession(event) {
    event.preventDefault();
    try {
      const result = await adminApi.createDemoSession({ ...sessionForm, cap: Number(sessionForm.cap) });
      setShowSession(false);
      setSessionForm({ title: '', date: today(), time: '18:00', cap: '30', lead: '', room: '', link: '' });
      setNotice(result.message || 'Demo session scheduled.');
      await refresh();
    } catch (createError) { setError(errorText(createError, 'Could not schedule this demo session. Check the date, capacity, and meeting link.')); }
  }
  async function cancelSession() {
    try { await adminApi.cancelDemoSession(confirm.id); setConfirm(null); setNotice('Demo session cancelled.'); await refresh(); }
    catch (cancelError) { setError(errorText(cancelError, 'Could not cancel this demo session.')); }
  }
  const count = (value) => registrations.filter((item) => item.status === value).length;
  const filtered = registrations.filter((item) => {
    const archived = ['Rejected', 'Enrolled'].includes(item.status);
    const matchesTab = filter === 'All' || (filter === 'Archived' ? archived : item.status === filter);
    return matchesTab && `${item.name} ${item.email} ${item.phone} ${item.track}`.toLowerCase().includes(search.toLowerCase());
  });
  const updateSession = (event) => setSessionForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  return <>
    <PageHead title="Demo Registrations" subtitle="Review, approve, and convert prospective student registrations." action={<><button onClick={() => { setError(''); setShowSession(true); }}>Schedule demo session</button><button className="p" onClick={() => go('students')}>Open students</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['New this week', registrations.filter((item) => item.on >= new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10)).length], ['Pending outreach', count('Pending') + count('Contacted')], ['Converted', count('Enrolled')]].map(([label, value]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div></section>)}</div>
    <div className="tabs">{[['All', 'All registrations'], ['Pending', 'Pending'], ['Approved', 'Approved'], ['Contacted', 'Contacted'], ['Archived', 'Archived']].map(([value, label]) => <button className={filter === value ? 'on' : ''} key={value} onClick={() => setFilter(value)}>{label} ({value === 'All' ? registrations.length : value === 'Archived' ? registrations.filter((item) => ['Rejected', 'Enrolled'].includes(item.status)).length : count(value)})</button>)}</div>
    <section className="card tbl"><div className="ch"><h2>Registration queue</h2><input aria-label="Search registrations" placeholder="Search registrations…" value={search} onChange={(event) => setSearch(event.target.value)} /></div><table><thead><tr><th>Registrant</th><th>Email / phone</th><th>Track</th><th>Experience</th><th>Registered</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {filtered.map((item) => <tr key={item.id}><td><b>{item.name}</b></td><td>{item.email}<div className="note">{item.phone || '—'}</div></td><td>{item.track}</td><td>{item.exp}</td><td className="mono">{item.on}</td><td><span className="pill">{item.status}</span></td><td><div className="btns">
        {item.status === 'Pending' && <><button className="p" onClick={() => status(item.id, 'Approved')}>Approve</button><button onClick={() => status(item.id, 'Contacted')}>Contact</button><button className="d" onClick={() => status(item.id, 'Rejected')}>Reject</button></>}
        {item.status === 'Approved' && <button className="p" onClick={() => { setConvert(item); setConvertPassword(''); setConvertConfirm(''); setError(''); }}>Add as student</button>}
        {item.status === 'Contacted' && <button className="p" onClick={() => status(item.id, 'Approved')}>Approve</button>}
        {['Rejected', 'Enrolled'].includes(item.status) && <button onClick={() => status(item.id, 'Pending')}>Reopen</button>}
      </div></td></tr>)}
      {!filtered.length && <tr><td className="empty" colSpan="7">No registrations match this view.</td></tr>}
    </tbody></table></section>
    <section className="card tbl"><div className="ch"><h2>Upcoming demo sessions</h2><button onClick={() => { setError(''); setShowSession(true); }}>Add session</button></div><table><thead><tr><th>Session</th><th>Date / time</th><th>Registered</th><th>Lead instructor</th><th>Room</th><th></th></tr></thead><tbody>
      {sessions.filter((session) => session.date >= today()).map((session) => <tr key={session.id}><td><b>{session.title || session.track}</b></td><td className="mono">{session.date} · {session.time}</td><td>{session.reg || 0} / {session.cap}</td><td>{session.leadName || '—'}</td><td>{session.room || '—'}</td><td><button className="d" onClick={() => setConfirm(session)}>Cancel</button></td></tr>)}
      {!sessions.some((session) => session.date >= today()) && <tr><td colSpan="6" className="empty">No upcoming demo sessions.</td></tr>}
    </tbody></table></section>
    {convert && <Modal onClose={() => setConvert(null)}><form className="mb" role="dialog" aria-modal="true" aria-label="Add as student" onSubmit={enroll}>
      <h2>Add as student</h2><p>{convert.name} ({convert.email}) will become an active student.</p>
      <label htmlFor="demo-module">Module (optional)</label><select id="demo-module" value={moduleId} onChange={(event) => setModuleId(event.target.value)}><option value="">Do not enroll yet</option>{modules.map((module) => <option value={module.id} key={module.id}>{module.courseName} · {module.name}</option>)}</select>
      <label htmlFor="demo-password">Initial password</label><input id="demo-password" type="password" autoComplete="new-password" required value={convertPassword} onChange={(event) => setConvertPassword(event.target.value)} />
      <label htmlFor="demo-confirm">Confirm password</label><input id="demo-confirm" type="password" autoComplete="new-password" required value={convertConfirm} onChange={(event) => setConvertConfirm(event.target.value)} />
      <p className="note">Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number. The student uses this password to sign in. A welcome email is sent before this form finishes.</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="btns justify-end"><button type="button" onClick={() => setConvert(null)}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Creating…' : 'Add student'}</button></div>
    </form></Modal>}
    {showSession && <Modal onClose={() => setShowSession(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Schedule demo session" onSubmit={createSession}><h2>Schedule demo session</h2><label htmlFor="demo-title">Session title</label><input id="demo-title" name="title" maxLength="120" required value={sessionForm.title} onChange={updateSession} /><div className="f"><div><label htmlFor="demo-date">Date</label><input id="demo-date" name="date" type="date" min={today()} required value={sessionForm.date} onChange={updateSession} /></div><div><label htmlFor="demo-time">Time</label><input id="demo-time" name="time" type="time" required value={sessionForm.time} onChange={updateSession} /></div><div><label htmlFor="demo-cap">Capacity</label><input id="demo-cap" name="cap" type="number" min="1" required value={sessionForm.cap} onChange={updateSession} /></div></div><label htmlFor="demo-lead">Lead instructor (optional)</label><select id="demo-lead" name="lead" value={sessionForm.lead} onChange={updateSession}><option value="">No instructor</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select><label htmlFor="demo-room">Room (optional)</label><input id="demo-room" name="room" maxLength="120" value={sessionForm.room} onChange={updateSession} /><label htmlFor="demo-link">Meeting link (optional)</label><input id="demo-link" name="link" type="url" value={sessionForm.link} onChange={updateSession} />{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end"><button type="button" onClick={() => setShowSession(false)}>Cancel</button><button className="p">Schedule session</button></div></form></Modal>}
    {confirm && <ConfirmAction title="Cancel demo session?" message={`Cancel “${confirm.title || confirm.track}” on ${confirm.date} at ${confirm.time}?`} confirmLabel="Cancel session" onClose={() => setConfirm(null)} action={cancelSession} error={error} />}
  </>;
}

function Finance() {
  const [invoices, setInvoices] = useState([]);
  const [filter, setFilter] = useState('All');
  const [period, setPeriod] = useState('This Month');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ who: '', what: '', amt: '' });
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function refresh() { try { setInvoices(await adminApi.invoices()); setError(''); } catch (loadError) { setError(errorText(loadError, 'Could not load finance records.')); } }
  useEffect(() => { refresh(); }, []);
  const month = new Date().toISOString().slice(0, 7);
  const inPeriod = invoices.filter((invoice) => period === 'All time' || !invoice.d || invoice.d.slice(0, 7) === month);
  const visible = inPeriod.filter((invoice) => `${invoice.number || invoice.id} ${invoice.who} ${invoice.what}`.toLowerCase().includes(search.toLowerCase()) && (filter === 'All' || filter === 'Tuition' && !invoice.out && invoice.st !== 'Refunded' || filter === 'Payouts' && !!invoice.out || filter === 'Refunds' && invoice.st === 'Refunded'));
  const total = (predicate) => inPeriod.filter(predicate).reduce((sum, invoice) => sum + Number(invoice.amt || 0), 0);
  async function submit(event) {
    event.preventDefault();
    try {
      await adminApi.createInvoice({ who: form.who, what: form.what, amt: Number(form.amt) });
      setShowForm(false);
      setForm({ who: '', what: '', amt: '' });
      setNotice('Invoice created.');
      await refresh();
    } catch (saveError) { setError(errorText(saveError, 'Could not create this invoice. Check the amount and recipient.')); }
  }
  async function finishStatus() {
    try {
      const result = await adminApi.setInvoiceStatus(confirm.id, confirm.next);
      setConfirm(null);
      setNotice(result.message || 'Invoice updated.');
      await refresh();
    } catch (actionError) { setError(errorText(actionError, 'Could not update this invoice.')); }
  }
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  return <>
    <PageHead title="Finance & Billing" subtitle="Tuition, installments, payouts, and refunds." action={<button className="p" onClick={() => { setError(''); setShowForm(true); }}>Create invoice</button>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="grid">{[['Tuition collected', total((item) => !item.out && item.st === 'Paid')], ['Pending fees', total((item) => item.st === 'Pending')], ['Faculty payouts', total((item) => !!item.out)], ['Refunded', total((item) => item.st === 'Refunded')]].map(([label, amount]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">${Number(amount).toLocaleString()}</div></section>)}</div>
    <div className="tabs">{['All', 'Tuition', 'Payouts', 'Refunds'].map((value) => <button className={filter === value ? 'on' : ''} key={value} onClick={() => setFilter(value)}>{value}</button>)}<select aria-label="Date period" value={period} onChange={(event) => setPeriod(event.target.value)}><option>This Month</option><option>All time</option></select><input aria-label="Search invoices" placeholder="Search invoices…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
    <section className="card tbl"><table><thead><tr><th>Invoice</th><th>Recipient</th><th>Description</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {visible.map((invoice) => <tr key={invoice.id}><td className="mono">#{invoice.number || invoice.id}</td><td>{invoice.who}</td><td>{invoice.what}</td><td className="mono">${Number(invoice.amt).toLocaleString()}</td><td>{invoice.m || '—'}</td><td className="mono">{invoice.d || '—'}</td><td><span className={`pill ${invoice.st === 'Paid' ? 'ok' : invoice.st === 'Pending' ? 'wn' : invoice.st === 'Refunded' ? 'er' : ''}`}>{invoice.st}</span></td><td><div className="btns">{invoice.st === 'Pending' && !invoice.out && <button onClick={() => setConfirm({ id: invoice.id, number: invoice.number, who: invoice.who, amt: invoice.amt, next: 'Paid', title: 'Mark invoice as paid?' })}>Mark paid</button>}{invoice.st === 'Paid' && !invoice.out && <button className="d" onClick={() => setConfirm({ id: invoice.id, number: invoice.number, who: invoice.who, amt: invoice.amt, next: 'Refunded', title: 'Record refund?' })}>Refund</button>}</div></td></tr>)}
      {!visible.length && <tr><td className="empty" colSpan="8">No finance records match this view.</td></tr>}
    </tbody></table></section>
    {showForm && <Modal onClose={() => setShowForm(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Create invoice" onSubmit={submit}><h2>Create invoice</h2><label htmlFor="invoice-recipient">Recipient</label><input id="invoice-recipient" name="who" maxLength="120" required value={form.who} onChange={update} /><label htmlFor="invoice-description">Description</label><input id="invoice-description" name="what" maxLength="200" required value={form.what} onChange={update} /><label htmlFor="invoice-amount">Amount (USD)</label><input id="invoice-amount" name="amt" type="number" min="0.01" step="0.01" required value={form.amt} onChange={update} />{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end"><button type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="p">Create invoice</button></div></form></Modal>}
    {confirm && <ConfirmAction title={confirm.title} message={confirm.next === 'Refunded' ? `Record a $${Number(confirm.amt).toLocaleString()} refund for ${confirm.who}? This only updates the billing record; it does not issue a real payment.` : `Mark invoice ${confirm.number || confirm.id} for ${confirm.who} ($${Number(confirm.amt).toLocaleString()}) as paid?`} confirmLabel={confirm.next === 'Refunded' ? 'Record refund' : 'Mark as paid'} onClose={() => setConfirm(null)} action={finishStatus} error={error} />}
  </>;
}

function AdminAccount() {
  const [admin, setAdmin] = useState(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    authApi.me().then(setAdmin).catch((loadError) => setError(loadError.message || 'Could not load the administrator.'));
  }, []);

  async function save(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await authApi.changePassword(current, next, confirmPassword);
      setCurrent('');
      setNext('');
      setConfirmPassword('');
      setNotice('Password updated. Other sessions were signed out.');
    } catch (saveError) {
      setError(saveError.message || 'Could not change the password.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="card">
    <h2>Administrator</h2>
    <p className="note">This system has one administrator. Sign-in is checked by the server on every visit. Email reset is not available for this account.</p>
    {admin && <p><b>{admin.name}</b><br /><span className="mono">{admin.email}</span></p>}
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <form className="admin-password-form" onSubmit={save}>
      <label htmlFor="admin-current-password">Current password</label>
      <input id="admin-current-password" type="password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} />
      <label htmlFor="admin-next-password">New password</label>
      <input id="admin-next-password" type="password" autoComplete="new-password" required value={next} onChange={(event) => setNext(event.target.value)} />
      <p className="note">Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number.</p>
      <label htmlFor="admin-confirm-password">Re-enter new password</label>
      <input id="admin-confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
      <button className="p" type="submit" disabled={saving} aria-busy={saving}>{saving ? 'Saving…' : 'Change password'}</button>
    </form>
  </section>;
}

function Settings() {
  const [tab, setTab] = useState('General');
  const [settings, setSettings] = useState(null);
  const [advanced, setAdvanced] = useState(null);
  const [capacity, setCapacity] = useState('30');
  const [newField, setNewField] = useState('');
  const [hook, setHook] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    try {
      const [data, extra] = await Promise.all([adminApi.settings(), adminApi.advancedSettings()]);
      setSettings(data); setAdvanced(extra); setCapacity(String(data.cap || 30)); setHook(extra.api.hook); setError('');
    } catch (loadError) { setError(errorText(loadError, 'Could not load system settings.')); }
  }
  useEffect(() => { refresh(); }, []);

  async function run(call, success, onDone) {
    try {
      const result = await call();
      if (result && 'roles' in result) setAdvanced(result); else if (result && !('api' in result) && !('form' in result)) setSettings(result);
      if (result && 'api' in result) { setAdvanced(result); setHook(result.api.hook); }
      if (result && 'form' in result) setAdvanced(result);
      setError(''); setNotice(success || '');
      onDone?.(result);
    } catch (saveError) { setError(errorText(saveError, 'Could not save this change.')); setNotice(''); }
  }
  function update(key, value) { run(() => adminApi.updateSetting(key, value), 'Saved'); }
  function ask(title, message, confirmLabel, action) { setConfirm({ title, message, confirmLabel, action }); }
  function runConfirmed() {
    const { action } = confirm;
    setConfirm(null);
    action();
  }

  if (!settings || !advanced) return <><PageHead title="Settings" subtitle="Configure registration, enrollment, and notifications." />{error && <div className="alert" role="alert">{error}</div>}</>;

  const toggle = (label, key, description) => <div className="setting-row" key={key}>
    <div><b>{label}</b>{description && <p className="note">{description}</p>}</div>
    <label className="switch"><input type="checkbox" checked={!!settings[key]} onChange={(event) => update(key, event.target.checked)} /><span>{settings[key] ? 'On' : 'Off'}</span></label>
  </div>;

  return <>
    <PageHead title="System Settings" subtitle="Portal access, enrollment rules, registration form, admin team, and integrations." action={<>
      <button onClick={refresh}>Reload settings</button>
      <button onClick={() => ask('Reset settings?', 'Do you want to reset all system settings and registration form fields to their defaults?', 'Reset settings', () => run(() => adminApi.resetSettings(), 'Settings reset', refresh))}>Reset to defaults</button>
    </>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="tabs" role="tablist" aria-label="Settings sections">{SETTINGS_TABS.map((name) => <button key={name} role="tab" aria-selected={tab === name} className={tab === name ? 'on' : ''} onClick={() => { setTab(name); setNotice(''); setError(''); }}>{name}</button>)}</div>

    {tab === 'General' && <section className="card">
      {toggle('Public demo registration', 'demoReg', 'Allow prospects to register on the landing page.')}
      {toggle('Welcome email with credentials', 'welcome', 'Send when a student is enrolled.')}
      {toggle('Enforce module seat cap', 'seatCap', 'Block enrollment when a module is full.')}
      {toggle('Email admin on new demo registration', 'emailNew', 'Notify admins when a new prospect registers.')}
      {toggle('Email admin on failed payment', 'emailPay', 'Notify admins about failed payments.')}
      <div className="setting-row"><div><b>Default module capacity</b><p className="note">Used as the initial capacity when creating a module.</p></div><form className="btns" onSubmit={(event) => { event.preventDefault(); update('cap', Number(capacity)); }}><input aria-label="Default module capacity" type="number" min="1" max="100000" required value={capacity} onChange={(event) => setCapacity(event.target.value)} /><button className="p">Save capacity</button></form></div>
    </section>}

    {tab === 'Registration Form' && <section className="card">
      {advanced.form.map((field) => <div className="setting-row" key={field.index}>
        <b>{field.name}</b>
        <div className="btns">
          <select aria-label={`${field.name} requirement`} value={field.mode} onChange={(event) => run(() => adminApi.setFormField(field.index, event.target.value), 'Saved')}>{advanced.modes.map((mode) => <option key={mode}>{mode}</option>)}</select>
          {field.removable && <button className="l d" onClick={() => ask('Remove form field?', `Do you want to remove “${field.name}” from the registration form?`, 'Remove field', () => run(() => adminApi.removeFormField(field.index), 'Form field removed'))}>Remove</button>}
        </div>
      </div>)}
      <form className="btns mt-4" onSubmit={(event) => { event.preventDefault(); run(() => adminApi.addFormField(newField), 'Form field added', () => setNewField('')); }}>
        <input aria-label="New field name" placeholder="New field, e.g. City" value={newField} onChange={(event) => setNewField(event.target.value)} />
        <button className="p">Add field</button>
      </form>
    </section>}

    {tab === 'Notifications' && <section className="card">
      {toggle('Welcome email with credentials', 'welcome', 'Sent on enrollment.')}
      {toggle('Fee reminder emails', 'remFee', '3 days before the due date.')}
      {toggle('Live class reminder', 'remSes', '1 hour before a live class.')}
      {toggle('Assignment deadline reminder', 'remHw', '24 hours before it is due.')}
      {toggle('Certificate email on completion', 'cert')}
      {toggle('Admin alert: new demo registration', 'emailNew')}
      {toggle('Admin alert: failed payment', 'emailPay')}
    </section>}

    {tab === 'Admin Roles' && <AdminAccount />}

    {tab === 'API & Integrations' && <section className="card">
      <div className="setting-row"><div><b>API key</b><p className="note">API keys stay on the server. They are not stored in the admin portal and cannot be revealed here.</p></div>
        <div className="btns">
          <input className="w-sm" readOnly aria-label="API key" value={advanced.api.keyHint} />
        </div>
      </div>
      <div className="setting-row"><div><b>Webhook URL</b><p className="note">Must start with http:// or https://. Leave empty to disable.</p></div>
        <form className="btns" onSubmit={(event) => { event.preventDefault(); run(() => adminApi.setWebhook(hook), 'Saved'); }}>
          <input className="w-sm" aria-label="Webhook URL" placeholder="https://" value={hook} onChange={(event) => setHook(event.target.value)} />
          <button className="p">Save</button>
        </form>
      </div>
      {toggle('Stripe payments', 'stripe', 'Card payments and receipts.')}
      {toggle('Zoom / Meet links', 'zoom', 'Auto-create session links.')}
      {toggle('SMTP email', 'smtp', 'Transactional email.')}
    </section>}

    {confirm && <ConfirmAction title={confirm.title} message={confirm.message} confirmLabel={confirm.confirmLabel} onClose={() => setConfirm(null)} action={runConfirmed} />}
  </>;
}

function Activity() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  async function refresh() {
    try { setItems(await adminApi.activity()); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load the activity log.')); }
  }
  useEffect(() => { refresh(); }, []);
  return <>
    <PageHead title="Activity Log" subtitle="Recorded administrative actions, newest first." action={<button onClick={refresh}>Refresh</button>} />
    {error && <div className="alert" role="alert">{error}</div>}
    <section className="card tbl"><table><thead><tr><th>When</th><th>Action</th></tr></thead><tbody>
      {items.map((item, index) => <tr key={`${item.at}-${index}`}><td className="mono">{new Date(item.at).toLocaleString()}</td><td>{item.action}</td></tr>)}
      {!items.length && <tr><td className="empty" colSpan="2">No recorded actions yet.</td></tr>}
    </tbody></table></section>
  </>;
}

export { Demos, Finance, Settings, Activity };
