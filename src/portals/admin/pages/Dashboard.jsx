import { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, ConfirmDialog, CountUp, ErrorBox, Modal, PageHead, Skeleton, AreaChart, Sparkline, CommandPalette, PortalMenus, errorText, pageNames, routes, navGroups, pageGroups, today, monthlySeries } from './shared.jsx';

function Dashboard({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    try {
      setData({
        ...LMS.adminDashboard(),
        studentsList: LMS.adminStudents(),
        invoices: LMS.adminInvoices(),
        demos: LMS.adminDemos(),
        activity: LMS.adminActivityLog().slice(0, 6)
      });
    }
    catch (loadError) { setError(loadError.message || 'Could not load the dashboard. Refresh and try again.'); }
  }, []);
  if (!data) return error ? <><PageHead title="Dashboard unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={3} label="Loading dashboard" />;
  const enrollments = monthlySeries(data.studentsList, 'added');
  const revenue = monthlySeries(data.invoices.filter((invoice) => invoice.st === 'Paid'), 'd', (invoice) => Number(invoice.amt) || 0);
  const demos = monthlySeries(data.demos, 'on');
  const kpis = [
    { label: 'Total students', value: data.students, note: 'In the student directory', icon: 'school', series: enrollments },
    { label: 'Active batches', value: data.activeBatches, note: 'Currently running', icon: 'layers' },
    { label: 'Faculty members', value: data.faculty, note: 'Active instructors', icon: 'badge' },
    { label: 'New demo registrations', value: data.newDemos, note: 'This week', icon: 'event_available', series: demos }
  ];
  const trendFor = (series) => {
    if (!series || series.length < 2) return { icon: 'check_circle', label: 'Live count', tone: 'neutral' };
    const current = series[series.length - 1];
    const previous = series[series.length - 2];
    const difference = current.value - previous.value;
    return {
      icon: difference > 0 ? 'trending_up' : difference < 0 ? 'trending_down' : 'trending_flat',
      label: difference > 0 ? `+${difference} vs ${previous.label}` : difference < 0 ? `${difference} vs ${previous.label}` : `No change vs ${previous.label}`,
      tone: difference > 0 ? 'positive' : difference < 0 ? 'negative' : 'neutral'
    };
  };

  return <>
    <PageHead title="Welcome, Admin" subtitle="Here is an overview of platform activity today." />
    {data.unassignedModules > 0 && <div className="alert"><Icon name="warning" className="i" />{data.unassignedModules} module{data.unassignedModules === 1 ? ' has' : 's have'} no teacher assigned yet.<button className="l ml-auto" onClick={() => go('batches')}>Open batches</button></div>}
    <div className="grid">
      {kpis.map(({ label, value, note, icon, series }) => {
        const trend = trendFor(series);
        return <section className="card admin-kpi" key={label}>
          <div className="admin-kpi-heading"><span className="admin-kpi-icon"><Icon name={icon} className="i" aria-hidden="true" /></span><span className="k">{label}</span></div>
          <div className="big"><CountUp value={value} /></div>
          <div className="note">{note}</div>
          <div className={`admin-kpi-trend is-${trend.tone}`}><Icon name={trend.icon} className="i" aria-hidden="true" /><span>{trend.label}</span></div>
          {series?.length > 1 && <Sparkline values={series.map((item) => item.value)} label={`${label} monthly activity`} />}
        </section>;
      })}
    </div>
    <div className="admin-dashboard-chart-grid">
      <section className="card admin-chart-card">
        <div className="ch"><div><h2><Icon name="person_add" className="i" aria-hidden="true" />Enrollment activity</h2><span className="note">New student registrations · last 6 months</span></div><span className="admin-chart-badge">{enrollments[enrollments.length - 1]?.value || 0} this month</span></div>
        <AreaChart values={enrollments.map((item) => item.value)} labels={enrollments.map((item) => item.label)} label="Monthly student registrations" />
        <div className="admin-chart-labels">{enrollments.map((item) => <span key={item.label}>{item.label}</span>)}</div>
      </section>
      <section className="card admin-chart-card">
        <div className="ch"><div><h2><Icon name="payments" className="i" aria-hidden="true" />Collected revenue</h2><span className="note">Paid invoices · last 6 months</span></div><span className="admin-chart-badge">{revenue[revenue.length - 1]?.label}</span></div>
        <div className="admin-chart-total">{revenue.reduce((total, item) => total + item.value, 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}</div>
        <AreaChart values={revenue.map((item) => item.value)} labels={revenue.map((item) => item.label)} label="Monthly collected revenue in US dollars" />
        <div className="admin-chart-labels">{revenue.map((item) => <span key={item.label}>{item.label}</span>)}</div>
      </section>
    </div>
    <div className="admin-dashboard-bottom">
      <section className="card tbl">
        <div className="ch"><h2>Recent registrations</h2><span className="mono note">Last 4 signups</span></div>
        <table><thead><tr><th>Student</th><th>Email</th><th>Enrolled in</th><th>Date</th><th>Status</th></tr></thead><tbody>
          {data.recent.map((student) => <tr key={student.id}><td><span className="admin-student-cell"><Avatar name={student.name} size="small" /><b>{student.name}</b></span></td><td className="note">{student.email}</td><td>{student.modules ? `${student.modules} module${student.modules === 1 ? '' : 's'}` : <span className="note">Not enrolled</span>}</td><td><time className="mono" dateTime={student.on}>{new Date(`${student.on}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</time></td><td><span className={`pill ${student.status === 'Active' ? 'ok' : 'wn'}`}>{student.status}</span></td></tr>)}
          {!data.recent.length && <tr><td colSpan="5" className="empty">No student registrations yet.</td></tr>}
        </tbody></table>
        <div className="p-14-16"><button className="l" onClick={() => go('students')}>View all students →</button></div>
      </section>
      <section className="card admin-activity">
        <div className="ch"><h2>Recent activity</h2><button className="l" onClick={() => go('activity')}>Activity log</button></div>
        {data.activity.map((item, index) => <div className="admin-activity-row" key={`${item.at}-${index}`}>
          <span className="admin-activity-mark"><Icon name={/payment|invoice|revenue/i.test(item.action) ? 'payments' : /teacher|faculty/i.test(item.action) ? 'badge' : /batch|course|module/i.test(item.action) ? 'menu_book' : 'person'} className="i" aria-hidden="true" /></span>
          <div><b>{item.action}</b><small><time dateTime={new Date(item.at).toISOString()}>{new Date(item.at).toLocaleString()}</time></small></div>
        </div>)}
        {!data.activity.length && <p className="note admin-activity-empty">No activity recorded yet.</p>}
      </section>
    </div>
  </>;
}

export { Dashboard };
