import { Icon } from '../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { authApi } from '../lib/authApi.js';
import { sendTo } from '../lib/portalPath.js';
import { FormField, Spinner } from '../components/index.jsx';
import { PageLoader } from '../components/Spinner.jsx';
import LoginFrame from '../components/LoginFrame.jsx';
import '../styles/theme-pro.css';
import './login.css';

export default function StaffLogin() {
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Staff sign in · FutureSort LMS';
    let live = true;
    authApi.me()
      .then((user) => {
        if (!live) return;
        if (user?.role === 'admin') sendTo('/admin');
        else if (user?.role === 'teacher') sendTo('/teacher');
        else if (user?.role === 'student') sendTo('/student');
        else setReady(true);
      })
      .catch(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your staff email and password.');
      return;
    }
    setLoading(true);
    try {
      const user = await authApi.login(email.trim(), password, 'staff');
      if (user?.role === 'admin') sendTo('/admin');
      else if (user?.role === 'teacher') sendTo('/teacher');
      else {
        await authApi.logout().catch(() => {});
        setError('Email or password is incorrect, or the account is inactive.');
        setLoading(false);
      }
    } catch (loginError) {
      setLoading(false);
      setError(loginError.status === 401
        ? 'Email or password is incorrect, or the account is inactive.'
        : loginError.message || 'Could not sign you in. Try again.');
    }
  }

  if (!ready) return <PageLoader label="Checking your sign-in" />;

  return (
    <LoginFrame
      tone="staff"
      role="Staff sign in"
      headline="One sign-in for administrators and faculty."
      description="Batches, classes, and student records stay behind this page. There is a single administrator account, and faculty use the account an administrator created."
    >
      <div className="login-card-head">
        <span className="login-kicker">Administrators and faculty</span>
        <h1>Sign in</h1>
        <p className="sub">Use your staff account. Password reset by email is not available here.</p>
      </div>
      <form onSubmit={submit} noValidate>
        <FormField id="staff-email" label="Email address" required>
          <input type="email" autoComplete="username" autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
        </FormField>
        <FormField id="staff-password" label="Password" required>
          <div className="login-password">
            <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
              onChange={(event) => setPassword(event.target.value)}
              onKeyUp={(event) => setCaps(event.getModifierState?.('CapsLock') === true)} />
            <button type="button" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow((value) => !value)}>
              <Icon name={show ? 'visibility_off' : 'visibility'} className="i" aria-hidden="true" />
            </button>
          </div>
        </FormField>
        {caps && <p className="note" role="status"><Icon name="keyboard_capslock" className="i" aria-hidden="true" /> Caps Lock is on</p>}
        {error && <div className="alert" role="alert"><Icon name="error" className="i" aria-hidden="true" />{error}</div>}
        <button className="p login-submit" type="submit" disabled={loading} aria-busy={loading}>
          {loading ? <><Spinner size={16} label="Signing in" />Signing in…</> : 'Sign in'}
        </button>
        <p className="login-note">Faculty password changes are handled by an administrator.</p>
      </form>
    </LoginFrame>
  );
}
