import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { FormField, Spinner } from '../../../components/index.jsx';
import BrandPanel from '../../../components/BrandPanel.jsx';
import { authApi } from '../../../lib/authApi.js';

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
      window.location.replace('/student');
    } catch (error) {
      setSaving(false);
      setErrors(error.fields || {});
      if (!error.fields || !Object.keys(error.fields).length) setFormError(error.message || 'Could not update the password.');
    }
  }

  return (
    <main className="student-auth">
      <BrandPanel
        role="Student"
        headline="Choose a new password."
        description="This link works once. After you save the password, sign in with it."
      />
      <section className="card student-auth-card">
        <div className="student-auth-heading">
          <span className="auth-portal-label">Student portal</span>
          <h1>Set a new password</h1>
          <p className="sub">{RULE}</p>
        </div>
        {checking ? <div className="student-auth-body"><Spinner size={18} label="Checking reset link" /> Checking the reset link…</div>
          : linkError ? <div className="student-auth-body">
            <div className="alert student-auth-error" role="alert"><Icon name="error" className="i" aria-hidden="true" />{linkError}</div>
            <a className="p student-submit" href="/student">Back to sign in</a>
          </div>
          : <form className="student-auth-body" onSubmit={submit} noValidate>
            <FormField id="reset-password" label="New password" required error={errors.password}>
              <input type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </FormField>
            <FormField id="reset-confirm" label="Re-enter new password" required error={errors.confirm}>
              <input type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            </FormField>
            <label className="student-check"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} /> Show passwords</label>
            {formError && <div className="alert student-auth-error" role="alert"><Icon name="error" className="i" aria-hidden="true" />{formError}</div>}
            <button className="p student-submit" type="submit" disabled={saving} aria-busy={saving}>
              {saving ? <><Spinner size={16} label="Saving password" className="student-submit-spinner" />Saving…</> : 'Save password'}
            </button>
          </form>}
      </section>
    </main>
  );
}
