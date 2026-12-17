import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { Avatar, Empty, ErrorBox, PageHead, Skeleton } from '../../../components/index.jsx';
import { errorText, fmtDate, joinMeeting } from '../helpers.js';
import { useNotify } from '../notify.jsx';
import { Pill } from '../ui.jsx';

export function Meetings({ onSignOut }) {
  const notify = useNotify();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  function refresh() {
    try { setItems(LMS.studentMeetings()); setError(''); }
    catch (loadError) {
      if (loadError.status === 401) { LMS.logout(); onSignOut(); }
      else { setError(errorText(loadError, 'Could not load your meetings.')); setItems((current) => current || []); }
    }
  }
  useEffect(() => {
    refresh();
    const handleStorage = (event) => { if (event.key === LMS.storeKey()) refresh(); };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  function join(id) {
    try { joinMeeting(id); } catch (joinError) { notify(errorText(joinError, 'Could not join this meeting.'), 'error'); }
  }
  if (!items) return <Skeleton lines={4} label="Loading meetings" />;

  return <>
    <PageHead title="Meetings" subtitle="Join live meetings you have been invited to." />
    <div className="alert"><Icon name="info" className="i" aria-hidden="true" />Meeting rooms are demo rooms; they do not stream camera or audio.</div>
    {error && <ErrorBox title="" message={error} />}
    <div className="student-meetings">
      {items.map((meeting) => <article className={`card student-meeting${meeting.status === 'Live' ? ' is-live' : ''}`} key={meeting.id}>
        <div className="grow"><h2>{meeting.title}</h2><p className="note">{meeting.audienceLabel || meeting.moduleName || meeting.withName} · {fmtDate(meeting.date)} at {meeting.time} · {meeting.mins} min</p></div>
        <Pill tone={meeting.status === 'Live' ? 'ok' : meeting.status === 'Scheduled' ? 'wn' : ''}>{meeting.status}</Pill>
        {meeting.status === 'Live' && <button className="p" onClick={() => join(meeting.id)}><Icon name="video_call" className="i" aria-hidden="true" />Join meeting</button>}
      </article>)}
      {!items.length && <Empty icon="video_call" title="No meetings yet" description="Meetings your teachers or Admin invite you to will appear here." />}
    </div>
  </>;
}

export function Announcements() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    try { setItems(LMS.studentAnnouncements()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load announcements.')); setItems([]); }
  }, []);
  if (!items) return <Skeleton lines={4} label="Loading announcements" />;
  return <>
    <PageHead title="Announcements" subtitle="Updates from Admin and teachers in your enrolled modules." />
    {error && <ErrorBox title="" message={error} />}
    {items.length ? <section className="card student-pad-card">
      {items.map((item) => <article className="ann student-pad-row" key={item.id}>
        <div className="meta"><Avatar name={item.from} size="small" /><b>{item.subj}</b><Pill>{item.from}</Pill><span className="note student-push">{new Date(item.t).toLocaleString()}</span></div>
        <p>{item.msg}</p><span className="note">{item.audience}</span>
      </article>)}
    </section> : <Empty icon="campaign" title="No announcements yet" description="Updates from Admin and your teachers will show up here." />}
  </>;
}
