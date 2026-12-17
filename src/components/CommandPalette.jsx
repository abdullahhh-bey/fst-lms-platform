import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';
import { Modal } from './index.jsx';

export default function CommandPalette({ pages = [], items = [], onNavigate, error = '', showTrigger = true }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const commands = useMemo(() => [
    ...pages.map((item) => ({ ...item, category: item.category || 'Pages' })),
    ...items
  ], [items, pages]);
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return commands.filter((item) => !search || `${item.label} ${item.description || ''} ${item.category || ''}`.toLocaleLowerCase().includes(search));
  }, [commands, query]);

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true });
    else {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);

  function choose(item) {
    setOpen(false);
    if (item.onSelect) item.onSelect();
    else if (item.page) onNavigate?.(item.page, item.params || {});
  }

  function handleKeyDown(event) {
    if (!filtered.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filtered.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + filtered.length) % filtered.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(filtered[activeIndex]);
    }
  }

  return <>
    {showTrigger && <button type="button" className="fs-command-trigger" aria-label="Open command palette" onClick={() => setOpen(true)}>
      <Icon name="search" className="i" aria-hidden="true" /><span>Search</span><kbd>Ctrl K</kbd>
    </button>}
    {open && <Modal className="fs-command-backdrop" onClose={() => setOpen(false)} ariaLabel="Command palette">
      <section className="fs-command-panel" role="dialog" aria-modal="true" aria-label="Command palette">
        <div className="fs-command-search">
          <Icon name="search" className="i" aria-hidden="true" />
          <input ref={inputRef} type="search" role="combobox" aria-expanded="true" aria-controls="fs-command-results"
            aria-autocomplete="list" aria-label="Search pages and records" placeholder="Jump to a page or find a record…" value={query}
            onChange={(event) => setQuery(event.target.value)} onKeyDown={handleKeyDown} />
          <kbd>ESC</kbd>
        </div>
        {error && <p className="fs-command-error" role="alert">{error}</p>}
        <div className="fs-command-results" id="fs-command-results" role="listbox" aria-label="Search results">
          {filtered.map((item, index) => <button type="button" role="option" aria-selected={activeIndex === index}
            className={activeIndex === index ? 'is-active' : ''} key={item.id || `${item.category}-${item.label}-${index}`}
            onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(item)}>
            <Icon name={item.icon || (item.category === 'Pages' ? 'dashboard' : 'search')} className="i" aria-hidden="true" />
            <span className="fs-command-copy"><b>{item.label}</b>{item.description && <small>{item.description}</small>}</span>
            <span className="fs-command-category">{item.category}</span>
          </button>)}
          {!filtered.length && <p className="fs-command-empty">No matching pages or records.</p>}
        </div>
        <div className="fs-command-hint"><span>↑↓ Navigate</span><span>↵ Open</span><span>Esc Close</span></div>
      </section>
    </Modal>}
  </>;
}
