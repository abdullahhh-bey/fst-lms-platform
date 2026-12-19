import { Icon } from './Icon.jsx';
import React, { cloneElement, isValidElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Spinner } from './Spinner.jsx';
import './components.css';

const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const MODAL_EXIT_MS = 200;
// Portal-scoped styles (e.g. `.admin-portal-root .admin-main h2`) must still apply, so dialogs mount in
// the portal's main element rather than <body>; these elements must never carry a transform or filter.
const PORTAL_ROOTS = '.admin-main, .teacher-portal-root > main, .student-main';
let scrollLocks = 0;

export function lockPageScroll() {
  scrollLocks += 1;
  document.documentElement.classList.add('fs-scroll-locked');
  return () => {
    scrollLocks = Math.max(0, scrollLocks - 1);
    if (!scrollLocks) document.documentElement.classList.remove('fs-scroll-locked');
  };
}

export function PageHead({ title, subtitle, action, breadcrumbs }) {
  return <header className="fs-page-header">
    {breadcrumbs}
    <div className="head">
      <div><h1>{title}</h1>{subtitle && <p className="sub">{subtitle}</p>}</div>
      {action && <div className="btns">{action}</div>}
    </div>
  </header>;
}

export function CountUp({ value }) {
  return <span>{value}</span>;
}

export function Empty({ title, description, action, icon = 'inbox', children, className = '' }) {
  return <section className={`fs-empty card empty${className ? ` ${className}` : ''}`}>
    <span className="fs-empty-icon i" aria-hidden="true"><Icon name={icon} /></span>
    <div className="fs-empty-copy">
      {title && <h2>{title}</h2>}
      {description && <p>{description}</p>}
      {children && <div>{children}</div>}
    </div>
    {action && <div className="fs-empty-action">{action}</div>}
  </section>;
}

