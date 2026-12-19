import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { authApi } from '../../../lib/authApi.js';
import { FormField, Spinner } from '../../../components/index.jsx';
import BrandPanel from '../../../components/BrandPanel.jsx';

export default function SignIn({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { document.title = 'Sign in · FutureSort LMS'; }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter the administrator email and password.');
      return;
    }
    setLoading(true);
    try {
      const user = await authApi.login(email.trim(), password, 'admin');
      if (user?.role !== 'admin') {
        await authApi.logout().catch(() => {});
        setError('Email or password is incorrect, or the account is inactive.');
        setLoading(false);
        return;
      }
      onSignedIn(user);
    } catch (loginError) {
      setLoading(false);
      setError(loginError.status === 401
        ? 'Email or password is incorrect, or the account is inactive.'
        : loginError.message || 'Could not sign you in. Try again.');
    }
  }

  return (
    <main className="auth auth-split admin-auth">
      <BrandPanel
        role="Admin"
        headline="One administrator. Full control."
        description="Batches, people, finance, and settings stay behind this sign-in. There is a single administrator account."
      />
      <section className="card auth-card">
        <div>
          <span className="auth-portal-label">Admin portal</span>
          <h1>Sign in</h1>
          <p className="sub">Use the administrator account. Password reset by email is not available for this account.</p>
        </div>
        <form className="admin-auth-body" onSubmit={submit} noValidate>
          <FormField id="admin-email" label="Email address" required>
            <input type="email" autoComplete="username" autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
          </FormField>
          <FormField id="admin-password" label="Password" required>
            <div className="admin-password-wrap">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
                onChange={(event) => setPassword(event.target.value)}
                onKeyUp={(event) => setCaps(event.getModifierState?.('CapsLock') === true)} />
              <button type="button" className="admin-password-toggle" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow((value) => !value)}>
                <Icon name={show ? 'visibility_off' : 'visibility'} className="i" aria-hidden="true" />
              </button>
            </div>
          </FormField>
          {caps && <p className="note admin-caps" role="status"><Icon name="keyboard_capslock" className="i" aria-hidden="true" /> Caps Lock is on</p>}
          {error && <div className="alert" role="alert"><Icon name="error" className="i" aria-hidden="true" />{error}</div>}
          <button className="p" type="submit" disabled={loading} aria-busy={loading}>
            {loading ? <><Spinner size={16} label="Signing in" />Signing in…</> : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
