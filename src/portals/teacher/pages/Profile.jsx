import { React, useEffect, useState, Avatar, FormField, PageHead, errorText } from './shared.jsx';
import { teacherApi } from '../../../lib/teacherApi.js';

function Profile({ teacher, onProfile }) {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState(teacher?.name || '');
  const [spec, setSpec] = useState(teacher?.spec || '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    teacherApi.profile()
      .then((data) => {
        if (!live) return;
        setProfile(data);
        setName(data.name || '');
        setSpec(data.spec || '');
        setError('');
      })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load your profile.')); });
    return () => { live = false; };
  }, []);

  async function save(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const nextName = name.trim();
    const nextSpec = spec.trim();
    if (!nextName) { setError('Enter your name.'); return; }
    if (!nextSpec) { setError('Enter your specialization.'); return; }
    setSaving(true);
    try {
      const updated = await teacherApi.updateProfile({ name: nextName, spec: nextSpec });
      setProfile(updated);
      setName(updated.name);
      setSpec(updated.spec);
      onProfile?.(updated);
      setNotice('Profile saved.');
    } catch (saveError) {
      setError(errorText(saveError, 'Could not save your profile. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  if (!profile && !error) return <><PageHead title="Profile settings" subtitle="Loading your teacher profile." /><p className="note">Loading profile…</p></>;

  const unchanged = profile && name.trim() === profile.name && spec.trim() === (profile.spec || '');

  return <>
    <PageHead title="Profile settings" subtitle="Update your name and specialization. Email and password stay with Admin." />
    {error && <div className="alert" role="alert">{error}</div>}
    {notice && <div className="alert" role="status">{notice}</div>}
    <div className="teacher-profile-grid">
      <section className="card teacher-profile-card">
        <div className="teacher-profile-hero">
          <Avatar name={name || profile?.name || 'Teacher'} size="large" />
          <div>
            <b>{profile?.name || teacher?.name}</b>
            <span className="note">{profile?.role || teacher?.role || 'Instructor'}{profile?.fid ? ` · ${profile.fid}` : ''}</span>
          </div>
        </div>
        <form className="teacher-profile-form" onSubmit={save} noValidate>
          <FormField id="teacher-profile-name" label="Full name" required>
            <input id="teacher-profile-name" maxLength="120" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} disabled={saving} />
          </FormField>
          <FormField id="teacher-profile-spec" label="Specialization" required>
            <input id="teacher-profile-spec" maxLength="120" value={spec} onChange={(event) => setSpec(event.target.value)} disabled={saving} />
          </FormField>
          <div className="btns">
            <button className="p" type="submit" disabled={saving || unchanged}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </section>
      <section className="card teacher-profile-card">
        <h2>Account access</h2>
        <p className="note">These details can only be changed by an administrator.</p>
        <FormField id="teacher-profile-email" label="Email" hint="Ask Admin to change your email.">
          <input id="teacher-profile-email" value={profile?.email || teacher?.email || ''} readOnly />
        </FormField>
        <FormField id="teacher-profile-password" label="Password" hint="Ask Admin to set a new password whenever you need one.">
          <input id="teacher-profile-password" value="••••••••" readOnly />
        </FormField>
      </section>
    </div>
  </>;
}

export { Profile };
