import { Icon } from '../../components/Icon.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import LMS from '../../lib/lms.js';
import { adminApi } from '../../lib/adminApi.js';
import { teacherApi } from '../../lib/teacherApi.js';
import { STAFF_LOGIN_PATH } from '../../lib/portalPath.js';
import { Avatar, ConfirmDialog, ErrorBox, StatusPill, Toast } from '../../components/index.jsx';
import '../admin/admin-base.css';
import '../../styles/portal-design.css';
import '../../styles/theme-pro.css';

const formatTime = (value) => new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const BACK_TO_MEETINGS = { admin: '/admin/meetings', teacher: '/teacher/meetings', student: '/student/meetings' };
const SIGN_IN = { teacher: STAFF_LOGIN_PATH, student: '/student/login', admin: STAFF_LOGIN_PATH };

/** Read the room for the signed-in role. Admin and teacher use live APIs; the student room still uses local meeting data. */
async function loadRoom(role, meetingId) {
  if (role === 'student') LMS.studentInbox();
  if (role === 'admin') return adminApi.meetingRoom(meetingId);
  if (role === 'teacher') return teacherApi.meetingRoom(meetingId);
  if (role === 'student') return LMS.studentMeetingRoom(meetingId);
  throw new Error('This meeting link is invalid.');
}

function Person({ name, sub, time, children }) {
  return <div className="room-person">
    <Avatar name={name} className="room-avatar" />
    <span className="grow"><b>{name}</b><small>{sub}</small></span>
    {time ? <span className="room-time">{time}</span> : children}
  </div>;
}

