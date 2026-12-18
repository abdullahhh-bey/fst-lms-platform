import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { FormField, Spinner } from '../../../components/index.jsx';
import BrandPanel from '../../../components/BrandPanel.jsx';

const DEMO_PASSWORD = 'Student@123';
const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

function ForgotPassword({ initialEmail, onBack }) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  function submit(event) {
    event.preventDefault();
    if (!emailOk(email)) { setError('Enter the email address you registered with.'); return; }
    setError('');
    setSent(true);
  }
  return <>
    <div className="student-auth-heading">
      <span className="auth-portal-label">Student portal</span>
      <h1>Reset your password</h1>
      <p className="sub">Enter your email and we will point you to the next step.</p>
    </div>
    {sent ? <div className="student-auth-body">
      <div className="alert success" role="status"><Icon name="mark_email_read" className="i" aria-hidden="true" /><div>
        <b>Request noted for {email.trim()}</b>
        <p className="note">This demo does not send email. Ask your Admin to reset your password. Until then, the demo password still works.</p>
      </div></div>
      <button className="p student-submit" type="button" onClick={onBack}>Back to sign in</button>
    </div> : <form className="student-auth-body" onSubmit={submit} noValidate>
      <FormField id="forgot-email" label="Email address" required error={error}>
        <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
      </FormField>
      <button className="p student-submit" type="submit">Send reset instructions</button>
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
  const [students, setStudents] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try { setStudents(LMS.demoStudents()); }
    catch (loadError) { setFormError(loadError.message || 'Could not load demo accounts.'); }
  }, []);

  function fillDemo(student) {
    setEmail(student.email);
    setPassword(DEMO_PASSWORD);
    setErrors({});
    setFormError('');
  }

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
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    try {
      LMS.studentLogin(email, password);
      onSignedIn();
    } catch (loginError) {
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
          <div className="student-demo">
            <b>Use a demo account</b>
            <p className="note">Click a name to fill the email and the demo password <span className="mono">{DEMO_PASSWORD}</span>.</p>
            <div className="student-demo-list">
              {students.map((student) => <button key={student.id} type="button" onClick={() => fillDemo(student)}>{student.name}</button>)}
              {!students.length && <span className="note">No demo accounts available.</span>}
            </div>
          </div>
        </>}
      </section>
    </main>
  );
}

export default SignIn;
