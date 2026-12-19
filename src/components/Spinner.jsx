import React from 'react';
import './components.css';

export function Spinner({ size = 32, label = 'Loading', className = '' }) {
  return (
    <span
      className={`fs-spinner${className ? ` ${className}` : ''}`}
      role="status"
      style={{ '--spinner-size': `${size}px` }}
    >
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <circle className="fs-spinner-track" cx="20" cy="20" r="16" />
        <circle className="fs-spinner-arc" cx="20" cy="20" r="16" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="fs-page-loader">
      <div className="fs-loadbar" aria-hidden="true"><i /></div>
      <Spinner size={40} label={label} />
    </div>
  );
}
