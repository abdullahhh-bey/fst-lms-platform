import { React, useState, Icon, LMS, toggleTheme, Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs, BrandPanel, CommandPalette, PortalMenus, errorText, pageNames, routes, navRoutes, today, esc } from './shared.jsx';
import { authApi } from '../../../lib/authApi.js';

function SignIn({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [view, setView] = useState('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    let signedIn = false;
    try {
      const user = await authApi.login(email.trim(), password, 'teacher');
      if (user?.role !== 'teacher') {
        await authApi.logout().catch(() => {});
        setError('Email or password is incorrect, or the account is inactive.');
        setLoading(false);
        return;
      }
      signedIn = true;
      LMS.establishTeacherSession(user.email, user.name);
      onSignedIn();
    } catch (loginError) {
      if (signedIn) await authApi.logout().catch(() => {});
      setLoading(false);
      setError(loginError.message || 'Check your email and password, then try again.');
    }
  }

  function requestReset(event) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setResetError('Enter the email address you use to sign in.');
      return;
    }
    setResetError('');
    setResetSent(true);
  }

  return (
    <main className="auth auth-split">
      <BrandPanel
        role="Teacher"
        headline="Teach with clarity."
        description="Bring your classes, feedback, and student progress together in one focused workspace."
      />
      <section className="card auth-card">
        {view === 'forgot' ? <>
          <div>
            <span className="auth-portal-label">Teacher portal</span>
            <h1>Reset your password</h1>
            <p className="sub">Enter your teacher account email for the next step.</p>
          </div>
          {resetSent ? <div className="teacher-auth-body">
            <div className="alert" role="status"><Icon name="mark_email_read" className="i" aria-hidden="true" /><span>Teacher password resets are handled by an administrator. Student accounts can reset from the student sign-in page.</span></div>
            <button type="button" className="p justify-center" onClick={() => { setView('signin'); setResetSent(false); }}>Back to sign in</button>
          </div> : <form className="teacher-auth-body" onSubmit={requestReset} noValidate>
            <FormField id="teacher-reset-email" label="Email address" required error={resetError}>
              <input type="email" autoComplete="username" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} />
            </FormField>
            <button className="p justify-center" type="submit">Continue</button>
            <button className="l justify-center" type="button" onClick={() => setView('signin')}>Back to sign in</button>
          </form>}
        </> : <>
          <div>
            <span className="auth-portal-label">Teacher portal</span>
            <h1>Sign in to teach</h1>
            <p className="sub">Open your assigned modules, assignments and quizzes.</p>
          </div>
          <form className="teacher-auth-body" onSubmit={submit}>
            <FormField id="teacher-email" label="Email address" required><input type="email" autoComplete="username" autoFocus required value={email} onChange={(event) => setEmail(event.target.value)} /></FormField>
            <FormField id="teacher-password" label="Password" required>
              <div className="teacher-password-wrap">
                <input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  onKeyUp={(event) => setCapsLock(event.getModifierState?.('CapsLock') === true)} />
                <button type="button" className="teacher-password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>
                  <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="i" aria-hidden="true" />
                </button>
              </div>
            </FormField>
            {capsLock && <p className="note teacher-caps" role="status"><Icon name="keyboard_capslock" className="i" aria-hidden="true" /> Caps Lock is on</p>}
            {error && <div className="err" role="alert">{error}</div>}
            <button type="submit" className="p justify-center p-11" disabled={loading} aria-busy={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
            <button type="button" className="l justify-center" onClick={() => { setResetEmail(email); setResetError(''); setView('forgot'); }}>Forgot your password?</button>
          </form>
        </>}
      </section>
    </main>
  );
}

export { SignIn };
