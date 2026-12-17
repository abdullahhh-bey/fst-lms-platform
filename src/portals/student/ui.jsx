import { Icon } from '../../components/Icon.jsx';
import { Heatmap, Ring, Sparkline } from '../../components/charts.jsx';
import React from 'react';

export { Heatmap, Ring, Sparkline };

export function Pill({ tone = '', children, icon }) {
  return <span className={`pill fs-status${tone ? ` ${tone}` : ''}`}>{icon && <Icon name={icon} className="i" aria-hidden="true" />}{children}</span>;
}

export function StatTile({ label, value, note, onClick, tone }) {
  const body = <>
    <div className="k">{label}</div>
    <div className={`big${tone ? ` tone-${tone}` : ''}`}>{value}</div>
    <div className="note">{note}</div>
  </>;
  return onClick
    ? <button type="button" className="card student-stat is-link" onClick={onClick}>{body}</button>
    : <section className="card student-stat">{body}</section>;
}

export function SectionCard({ title, action, children, className = '' }) {
  return <section className={`card student-section${className ? ` ${className}` : ''}`}>
    <div className="ch"><h2>{title}</h2>{action}</div>
    {children}
  </section>;
}
