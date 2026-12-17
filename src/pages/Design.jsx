import React, { useEffect, useRef, useState } from 'react';
import { Avatar, DataTable, Empty, FormField, PageHead, ProgressBar, Skeleton, StatusPill, Tabs } from '../components/index.jsx';
import { AreaChart, BarChart, Heatmap, Ring, Sparkline } from '../components/charts.jsx';
import '../styles/portal-design.css';
import './design.css';
import '../styles/theme-pro.css';

const sampleRows = [
  { id: '1', name: 'Introduction to Product Design', type: 'Course', status: 'Published' },
  { id: '2', name: 'Interaction Patterns', type: 'Module', status: 'In progress' },
  { id: '3', name: 'Research Methods', type: 'Course', status: 'Draft' }
];
const sampleColumns = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'type', header: 'Type', sortable: true },
  { key: 'status', header: 'Status' }
];
const sampleTabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' }
];
const colorTokens = [
  '--bg', '--card', '--low', '--hi', '--tx', '--mut', '--ol', '--primary', '--secondary-accent', '--teal',
  '--status-success-fg', '--status-success-bg', '--status-warning-fg', '--status-warning-bg',
  '--status-danger-fg', '--status-danger-bg', '--status-info-fg', '--status-info-bg'
];

function cssHex(value) {
  const rgb = value.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!rgb || rgb.length !== 3) return value.trim();
  return `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function relativeLuminance(value) {
  const rgb = value.match(/[\d.]+/g)?.slice(0, 3).map((channel) => Number(channel) / 255);
  if (!rgb || rgb.length !== 3) return 0;
  const linear = rgb.map((channel) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}

function contrastRatio(foreground, background) {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

function ThemePreview({ theme }) {
  const [tab, setTab] = useState('overview');
  const previewRef = useRef(null);
  const [palette, setPalette] = useState([]);
  useEffect(() => {
    if (!previewRef.current) return;
    const styles = getComputedStyle(previewRef.current);
    setPalette(colorTokens.map((name) => ({ name, value: cssHex(styles.getPropertyValue(name)) })));
  }, [theme]);
  const cells = Array.from({ length: 28 }, (_, index) => ({
    date: `day-${index}`,
    level: (index * 7 + 3) % 4,
    label: `Activity level ${(index * 7 + 3) % 4}`
  }));
  return <section ref={previewRef} className="design-theme-preview" data-theme={theme} aria-label={`${theme} theme component preview`}>
    <div className="design-theme-title"><h2>{theme === 'dark' ? 'Dark' : 'Light'} mode</h2><span>Neutral surfaces · Indigo + violet accent</span></div>
    <PageHead title="Components" subtitle="Calm surfaces, clear hierarchy, and one restrained accent." />
    <div className="design-sample-grid">
      <article className="card design-sample">
        <h3>Actions & status</h3>
        <div className="design-button-row"><button type="button" className="p">Create course</button><button type="button">Secondary</button><button type="button" className="l">Text action</button></div>
        <div className="design-pill-row"><StatusPill status="Published" /><StatusPill status="In review" /><StatusPill status="Closed" /></div>
        <ProgressBar value={72} label="Course progress" showValue />
      </article>
      <article className="card design-sample">
        <h3>Form controls</h3>
        <FormField id={`design-title-${theme}`} label="Course title" hint="A concise, descriptive name.">
          <input defaultValue="Product Design Foundations" />
        </FormField>
        <FormField id={`design-track-${theme}`} label="Learning track">
          <select defaultValue="design"><option value="design">Product design</option><option value="research">Research</option></select>
        </FormField>
      </article>
      <article className="card design-sample">
        <h3>Color tokens</h3>
        <div className="design-token-list">{palette.map(({ name, value }) => <div className="design-token" key={name}>
          <span className="design-token-swatch" style={{ background: `var(${name})` }} aria-hidden="true" />
          <span><code>{name}</code><small>{value}</small></span>
        </div>)}</div>
        <div className="design-type-sample"><b>Geist</b><span>12px cards · 8px controls · 200ms motion</span></div>
      </article>
      <article className="card design-sample design-wide">
        <h3>Tabs & data table</h3>
        <Tabs items={sampleTabs} value={tab} onChange={setTab} label={`${theme} preview tabs`} />
        <DataTable columns={sampleColumns} rows={sampleRows} pageSize={3} exportName="design-sample.csv" />
      </article>
      <article className="card design-sample">
        <h3>Chart primitives</h3>
        <div className="design-chart-row"><Ring value={68} size={86} stroke={8} label="Complete" /><div className="design-chart-detail"><Sparkline values={[4, 6, 5, 8, 7, 10]} label="Enrollment trend" /><BarChart items={[{ label: 'Mon', value: 3 }, { label: 'Tue', value: 6 }, { label: 'Wed', value: 4 }, { label: 'Thu', value: 8 }]} label="Weekly activity" /></div></div>
        <AreaChart values={[3, 5, 4, 8, 6, 10]} labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']} label="Enrollment trend" />
        <Heatmap cells={cells} label="Sample attendance heatmap" />
      </article>
      <article className="card design-sample">
        <h3>People & loading</h3>
        <div className="design-avatars"><Avatar name="Alex Morgan" /><Avatar name="Jamie Rivera" /><Avatar name="Taylor Chen" /></div>
        <Skeleton lines={3} label="Example loading state" />
      </article>
      <article className="card design-sample">
        <h3>Type scale</h3>
        <div className="design-type-scale">
          {[
            ['36px', 'Display'],
            ['28px', 'Page title'],
            ['22px', 'KPI number'],
            ['18px', 'Section title'],
            ['15px', 'Card title'],
            ['12px', 'Small label']
          ].map(([size, label]) => <div key={size}><strong style={{ fontSize: size }}>{label}</strong><code>{size}</code></div>)}
        </div>
      </article>
      <article className="card design-sample">
        <h3>KPI, badge & toast</h3>
        <div className="card design-kpi"><span className="k">Active learners</span><strong className="big count-up">1,284</strong><span className="pill ok">+12.4%</span></div>
        <div className="fs-toast fs-toast-success" role="status"><span className="i">✓</span><span>Changes saved</span></div>
      </article>
      <Empty className="design-wide" icon="search" title="No projects yet" description="A quiet, illustrated empty state with a clear next step." action={<button type="button" className="p">Create a project</button>} />
    </div>
  </section>;
}

export default function Design() {
  return <main className="design-page">
    <div className="design-page-heading">
      <PageHead title="Design system" subtitle="FutureSort LMS · Calm Monochrome + one accent" />
      <a href="/" className="design-home-link">Back to home</a>
    </div>
    <div className="design-theme-grid">
      <ThemePreview theme="light" />
      <ThemePreview theme="dark" />
    </div>
  </main>;
}