export function ErrorBox({ title = 'Something went wrong', message, children, action, className = '' }) {
  return <section className={`fs-error${className ? ` ${className}` : ''}`} role="alert">
    <Icon name="error" className="fs-error-icon i" aria-hidden="true" />
    <div className="fs-error-copy">
      {title && <h2>{title}</h2>}
      {(message || children) && <p>{message || children}</p>}
      {action && <div className="fs-error-action">{action}</div>}
    </div>
  </section>;
}

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* Callers often close a dialog by unmounting it (e.g. a Cancel button calling the parent's onClose),
   which would skip the exit animation. A static, inert copy plays the exit instead. */
function playExitGhost(node, host) {
  if (!node || !host?.isConnected) return;
  const ghost = node.cloneNode(true);
  const fields = node.querySelectorAll('input, textarea, select');
  ghost.querySelectorAll('input, textarea, select').forEach((field, index) => {
    try { field.value = fields[index]?.value ?? field.value; } catch { /* file inputs reject programmatic values */ }
  });
  ghost.classList.add('is-closing');
  ghost.querySelector('.fs-modal-panel')?.classList.add('is-closing');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  host.appendChild(ghost);
  window.setTimeout(() => ghost.remove(), MODAL_EXIT_MS);
}

export function Modal({ children, onClose, ariaLabel, title, closeOnBackdrop = true, className = '' }) {
  const backdropRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const closeTimerRef = useRef(null);
  const exitPlayedRef = useRef(false);
  const [isClosing, setIsClosing] = useState(false);
  onCloseRef.current = onClose;
  const requestClose = () => {
    if (closeTimerRef.current !== null) return;
    const reducedMotion = prefersReducedMotion();
    exitPlayedRef.current = true;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current?.();
    }, reducedMotion ? 0 : MODAL_EXIT_MS);
  };

  const dialogChild = isValidElement(children) ? cloneElement(children, {
    className: [...new Set([children.props.className, 'fs-modal-panel', isClosing && 'is-closing'].filter(Boolean))].join(' '),
    role: children.props.role || 'dialog',
    'aria-modal': true,
    'aria-label': children.props['aria-label'] || ariaLabel || title,
    'aria-labelledby': children.props['aria-labelledby'],
    tabIndex: children.props.tabIndex ?? -1
  }) : children;

  useLayoutEffect(() => {
    const backdrop = backdropRef.current;
    const host = backdrop?.parentNode;
    return () => {
      if (!exitPlayedRef.current && !prefersReducedMotion()) playExitGhost(backdrop, host);
    };
  }, []);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const backdrop = backdropRef.current;
    const dialog = backdrop?.querySelector('[role="dialog"], [role="alertdialog"]');
    if (!backdrop || !dialog) return undefined;
    const unlockScroll = lockPageScroll();

    const focusable = () => [...dialog.querySelectorAll(focusableSelector)].filter((element) => element.getClientRects().length > 0);
    const first = focusable()[0];
    (first || dialog).focus({ preventScroll: true });

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const elements = focusable();
      if (!elements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const firstElement = elements[0];
      const lastElement = elements[elements.length - 1];
      if (event.shiftKey && (document.activeElement === firstElement || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && (document.activeElement === lastElement || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      unlockScroll();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(<div
    ref={backdropRef}
    className={`fs-modal-backdrop${isClosing ? ' is-closing' : ''}${className ? ` ${className}` : ''}`}
    onMouseDown={(event) => {
      if (closeOnBackdrop && event.target === event.currentTarget) requestClose();
    }}
  >
    {dialogChild}
  </div>, document.querySelector(PORTAL_ROOTS) || document.body);
}

export function ConfirmDialog({
  title,
  message,
  error,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  tone = 'danger',
  busy = false
}) {
  const titleId = `confirm-title-${React.useId()}`;
  return <Modal onClose={busy ? undefined : onCancel} closeOnBackdrop={!busy} ariaLabel={title}>
    <section className="fs-confirm fs-modal-panel" role="alertdialog" aria-modal="true" aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
      <p>{message}</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="btns justify-end">
        <button type="button" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
        <button type="button" className={`p${tone === 'danger' ? ' d' : ''}`} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </section>
  </Modal>;
}

export function Toast({ message, variant = 'success', duration = 3200, onDismiss }) {
  const [isClosing, setIsClosing] = useState(false);
  const dismissTimerRef = useRef(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const dismiss = useCallback(() => {
    if (dismissTimerRef.current !== null) return;
    setIsClosing(true);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      onDismissRef.current?.();
    }, reducedMotion ? 0 : 220);
  }, []);

  useEffect(() => {
    if (!message || !onDismiss || duration <= 0) return undefined;
    const timer = window.setTimeout(dismiss, duration);
    return () => {
      window.clearTimeout(timer);
      if (dismissTimerRef.current !== null) window.clearTimeout(dismissTimerRef.current);
    };
  }, [message, duration, onDismiss, dismiss]);

  if (!message) return null;
  const isError = variant === 'error';
  return <div className={`fs-toast fs-toast-${variant}${isClosing ? ' is-closing' : ''}`} role={isError ? 'alert' : 'status'} aria-live={isError ? 'assertive' : 'polite'}>
    <Icon name={isError ? 'error' : 'check_circle'} className="i" aria-hidden="true" />
    <span>{message}</span>
    {onDismiss && <button type="button" className="fs-toast-close" aria-label="Dismiss notification" onClick={dismiss}><Icon name="close" className="i" aria-hidden="true" /></button>}
  </div>;
}

export { Spinner, PageLoader } from './Spinner.jsx';

export function Skeleton({ className = '', label = 'Loading' }) {
  return <div className={`fs-loading${className ? ` ${className}` : ''}`}>
    <Spinner label={label} />
  </div>;
}

export function StatusPill({ status, tone, className = '' }) {
  const normalized = String(tone || status || '').toLowerCase();
  const variant = /active|published|paid|complete|graded|present|live|approved|success/.test(normalized)
    ? 'ok'
    : /pending|draft|upcoming|review|warning|scheduled/.test(normalized)
      ? 'wn'
      : /inactive|cancel|closed|overdue|failed|rejected|error/.test(normalized)
        ? 'er'
        : '';
  return <span className={`pill fs-status${variant ? ` ${variant}` : ''}${className ? ` ${className}` : ''}`}>{status}</span>;
}

export function ProgressBar({ value, max = 100, label, showValue = false, className = '' }) {
  const safeMax = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 100;
  const safeValue = Math.min(safeMax, Math.max(0, Number(value) || 0));
  const percent = Math.round((safeValue / safeMax) * 100);
  return <div className={`fs-progress${className ? ` ${className}` : ''}`}>
    {label && <div className="fs-progress-label"><span>{label}</span>{showValue && <span>{percent}%</span>}</div>}
    <div className="fs-progress-track" role="progressbar" aria-label={label || 'Progress'} aria-valuemin="0" aria-valuemax={safeMax} aria-valuenow={safeValue}>
      <span style={{ width: `${percent}%` }} />
    </div>
  </div>;
}

export function SearchInput({ value, onChange, label = 'Search', placeholder = 'Search', className = '', style }) {
  const id = `search-${React.useId()}`;
  return <div className={`fs-search${className ? ` ${className}` : ''}`} style={style}>
    <label className="sr-only" htmlFor={id}>{label}</label>
    <Icon name="search" className="i" aria-hidden="true" />
    <input id={id} type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
  </div>;
}

export function DataTable({
  columns,
  rows,
  getRowKey = (row, index) => row.id ?? index,
  pageSize = 10,
  searchable = true,
  emptyState = 'No records found.',
  className = '',
  loading = false,
  selectable = false,
  onSelectionChange,
  rowActions,
  filterChips = [],
  exportName = 'records.csv'
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState(null);
  const [compact, setCompact] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const collator = useRef(new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }));
  const filtered = rows.filter((row) => !query.trim() || columns.some((column) => {
    if (column.searchable === false) return false;
    const value = column.searchValue ? column.searchValue(row) : row[column.accessor || column.key];
    return String(value ?? '').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  }));
  const sorted = sort ? [...filtered].sort((a, b) => {
    const column = columns.find((item) => item.key === sort.key);
    const left = column?.sortValue ? column.sortValue(a) : a[column?.accessor || sort.key];
    const right = column?.sortValue ? column.sortValue(b) : b[column?.accessor || sort.key];
    const comparison = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : collator.current.compare(String(left ?? ''), String(right ?? ''));
    return comparison * sort.direction;
  }) : filtered;
  const safePageSize = Math.max(1, Number(pageSize) || 10);
  const pageCount = Math.max(1, Math.ceil(sorted.length / safePageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleRows = sorted.slice(currentPage * safePageSize, (currentPage + 1) * safePageSize);

  function toggleSort(column) {
    if (!column.sortable) return;
    setSort((current) => current?.key === column.key
      ? { key: column.key, direction: current.direction * -1 }
      : { key: column.key, direction: 1 });
    setPage(0);
  }

  function setSelection(next) {
    setSelectedKeys(next);
    onSelectionChange?.(rows.filter((row, index) => next.has(getRowKey(row, index))));
  }

  function toggleVisibleSelection(checked) {
    const next = new Set(selectedKeys);
    visibleRows.forEach((row, index) => {
      const key = getRowKey(row, currentPage * safePageSize + index);
      if (checked) next.add(key);
      else next.delete(key);
    });
    setSelection(next);
  }

  function toggleRowSelection(row, index, checked) {
    const next = new Set(selectedKeys);
    const key = getRowKey(row, index);
    if (checked) next.add(key);
    else next.delete(key);
    setSelection(next);
  }

  function exportCsv() {
    const exportColumns = columns.filter((column) => column.exportable !== false);
    const csvCell = (value) => {
      const text = String(value ?? '');
      const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const lines = [
      exportColumns.map((column) => csvCell(column.header)).join(','),
      ...sorted.map((row) => exportColumns.map((column) => csvCell(
        column.exportValue ? column.exportValue(row) : row[column.accessor || column.key]
      )).join(','))
    ];
    const url = URL.createObjectURL(new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = exportName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return <div className={`fs-data-table${className ? ` ${className}` : ''}`}>
    <div className="fs-table-toolbar">
      {searchable && <SearchInput value={query} onChange={(next) => { setQuery(next); setPage(0); }} label="Search table" placeholder="Search records" />}
      <div className="fs-table-tools">
        <div className="fs-density-toggle" role="group" aria-label="Table density">
          <button type="button" aria-pressed={!compact} className={!compact ? 'on' : ''} onClick={() => setCompact(false)}>Comfortable</button>
          <button type="button" aria-pressed={compact} className={compact ? 'on' : ''} onClick={() => setCompact(true)}>Compact</button>
        </div>
        <button type="button" onClick={exportCsv} disabled={!sorted.length}>Export CSV</button>
      </div>
    </div>
    {filterChips.length > 0 && <div className="fs-filter-chips" aria-label="Active filters">
      {filterChips.map((filter, index) => <span className="fs-filter-chip" key={`${filter.label || filter}-${index}`}>
        {filter.label || filter}
        {filter.onRemove && <button type="button" aria-label={`Remove ${filter.label || filter} filter`} onClick={filter.onRemove}><Icon name="close" className="i" aria-hidden="true" /></button>}
      </span>)}
    </div>}
    {loading ? <Skeleton lines={Math.min(safePageSize, 8)} label="Loading table records" /> : <div className="fs-table-scroll">
      <table data-density={compact ? 'compact' : 'comfortable'}>
        <thead><tr>
          {selectable && <th scope="col"><input type="checkbox" aria-label="Select all visible rows" checked={visibleRows.length > 0 && visibleRows.every((row, index) => selectedKeys.has(getRowKey(row, currentPage * safePageSize + index)))} onChange={(event) => toggleVisibleSelection(event.target.checked)} /></th>}
          {columns.map((column) => <th key={column.key} scope="col" aria-sort={sort?.key === column.key ? (sort.direction === 1 ? 'ascending' : 'descending') : undefined}>
            {column.sortable
              ? <button type="button" className="fs-sort-button" onClick={() => toggleSort(column)}>{column.header}<Icon name={sort?.key === column.key ? (sort.direction === 1 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more'} className="i" aria-hidden="true" /></button>
              : column.header}
          </th>)}
          {rowActions && <th scope="col"><span className="sr-only">Row actions</span></th>}
        </tr></thead>
        <tbody>
          {visibleRows.map((row, index) => {
            const rowIndex = currentPage * safePageSize + index;
            const rowKey = getRowKey(row, rowIndex);
            return <tr key={rowKey}>
              {selectable && <td><input type="checkbox" aria-label={`Select row ${rowIndex + 1}`} checked={selectedKeys.has(rowKey)} onChange={(event) => toggleRowSelection(row, rowIndex, event.target.checked)} /></td>}
              {columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.accessor || column.key]}</td>)}
              {rowActions && <td className="fs-row-actions">{rowActions(row)}</td>}
            </tr>;
          })}
          {!visibleRows.length && <tr><td colSpan={Math.max(1, columns.length + Number(selectable) + Number(!!rowActions))}><Empty icon="search_off" title="No records to show">{emptyState}</Empty></td></tr>}
        </tbody>
      </table>
    </div>}
    {selectable && selectedKeys.size > 0 && <div className="fs-selection-summary" role="status">{selectedKeys.size} row{selectedKeys.size === 1 ? '' : 's'} selected</div>}
    <div className="fs-table-pagination">
      <span className="note">{sorted.length ? `${currentPage * safePageSize + 1}–${Math.min((currentPage + 1) * safePageSize, sorted.length)} of ${sorted.length}` : '0 records'}</span>
      <div className="btns">
        <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
        <button type="button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
      </div>
    </div>
  </div>;
}

export function FormField({ id, label, hint, error, required = false, children, className = '' }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [children?.props?.['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children) ? cloneElement(children, {
    id: children.props.id || id,
    'aria-invalid': error ? true : children.props['aria-invalid'],
    'aria-describedby': describedBy
  }) : children;
  return <div className={`fs-field${error ? ' has-error' : ''}${className ? ` ${className}` : ''}`}>
    <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {control}
    {hint && <small id={hintId} className="fs-field-hint">{hint}</small>}
    {error && <small id={errorId} className="fs-field-error" role="alert">{error}</small>}
  </div>;
}

export function Tabs({ items, value, onChange, label = 'Section tabs', className = '' }) {
  function onKeyDown(event, index) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextIndex = event.key === 'Home' ? 0
      : event.key === 'End' ? items.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    onChange(items[nextIndex].id);
    event.currentTarget.parentElement.children[nextIndex]?.focus();
  }
  return <div className={`fs-tabs tabs${className ? ` ${className}` : ''}`} role="tablist" aria-label={label}>
    {items.map((item, index) => <button
      key={item.id}
      type="button"
      role="tab"
      id={`tab-${item.id}`}
      aria-selected={value === item.id}
      tabIndex={value === item.id ? 0 : -1}
      className={value === item.id ? 'on' : ''}
      onClick={() => onChange(item.id)}
      onKeyDown={(event) => onKeyDown(event, index)}
    >{item.label}</button>)}
  </div>;
}

export function Breadcrumbs({ items, className = '' }) {
  return <nav className={`fs-breadcrumbs crumbs${className ? ` ${className}` : ''}`} aria-label="Breadcrumb">
    <ol>{items.map((item, index) => <li key={`${item.label}-${index}`}>
      {index > 0 && <span className="fs-breadcrumb-separator" aria-hidden="true">/</span>}
      {item.href && index < items.length - 1
        ? <a href={item.href} onClick={item.onClick}>{item.label}</a>
        : <span aria-current={index === items.length - 1 ? 'page' : undefined}>{item.label}</span>}
    </li>)}</ol>
  </nav>;
}

export function Avatar({ name = '', initials, size = 'medium', className = '' }) {
  const text = initials || String(name).trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
  return <span className={`fs-avatar av fs-avatar-${size}${className ? ` ${className}` : ''}`} aria-label={name || text} role="img">{text}</span>;
}
