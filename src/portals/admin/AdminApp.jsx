import { Icon } from '../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { toggleTheme } from '../../lib/theme.js';
import { Avatar, lockPageScroll } from '../../components/index.jsx';
import CommandPalette from '../../components/CommandPalette.jsx';
import PortalMenus from '../../components/PortalMenus.jsx';
import './admin-base.css';
import '../../styles/portal-design.css';
import './admin.css';
import '../../styles/theme-pro.css';
import { Dashboard, LiveClasses, Teachers, Students, Batches, BatchDetail, ModuleDetail, CourseDetail, Meetings, Messages, Announcements, Demos, Finance, Settings, Activity } from './pages/AdminPages.jsx';
import { errorText, pageNames, routes, navGroups, pageGroups } from './pages/shared.jsx';
import SignIn from './pages/SignIn.jsx';
import { authApi } from '../../lib/authApi.js';
import { adminApi } from '../../lib/adminApi.js';

function initials(name) {
  const letters = String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]);
  return letters.join('').toUpperCase() || 'AD';
}

function AdminApp() {
  const [admin, setAdmin] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    authApi.me()
      .then((user) => { if (live) setAdmin(user?.role === 'admin' ? user : null); })
      .catch(() => { if (live) setAdmin(null); })
      .finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);
  if (!ready) return <div className="admin-portal-root"><p className="admin-auth-status">Checking your sign-in…</p></div>;
  if (!admin) return <div className="admin-portal-root"><SignIn onSignedIn={setAdmin} /></div>;
  return <AdminConsole admin={admin} onSignedOut={() => setAdmin(null)} />;
}

