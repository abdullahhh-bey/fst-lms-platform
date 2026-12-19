import { Icon } from '../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { authApi } from '../../lib/authApi.js';
import { teacherApi } from '../../lib/teacherApi.js';
import { toggleTheme } from '../../lib/theme.js';
import { Avatar, lockPageScroll } from '../../components/index.jsx';
import './teacher-base.css';
import '../../styles/portal-design.css';
import './teacher.css';
import '../../styles/theme-pro.css';
import { Header, Dashboard, Modules, Meetings, Attendance, ModuleWorkspace, Announcements, Messages, Assignments, Quizzes, AssignmentDetail, QuizDetail, Profile } from './pages/TeacherPages.jsx';
import { errorText, pageNames, routes, navRoutes } from './pages/shared.jsx';
import { STAFF_LOGIN_PATH, readTeacherLocation, replaceUrl, sendTo, teacherHref } from '../../lib/portalPath.js';
import { PageLoader } from '../../components/Spinner.jsx';

function TeacherApp() {
  const [auth, setAuth] = useState({ teacher: null, error: '' });
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(() => readTeacherLocation(routes).page);
  const [moduleId, setModuleId] = useState(() => readTeacherLocation(routes).module);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 820px)').matches);
  const [commandItems, setCommandItems] = useState([]);
  const [commandError, setCommandError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');

  useEffect(() => {
    let live = true;
    authApi.me()
      .then(async (user) => {
        if (!live) return;
        if (user?.role !== 'teacher') {
          setAuth({ teacher: null, error: '' });
          return;
        }
        const profile = await teacherApi.profile();
        if (live) setAuth({ teacher: profile, error: '' });
      })
      .catch(() => {
        if (live) setAuth({ teacher: null, error: '' });
      })
      .finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 820px)');
    const updateViewport = () => setIsMobile(media.matches);
    media.addEventListener('change', updateViewport);
    return () => media.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    document.title = auth.teacher ? `${pageNames[page] || 'Teacher'} · FutureSort LMS` : 'Staff sign in · FutureSort LMS';
  }, [page, auth.teacher]);

  useEffect(() => {
    if (!isMobile && mobileOpen) setMobileOpen(false);
  }, [isMobile, mobileOpen]);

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

  useEffect(() => {
    function onPopState() {
      const next = readTeacherLocation(routes);
      setPage(next.page);
      setModuleId(next.module);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!auth.teacher) {
      setCommandItems([]);
      setNotifications([]);
      return undefined;
    }
    let live = true;
    teacherApi.directory()
      .then((directory) => {
        if (!live) return;
        const moduleItems = (directory.modules || []).map((section) => ({
          id: `module-${section.id}`, category: 'Courses', label: section.name, description: section.course, icon: 'menu_book',
          page: 'module', params: { module: section.id }
        }));
        const studentItems = (directory.modules || []).flatMap((section) => (section.students || []).map((student) => ({
          id: `student-${student.id}-${section.id}`, category: 'Students', label: student.name, description: `${section.course} · ${section.name}`,
          icon: 'person', page: 'module', params: { module: section.id }
        })));
        const assignmentItems = (directory.assignments || []).map((item) => ({
          id: `assignment-${item.id}`, category: 'Assignments', label: item.title, description: item.sectionName, icon: 'assignment',
          page: 'assignment', params: { id: item.id }
        }));
        const quizItems = (directory.quizzes || []).map((item) => ({
          id: `quiz-${item.id}`, category: 'Quizzes', label: item.title, description: item.sectionName, icon: 'quiz',
          page: 'quiz', params: { id: item.id }
        }));
        setCommandItems([...moduleItems, ...studentItems, ...assignmentItems, ...quizItems]);
        setNotifications([
          ...(directory.assignments || []).filter((item) => item.toGrade > 0).map((item) => ({
            id: `grade-assignment-${item.id}`, label: `${item.toGrade} submission${item.toGrade === 1 ? '' : 's'} to grade`,
            description: item.title, icon: 'assignment', page: 'assignment', params: { id: item.id }
          })),
          ...(directory.quizzes || []).filter((item) => item.pending > 0).map((item) => ({
            id: `grade-quiz-${item.id}`, label: `${item.pending} quiz response${item.pending === 1 ? '' : 's'} to grade`,
            description: item.title, icon: 'quiz', page: 'quiz', params: { id: item.id }
          }))
        ].slice(0, 5));
        setCommandError('');
        setNotificationError('');
      })
      .catch((loadError) => {
        if (!live) return;
        setCommandItems([]);
        setNotifications([]);
        setCommandError(errorText(loadError, 'Could not load searchable records.'));
        setNotificationError(errorText(loadError, 'Could not load notifications.'));
      });
    return () => { live = false; };
  }, [auth.teacher, page]);

  useEffect(() => {
    if (!auth.teacher) return;
    const params = page === 'module' ? { module: moduleId } : { id: readTeacherLocation(routes).id };
    replaceUrl(teacherHref(page, params));
  }, [auth.teacher, page, moduleId]);
  function go(next, params = {}) {
    setPage(next);
    setMobileOpen(false);
    if (next === 'module') setModuleId(params.module || params.id || '');
    const href = next === 'attendance' && params.module
      ? `/teacher/attendance?module=${encodeURIComponent(params.module)}${params.lesson ? `&lesson=${encodeURIComponent(params.lesson)}` : ''}${params.date ? `&date=${encodeURIComponent(params.date)}` : ''}`
      : teacherHref(next, params);
    window.history.pushState({}, '', href);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function signOut() {
    void authApi.logout().catch(() => {});
    setAuth({ teacher: null, error: '' });
    sendTo(STAFF_LOGIN_PATH);
  }
  function theme() { toggleTheme(); }

  if (!ready) return <PageLoader label="Checking your sign-in" />;
  if (auth.error) return <div className="teacher-portal-root"><main className="wrap"><div className="err" role="alert">{auth.error}</div></main></div>;
  if (!auth.teacher) {
    sendTo(STAFF_LOGIN_PATH);
    return <PageLoader label="Opening sign in" />;
  }

  const commandPages = navRoutes.map((route) => ({ id: `page-${route}`, category: 'Pages', label: pageNames[route], icon: 'dashboard', page: route }));
  return (
    <div className="teacher-portal-root">
      {mobileOpen && <button className="teacher-sidebar-backdrop" type="button" aria-label="Close teacher navigation" onClick={() => setMobileOpen(false)} />}
      <aside id="teacher-sidebar" className={`teacher-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-open' : ''}`} inert={isMobile && !mobileOpen}>
        <div className="logo"><span className="brand-monogram mono" aria-label="FutureSort"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 8h13v4H14v4h8v4h-8v5h-4V8Z" fill="currentColor"/></svg></span><div className="teacher-sidebar-label"><strong>FutureSort LMS</strong><small>Teacher Portal</small></div></div>
        <div className="pf"><Avatar name={auth.teacher.name} initials={auth.teacher.name.replace(/^(Dr|Prof)\.?\s/, '').split(' ').map((word) => word[0]).slice(0, 2).join('')} /><div className="teacher-sidebar-label"><b>{auth.teacher.name}</b><small>{auth.teacher.role}</small></div></div>
        <nav aria-label="Teacher navigation">
          {navRoutes.map((item) => <a key={item} title={pageNames[item]} aria-label={pageNames[item]} href={teacherHref(item)} className={page === item || (page === 'module' && item === 'modules') ? 'on' : ''} aria-current={page === item || (page === 'module' && item === 'modules') ? 'page' : undefined} onClick={(event) => { event.preventDefault(); go(item); }}><Icon name={({ dashboard: 'dashboard', modules: 'menu_book', attendance: 'how_to_reg', meetings: 'video_call', assignments: 'assignment', quizzes: 'quiz', announcements: 'campaign', messages: 'forum' })[item]} className="i" /><span className="teacher-sidebar-label">{pageNames[item]}</span></a>)}
        </nav>
        <div className="flex-1" />
        <button type="button" className={`teacher-profile-nav${page === 'profile' ? ' on' : ''}`} onClick={() => go('profile')}>
          <Icon name="manage_accounts" className="i" aria-hidden="true" />
          <span className="teacher-sidebar-label">Profile settings</span>
        </button>
      </aside>
      <main>
        <Header teacher={auth.teacher} page={page} onSignOut={signOut} onTheme={theme} sidebarCollapsed={sidebarCollapsed} isMobile={isMobile} mobileOpen={mobileOpen}
          onToggleMobile={() => setMobileOpen((open) => !open)}
          onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)} commandPages={commandPages} commandItems={commandItems}
          commandError={commandError} notifications={notifications} notificationError={notificationError} go={go} />
        <div className="wrap" key={`${page}-${moduleId}-${readTeacherLocation(routes).id}`}>
          {page === 'dashboard' && <Dashboard go={go} />}
          {page === 'modules' && <Modules />}
          {page === 'module' && <ModuleWorkspace moduleId={moduleId} go={go} />}
          {page === 'meetings' && <Meetings />}
          {page === 'attendance' && <Attendance />}
          {page === 'announcements' && <Announcements />}
          {page === 'messages' && <Messages />}
          {page === 'assignments' && <Assignments />}
          {page === 'quizzes' && <Quizzes />}
          {page === 'assignment' && <AssignmentDetail go={go} />}
          {page === 'quiz' && <QuizDetail go={go} />}
          {page === 'profile' && <Profile teacher={auth.teacher} onProfile={(updated) => setAuth({ teacher: { ...auth.teacher, name: updated.name, spec: updated.spec }, error: '' })} />}
        </div>
      </main>
    </div>
  );
}

export default TeacherApp;
