import { React, useEffect, useState, Icon, LMS, toggleTheme, Avatar, Breadcrumbs, ConfirmDialog, CountUp, Empty, FormField, Modal, PageHead, SearchInput, Skeleton, Tabs, BrandPanel, CommandPalette, PortalMenus, errorText, pageNames, routes, navRoutes, today, esc } from './shared.jsx';

function Header({ teacher, onSignOut, onTheme, sidebarCollapsed, isMobile, mobileOpen, onToggleMobile, onToggleSidebar, commandPages, commandItems, commandError, notifications, notificationError, go }) {
  return (
    <div className="top">
      <button type="button" className="teacher-sidebar-toggle" aria-controls="teacher-sidebar" aria-label={isMobile ? (mobileOpen ? 'Close navigation' : 'Open navigation') : (sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar')} aria-expanded={isMobile ? mobileOpen : !sidebarCollapsed} onClick={isMobile ? onToggleMobile : onToggleSidebar}>
        <Icon name={isMobile ? (mobileOpen ? 'close' : 'menu') : (sidebarCollapsed ? 'menu' : 'menu_open')} className="i" aria-hidden="true" />
      </button>
      <CommandPalette pages={commandPages} items={commandItems} onNavigate={go} error={commandError} />
      <span className="pill mono">Teacher workspace</span>
      <PortalMenus name={teacher?.name} email={teacher?.email} notifications={notifications} notificationError={notificationError}
        onNavigate={go} onTheme={onTheme} onSignOut={onSignOut} />
    </div>
  );
}

export { Header };
