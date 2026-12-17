import React from 'react';

export default function BrandPanel({ role, headline, description }) {
  return (
    <section className="auth-brand-panel" aria-label={`${role} portal introduction`}>
      <div className="auth-brand-top">
        <span className="auth-brand-mark" aria-label="FutureSort">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 8h13v4H14v4h8v4h-8v5h-4V8Z" fill="var(--on-primary)"/></svg>
        </span>
        <span><b>FutureSort</b><small>{role} portal</small></span>
      </div>
      <div className="auth-brand-copy">
        <h2>{headline}</h2>
        <p>{description}</p>
      </div>
    </section>
  );
}
