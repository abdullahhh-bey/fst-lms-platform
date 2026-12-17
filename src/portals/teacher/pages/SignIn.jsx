import { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs, BrandPanel, CommandPalette, PortalMenus, errorText, pageNames, routes, navRoutes, today, esc } from './shared.jsx';

function SignIn({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [error, setError] = useState('');
  const [view, setView] = useState('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    try {
      setTeachers(LMS.demoTeachers());
    } catch (loadError) {
      setError(loadError.message || 'Could not load demo accounts.');
    }
  }, []);

  function submit(event) {
    event.preventDefault();
    setError('');
    try {
      LMS.login(email, password);
      onSignedIn();
    } catch (loginError) {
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
            <div className="alert" role="status"><Icon name="mark_email_read" className="i" aria-hidden="true" /><span>Request noted for {resetEmail.trim()}. This demo does not send email; ask your Admin to reset your password.</span></div>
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
            <button type="submit" className="p justify-center p-11">Sign in</button>
            <button type="button" className="l justify-center" onClick={() => { setResetEmail(email); setResetError(''); setView('forgot'); }}>Forgot your password?</button>
            <div className="demo">
              <b>Demo accounts</b> · Password: <span className="mono">Teacher@123</span><br />
              {teachers.map((teacher) => (
                <button key={teacher.id} type="button" onClick={() => { setEmail(teacher.email); setPassword('Teacher@123'); setError(''); }}>{teacher.name}</button>
              ))}
            </div>
          </form>
        </>}
      </section>
    </main>
  );
}

export { SignIn };
