import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { ErrorBox, PageHead, Skeleton } from '../../../components/index.jsx';
import { buildEvents, loadAll } from '../data.js';
import { errorText, isoToday } from '../helpers.js';
import { Pill, SectionCard } from '../ui.jsx';

const KIND = {
  class: { label: 'Class', icon: 'school', tone: 'ok' },
  meeting: { label: 'Meeting', icon: 'video_call', tone: '' },
  assignment: { label: 'Assignment due', icon: 'assignment', tone: 'wn' },
  quiz: { label: 'Quiz closes', icon: 'quiz', tone: 'er' }
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pad = (value) => String(value).padStart(2, '0');
const key = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;

export function CalendarPage({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cursor, setCursor] = useState(() => { const now = new Date(); return { year: now.getFullYear(), month: now.getMonth() }; });
  const [selected, setSelected] = useState(isoToday());

  useEffect(() => {
    try { setData(loadAll()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load your calendar.')); }
  }, []);

  const events = useMemo(() => data ? buildEvents(data) : [], [data]);
  const byDay = useMemo(() => {
    const map = new Map();
    events.forEach((event) => map.set(event.date, [...(map.get(event.date) || []), event]));
    return map;
  }, [events]);

  if (!data) return error ? <><PageHead title="Calendar unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={6} label="Loading calendar" />;

  const { year, month } = cursor;
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, index) => { const day = index - offset + 1; return day >= 1 && day <= days ? day : null; });
  const today = isoToday();
  const dayEvents = byDay.get(selected) || [];
  const upcoming = events.filter((event) => event.date >= today).slice(0, 6);
  const shift = (delta) => setCursor(({ year: y, month: m }) => { const next = new Date(y, m + delta, 1); return { year: next.getFullYear(), month: next.getMonth() }; });

  function open(event) {
    if (event.link) go(event.link[0], { id: event.link[1] });
    else if (event.kind === 'meeting') go('meetings');
  }

  return <>
    <PageHead title="Calendar" subtitle="Classes, meetings and deadlines in one view." action={<button onClick={() => { const now = new Date(); setCursor({ year: now.getFullYear(), month: now.getMonth() }); setSelected(today); }}>Today</button>} />
    <div className="student-calendar-layout">
      <section className="card student-calendar">
        <div className="student-cal-head">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)}><Icon name="chevron_left" className="i" aria-hidden="true" /></button>
          <h2 aria-live="polite">{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <button type="button" aria-label="Next month" onClick={() => shift(1)}><Icon name="chevron_right" className="i" aria-hidden="true" /></button>
        </div>
        <div className="student-cal-grid" role="grid" aria-label="Month view">
          {WEEKDAYS.map((name) => <div key={name} className="student-cal-dow" role="columnheader">{name}</div>)}
          {cells.map((day, index) => {
            if (!day) return <div key={`e${index}`} className="student-cal-cell is-empty" />;
            const date = key(year, month, day);
            const list = byDay.get(date) || [];
            return <button key={date} type="button" role="gridcell" className={`student-cal-cell${date === today ? ' is-today' : ''}${date === selected ? ' is-selected' : ''}`} aria-label={`${date}${list.length ? `, ${list.length} event${list.length === 1 ? '' : 's'}` : ''}`} aria-selected={date === selected} onClick={() => setSelected(date)}>
              <span className="student-cal-day">{day}</span>
              <span className="student-cal-dots">{[...new Set(list.map((event) => event.kind))].map((kind) => <i key={kind} className={`dot-${kind}`} />)}</span>
            </button>;
          })}
        </div>
        <div className="student-legend">{Object.entries(KIND).map(([kind, meta]) => <span key={kind}><i className={`dot-${kind}`} />{meta.label}</span>)}</div>
      </section>

      <div className="student-side-stack">
        <SectionCard title={new Date(`${selected}T00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}>
          {dayEvents.map((event) => <button key={event.id} className="student-course-row" onClick={() => open(event)}>
            <Icon name={KIND[event.kind].icon} className="i" aria-hidden="true" />
            <span className="grow"><b>{event.title}</b><span className="note">{event.sub}{event.time ? ` · ${event.time}` : ''}</span></span>
            <Pill tone={KIND[event.kind].tone}>{KIND[event.kind].label}</Pill>
          </button>)}
          {!dayEvents.length && <p className="note student-pad">Nothing scheduled for this day.</p>}
        </SectionCard>
        <SectionCard title="Coming up">
          {upcoming.map((event) => <button key={event.id} className="student-course-row" onClick={() => open(event)}>
            <Icon name={KIND[event.kind].icon} className="i" aria-hidden="true" />
            <span className="grow"><b>{event.title}</b><span className="note">{event.date}{event.time ? ` · ${event.time}` : ''}</span></span>
          </button>)}
          {!upcoming.length && <p className="note student-pad">No upcoming events.</p>}
        </SectionCard>
      </div>
    </div>
  </>;
}
