import React from 'react';
import { Icon } from '../components/Icon.jsx';
import './home.css';
import '../styles/theme-pro.css';

const PORTALS = [
  { href: '/admin', number: 'For administrators', title: 'Admin Portal', text: 'Keep programs, people, and progress moving together.', icon: 'admin_panel_settings' },
  { href: '/teacher', number: 'For teachers', title: 'Teacher Portal', text: 'Make teaching, feedback, and class planning feel connected.', icon: 'school' },
  { href: '/student', number: 'For students', title: 'Student Portal', text: 'Bring courses, deadlines, and your next steps into focus.', icon: 'person' }
];

export default function Home() {
  return <main className="home">
    <header className="home-header">
      <a className="home-brand" href="/" aria-label="FutureSort LMS home">
        <span className="home-brand-mark">FS</span><span>FutureSort <small>Learning platform</small></span>
      </a>
      <span className="home-header-note">One platform. Every perspective.</span>
    </header>
    <section className="home-hero">
      <div className="home-hero-copy">
        <span className="home-eyebrow"><i /> A more thoughtful way to learn</span>
        <h1>Make room for <em>what’s next.</em></h1>
        <p>FutureSort brings learning, teaching, and the work behind it into one calm, connected place.</p>
        <a className="home-primary" href="/student">Explore the learning space <Icon name="arrow_forward" /></a>
        <div className="home-trust"><span>Designed for real progress</span><i /> <span>Built around people</span></div>
      </div>
      <div className="home-preview" aria-label="Illustration of the FutureSort learning dashboard">
        <div className="home-preview-top"><span className="home-window-dots"><i /><i /><i /></span><span>Learning overview</span><Icon name="more_horiz" /></div>
        <div className="home-preview-body">
          <div className="home-preview-greeting"><span>YOUR LEARNING SPACE</span><b>Good morning, Alex</b><small>You’re right where you need to be.</small></div>
          <div className="home-preview-focus">
            <div><small>CONTINUE LEARNING</small><b>Foundations of Design</b><span>Module 03 · Visual systems</span></div>
            <div className="home-preview-progress"><i /></div>
            <span className="home-preview-progress-label">68% complete <Icon name="arrow_forward" /></span>
          </div>
          <div className="home-preview-lower">
            <div className="home-preview-list">
              <span className="home-preview-label">UP NEXT</span>
              <div><i className="preview-dot" /><span><b>Design critique</b><small>Today · 10:30 AM</small></span><Icon name="arrow_forward" /></div>
              <div><i className="preview-dot muted" /><span><b>Research reflection</b><small>Due tomorrow</small></span><Icon name="arrow_forward" /></div>
            </div>
            <div className="home-preview-chart">
              <span className="home-preview-label">WEEKLY PROGRESS</span>
              <svg viewBox="0 0 170 70" role="img" aria-label="Illustrative rising progress chart">
                <path d="M3 60 C22 53 24 56 39 45 S63 48 78 35 S103 42 119 23 S145 28 167 8" />
                <circle cx="167" cy="8" r="3" />
              </svg>
              <small>Steady progress, every week</small>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section className="home-portals">
      <div className="home-section-heading">
        <div><span className="home-eyebrow">One connected experience</span><h2>Choose your space</h2></div>
        <p>Purpose-built tools for everyone shaping the learning journey.</p>
      </div>
    <div className="home-grid">
      {PORTALS.map(({ href, number, title, text, icon }) => <a key={href} className="home-card" href={href}>
        <div className="home-card-top"><span>{number}</span><Icon name={icon} /></div>
        <b>{title}</b><span>{text}</span>
        <span className="home-card-link">Enter portal <Icon name="arrow_forward" /></span>
      </a>)}
    </div>
    </section>
    <footer className="home-footer"><span>FutureSort LMS</span><span>Learning, made more human.</span></footer>
  </main>;
}
