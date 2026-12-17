import React, { useEffect, useRef } from 'react';

const finiteValues = (values) => values.map(Number).filter(Number.isFinite);
let chartObserver;

function observeChart(element) {
  if (!element) return undefined;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) {
    element.classList.add('is-visible');
    return undefined;
  }
  if (!('IntersectionObserver' in window)) {
    element.classList.add('is-visible', 'is-animating');
    window.setTimeout(() => element.classList.remove('is-animating'), 900);
    return undefined;
  }
  chartObserver ||= new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      entry.target.classList.add('is-animating');
      window.setTimeout(() => entry.target.classList.remove('is-animating'), 900);
      chartObserver.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -24px 0px' });
  chartObserver.observe(element);
  return () => chartObserver?.unobserve(element);
}

function useChartReveal() {
  const ref = useRef(null);
  useEffect(() => observeChart(ref.current), []);
  return ref;
}

function pointsFor(values, height = 32, padding = 2) {
  const points = finiteValues(values);
  const min = Math.min(...points);
  const range = Math.max(...points) - min || 1;
  return points.map((value, index) => ({
    x: padding + (index / Math.max(1, points.length - 1)) * (100 - padding * 2),
    y: height - padding - ((value - min) / range) * (height - padding * 2),
    value
  }));
}

export function Sparkline({ values = [], label = 'Trend' }) {
  const ref = useChartReveal();
  const points = pointsFor(values, 32, 3);
  if (points.length < 2) return null;
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const last = points[points.length - 1];
  return <span ref={ref} className="fs-chart-sparkline student-sparkline fs-chart-viewport" role="img" aria-label={label}>
    <svg viewBox="0 0 100 32" aria-hidden="true" focusable="false">
      <polyline points={line} />
      <circle cx={last.x} cy={last.y} r="2" />
    </svg>
  </span>;
}

export function AreaChart({ values = [], labels = [], label = 'Area chart' }) {
  const ref = useChartReveal();
  const points = pointsFor(values, 52, 5);
  if (points.length < 2) return null;
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const area = `M${points[0].x},47 ${points.map(({ x, y }) => `L${x},${y}`).join(' ')} L${points[points.length - 1].x},47 Z`;
  return <svg ref={ref} className="fs-chart-area fs-chart-viewport" viewBox="0 0 100 52" role="img" aria-label={label}>
    <path className="fs-chart-area-fill" d={area} />
    <polyline className="fs-chart-line" points={line} />
    {points.map((point, index) => <circle className="fs-chart-point" key={`${point.x}-${index}`} cx={point.x} cy={point.y} r="1.8">
      <title>{`${labels[index] || `Point ${index + 1}`}: ${point.value}`}</title>
    </circle>)}
  </svg>;
}

export function BarChart({ items = [], label = 'Bar chart' }) {
  const ref = useChartReveal();
  if (!items.length) return null;
  const max = Math.max(1, ...items.map((item) => Number(item.value) || 0));
  const width = 100 / items.length;
  return <svg ref={ref} className="fs-chart-bars fs-chart-viewport" viewBox="0 0 100 40" role="img" aria-label={label}>
    {items.map((item, index) => {
      const value = Math.max(0, Number(item.value) || 0);
      const height = Math.max(value ? 2 : 0, (value / max) * 32);
      return <g key={`${item.label}-${index}`} style={{ '--chart-delay': `${index * 35}ms` }}>
        <rect className="fs-chart-bar" x={index * width + width * .2} y={36 - height} width={width * .6} height={height} rx="1.5">
          <title>{`${item.label}: ${value}${item.suffix || ''}`}</title>
        </rect>
      </g>;
    })}
  </svg>;
}

export function Ring({ value, size = 120, stroke = 10, label, tone = 'ac' }) {
  const ref = useChartReveal();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  return <div ref={ref} className="student-ring fs-chart-ring fs-chart-viewport" style={{ width: size, height: size, '--ring-circumference': circumference, '--ring-offset': circumference * (1 - safe / 100) }} role="img" aria-label={`${label || 'Progress'}: ${safe}%`}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
      <circle className={`ring-fill ring-${tone}`} cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none"
        strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - safe / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        <title>{`${safe}% ${label || 'complete'}`}</title>
      </circle>
    </svg>
    <span className="ring-value"><b>{safe}%</b>{label && <small>{label}</small>}</span>
  </div>;
}

export function Heatmap({ cells = [], label = 'Activity heatmap', className = '' }) {
  const ref = useChartReveal();
  return <div ref={ref} className={`fs-chart-heatmap student-heatmap fs-chart-viewport${className ? ` ${className}` : ''}`} role="group" aria-label={label}>
    {cells.map((cell) => <span
      key={cell.date}
      className="fs-chart-heatmap-cell student-heatmap-cell"
      data-level={Math.max(0, Math.min(3, Number(cell.level) || 0))}
      role="img"
      aria-label={cell.label || cell.date}
      title={cell.label || cell.date}
    />)}
  </div>;
}
