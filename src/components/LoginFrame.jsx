import React from 'react';

export default function LoginFrame({ tone = 'staff', role, headline, description, children }) {
  return (
    <main className={`login-page is-${tone}`}>
      <section className="auth-brand-panel" aria-label={`${role} sign-in introduction`}>
        <div className="auth-brand-top">
          <span className="auth-brand-mark" aria-label="FutureSort">
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 8h13v4H14v4h8v4h-8v5h-4V8Z" fill="var(--on-primary)" /></svg>
          </span>
          <span><b>FutureSort</b><small>{role}</small></span>
        </div>
        <div className="auth-brand-copy">
          <h2>{headline}</h2>
          <p>{description}</p>
        </div>
      </section>
      <section className="card login-card">{children}</section>
    </main>
  );
}
