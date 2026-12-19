import { Icon } from '../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import LMS from '../../lib/lms.js';
import { toggleTheme } from '../../lib/theme.js';
import { Avatar } from '../../components/index.jsx';
import CommandPalette from '../../components/CommandPalette.jsx';
import PortalMenus from '../../components/PortalMenus.jsx';
import '../../styles/portal-design.css';
import './student-base.css';
import './student.css';
import './student-pages.css';
import '../../styles/theme-pro.css';
import { NotifyProvider } from './notify.jsx';
import SignIn from './pages/SignIn.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import { authApi } from '../../lib/authApi.js';
import { readStudentLocation, replaceUrl, sendTo, studentHref } from '../../lib/portalPath.js';
import { PageLoader } from '../../components/Spinner.jsx';
import Dashboard from './pages/Dashboard.jsx';
import { Courses, CourseModules, ModuleDetail } from './pages/Courses.jsx';
import { Assignments, AssignmentDetail } from './pages/Assignments.jsx';
import { Quizzes, QuizDetail } from './pages/Quizzes.jsx';
import { Grades } from './pages/Grades.jsx';
import { Attendance } from './pages/Attendance.jsx';
import { CalendarPage } from './pages/CalendarPage.jsx';
import { Meetings, Announcements } from './pages/Misc.jsx';
import { Messages } from './pages/Messages.jsx';
import { Profile } from './pages/Profile.jsx';

const pageNames = {
  dashboard: 'Dashboard', courses: 'My Courses', assignments: 'Assignments', quizzes: 'Quizzes', grades: 'Grades',
  calendar: 'Calendar', attendance: 'Attendance', meetings: 'Meetings', announcements: 'Announcements', messages: 'Messages',
  profile: 'Profile & settings', course: 'Course', module: 'Module', assignment: 'Assignment', quiz: 'Quiz'
};
const routes = Object.keys(pageNames);
const parentOf = { course: 'courses', module: 'courses', assignment: 'assignments', quiz: 'quizzes' };
const navGroups = [
  { label: 'Learn', items: [['dashboard', 'dashboard'], ['courses', 'menu_book'], ['assignments', 'assignment'], ['quizzes', 'quiz'], ['grades', 'grade']] },
  { label: 'Schedule', items: [['calendar', 'calendar_month'], ['attendance', 'how_to_reg'], ['meetings', 'video_call']] },
  { label: 'Inbox', items: [['announcements', 'campaign'], ['messages', 'forum']] },
  { label: 'Account', items: [['profile', 'manage_accounts']] }
];

const readUrl = () => {
  const next = readStudentLocation(routes);
  return { page: next.page, id: next.id };
};

