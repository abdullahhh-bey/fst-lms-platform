import React, { useEffect, useMemo, useState } from 'react';
import { Empty, ErrorBox, PageHead, ProgressBar, Skeleton, Tabs } from '../../../components/index.jsx';
import { loadAll } from '../data.js';
import { buildGrades, errorText, letter, percent } from '../helpers.js';
import { Pill, Ring, SectionCard } from '../ui.jsx';

export function Grades({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');

  useEffect(() => {
    try { setData(loadAll()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load your grades.')); }
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const grades = buildGrades(data.assignments, data.quizzes);
    const awaiting = [
      ...data.assignments.filter((item) => item.state === 'Submitted' || item.state === 'Late').map((item) => ({ id: `a-${item.id}`, title: item.title, module: item.sectionName, kind: 'Assignment', link: ['assignment', item.id] })),
      ...data.quizzes.filter((item) => item.state === 'Pending review').map((item) => ({ id: `q-${item.id}`, title: item.title, module: item.sectionName, kind: 'Quiz', link: ['quiz', item.id] }))
    ];
    const byModule = new Map();
    grades.rows.forEach((row) => {
      const entry = byModule.get(row.module) || { module: row.module, score: 0, max: 0, count: 0 };
      entry.score += row.score; entry.max += row.max; entry.count += 1;
      byModule.set(row.module, entry);
    });
    return { grades, awaiting, modules: [...byModule.values()] };
  }, [data]);

  if (!data) return error ? <><PageHead title="Grades unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={5} label="Loading grades" />;
  const { grades, awaiting, modules } = view;
  const rows = grades.rows.filter((row) => tab === 'all' || row.kind.toLowerCase() === tab);

  return <>
    <PageHead title="Grades" subtitle="All your marks and teacher feedback in one place." />
    <div className="student-hero">
      <section className="card student-gradecard">
        <Ring value={grades.average ?? 0} label="average" tone={grades.average != null && grades.average < 60 ? 'er' : 'ac'} />
        <div>
          <span className="k">Overall average</span>
          <div className="big">{grades.average == null ? '—' : `${grades.average}% · ${letter(grades.average)}`}</div>
          <p className="note">{grades.rows.length ? `Based on ${grades.rows.length} graded item${grades.rows.length === 1 ? '' : 's'}, weighted by points.` : 'Nothing has been graded yet.'}</p>
        </div>
      </section>
      <SectionCard title="By module">
        <div className="student-pad student-stack">
          {modules.map((entry) => <ProgressBar key={entry.module} value={percent(entry.score, entry.max)} label={`${entry.module} · ${entry.score}/${entry.max}`} showValue />)}
          {!modules.length && <p className="note">Graded work will be summarised per module here.</p>}
        </div>
      </SectionCard>
    </div>

    {awaiting.length > 0 && <SectionCard title={`Waiting to be graded (${awaiting.length})`} className="student-mb">
      {awaiting.map((item) => <button key={item.id} className="student-course-row" onClick={() => go(item.link[0], { id: item.link[1] })}>
        <span className="grow"><b>{item.title}</b><span className="note">{item.kind} · {item.module}</span></span><Pill tone="wn">Pending</Pill>
      </button>)}
    </SectionCard>}

    <Tabs label="Grade filters" value={tab} onChange={setTab} items={[{ id: 'all', label: `All (${grades.rows.length})` }, { id: 'assignment', label: 'Assignments' }, { id: 'quiz', label: 'Quizzes' }]} />
    {rows.length ? <section className="card tbl"><table><thead><tr><th>Item</th><th>Module</th><th>Mark</th><th>Percent</th><th>Teacher feedback</th></tr></thead><tbody>
      {rows.map((row) => {
        const pct = percent(row.score, row.max);
        return <tr key={row.id} className="row" onClick={() => go(row.link[0], { id: row.link[1] })}>
          <td><b>{row.title}</b><div className="note">{row.kind}{row.at ? ` · ${new Date(row.at).toLocaleDateString()}` : ''}</div></td>
          <td>{row.module}</td>
          <td><b>{row.score} / {row.max}</b></td>
          <td><Pill tone={pct >= 80 ? 'ok' : pct >= 60 ? '' : 'er'}>{pct}% · {letter(pct)}</Pill></td>
          <td className="student-feedback">{row.feedback ? row.feedback : <span className="note">{row.kind === 'Quiz' ? 'Quizzes are auto-marked' : 'No written feedback'}</span>}</td>
        </tr>;
      })}
    </tbody></table></section> : <Empty icon="grade" title="No grades yet" description="Once a teacher grades your work, marks and feedback will appear here." />}
  </>;
}
