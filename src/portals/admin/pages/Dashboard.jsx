import { React, useEffect, useState, Icon, ErrorBox, PageHead, Skeleton, errorText } from './shared.jsx';
import { adminApi } from '../../../lib/adminApi.js';

function Dashboard({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    Promise.all([adminApi.dashboard(), adminApi.invoices(), adminApi.activity()])
      .then(([dashboard, invoices, activity]) => {
        if (!live) return;
        setData({ ...dashboard, invoices, activity: activity.slice(0, 6) });
        setError('');
      })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load the dashboard. Refresh and try again.')); });
    return () => { live = false; };
  }, []);
  if (!data) return error ? <><PageHead title="Dashboard unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={3} label="Loading dashboard" />;
  const collected = data.invoices.filter((invoice) => invoice.st === 'Paid').reduce((total, invoice) => total + (Number(invoice.amt) || 0), 0);
  const kpis = [
    ['Total students', data.students, 'In the student directory'],
    ['Active batches', data.activeBatches, 'Currently running'],
    ['Faculty members', data.faculty, 'Active instructors'],
    ['New demo registrations', data.newDemos, 'This week'],
    ['Revenue collected', collected.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }), 'Paid invoices']
  ];

  return <>
    <PageHead title="Dashboard" subtitle="Overview of platform activity." />
    {data.unassignedModules > 0 && <div className="alert"><Icon name="warning" className="i" />{data.unassignedModules} module{data.unassignedModules === 1 ? ' has' : 's have'} no teacher assigned yet.<button className="l ml-auto" onClick={() => go('batches')}>Open batches</button></div>}
    <div className="grid">
      {kpis.map(([label, value, note]) => <section className="card" key={label}>
        <div className="k">{label}</div>
        <div className="big">{value}</div>
        <div className="note">{note}</div>
      </section>)}
    </div>
    <div className="admin-dashboard-bottom">
      <section className="card tbl">
        <div className="ch"><h2>Recent registrations</h2><button className="l" onClick={() => go('students')}>View all</button></div>
        <table><thead><tr><th>Student</th><th>Email</th><th>Enrolled in</th><th>Date</th><th>Status</th></tr></thead><tbody>
          {data.recent.map((student) => <tr key={student.id}><td><b>{student.name}</b></td><td className="note">{student.email}</td><td>{student.modules ? `${student.modules} module${student.modules === 1 ? '' : 's'}` : <span className="note">Not enrolled</span>}</td><td><time className="mono" dateTime={student.on}>{student.on ? new Date(`${student.on}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}</time></td><td><span className={`pill ${student.status === 'Active' ? 'ok' : 'wn'}`}>{student.status}</span></td></tr>)}
          {!data.recent.length && <tr><td colSpan="5" className="empty">No student registrations yet.</td></tr>}
        </tbody></table>
      </section>
      <section className="card admin-activity">
        <div className="ch"><h2>Recent activity</h2><button className="l" onClick={() => go('activity')}>Activity log</button></div>
        {data.activity.map((item, index) => <div className="admin-activity-row" key={`${item.at}-${index}`}>
          <b>{item.action}</b>
          <small><time dateTime={new Date(item.at).toISOString()}>{new Date(item.at).toLocaleString()}</time></small>
        </div>)}
        {!data.activity.length && <p className="note admin-activity-empty">No activity recorded yet.</p>}
      </section>
    </div>
  </>;
}

export { Dashboard };
