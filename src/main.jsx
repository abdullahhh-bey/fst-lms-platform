import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles/design-tokens.css';
import './styles/ui.css';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist/600.css';
import '@fontsource/geist/700.css';
import { initTheme } from './lib/theme.js';
import Home from './pages/Home.jsx';
import StaffLogin from './pages/StaffLogin.jsx';
import { PageLoader } from './components/Spinner.jsx';
import NotFound from './pages/NotFound.jsx';
import { STAFF_LOGIN_PATH } from './lib/portalPath.js';

initTheme();

/* Each portal ships its own global stylesheet, so portals are code-split and every cross-portal
   link is a normal page load: only one portal's CSS is ever active at a time. */
const AdminApp = lazy(() => import('./portals/admin/AdminApp.jsx'));
const TeacherApp = lazy(() => import('./portals/teacher/TeacherApp.jsx'));
const StudentApp = lazy(() => import('./portals/student/StudentApp.jsx'));
const MeetingRoom = lazy(() => import('./portals/meeting/MeetingRoom.jsx'));
const Design = import.meta.env.DEV ? lazy(() => import('./pages/Design.jsx')) : null;

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Navigate to="/student/login" replace />} />
        <Route path={STAFF_LOGIN_PATH} element={<StaffLogin />} />
        <Route path="/admin" element={<AdminApp />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="/teacher" element={<TeacherApp />} />
        <Route path="/teacher/*" element={<TeacherApp />} />
        <Route path="/student" element={<StudentApp />} />
        <Route path="/student/*" element={<StudentApp />} />
        <Route path="/meeting" element={<MeetingRoom />} />
        {import.meta.env.DEV && Design && <Route path="/design" element={<Design />} />}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
);
