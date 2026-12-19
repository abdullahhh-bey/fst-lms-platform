import { Icon } from '../../../components/Icon.jsx';
import React, { useState } from 'react';
import LMS from '../../../lib/lms.js';
import { authApi } from '../../../lib/authApi.js';
import { FormField, Spinner } from '../../../components/index.jsx';
import BrandPanel from '../../../components/BrandPanel.jsx';

const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

function ForgotPassword({ initialEmail, onBack }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (!emailOk(email)) { setError('Enter the email address you registered with.'); return; }
    setError('');
    setSending(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (requestError) {
      setError(requestError.message || 'Could not send the reset email.');
    } finally {
      setSending(false);
    }
  }
  return <>
    <div className="student-auth-heading">
      <span className="auth-portal-label">Student portal</span>
      <h1>Reset your password</h1>
      <p className="sub">Enter your email. If it belongs to a student account, we will mail you a reset link.</p>
    </div>
    {sent ? <div className="student-auth-body">
      <div className="alert success" role="status"><Icon name="mark_email_read" className="i" aria-hidden="true" /><div>
        <b>Check your email</b>
        <p className="note">If that email belongs to a student account, we sent a reset link. It expires in 30 minutes.</p>
      </div></div>
      <button className="p student-submit" type="button" onClick={onBack}>Back to sign in</button>
    </div> : <form className="student-auth-body" onSubmit={submit} noValidate>
      <FormField id="forgot-email" label="Email address" required error={error}>
        <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
      </FormField>
      <button className="p student-submit" type="submit" disabled={sending} aria-busy={sending}>
        {sending ? <><Spinner size={16} label="Sending reset email" className="student-submit-spinner" />Sending…</> : 'Send reset instructions'}
      </button>
      <button className="l student-auth-link" type="button" onClick={onBack}>← Back to sign in</button>
    </form>}
  </>;
}

function SignIn({ onSignedIn }) {
  const [view, setView] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  function validate() {
    const next = {};
    if (!email.trim()) next.email = 'Enter your email address.';
    else if (!emailOk(email)) next.email = 'That does not look like an email address.';
    if (!password) next.password = 'Enter your password.';
    return next;
  }

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    let signedIn = false;
    try {
      const user = await authApi.login(email.trim(), password, 'student');
      if (user?.role !== 'student') {
        await authApi.logout().catch(() => {});
        setFormError('Email or password is incorrect, or your account is inactive.');
        setLoading(false);
        return;
      }
      signedIn = true;
      LMS.establishStudentSession(user.email, user.name);
      onSignedIn();
    } catch (loginError) {
      if (signedIn) await authApi.logout().catch(() => {});
      setLoading(false);
      setFormError(loginError.status === 401
        ? 'Email or password is incorrect, or your account is inactive. Check both and try again, or reset your password.'
        : loginError.message || 'Could not sign you in. Try again.');
    }
  }

  return (
    <main className="student-auth">
      <BrandPanel
        role="Student"
        headline="Your next step starts here."
        description="Find your courses, keep track of what matters, and make progress at your own pace."
      />
      <section className="card student-auth-card">
        {view === 'forgot' ? <ForgotPassword initialEmail={email} onBack={() => setView('signin')} /> : <>
          <div className="student-auth-heading">
            <span className="auth-portal-label">Student portal</span>
            <h1>Sign in to learn</h1>
            <p className="sub">Open your courses, assignments, quizzes, and classes.</p>
          </div>
          <form className="student-auth-body" onSubmit={submit} noValidate>
            <FormField id="student-email" label="Email address" required error={errors.email}>
              <input type="email" autoComplete="username" autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
            </FormField>
            <FormField id="student-password" label="Password" required error={errors.password}>
              <div className="student-password-wrap">
                <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onKeyUp={(event) => setCaps(event.getModifierState?.('CapsLock') === true)} />
                <button type="button" className="student-password-toggle" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow((value) => !value)}>
                  <Icon name={show ? 'visibility_off' : 'visibility'} className="i" aria-hidden="true" />
                </button>
              </div>
            </FormField>
            {caps && <p className="note student-caps" role="status"><Icon name="keyboard_capslock" className="i" aria-hidden="true" /> Caps Lock is on</p>}
            {formError && <div className="alert student-auth-error" role="alert"><Icon name="error" className="i" aria-hidden="true" />{formError}</div>}
            <button className="p student-submit" type="submit" disabled={loading} aria-busy={loading}>
              {loading ? <><Spinner size={16} label="Signing in" className="student-submit-spinner" />Signing in…</> : 'Sign in'}
            </button>
            <button className="l student-auth-link" type="button" onClick={() => setView('forgot')}>Forgot your password?</button>
          </form>
        </>}
      </section>
    </main>
  );
}

export default SignIn;