function StudentApp() {
  const [auth, setAuth] = useState({ student: null, error: '' });
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState(readUrl);
  const [renderKey, setRenderKey] = useState(0);
  const [unread, setUnread] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandItems, setCommandItems] = useState([]);
  const [commandError, setCommandError] = useState('');
  const { page, id: itemId } = route;

  useEffect(() => {
    let live = true;
    authApi.me()
      .then((user) => {
        if (!live) return;
        if (user?.role !== 'student') {
          LMS.logout();
          setAuth({ student: null, error: '' });
          return;
        }
        LMS.establishStudentSession(user.email, user.name);
        setAuth({ student: LMS.studentDashboard().student, error: '' });
      })
      .catch(() => {
        if (!live) return;
        LMS.logout();
        setAuth({ student: null, error: '' });
      })
      .finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(readUrl());
    const onStorage = (event) => { if (event.key === LMS.storeKey()) setRenderKey((key) => key + 1); };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('storage', onStorage);
    return () => { window.removeEventListener('popstate', onPopState); window.removeEventListener('storage', onStorage); };
  }, []);

  useEffect(() => {
    if (!auth.student) return;
    try { setUnread(LMS.studentDashboard().unreadMessages); } catch { /* the page itself reports load errors */ }
  }, [auth.student, page, renderKey]);

  useEffect(() => {
    if (!auth.student) {
      setCommandItems([]);
      return;
    }
    try {
      const modules = LMS.studentModules();
      const courses = [...new Map(modules.map((module) => [module.course.id, module.course])).values()]
        .map((course) => ({ id: `course-${course.id}`, category: 'Courses', label: course.name, icon: 'menu_book', page: 'course', params: { id: course.id } }));
      const moduleItems = modules.map((module) => ({
        id: `module-${module.id}`, category: 'Modules', label: module.name, description: module.course.name, icon: 'menu_book',
        page: 'module', params: { id: module.id }
      }));
      const assignmentItems = LMS.studentAssignments().map((item) => ({
        id: `assignment-${item.id}`, category: 'Assignments', label: item.title, description: item.sectionName, icon: 'assignment',
        page: 'assignment', params: { id: item.id }
      }));
      const quizItems = LMS.studentQuizzes().map((item) => ({
        id: `quiz-${item.id}`, category: 'Quizzes', label: item.title, description: item.sectionName, icon: 'quiz',
        page: 'quiz', params: { id: item.id }
      }));
      setCommandItems([...courses, ...moduleItems, ...assignmentItems, ...quizItems]);
      setCommandError('');
    } catch (loadError) {
      setCommandItems([]);
      setCommandError(loadError.message || 'Could not load searchable records.');
    }
  }, [auth.student, renderKey]);

  useEffect(() => {
    document.title = auth.student ? `${pageNames[page] || 'Student'} · FutureSort LMS` : 'Student sign in · FutureSort LMS';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page, itemId, auth.student]);

  useEffect(() => {
    if (!auth.student) return;
    replaceUrl(studentHref(page, { id: itemId }));
  }, [auth.student, page, itemId]);
  function go(next, params = {}) {
    setRoute({ page: next, id: params.id || '' });
    window.history.pushState({}, '', studentHref(next, params));
  }
  function signOut() {
    void authApi.logout().catch(() => {});
    LMS.logout();
    setAuth({ student: null, error: '' });
    sendTo('/student/login');
    setRoute({ page: 'dashboard', id: '' });
  }
  function signIn() {
    try {
      setAuth({ student: LMS.studentDashboard().student, error: '' });
      setRoute({ page: 'dashboard', id: '' });
      window.history.replaceState({}, '', '/student');
    } catch (error) { setAuth({ student: null, error: error.message || 'Could not load your account.' }); }
  }

  const path = window.location.pathname.replace(/\/+$/, '');
  if (path.endsWith('/reset-password')) return <NotifyProvider><ResetPassword /></NotifyProvider>;
  if (!ready) return <PageLoader label="Checking your sign-in" />;
  if (auth.error) return <main className="student-fatal"><section className="card err" role="alert">{auth.error}</section></main>;
  if (!auth.student) {
    if (path !== '/student/login') {
      sendTo('/student/login');
      return <PageLoader label="Opening sign in" />;
    }
    return <NotifyProvider><SignIn onSignedIn={signIn} /></NotifyProvider>;
  }
  if (path === '/student/login') {
    sendTo('/student');
    return <PageLoader label="Opening your dashboard" />;
  }

  const activeNav = parentOf[page] || page;
  const commandPages = navGroups.flatMap((group) => group.items.map(([item, icon]) => ({
    id: `page-${item}`, category: 'Pages', label: pageNames[item], icon, page: item
  })));
  const notifications = unread > 0 ? [{
    id: 'unread-messages', label: 'Unread messages', description: `${unread} message${unread === 1 ? '' : 's'} to read`, icon: 'forum', page: 'messages'
  }] : [];
  return <NotifyProvider>
    <div className="student-shell" key={renderKey}>
      <a className="student-skip" href="#student-main">Skip to main content</a>
      <aside className={`student-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}`}>
        <div className="student-logo"><span className="brand-monogram" aria-label="FutureSort"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M10 8h13v4H14v4h8v4h-8v5h-4V8Z" fill="currentColor"/></svg></span><div className="student-sidebar-label"><strong>FutureSort LMS</strong><small>Student Portal</small></div>
          <button type="button" className="student-sidebar-toggle" aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!sidebarCollapsed} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
            <Icon name={sidebarCollapsed ? 'menu' : 'menu_open'} className="i" aria-hidden="true" />
          </button>
        </div>
        <div className="student-profile"><Avatar name={auth.student.name} /><div className="student-sidebar-label"><b>{auth.student.name}</b><small>{auth.student.email}</small></div></div>
        <nav aria-label="Student navigation">
          {navGroups.map((group) => <div className="student-nav-group" key={group.label}>
            <span className="student-nav-label student-sidebar-label">{group.label}</span>
            {group.items.map(([item, icon]) => <a key={item} href={studentHref(item)} title={pageNames[item]} aria-label={pageNames[item]} className={activeNav === item ? 'on' : ''} aria-current={activeNav === item ? 'page' : undefined} onClick={(event) => { event.preventDefault(); go(item); }}>
              <Icon name={icon} className="i" aria-hidden="true" /><span className="student-sidebar-label">{pageNames[item]}</span>
              {item === 'messages' && unread > 0 && <span className="student-badge" aria-label={`${unread} unread`}>{unread}</span>}
            </a>)}
          </div>)}
        </nav>
        <div className="student-sidebar-actions">
          <button type="button" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle theme"><Icon name="contrast" className="i" aria-hidden="true" /><span className="student-action-label">Toggle theme</span></button>
          <button type="button" className="student-signout" onClick={signOut} aria-label="Sign out" title="Sign out"><Icon name="logout" className="i" aria-hidden="true" /><span className="student-action-label">Sign out</span></button>
        </div>
      </aside>
      <main className="student-main" id="student-main" tabIndex={-1}>
        <header className="student-topbar">
          <strong className="student-top-title">{pageNames[page]}</strong>
          <span className="student-top-spacer" />
          <CommandPalette pages={commandPages} items={commandItems} onNavigate={go} error={commandError} showTrigger={page !== 'dashboard'} />
          <PortalMenus name={auth.student.name} email={auth.student.email} notifications={notifications} onNavigate={go}
            profilePage="profile" onTheme={toggleTheme} onSignOut={signOut} />
        </header>
        <div className="student-content" key={`${page}-${itemId}`}>
          {page === 'dashboard' && <Dashboard go={go} student={auth.student} />}
          {page === 'courses' && <Courses go={go} />}
          {page === 'course' && <CourseModules courseId={itemId} go={go} />}
          {page === 'module' && <ModuleDetail moduleId={itemId} go={go} />}
          {page === 'assignments' && <Assignments go={go} />}
          {page === 'assignment' && <AssignmentDetail assignmentId={itemId} go={go} />}
          {page === 'quizzes' && <Quizzes go={go} />}
          {page === 'quiz' && <QuizDetail quizId={itemId} go={go} />}
          {page === 'grades' && <Grades go={go} />}
          {page === 'calendar' && <CalendarPage go={go} />}
          {page === 'attendance' && <Attendance />}
          {page === 'meetings' && <Meetings onSignOut={signOut} />}
          {page === 'announcements' && <Announcements />}
          {page === 'messages' && <Messages />}
          {page === 'profile' && <Profile student={auth.student} onProfile={(student) => setAuth({ student, error: '' })} />}
        </div>
      </main>
      <nav className="student-bottom-nav" aria-label="Student quick navigation">
        {[
          ['dashboard', 'Home', 'dashboard'], ['courses', 'Courses', 'menu_book'], ['assignments', 'Tasks', 'assignment'],
          ['calendar', 'Calendar', 'calendar_month'], ['profile', 'Profile', 'manage_accounts']
        ].map(([item, label, icon]) => <a key={item} href={studentHref(item)} aria-current={activeNav === item ? 'page' : undefined}
          className={activeNav === item ? 'on' : ''} onClick={(event) => { event.preventDefault(); go(item); }}>
          <Icon name={icon} className="i" aria-hidden="true" /><span>{label}</span>
        </a>)}
      </nav>
    </div>
  </NotifyProvider>;
}

export default StudentApp;
