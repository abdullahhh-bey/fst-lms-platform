import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { Breadcrumbs, ConfirmDialog, Empty, ErrorBox, PageHead, SearchInput, Skeleton, Tabs } from '../../../components/index.jsx';
import { ALLOWED_FILES, FILE_PATTERN, MAX_FILE, assignmentStatus, dueInfo, errorText, fmtSize } from '../helpers.js';
import { useDraft, useUnsavedWarning } from '../hooks.js';
import { useNotify } from '../notify.jsx';
import { Pill, SectionCard } from '../ui.jsx';

const TABS = ['all', 'todo', 'submitted', 'late', 'graded'];
const TAB_LABEL = { all: 'All', todo: 'To do', submitted: 'Submitted', late: 'Late', graded: 'Graded' };
const inTab = (item, tab) => tab === 'all' || (tab === 'todo' && item.state === 'Not submitted') || (tab === 'submitted' && item.state === 'Submitted') || (tab === 'late' && item.state === 'Late') || (tab === 'graded' && item.state === 'Graded');

export function Assignments({ go }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('due');

  useEffect(() => {
    try { setItems(LMS.studentAssignments()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load assignments.')); }
  }, []);

  const counts = useMemo(() => Object.fromEntries(TABS.map((key) => [key, (items || []).filter((item) => inTab(item, key)).length])), [items]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = (items || []).filter((item) => inTab(item, tab) && (!query || `${item.title} ${item.sectionName} ${item.lesson}`.toLowerCase().includes(query)));
    const sorters = {
      due: (a, b) => `${a.due}${a.dueTime}`.localeCompare(`${b.due}${b.dueTime}`),
      title: (a, b) => a.title.localeCompare(b.title),
      module: (a, b) => a.sectionName.localeCompare(b.sectionName) || a.title.localeCompare(b.title),
      points: (a, b) => b.pts - a.pts
    };
    return [...list].sort(sorters[sort]);
  }, [items, tab, search, sort]);

  if (!items) return error ? <><PageHead title="Assignments unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={5} label="Loading assignments" />;

  return <>
    <PageHead title="Assignments" subtitle="Review your work, due dates, grades, and teacher feedback." />
    <Tabs label="Assignment filters" value={tab} onChange={setTab} items={TABS.map((key) => ({ id: key, label: `${TAB_LABEL[key]} (${counts[key]})` }))} />
    <div className="student-toolbar">
      <SearchInput label="Search assignments" placeholder="Search title, module or class" value={search} onChange={setSearch} />
      <label className="student-sort">Sort by
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="due">Due date</option><option value="title">Title</option><option value="module">Module</option><option value="points">Points</option>
        </select>
      </label>
    </div>
    {visible.length ? <section className="card tbl"><table><thead><tr><th>Assignment</th><th>Module · Class</th><th>Due</th><th>Status</th><th>Score</th><th><span className="sr-only">Open</span></th></tr></thead><tbody>
      {visible.map((item) => {
        const status = assignmentStatus(item);
        const due = dueInfo(item.due, item.dueTime);
        return <tr key={item.id} className="row" onClick={() => go('assignment', { id: item.id })}>
          <td><b>{item.title}</b><div className="note">{item.pts} points</div></td>
          <td>{item.sectionName}<div className="note">{item.lesson}</div></td>
          <td><span className="mono">{item.due} · {item.dueTime}</span>{item.state === 'Not submitted' && <div><Pill tone={due.tone}>{due.label}</Pill></div>}</td>
          <td><Pill tone={status.tone}>{status.label}</Pill></td>
          <td>{item.score != null ? <b>{item.score} / {item.pts}</b> : <span className="note">—</span>}</td>
          <td><button type="button" className={item.state === 'Not submitted' ? 'p' : ''} onClick={(event) => { event.stopPropagation(); go('assignment', { id: item.id }); }}>{item.state === 'Not submitted' ? 'Start' : 'View'}</button></td>
        </tr>;
      })}
    </tbody></table></section> : <Empty icon="assignment" title={items.length ? 'No assignments match' : 'No assignments yet'} description={items.length ? 'Change the filter or search to see more.' : 'Published assignments from your teachers will appear here.'} />}
  </>;
}

function FileDrop({ file, onFile, onError, disabled }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);

  function read(selected) {
    if (!selected) return;
    if (!FILE_PATTERN.test(selected.name)) { onError(`That file type is not supported. Allowed: ${ALLOWED_FILES}.`); return; }
    if (selected.size > MAX_FILE) { onError(`${selected.name} is ${fmtSize(selected.size)}. The limit is 1 MB per file.`); return; }
    const reader = new FileReader();
    reader.onload = () => { onError(''); onFile({ name: selected.name, size: selected.size, data: String(reader.result) }); };
    reader.onerror = () => onError('Could not read that file. Try another one.');
    reader.readAsDataURL(selected);
  }

  return <div>
    <div
      className={`student-drop${over ? ' is-over' : ''}${file ? ' has-file' : ''}`}
      onDragOver={(event) => { event.preventDefault(); if (!disabled) setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => { event.preventDefault(); setOver(false); if (!disabled) read(event.dataTransfer.files?.[0]); }}
    >
      <Icon name={file ? 'task' : 'upload_file'} className="i" aria-hidden="true" />
      {file ? <div><b>{file.name}</b><span className="note"> · {fmtSize(file.size)}</span></div> : <div><b>Drag and drop your file here</b><span className="note">or</span></div>}
      <button type="button" disabled={disabled} onClick={() => input.current?.click()}>{file ? 'Choose a different file' : 'Browse files'}</button>
      <input ref={input} id="assignment-file" className="sr-only" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.zip,.png,.jpg,.jpeg,.ipynb" onChange={(event) => { read(event.target.files?.[0]); event.target.value = ''; }} />
    </div>
    <p className="note student-hint">Allowed: {ALLOWED_FILES}. Maximum 1 MB per file.</p>
  </div>;
}

export function AssignmentDetail({ assignmentId, go }) {
  const notify = useNotify();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const [text, setText, savedAt, clearDraft] = useDraft(`assignment.${assignmentId}.text`, '');
  const [file, setFile] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);

  useEffect(() => {
    try { setData(LMS.studentAssignment(assignmentId)); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load this assignment.')); }
  }, [assignmentId]);

  const graded = data?.submission?.status === 'Graded';
  const submittedText = data?.submission?.text || '';
  const dirty = !!data && !graded && (data.type === 'file' ? !!file : text.trim() !== '' && text.trim() !== submittedText.trim());
  useUnsavedWarning(dirty);

  if (error && !data) return <><PageHead title="Assignment unavailable" subtitle={error} action={<button onClick={() => go('assignments')}>Back to assignments</button>} /><ErrorBox title="" message={error} /></>;
  if (!data) return <Skeleton lines={5} label="Loading assignment" />;

  const due = dueInfo(data.due, data.dueTime);
  const isLate = due.overdue;
  const status = data.submission ? assignmentStatus({ state: graded ? 'Graded' : data.submission.at > `${data.due}T${data.dueTime}` ? 'Late' : 'Submitted', due: data.due, dueTime: data.dueTime }) : assignmentStatus({ state: 'Not submitted', due: data.due, dueTime: data.dueTime });
  const ready = data.type === 'file' ? !!file : text.trim().length > 0;

  function beginEdit() {
    if (data.type === 'text' && !text.trim()) setText(submittedText);
  }

  function submit() {
    setSaving(true); setError('');
    try {
      const saved = LMS.studentSubmitAssignment({ assignment: assignmentId, text, file });
      setData(saved); setFile(null); clearDraft(); setConfirming(false); setJustSubmitted(true);
      notify(data.submission ? 'Submission updated.' : 'Assignment submitted.');
    } catch (submitError) {
      setConfirming(false);
      setError(errorText(submitError, 'Could not submit this assignment.'));
    } finally { setSaving(false); }
  }

  return <>
    <PageHead
      breadcrumbs={<Breadcrumbs items={[{ label: 'Assignments', href: '/student/assignments', onClick: (event) => { event.preventDefault(); go('assignments'); } }, { label: data.title }]} />}
      title={data.title}
      subtitle={`${data.sectionName}${data.lesson ? ` · ${data.lesson}` : ''}`}
      action={<button onClick={() => go('assignments')}>Back to assignments</button>}
    />
    {confirming && <ConfirmDialog
      tone="primary"
      title={data.submission ? 'Update your submission?' : 'Submit this assignment?'}
      message={`${isLate ? 'This is after the due date, so it will be marked late. ' : ''}${data.type === 'file' ? `You are submitting ${file?.name}.` : `You are submitting ${text.trim().length} characters.`} You can still edit it until your teacher grades it.`}
      confirmLabel={saving ? 'Submitting…' : data.submission ? 'Update submission' : 'Submit'}
      onCancel={() => setConfirming(false)}
      onConfirm={submit}
    />}
    <div className="student-detail-grid">
      <div className="student-stack">
        {justSubmitted && <div className="alert success student-success" role="status"><Icon name="check_circle" className="i" aria-hidden="true" /><div><b>Submitted successfully</b><p className="note">Your teacher can see it now. You can edit it until it is graded.</p></div><button className="l" onClick={() => go('assignments')}>Back to list</button></div>}
        <SectionCard title="Instructions">
          <div className="student-pad">
            <p className="student-preserve">{data.desc || 'No additional instructions.'}</p>
            <dl className="facts"><div><dt>Due</dt><dd>{data.due} at {data.dueTime}</dd></div><div><dt>Points</dt><dd>{data.pts}</dd></div><div><dt>Format</dt><dd>{data.type === 'file' ? 'File upload' : 'Online text'}</dd></div></dl>
          </div>
        </SectionCard>

        {graded ? <SectionCard title="Your result">
          <div className="student-pad student-result success">
            <p className="student-score"><b>{data.submission.score}</b> / {data.pts}</p>
            {data.submission.feedback ? <><b>Teacher feedback</b><p className="student-preserve">{data.submission.feedback}</p></> : <p className="note">No written feedback was added.</p>}
            {data.submission.file && <p className="note">File: {data.submission.file}</p>}
            {data.submission.text && <><b>Your answer</b><p className="student-preserve">{data.submission.text}</p></>}
            <p className="note">This submission has been graded and can no longer be changed.</p>
          </div>
        </SectionCard> : <SectionCard title={data.submission ? 'Edit your submission' : 'Submit your work'} action={isLate && <Pill tone="er">Late submission</Pill>}>
          <form className="student-pad student-stack" onSubmit={(event) => { event.preventDefault(); if (ready) setConfirming(true); }}>
            {data.submission && <p className="note">Last submitted {new Date(data.submission.at).toLocaleString()}{data.submission.file ? ` · ${data.submission.file}` : ''}.</p>}
            {data.type === 'file'
              ? <FileDrop file={file} onFile={setFile} onError={setFileError} disabled={saving} />
              : <div className="fs-field">
                <label htmlFor="assignment-text">Your response</label>
                <textarea id="assignment-text" rows="10" maxLength="10000" value={text} onFocus={beginEdit} onChange={(event) => setText(event.target.value)} placeholder="Write your answer here. Your draft saves automatically." />
                <div className="student-counter"><span className="note">{savedAt ? `Draft saved at ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Draft saves automatically'}</span><span className="note">{text.length} / 10000</span></div>
              </div>}
            {(fileError || error) && <p className="err" role="alert">{fileError || error}</p>}
            <div className="btns">
              <button className="p" type="submit" disabled={!ready || saving}>{data.submission ? 'Update submission' : 'Submit assignment'}</button>
              {!ready && <span className="note">{data.type === 'file' ? 'Choose a file to continue.' : 'Write a response to continue.'}</span>}
            </div>
          </form>
        </SectionCard>}
      </div>
      <div className="student-side-stack">
        <SectionCard title="Status">
          <div className="student-pad student-stack">
            <div><Pill tone={status.tone}>{status.label}</Pill></div>
            {!data.submission && <p className={`note${due.tone === 'er' ? ' tone-er' : ''}`}>{due.label}</p>}
            {data.submission && <p className="note">You can keep editing until the teacher grades this.</p>}
          </div>
        </SectionCard>
      </div>
    </div>
  </>;
}
