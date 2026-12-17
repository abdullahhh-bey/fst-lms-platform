import React, { useEffect, useMemo, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { DataTable, Empty, ErrorBox, PageHead, Skeleton, Tabs } from '../../../components/index.jsx';
import { errorText, fmtDate, percent } from '../helpers.js';
import { Pill, Ring, StatTile } from '../ui.jsx';

export function Attendance() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [course, setCourse] = useState('all');

  useEffect(() => {
    try { setItems(LMS.studentAttendance()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load attendance.')); }
  }, []);

  const courses = useMemo(() => {
    const map = new Map();
    (items || []).forEach((item) => {
      const entry = map.get(item.section) || { id: item.section, name: item.sectionName, present: 0, total: 0 };
      entry.total += 1; if (item.present) entry.present += 1;
      map.set(item.section, entry);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  if (!items) return error ? <><PageHead title="Attendance unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={4} label="Loading attendance" />;

  const scoped = course === 'all' ? items : items.filter((item) => item.section === course);
  const present = scoped.filter((item) => item.present).length;
  const rate = scoped.length ? percent(present, scoped.length) : 0;
  const recent = scoped.slice(0, 24).reverse();

  return <>
    <PageHead title="Attendance" subtitle="Review attendance recorded for your classes." />
    {error && <p className="err" role="alert">{error}</p>}
    {!items.length ? <Empty icon="how_to_reg" title="No attendance recorded yet" description="When your teachers take attendance, your record will show up here." /> : <>
      <Tabs label="Filter by module" value={course} onChange={setCourse} items={[{ id: 'all', label: 'All modules' }, ...courses.map((entry) => ({ id: entry.id, label: entry.name }))]} />
      <div className="student-hero">
        <section className="card student-gradecard">
          <Ring value={rate} label="attended" tone={rate < 75 ? 'er' : 'ac'} />
          <div>
            <span className="k">Attendance rate</span>
            <div className="big">{present} of {scoped.length}</div>
            <p className="note">classes attended{rate < 75 ? '. Below 75%, so talk to your teacher if this is unexpected.' : '.'}</p>
          </div>
        </section>
        <section className="card student-section">
          <div className="ch"><h2>Recent classes</h2><span className="note">Oldest to newest</span></div>
          <div className="student-pad">
            <div className="student-strip" role="img" aria-label={`Last ${recent.length} classes: ${recent.filter((item) => item.present).length} present`}>
              {recent.map((item) => <span key={item.id} className={item.present ? 'is-present' : 'is-absent'} title={`${fmtDate(item.date)} · ${item.lesson} · ${item.present ? 'Present' : 'Absent'}`} />)}
            </div>
            <p className="note"><span className="student-dot is-present" /> Present &nbsp; <span className="student-dot is-absent" /> Absent</p>
          </div>
        </section>
      </div>
      <div className="grid">
        {courses.map((entry) => <StatTile key={entry.id} label={entry.name} value={`${percent(entry.present, entry.total)}%`} note={`${entry.present} of ${entry.total} classes`} tone={percent(entry.present, entry.total) < 75 ? 'er' : ''} onClick={() => setCourse(entry.id)} />)}
      </div>
      <section className="card tbl"><DataTable
        rows={scoped}
        searchable={false}
        emptyState="No attendance recorded for this module yet."
        columns={[
          { key: 'date', header: 'Date', sortable: true, render: (item) => <span className="mono">{item.date}</span> },
          { key: 'sectionName', header: 'Module', sortable: true },
          { key: 'lesson', header: 'Class', sortable: true },
          { key: 'present', header: 'Attendance', sortable: true, sortValue: (item) => Number(item.present), render: (item) => <Pill tone={item.present ? 'ok' : 'er'}>{item.present ? 'Present' : 'Absent'}</Pill> },
          { key: 'source', header: 'Recorded by', sortable: true, render: (item) => item.source === 'meeting' ? 'Meeting' : 'Teacher' }
        ]}
      /></section>
    </>}
  </>;
}
