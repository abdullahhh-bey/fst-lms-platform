import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { toggleTheme } from '../../../lib/theme.js';
import { Avatar, ConfirmDialog, CountUp, ErrorBox, Modal, PageHead, Skeleton } from '../../../components/index.jsx';
import { AreaChart, Sparkline } from '../../../components/charts.jsx';
import CommandPalette from '../../../components/CommandPalette.jsx';
import PortalMenus from '../../../components/PortalMenus.jsx';
const errorText = (error, fallback) => error?.fields
  ? Object.values(error.fields).join(' ')
  : error?.message || fallback;
function ConfirmAction({ title, message, action, onClose, error, confirmLabel = 'Delete' }) {
  return <ConfirmDialog
    title={title}
    message={message}
    error={error}
    confirmLabel={confirmLabel}
    cancelLabel="Go back"
    tone={/delete|cancel|deactivate|remove/i.test(confirmLabel) ? 'danger' : 'primary'}
    onCancel={onClose}
    onConfirm={action}
  />;
}
const pageNames = {
  dashboard: 'Dashboard', batches: 'Batches', students: 'Students', teachers: 'Teachers & Faculty', demos: 'Demo Registrations',
  batch: 'Batch', course: 'Course', module: 'Module', live: 'Live Classes', meetings: 'Meetings', messages: 'Messages', announcements: 'Announcements',
  finance: 'Finance & Billing', settings: 'Settings', activity: 'Activity Log'
};
const routes = Object.keys(pageNames);
const navGroups = [
  { id: 'overview', label: 'Overview', icon: 'dashboard', items: [{ page: 'dashboard', label: 'Dashboard', icon: 'dashboard' }] },
  { id: 'academic', label: 'Academic', icon: 'school', items: [
    { page: 'batches', label: 'Batches', icon: 'layers', activePages: ['batches'] },
    { page: 'batches', label: 'Courses & Modules', icon: 'menu_book', activePages: ['batch', 'course', 'module'] },
    { page: 'students', label: 'Students', icon: 'school' },
    { page: 'teachers', label: 'Teachers & Faculty', icon: 'badge' }
  ] },
  { id: 'classroom', label: 'Classroom', icon: 'forum', items: [
    { page: 'live', label: 'Live Classes', icon: 'event' },
    { page: 'meetings', label: 'Meetings', icon: 'video_call' },
    { page: 'messages', label: 'Messages', icon: 'forum' },
    { page: 'announcements', label: 'Announcements', icon: 'campaign' }
  ] },
  { id: 'admissions', label: 'Admissions', icon: 'event_available', items: [{ page: 'demos', label: 'Demo Registrations', icon: 'event_available' }] },
  { id: 'finance', label: 'Finance', icon: 'payments', items: [{ page: 'finance', label: 'Finance & Billing', icon: 'payments' }] },
  { id: 'system', label: 'System', icon: 'settings', items: [
    { page: 'settings', label: 'Settings', icon: 'tune' },
    { page: 'activity', label: 'Activity Log', icon: 'history' }
  ] }
];
const pageGroups = Object.fromEntries(navGroups.flatMap((group) => group.items.map((item) => [
  item.page === 'batches' && item.label === 'Courses & Modules' ? 'batch' : item.page,
  group.id
])));
pageGroups.course = 'academic';
pageGroups.module = 'academic';
const today = () => new Date().toISOString().slice(0, 10);

function monthlySeries(items, dateField, valueOf = () => 1) {
  const firstMonth = new Date();
  firstMonth.setDate(1);
  firstMonth.setMonth(firstMonth.getMonth() - 5);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(firstMonth.getFullYear(), firstMonth.getMonth() + index, 1);
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      label: date.toLocaleDateString(undefined, { month: 'short' }),
      value: items.filter((item) => String(item[dateField] || '').slice(0, 7) === month)
        .reduce((total, item) => total + valueOf(item), 0)
    };
  });
}


export { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, ConfirmDialog, ConfirmAction, CountUp, ErrorBox, Modal, PageHead, Skeleton, AreaChart, Sparkline, CommandPalette, PortalMenus, errorText, pageNames, routes, navGroups, pageGroups, today, monthlySeries };