function AdminConsole({ admin, onSignedOut }) {
  const [page, setPage] = useState(() => {
    const value = new URLSearchParams(window.location.search).get('page');
    return routes.includes(value) ? value : 'dashboard';
  });
  const [expandedGroups, setExpandedGroups] = useState(() => new Set(navGroups.map((group) => group.id)));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 820px)').matches);
  const [recordId, setRecordId] = useState(() => new URLSearchParams(window.location.search).get('id') || '');
  const [refreshKey, setRefreshKey] = useState(0);
  const [commandItems, setCommandItems] = useState([]);
  const [commandError, setCommandError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const activeGroup = pageGroups[page] || 'overview';
  useEffect(() => {
    document.title = `${pageNames[page] || 'Admin'} · FutureSort LMS`;
  }, [page]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 820px)');
    const updateViewport = () => setIsMobile(media.matches);
    media.addEventListener('change', updateViewport);
    return () => media.removeEventListener('change', updateViewport);
  }, []);
  useEffect(() => {
    setExpandedGroups((current) => current.has(activeGroup) ? current : new Set([...current, activeGroup]));
  }, [activeGroup]);
  useEffect(() => {
    function onPopState() {
      const value = new URLSearchParams(window.location.search).get('page');
      setPage(routes.includes(value) ? value : 'dashboard');
      setRecordId(new URLSearchParams(window.location.search).get('id') || '');
    }
    window.addEventListener('popstate', onPopState);
    return () => { window.removeEventListener('popstate', onPopState); };
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([adminApi.students(), adminApi.teachers(), adminApi.batches()])
      .then(async ([students, teachers, batches]) => {
        const details = await Promise.all(batches.map((batch) => adminApi.batch(batch.id)));
        if (!live) return;
        setCommandItems([
          ...students.map((student) => ({
            id: `student-${student.id}`, category: 'Students', label: student.name, description: student.email, icon: 'person', page: 'students'
          })),
          ...teachers.map((teacher) => ({
            id: `teacher-${teacher.id}`, category: 'Teachers', label: teacher.name, description: teacher.email, icon: 'school', page: 'teachers'
          })),
          ...details.flatMap((batch) => batch.courses.map((course) => ({
            id: `course-${course.id}`, category: 'Courses', label: course.name, description: `Batch ${batch.num}`, icon: 'menu_book', page: 'course', params: { id: course.id }
          })))
        ]);
        setCommandError('');
      })
      .catch((loadError) => { if (live) setCommandError(errorText(loadError, 'Could not load searchable records.')); });
    return () => { live = false; };
  }, [refreshKey]);
  useEffect(() => {
    let live = true;
    adminApi.activity()
      .then((activity) => {
        if (!live) return;
        setNotifications(activity.slice(0, 5).map((item, index) => ({
          id: `activity-${item.at}-${index}`, label: item.action, description: new Date(item.at).toLocaleString(), icon: 'history', page: 'activity'
        })));
        setNotificationError('');
      })
      .catch((loadError) => { if (live) setNotificationError(errorText(loadError, 'Could not load notifications.')); });
    return () => { live = false; };
  }, [refreshKey]);
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const unlockScroll = lockPageScroll();
    function onKeyDown(event) {
      if (event.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);
  function go(next, params = {}) {
    setPage(next);
    setRecordId(params.id || '');
    const query = new URLSearchParams({ page: next, ...params });
    window.history.pushState({}, '', `?${query}`);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function theme() { toggleTheme(); }
  async function signOut() {
    try { await authApi.logout(); } catch { /* The cookie is already gone. */ }
    onSignedOut();
  }
  const commandPages = routes.filter((route) => !['batch', 'course', 'module'].includes(route))
    .map((route) => ({ id: `page-${route}`, category: 'Pages', label: pageNames[route], icon: 'dashboard', page: route }));
  function toggleGroup(groupId) {
    setExpandedGroups((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }
  return (
    <div className="admin-portal-root">
      <a className="admin-skip-link" href="#admin-main">Skip to main content</a>
      {mobileOpen && <button className="admin-sidebar-backdrop" type="button" aria-label="Close admin navigation" onClick={() => setMobileOpen(false)} />}
      <aside id="admin-sidebar" className={`admin-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-open' : ''}`} inert={isMobile && !mobileOpen}>
        <div className="logo">
          <span className="brand-monogram mono" aria-label="FutureSort"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 8h13v4H14v4h8v4h-8v5h-4V8Z" fill="currentColor"/></svg></span>
          <div className="sidebar-brand"><strong>FutureSort LMS</strong><small>Admin Console</small></div>
          <button className="admin-sidebar-close" type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><Icon name="close" className="i" aria-hidden="true" /></button>
        </div>
        <div className="pf"><Avatar name={admin.name} initials={initials(admin.name)} /><div className="sidebar-label"><b>{admin.name}</b><small>{admin.email}</small></div></div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {navGroups.map((group) => {
            const single = group.items.length === 1;
            const expanded = single || expandedGroups.has(group.id);
            return <section className={`admin-nav-group${activeGroup === group.id ? ' is-active' : ''}${single ? ' is-single' : ''}`} key={group.id}>
              {!single && <button
                className="admin-nav-heading"
                type="button"
                title={group.label}
                aria-expanded={expanded}
                aria-controls={`admin-nav-${group.id}`}
                onClick={() => toggleGroup(group.id)}
              >
                <Icon name={group.icon} className="i admin-nav-icon" aria-hidden="true" />
                <span className="sidebar-label">{group.label}</span>
                <Icon name={expanded ? 'expand_more' : 'chevron_right'} className="i admin-nav-chevron" aria-hidden="true" />
              </button>}
              <div className={`admin-nav-panel${expanded ? ' is-expanded' : ''}`} id={`admin-nav-${group.id}`} aria-hidden={!expanded}>
                <div className="admin-nav-children" inert={!expanded}>
                  {group.items.map((item) => {
                    const active = item.activePages ? item.activePages.includes(page) : page === item.page;
                    return <a
                      key={item.label}
                      href={`?page=${item.page}`}
                      className={`admin-nav-link${active ? ' on' : ''}`}
                      title={item.label}
                      aria-current={active ? 'page' : undefined}
                      onClick={(event) => { event.preventDefault(); go(item.page); }}
                    >
                      <Icon name={item.icon} className="i admin-nav-icon" aria-hidden="true" />
                      <span className="sidebar-label">{item.label}</span>
                    </a>;
                  })}
                </div>
              </div>
            </section>;
          })}
        </nav>
        <div className="admin-sidebar-utilities">
          <button type="button" title="Toggle Theme" onClick={theme}><Icon name="dark_mode" className="i" aria-hidden="true" /><span className="sidebar-label">Toggle Theme</span></button>
        </div>
      </aside>
      <main className="admin-main" id="admin-main" tabIndex={-1}>
        <div className="top">
          <button
            className="admin-sidebar-toggle"
            type="button"
            aria-label={isMobile ? (mobileOpen ? 'Close navigation' : 'Open navigation') : (sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar')}
            aria-controls="admin-sidebar"
            aria-expanded={isMobile ? mobileOpen : !sidebarCollapsed}
            onClick={() => {
              if (window.matchMedia('(max-width: 820px)').matches) setMobileOpen((open) => !open);
              else setSidebarCollapsed((collapsed) => !collapsed);
            }}
          >
            <Icon name={isMobile ? (mobileOpen ? 'close' : 'menu') : (sidebarCollapsed ? 'menu' : 'menu_open')} className="i" aria-hidden="true" />
          </button>
          <span className="admin-page-title">{pageNames[page] || 'Admin'}</span>
          <CommandPalette pages={commandPages} items={commandItems} onNavigate={go} error={commandError} showTrigger={page !== 'dashboard'} />
          <PortalMenus name={admin.name} email={admin.email} notifications={notifications} notificationError={notificationError} onNavigate={go}
            profilePage="settings" onTheme={theme} onSignOut={signOut} />
        </div>
        <div className="wrap" key={`${page}-${refreshKey}`}>
          {page === 'dashboard' ? <Dashboard go={go} /> : page === 'batches' ? <Batches go={go} /> : page === 'batch' ? <BatchDetail batchId={recordId} go={go} /> : page === 'course' ? <CourseDetail courseId={recordId} go={go} /> : page === 'module' ? <ModuleDetail moduleId={recordId} go={go} /> : page === 'students' ? <Students go={go} /> : page === 'teachers' ? <Teachers go={go} /> : page === 'demos' ? <Demos go={go} /> : page === 'live' ? <LiveClasses go={go} /> : page === 'meetings' ? <Meetings /> : page === 'messages' ? <Messages /> : page === 'announcements' ? <Announcements /> : page === 'finance' ? <Finance /> : page === 'settings' ? <Settings /> : page === 'activity' ? <Activity /> : null}
        </div>
      </main>
    </div>
  );
}

export default AdminApp;
