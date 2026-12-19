export const STAFF_LOGIN_PATH = '/staff-7f3c9a1e6b2d84';

function encode(value) {
  return encodeURIComponent(String(value || ''));
}

function decode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function cleanPath(pathname) {
  return (pathname || '/').replace(/\/+$/, '') || '/';
}

function readLocation(base, routes) {
  const pathname = cleanPath(window.location.pathname);
  const search = new URLSearchParams(window.location.search);
  const legacyPage = search.get('page');
  if (legacyPage) {
    const page = routes.includes(legacyPage) ? legacyPage : 'dashboard';
    const id = search.get('id') || search.get('module') || '';
    return { page, id, module: search.get('module') || id };
  }
  if (pathname === base) return { page: 'dashboard', id: '', module: '' };
  const rest = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : '';
  const [rawPage, rawId] = rest.split('/');
  const page = routes.includes(rawPage) ? rawPage : 'dashboard';
  const id = rawId ? decode(rawId) : '';
  return { page, id, module: page === 'module' ? id : '' };
}

export function adminHref(page, params = {}) {
  if (!page || page === 'dashboard') return '/admin';
  return params.id ? `/admin/${page}/${encode(params.id)}` : `/admin/${page}`;
}

export function teacherHref(page, params = {}) {
  if (!page || page === 'dashboard') return '/teacher';
  if (page === 'module') {
    const id = params.module || params.id || '';
    return id ? `/teacher/module/${encode(id)}` : '/teacher/modules';
  }
  return params.id ? `/teacher/${page}/${encode(params.id)}` : `/teacher/${page}`;
}

export function studentHref(page, params = {}) {
  if (!page || page === 'dashboard') return '/student';
  return params.id ? `/student/${page}/${encode(params.id)}` : `/student/${page}`;
}

export function readAdminLocation(routes) {
  return readLocation('/admin', routes);
}

export function readTeacherLocation(routes) {
  return readLocation('/teacher', routes);
}

export function readStudentLocation(routes) {
  return readLocation('/student', routes);
}

export function portalRecordId(base) {
  const pathname = cleanPath(window.location.pathname);
  const rest = pathname.startsWith(`${base}/`) ? pathname.slice(base.length + 1) : '';
  const parts = rest.split('/');
  if (parts[1]) return decode(parts[1]);
  return new URLSearchParams(window.location.search).get('id') || '';
}

export function replaceUrl(href) {
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current !== href) window.history.replaceState({}, '', href);
}

export function sendTo(href) {
  window.location.replace(href);
}