export default function MeetingRoom() {
  const params = new URLSearchParams(window.location.search);
  const meetingId = params.get('meeting') || '';
  const role = params.get('role') || 'admin';

  const [data, setData] = useState(null);
  const [fatal, setFatal] = useState('');
  const [actionError, setActionError] = useState('');
  const [toast, setToast] = useState('');
  const [invitee, setInvitee] = useState('');
  const [inviteTeachers, setInviteTeachers] = useState([]);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const dataRef = useRef(null);
  const dismissToast = useCallback(() => setToast(''), []);

  const refresh = useCallback(async () => {
    try {
      const next = await loadRoom(role, meetingId);
      dataRef.current = next;
      setData(next); setActionError(''); setFatal('');
      if (role === 'admin') {
        try { setInviteTeachers(await adminApi.teachers()); } catch { setInviteTeachers([]); }
      }
    } catch (error) {
      if (error.status === 401) window.location.replace(SIGN_IN[role] || '/student/login');
      else setFatal(error.message || 'Could not open this meeting. Check the invitation and try again.');
    }
  }, [role, meetingId]);

  useEffect(() => {
    document.title = 'Meeting · FutureSort LMS';
    refresh();
    const poll = role === 'teacher' ? window.setInterval(refresh, 4000) : 0;
    const onStorage = (event) => { if (role === 'student' && event.key === LMS.storeKey()) refresh(); };
    const onPageHide = () => {
      if (dataRef.current?.meeting.status !== 'Live') return;
      try {
        if (role === 'admin') adminApi.leaveMeeting(meetingId).catch((error) => console.error('Could not record the meeting exit.', error));
        else if (role === 'teacher') teacherApi.leaveMeeting(meetingId).catch((error) => console.error('Could not record the meeting exit.', error));
        else if (role === 'student') LMS.meetingLeave(meetingId);
      } catch (error) { console.error('Could not record the meeting exit.', error); }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', onPageHide);
    return () => { window.clearInterval(poll); window.removeEventListener('storage', onStorage); window.removeEventListener('pagehide', onPageHide); };
  }, [refresh, role, meetingId]);

  async function act(call, success) {
    try {
      await call();
      await refresh();
      if (success) setToast(success);
    } catch (error) { setActionError(error.message || 'The meeting action failed. Refresh and try again.'); }
  }

  if (fatal) return <main className="room-wrap"><ErrorBox className="room-error" title="Meeting unavailable" message={fatal} /></main>;
  if (!data) return <main className="room-wrap" aria-busy="true" />;

  const meeting = data.meeting;
  const isAdmin = role === 'admin';
  const isTeacher = role === 'teacher';
  const isStudent = role === 'student';
  const owner = isTeacher && meeting.organizerRole === 'teacher' && meeting.organizerId && meeting.organizerId !== '00000000-0000-0000-0000-000000000000';
  const inRoom = (person) => (person.sessions || []).some((entry) => !entry.leftAt);
  const active = data.participants.some((person) => person.role === role && inRoom(person));
  const requests = data.requests || [];

  const start = () => act(() => (isAdmin ? adminApi.startMeeting(meetingId) : teacherApi.startMeeting(meetingId)), 'Meeting is live.');
  const join = () => act(() => (isAdmin ? adminApi.joinMeeting(meetingId) : isTeacher ? teacherApi.joinMeeting(meetingId) : LMS.studentJoinMeeting(meetingId)), 'You joined the meeting.');
  const requestJoin = () => act(() => teacherApi.requestJoin(meetingId), 'Join request sent. Wait for Admin to admit you.');
  const leave = () => act(() => (isAdmin ? adminApi.leaveMeeting(meetingId) : isTeacher ? teacherApi.leaveMeeting(meetingId) : LMS.meetingLeave(meetingId)), 'You left the meeting.');
  const end = () => setConfirmEnd(true);
  const confirmEndMeeting = () => {
    setConfirmEnd(false);
    act(() => (isAdmin ? adminApi.endMeeting(meetingId) : teacherApi.endMeeting(meetingId)), 'Meeting ended.');
  };
  const admit = (teacher) => act(() => adminApi.admitTeacher(meetingId, teacher), 'Teacher admitted. They can now join.');

  const inviteOptions = isAdmin && meeting.status === 'Live'
    ? inviteTeachers.filter((teacher) => teacher.active && !data.invitedTeacherIds?.includes(teacher.id))
    : [];
  const selectedInvitee = inviteOptions.some((teacher) => teacher.id === invitee) ? invitee : inviteOptions[0]?.id || '';
  const invite = () => { if (selectedInvitee) act(() => adminApi.inviteTeacher(meetingId, selectedInvitee), 'Invitation sent in Messages.'); };

  const leaveButton = <button onClick={leave}>Leave room</button>;
  let controls = null;
  if (meeting.status === 'Scheduled' && (isAdmin || owner)) {
    controls = <button className="p" onClick={start}><Icon name="play_arrow" className="i" />Start meeting</button>;
  } else if (meeting.status === 'Live' && isAdmin) {
    controls = <>{active ? leaveButton : <button className="p" onClick={join}>Join as Admin</button>}<button className="d" onClick={end}>End meeting</button></>;
  } else if (meeting.status === 'Live' && owner) {
    controls = <>{active ? leaveButton : <button className="p" onClick={join}>Join room</button>}<button className="d" onClick={end}>End for everyone</button></>;
  } else if (meeting.status === 'Live' && isTeacher) {
    controls = data.joined ? leaveButton
      : data.admitted ? <button className="p" onClick={join}>Join meeting</button>
      : data.requested ? <span className="pill wn">Waiting for Admin approval</span>
      : <button className="p" onClick={requestJoin}>Request to join</button>;
  } else if (meeting.status === 'Live' && isStudent) {
    controls = active ? leaveButton : <button className="p" onClick={join}>Join meeting</button>;
  }

  const stageTitle = meeting.status === 'Live' ? 'Meeting is live' : meeting.status === 'Completed' ? 'Meeting ended' : 'Meeting is scheduled';

  return <main className="room-wrap">
    <header className="room-header">
      <a className="lk" href={BACK_TO_MEETINGS[role] || '/'}>← Back to meetings</a>
      <span className="room-brand">FutureSort LMS · Demo Room</span>
    </header>
    <div className="alert"><Icon name="info" className="i" />This is a meeting-flow prototype, not a Zoom call. Camera and microphone streaming require a Zoom SDK and authenticated server.</div>

    <section className="card room-main">
      <div className="room-title">
        <div><h1>{meeting.title}</h1><p>{meeting.audienceLabel || meeting.moduleName || meeting.withName} · Organized by {meeting.organizerName}</p></div>
        <StatusPill status={meeting.status} />
      </div>
      <div className="room-stage">
        <div className="room-stage-icon"><Icon name="video_call" className="i" /></div>
        <h2>{stageTitle}</h2>
        <p>{meeting.autoAttendance ? 'Automatic class attendance: present after attending at least 75% of this meeting.' : 'Participant join history is recorded; no class attendance is created.'}</p>
        <div className="room-controls">{controls}</div>
      </div>
      <div className="room-subtitle"><h2>Participants</h2><span className="note">{data.participants.length} joined</span></div>
      <div className="room-people">
        {data.participants.length === 0
          ? <div className="room-empty">No participants have joined yet.</div>
          : data.participants.map((person, index) => <Person key={`${person.role}-${person.name}-${index}`} name={person.name} sub={`${person.role} · ${inRoom(person) ? 'In room' : 'Left'}`} time={person.sessions?.length ? formatTime(person.sessions[person.sessions.length - 1].joinedAt) : ''} />)}
      </div>
    </section>

    {isAdmin && requests.length > 0 && <section className="card room-card">
      <h2>Join requests</h2>
      {requests.map((request) => <Person key={request.teacherId} name={request.name} sub={`Teacher · requested ${formatTime(request.requestedAt)}`}><button className="p" onClick={() => admit(request.teacherId)}>Admit</button></Person>)}
    </section>}

    {inviteOptions.length > 0 && <section className="card room-card">
      <h2>Invite a teacher or faculty</h2>
      <p className="note">They receive a private Admin message with a highlighted “See now” link. They must request access, then Admin admits them.</p>
      <div className="room-invite">
        <select aria-label="Select teacher" value={selectedInvitee} onChange={(event) => setInvitee(event.target.value)}>
          {inviteOptions.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name} · {teacher.role}</option>)}
        </select>
        <button onClick={invite}>Send invite</button>
      </div>
    </section>}

    {actionError && <ErrorBox title="" message={actionError} className="room-error" />}
    {confirmEnd && <ConfirmDialog
      title="End this meeting?"
      message="End this meeting for everyone? Participants will no longer be able to join."
      confirmLabel="End meeting"
      onCancel={() => setConfirmEnd(false)}
      onConfirm={confirmEndMeeting}
    />}
    <Toast message={toast} onDismiss={dismissToast} />
  </main>;
}
