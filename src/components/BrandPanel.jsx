import React from 'react';

export default function BrandPanel({ role, headline, description }) {
  return (
    <section className="auth-brand-panel" aria-label={`${role} portal introduction`}>
      <div className="auth-brand-top">
        <span className="auth-brand-mark" aria-label="FutureSort">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 8h13v4H14v4h8v4h-8v5h-4V8Z" fill="var(--on-primary)"/></svg>
        </span>
        <span><b>FutureSort</b><small>Learning, in motion</small></span>
      </div>
      <svg className="auth-brand-art" viewBox="0 0 640 520" fill="none" aria-hidden="true">
        <path d="M66 348h170l66-92h122l82-112h70" />
        <path d="M66 394h190l58-78h132l65-90h65" />
        <path d="M66 440h211l48-64h141l48-66h62" />
        <path d="M119 296V156h112v140M231 296V98h112v198M343 256V48h112v160" />
        <path d="M119 196h112m-112 52h112m0-92h112m0-52h112" />
        <circle cx="455" cy="48" r="7" />
        <circle cx="508" cy="208" r="6" />
        <circle cx="302" cy="256" r="7" />
      </svg>
      <div className="auth-brand-copy">
        <span className="auth-brand-eyebrow">{role} portal</span>
        <h2>{headline}</h2>
        <p>{description}</p>
      </div>
      <span className="auth-brand-foot">One thoughtful space for the whole learning journey.</span>
    </section>
  );
}
