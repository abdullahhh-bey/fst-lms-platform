import { Icon } from '../../../components/Icon.jsx';
import React, { useState } from 'react';
import LMS from '../../../lib/lms.js';
import { authApi } from '../../../lib/authApi.js';
import { Avatar, FormField, PageHead } from '../../../components/index.jsx';
import { getThemeMode, setThemeMode } from '../../../lib/theme.js';
import { errorText, store } from '../helpers.js';
import { useNotify } from '../notify.jsx';
import { SectionCard } from '../ui.jsx';

const PREFS = [
  ['deadlines', 'Deadline reminders', 'Remind me before assignments and quizzes are due.'],
  ['grades', 'New grades and feedback', 'Tell me when a teacher grades my work.'],
  ['announcements', 'Announcements', 'Updates from Admin and my teachers.'],
  ['messages', 'New messages', 'When a teacher or Admin writes to me.'],
  ['classes', 'Class and meeting reminders', 'A heads-up before a class or live meeting starts.']
];
const DEFAULT_PREFS = { deadlines: true, grades: true, announcements: true, messages: true, classes: true };

const strength = (value) => {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value) || value.length >= 12) score += 1;
  return score;
};
const STRENGTH_LABEL = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

export function Profile({ student, onProfile }) {
  const notify = useNotify();
  const [name, setName] = useState(student.name);
  const [nameError, setNameError] = useState('');
  const [mode, setMode] = useState(getThemeMode());
  const [prefs, setPrefs] = useState(() => ({ ...DEFAULT_PREFS, ...store.get('prefs', {}) }));
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [show, setShow] = useState(false);

  function saveName(event) {
    event.preventDefault();
    try {
      const updated = LMS.studentUpdateProfile({ name });
      setNameError('');
      onProfile(updated);
      notify('Profile updated.');
    } catch (saveError) { setNameError(errorText(saveError, 'Could not save your name.')); }
  }

  function changeTheme(next) { setMode(next); setThemeMode(next); }

  function togglePref(key) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next); store.set('prefs', next);
  }

  async function savePassword(event) {
    event.preventDefault();
    const errors = {};
    if (!pw.current) errors.current = 'Enter your current password.';
    if (pw.next.length < 8 || !/[A-Z]/.test(pw.next) || !/[a-z]/.test(pw.next) || !/\d/.test(pw.next)) errors.next = 'Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number.';
    if (pw.next && pw.next === pw.current) errors.next = 'Choose a password different from your current one.';
    if (pw.confirm !== pw.next) errors.confirm = 'The two passwords do not match.';
    setPwErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      await authApi.changePassword(pw.current, pw.next, pw.confirm);
      setPw({ current: '', next: '', confirm: '' });
      notify('Password changed. Use it the next time you sign in.');
    } catch (saveError) {
      setPwErrors(saveError.fields || { current: errorText(saveError, 'Could not change your password.') });
    }
  }

  const level = strength(pw.next);

  return <>
    <PageHead title="Profile & settings" subtitle="Manage your details, password, appearance and notifications." />
    <div className="student-settings">
      <SectionCard title="Personal details">
        <form className="student-pad student-stack" onSubmit={saveName} noValidate>
          <div className="student-profile-line"><Avatar name={name || student.name} size="large" /><div><b>{student.name}</b><span className="note">{student.email}</span></div></div>
          <FormField id="profile-name" label="Full name" required error={nameError}><input maxLength="80" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></FormField>
          <FormField id="profile-email" label="Email" hint="Your email is your sign-in name. Ask Admin to change it."><input value={student.email} readOnly /></FormField>
          <div className="btns"><button className="p" disabled={name.trim() === student.name}>Save changes</button></div>
        </form>
      </SectionCard>

      <SectionCard title="Change password">
        <form className="student-pad student-stack" onSubmit={savePassword} noValidate>
          <FormField id="pw-current" label="Current password" required error={pwErrors.current}><input type={show ? 'text' : 'password'} autoComplete="current-password" value={pw.current} onChange={(event) => setPw({ ...pw, current: event.target.value })} /></FormField>
          <FormField id="pw-next" label="New password" required error={pwErrors.next} hint="8 to 128 characters, with an uppercase letter, a lowercase letter, and a number."><input type={show ? 'text' : 'password'} autoComplete="new-password" value={pw.next} onChange={(event) => setPw({ ...pw, next: event.target.value })} /></FormField>
          {pw.next && <div className={`student-strength level-${level}`} role="status"><span /><span /><span /><span /><small>{STRENGTH_LABEL[level]}</small></div>}
          <FormField id="pw-confirm" label="Confirm new password" required error={pwErrors.confirm}><input type={show ? 'text' : 'password'} autoComplete="new-password" value={pw.confirm} onChange={(event) => setPw({ ...pw, confirm: event.target.value })} /></FormField>
          <label className="student-check"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />Show passwords</label>
          <div className="btns"><button className="p">Update password</button></div>
        </form>
      </SectionCard>

      <SectionCard title="Appearance">
        <div className="student-pad student-stack" role="radiogroup" aria-label="Theme">
          {[['light', 'Light', 'light_mode'], ['dark', 'Dark', 'dark_mode'], ['system', 'Match my device', 'contrast']].map(([value, label, icon]) => <label key={value} className={`student-choice${mode === value ? ' is-checked' : ''}`}>
            <input type="radio" name="theme" checked={mode === value} onChange={() => changeTheme(value)} /><Icon name={icon} className="i" aria-hidden="true" />{label}
          </label>)}
        </div>
      </SectionCard>

      <SectionCard title="Notification preferences">
        <div className="student-pad">
          <p className="note student-hint">Saved on this device. Delivery by email is not enabled in this demo.</p>
          {PREFS.map(([key, label, hint]) => <label className="student-pref" key={key}>
            <span><b>{label}</b><span className="note">{hint}</span></span>
            <input type="checkbox" role="switch" checked={prefs[key]} onChange={() => togglePref(key)} />
          </label>)}
        </div>
      </SectionCard>
    </div>
  </>;
}
