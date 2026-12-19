import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import { toggleTheme } from '../../../lib/theme.js';
import { Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs } from '../../../components/index.jsx';
import BrandPanel from '../../../components/BrandPanel.jsx';
import CommandPalette from '../../../components/CommandPalette.jsx';
import PortalMenus from '../../../components/PortalMenus.jsx';
const errorText = (error, fallback) => {
  const fieldText = error?.fields ? Object.values(error.fields).filter(Boolean).join(' ') : '';
  return fieldText || error?.message || fallback;
};
const pageNames = {
  dashboard: 'Dashboard', modules: 'My Modules', attendance: 'Attendance', meetings: 'Meetings',
  assignments: 'Assignments', quizzes: 'Quizzes', announcements: 'Announcements', messages: 'Messages',
  profile: 'Profile settings', module: 'Module', assignment: 'Assignment', quiz: 'Quiz'
};
const routes = Object.keys(pageNames);
const navRoutes = routes.filter((route) => !['module', 'assignment', 'quiz', 'profile'].includes(route));
const today = () => new Date().toISOString().slice(0, 10);
const esc = (value) => String(value ?? '');


export { React, useEffect, useState, Icon, toggleTheme, Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs, BrandPanel, CommandPalette, PortalMenus, errorText, pageNames, routes, navRoutes, today, esc };
