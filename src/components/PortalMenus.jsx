import React, { useEffect, useId, useRef, useState } from 'react';
import { Avatar } from './index.jsx';
import { Icon } from './Icon.jsx';

export default function PortalMenus({
  name,
  email,
  notifications = [],
  notificationError = '',
  onNavigate,
  profilePage,
  onTheme,
  onSignOut
}) {
  const [openMenu, setOpenMenu] = useState('');
  const [closingMenu, setClosingMenu] = useState('');
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const closeTimerRef = useRef(null);
  const menuId = useId();

  function closeMenu(menu = openMenu) {
    if (!menu || closeTimerRef.current !== null) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setClosingMenu(menu);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setOpenMenu((current) => current === menu ? '' : current);
      setClosingMenu('');
    }, reducedMotion ? 0 : 180);
  }

  function openOrToggleMenu(menu, trigger) {
    triggerRef.current = trigger;
    if (openMenu === menu && closingMenu !== menu) {
      closeMenu(menu);
      return;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setClosingMenu('');
    setOpenMenu(menu);
  }

  useEffect(() => {
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) closeMenu();
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape' && openMenu) {
        closeMenu();
        triggerRef.current?.focus();
        return;
      }
      if (!openMenu || closingMenu || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const menu = rootRef.current?.querySelector(`[data-menu="${openMenu}"]`);
      const items = [...(menu?.querySelectorAll('[role="menuitem"]') || [])];
      if (!items.length) {
        event.preventDefault();
        menu?.focus();
        return;
      }
      const currentIndex = items.indexOf(document.activeElement);
      const nextIndex = event.key === 'Home' ? 0
        : event.key === 'End' ? items.length - 1
          : event.key === 'ArrowDown' ? (currentIndex + 1 + items.length) % items.length
            : (currentIndex - 1 + items.length) % items.length;
      event.preventDefault();
      items[nextIndex].focus();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu, closingMenu]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!openMenu || closingMenu) return;
    const menu = rootRef.current?.querySelector(`[data-menu="${openMenu}"]`);
    const firstItem = menu?.querySelector('[role="menuitem"]');
    (firstItem || menu)?.focus();
  }, [openMenu, closingMenu]);

  function navigate(item) {
    closeMenu();
    triggerRef.current?.focus();
    if (item.page) onNavigate?.(item.page, item.params || {});
  }

  const notificationsOpen = openMenu === 'notifications' && closingMenu !== 'notifications';
  const profileOpen = openMenu === 'profile' && closingMenu !== 'profile';

  return <div className="fs-portal-menus" ref={rootRef}>
    <div className="fs-portal-menu-wrap">
      <button type="button" className="fs-portal-menu-trigger" aria-label={notifications.length ? `Notifications, ${notifications.length} updates` : 'Notifications'}
        aria-haspopup="menu" aria-expanded={notificationsOpen} aria-controls={`${menuId}-notifications`}
        onClick={(event) => openOrToggleMenu('notifications', event.currentTarget)}>
        <Icon name="notifications" className="i" aria-hidden="true" />
        {notifications.length > 0 && <span className="fs-portal-menu-count">{notifications.length}</span>}
      </button>
      {openMenu === 'notifications' && <section className={`fs-portal-menu-panel${closingMenu === 'notifications' ? ' is-closing' : ''}`} id={`${menuId}-notifications`} role="menu" aria-label="Notifications" data-menu="notifications" tabIndex={-1} inert={closingMenu === 'notifications'}>
        <div className="fs-portal-menu-heading"><b>Notifications</b><span>{notifications.length ? `${notifications.length} updates` : 'All caught up'}</span></div>
        {notificationError && <p className="fs-portal-menu-error" role="alert">{notificationError}</p>}
        {notifications.length ? notifications.slice(0, 5).map((item, index) => <button type="button" role="menuitem" tabIndex={-1} className="fs-portal-notice" key={item.id || `${item.label}-${index}`} onClick={() => navigate(item)}>
          <Icon name={item.icon || 'notifications'} className="i" aria-hidden="true" />
          <span><b>{item.label}</b>{item.description && <small>{item.description}</small>}</span>
          <Icon name="chevron_right" className="i" aria-hidden="true" />
        </button>) : <p className="fs-portal-menu-empty">You have no new notifications.</p>}
      </section>}
    </div>
    <div className="fs-portal-menu-wrap">
      <button type="button" className="fs-portal-profile-trigger" aria-label="Open profile menu" aria-haspopup="menu"
        aria-expanded={profileOpen} aria-controls={`${menuId}-profile`}
        onClick={(event) => openOrToggleMenu('profile', event.currentTarget)}>
        <Avatar name={name || email || 'User'} size="small" /><span>{name || email}</span>
        <Icon name="expand_more" className="i" aria-hidden="true" />
      </button>
      {openMenu === 'profile' && <section className={`fs-portal-menu-panel fs-portal-profile-panel${closingMenu === 'profile' ? ' is-closing' : ''}`} id={`${menuId}-profile`} role="menu" aria-label="Profile menu" data-menu="profile" tabIndex={-1} inert={closingMenu === 'profile'}>
        <div className="fs-portal-identity"><Avatar name={name || email || 'User'} /><span><b>{name}</b><small>{email}</small></span></div>
        {profilePage && <button type="button" role="menuitem" tabIndex={-1} className="fs-portal-menu-action" onClick={() => navigate({ page: profilePage })}><Icon name="manage_accounts" className="i" aria-hidden="true" />Profile & settings</button>}
        {onTheme && <button type="button" role="menuitem" tabIndex={-1} className="fs-portal-menu-action" onClick={() => { setOpenMenu(''); onTheme(); }}><Icon name="contrast" className="i" aria-hidden="true" />Toggle appearance</button>}
        {onSignOut && <button type="button" role="menuitem" tabIndex={-1} className="fs-portal-menu-action" onClick={() => { setOpenMenu(''); onSignOut(); }}><Icon name="logout" className="i" aria-hidden="true" />Sign out</button>}
      </section>}
    </div>
  </div>;
}
