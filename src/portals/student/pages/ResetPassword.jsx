import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { FormField, Spinner } from '../../../components/index.jsx';
import LoginFrame from '../../../components/LoginFrame.jsx';
import { authApi } from '../../../lib/authApi.js';
import '../../../pages/login.css';

const RULE = 'Use 8 to 128 characters with an uppercase letter, a lowercase letter, and a number.';

export default function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [checking, setChecking] = useState(true);
  const [linkError, setLinkError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Student password reset · FutureSort LMS';
    let active = true;
    authApi.validateReset(token)
      .then(() => { if (active) setChecking(false); })
      .catch((error) => { if (active) { setLinkError(error.message || 'This reset link is invalid or has expired.'); setChecking(false); } });
    return () => { active = false; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    const next = {};
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) next.password = RULE;
    if (confirm !== password) next.confirm = 'The two passwords do not match.';
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await authApi.resetPassword(token, password, confirm);
      window.location.replace('/student/login');
    } catch (error) {
      setSaving(false);
      setErrors(error.fields || {});
      if (!error.fields || !Object.keys(error.fields).length) setFormError(error.message || 'Could not update the password.');
    }
  }

  return (
    <LoginFrame
      tone="student"
      role="Student sign in"
      headline="Choose a new password."
      description="This link works once. After you save the password, sign in with it."
    >
      <div className="login-card-head">
        <span className="login-kicker">Student portal</span>
        <h1>Set a new password</h1>
        <p className="sub">{RULE}</p>
      </div>
      {checking ? <div className="login-card-body"><Spinner size={18} label="Checking reset link" /> Checking the reset link…</div>
        : linkError ? <div className="login-card-body">
          <div className="alert" role="alert"><Icon name="error" className="i" aria-hidden="true" />{linkError}</div>
          <a className="p login-submit" href="/student/login">Back to sign in</a>
        </div>
        : <form onSubmit={submit} noValidate>
          <FormField id="reset-password" label="New password" required error={errors.password}>
            <input type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </FormField>
          <FormField id="reset-confirm" label="Re-enter new password" required error={errors.confirm}>
            <input type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          </FormField>
          <label className="student-check"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} /> Show passwords</label>
          {formError && <div className="alert" role="alert"><Icon name="error" className="i" aria-hidden="true" />{formError}</div>}
          <button className="p login-submit" type="submit" disabled={saving} aria-busy={saving}>
            {saving ? <><Spinner size={16} label="Saving password" />Saving…</> : 'Save password'}
          </button>
        </form>}
    </LoginFrame>
  );
}
