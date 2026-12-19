import { React, useEffect, useState, Breadcrumbs, ConfirmDialog, Empty, Modal, PageHead, Skeleton, errorText } from './shared.jsx';
import { teacherApi } from '../../../lib/teacherApi.js';
import { portalRecordId, teacherHref } from '../../../lib/portalPath.js';

function Assignments() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  useEffect(() => {
    let live = true;
    teacherApi.assignments()
      .then((rows) => { if (live) setItems(rows); })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load assignments.')); });
    return () => { live = false; };
  }, []);
  if (error) return <><PageHead title="Assignments" subtitle={error} /><div className="alert" role="alert">{error}</div></>;
  if (!items) return <Skeleton lines={4} label="Loading assignments" />;
  const visible = filter === 'All' ? items : items.filter((item) => item.status === filter);
  return (
    <>
      <PageHead title="Assignments" subtitle="Review published assignments, submissions, and items waiting for grading." />
      <div className="tabs">{['All', 'Published', 'Draft', 'Closed'].map((status) => <button className={filter === status ? 'on' : ''} key={status} onClick={() => setFilter(status)}>{status}</button>)}</div>
      <section className="card tbl"><table><thead><tr><th>Assignment</th><th>Module · Class</th><th>Due</th><th>Status</th><th>Submitted</th><th>Review</th><th></th></tr></thead><tbody>
        {visible.map((item) => <tr key={item.id}><td><b>{item.title}</b><div className="note">{item.pts} points</div></td><td>{item.sectionName}<div className="note">{item.lesson}</div></td><td className="mono">{item.due} · {item.dueTime}</td><td><span className={`pill ${item.status === 'Published' ? 'ok' : item.status === 'Draft' ? 'wn' : ''}`}>{item.status}</span></td><td>{item.submitted} / {item.enrolled}</td><td>{item.toGrade ? <span className="pill wn">{item.toGrade} to grade</span> : <span className="note">Up to date</span>}</td><td><a className="btn" href={`/teacher/assignment/${encodeURIComponent(item.id)}`}>Open</a></td></tr>)}
        {!visible.length && <tr><td colSpan="7" className="empty">{items.length ? `No ${filter.toLowerCase()} assignments.` : 'No assignments in your modules yet.'}</td></tr>}
      </tbody></table></section>
    </>
  );
}

function Quizzes() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    teacherApi.quizzes()
      .then((rows) => { if (live) setItems(rows); })
      .catch((loadError) => { if (live) setError(errorText(loadError, 'Could not load quizzes.')); });
    return () => { live = false; };
  }, []);
  if (error) return <><PageHead title="Quizzes" subtitle={error} /><div className="alert" role="alert">{error}</div></>;
  if (!items) return <Skeleton lines={4} label="Loading quizzes" />;
  return (
    <>
      <PageHead title="Quizzes" subtitle="Manage quizzes and review attempts from your assigned modules." />
      <section className="card tbl"><table><thead><tr><th>Quiz</th><th>Module</th><th>Status</th><th>Available</th><th>Duration</th><th>Attempts</th><th>Review</th><th></th></tr></thead><tbody>
        {items.map((item) => <tr key={item.id}><td><b>{item.title}</b><div className="note">{item.questions} questions · {item.marks} points</div></td><td>{item.sectionName}</td><td><span className={`pill ${item.status === 'Active' ? 'ok' : item.status === 'Draft' ? 'wn' : ''}`}>{item.status}</span></td><td className="mono">{item.opens} – {item.closes}</td><td>{item.mins} min</td><td>{item.attempts}</td><td>{item.pending ? <span className="pill wn">{item.pending} pending</span> : <span className="note">Up to date</span>}</td><td><a className="btn" href={`/teacher/quiz/${encodeURIComponent(item.id)}`}>Open</a></td></tr>)}
        {!items.length && <tr><td colSpan="8" className="empty">No quizzes in your modules yet.</td></tr>}
      </tbody></table></section>
    </>
  );
}

function AssignmentDetail({ go }) {
  const assignmentId = portalRecordId('/teacher');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [grading, setGrading] = useState(null);
  const [confirm, setConfirm] = useState('');
  const [grade, setGrade] = useState({ score: '', feedback: '' });
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  async function refresh() {
    try { setData(await teacherApi.assignment(assignmentId)); setError(''); }
    catch (loadError) { setError(loadError.message || 'Could not load this assignment.'); }
  }
  useEffect(() => { refresh(); }, [assignmentId]);
  async function submitGrade(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await teacherApi.gradeSubmission(assignmentId, { student: grading.student.id, score: String(grade.score), feedback: grade.feedback });
      setGrading(null);
      await refresh();
    } catch (gradeError) { setError(errorText(gradeError, 'Could not save this grade.')); }
    finally { setSaving(false); }
  }
  async function submitEdit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await teacherApi.updateAssignment(assignmentId, { ...form, pts: String(form.pts) });
      setEditing(false);
      await refresh();
    } catch (updateError) { setError(errorText(updateError, 'Could not update this assignment.')); }
    finally { setSaving(false); }
  }
  async function confirmAction() {
    if (saving) return;
    setSaving(true);
    try {
      if (confirm === 'delete') {
        await teacherApi.deleteAssignment(assignmentId);
        go('module', { module: data.section.id });
      } else {
        await teacherApi.updateAssignment(assignmentId, { title: data.title, desc: data.desc, opens: data.opens, due: data.due, dueTime: data.dueTime, pts: String(data.pts), type: data.type, status: data.status === 'Draft' ? 'Published' : 'Draft' });
        await refresh();
      }
      setConfirm('');
    } catch (actionError) { setError(errorText(actionError, 'Could not complete the action.')); setConfirm(''); }
    finally { setSaving(false); }
  }
  if (error && !data) return <><PageHead title="Assignment unavailable" subtitle={error} /><Empty>{error}<button className="l" onClick={() => go('assignments')}>Back to assignments</button></Empty></>;
  if (!data) return <Skeleton lines={4} label="Loading assignment" />;
  const stats = data.stats;
  return <>
    <Breadcrumbs items={[
      { label: 'My Modules', href: teacherHref('modules'), onClick: (event) => { event.preventDefault(); go('modules'); } },
      { label: data.section.name, href: teacherHref('module', { module: data.section.id }), onClick: (event) => { event.preventDefault(); go('module', { module: data.section.id }); } },
      { label: data.title }
    ]} />
    <PageHead title={data.title} subtitle={`${data.lesson.title} · ${data.course || ''}`} action={<><span className={`pill ${data.status === 'Published' ? 'ok' : 'wn'}`}>{data.status}</span><button onClick={() => { setForm({ title: data.title, desc: data.desc || '', opens: data.opens, due: data.due, dueTime: data.dueTime, pts: data.pts, type: data.type, status: data.status }); setEditing(true); }}>Edit</button><button className={data.status === 'Draft' ? 'p' : ''} onClick={() => setConfirm('status')}>{data.status === 'Draft' ? 'Publish' : 'Move to draft'}</button><button className="d" onClick={() => setConfirm('delete')}>Delete</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    <section className="card facts-card"><dl className="facts"><div><dt>Opened</dt><dd>{data.opens}</dd></div><div><dt>Due</dt><dd>{data.due} · {data.dueTime}</dd></div><div><dt>Points</dt><dd>{data.pts}</dd></div><div><dt>Students submit</dt><dd>{data.type === 'file' ? 'A file upload' : 'Online text'}</dd></div></dl>{data.desc && <div className="pad">{data.desc}</div>}</section>
    <div className="grid">{[['Enrolled', stats.enrolled, 'students'], ['Submitted', stats.submitted, `of ${stats.enrolled}`], ['Graded', stats.graded, 'submissions'], ['Not submitted', stats.enrolled - stats.submitted, 'still missing']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    <section className="card tbl"><div className="ch"><h2>Submissions</h2></div><table><thead><tr><th>Student</th><th>Status</th><th>Submitted</th><th>File</th><th>Grade</th><th></th></tr></thead><tbody>
      {data.rows.map((row) => <tr key={row.student.id}><td><b>{row.student.name}</b><div className="note mono">{row.student.id}</div></td><td><span className={`pill ${row.state === 'Graded' ? 'ok' : row.state === 'Not submitted' ? 'er' : 'wn'}`}>{row.state}</span></td><td>{row.at ? new Date(row.at).toLocaleString() : '—'}</td><td className="mono">{row.hasFile ? <a className="lk" href={teacherApi.submissionFile(assignmentId, row.student.id)}>{row.file}</a> : (row.file || '—')}</td><td>{row.score == null ? '—' : `${row.score} / ${data.pts}`}</td><td>{row.state !== 'Not submitted' && <button className={row.state === 'Graded' ? '' : 'p'} onClick={() => { setGrading(row); setGrade({ score: row.score ?? '', feedback: row.feedback || '' }); }}> {row.state === 'Graded' ? 'Edit grade' : 'Grade'}</button>}</td></tr>)}
      {!data.rows.length && <tr><td colSpan="6" className="empty">No students are enrolled in this module.</td></tr>}
    </tbody></table></section>
    {grading && <Modal onClose={() => !saving && setGrading(null)}><form className="mb" role="dialog" aria-modal="true" aria-label={`Grade ${grading.student.name}`} onSubmit={submitGrade}><h2>Grade {grading.student.name}</h2><p className="note">Submitted {new Date(grading.at).toLocaleString()} · {grading.file || '(no file attached)'}</p><label htmlFor="grade-score">Score (out of {data.pts})</label><input id="grade-score" type="number" min="0" max={data.pts} step="any" required disabled={saving} value={grade.score} onChange={(event) => setGrade({ ...grade, score: event.target.value })} /><label htmlFor="grade-feedback">Feedback (optional)</label><textarea id="grade-feedback" rows="4" maxLength="2000" disabled={saving} value={grade.feedback} onChange={(event) => setGrade({ ...grade, feedback: event.target.value })} />{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={() => setGrading(null)}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Saving…' : 'Save grade'}</button></div></form></Modal>}
    {editing && <Modal onClose={() => !saving && setEditing(false)}><form className="mb" role="dialog" aria-modal="true" aria-label="Edit assignment" onSubmit={submitEdit}><h2>Edit assignment</h2><label htmlFor="edit-asg-title">Title</label><input id="edit-asg-title" maxLength="120" required disabled={saving} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /><label htmlFor="edit-asg-desc">Instructions</label><textarea id="edit-asg-desc" rows="4" maxLength="5000" disabled={saving} value={form.desc} onChange={(event) => setForm({ ...form, desc: event.target.value })} /><div className="f"><div><label>Opens</label><input type="date" disabled={saving} value={form.opens} onChange={(event) => setForm({ ...form, opens: event.target.value })} /></div><div><label>Due date</label><input type="date" disabled={saving} value={form.due} onChange={(event) => setForm({ ...form, due: event.target.value })} /></div><div><label>Due time</label><input type="time" disabled={saving} value={form.dueTime} onChange={(event) => setForm({ ...form, dueTime: event.target.value })} /></div><div><label>Points</label><input type="number" min="1" max="1000" disabled={saving} value={form.pts} onChange={(event) => setForm({ ...form, pts: event.target.value })} /></div></div><label>Submission type</label><select disabled={saving} value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="file">File upload</option><option value="text">Online text</option></select><label>Visibility</label><select disabled={saving} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="Published">Published</option><option value="Draft">Draft</option></select>{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={() => setEditing(false)}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div></form></Modal>}
    {confirm && <ConfirmDialog
      title={confirm === 'delete' ? 'Delete assignment?' : `${data.status === 'Draft' ? 'Publish' : 'Move to draft'} assignment?`}
      message={confirm === 'delete' ? 'Delete this assignment? Existing submissions prevent deletion. This cannot be undone.' : 'This changes whether students can see this assignment.'}
      error={error}
      confirmLabel={confirm === 'delete' ? 'Delete assignment' : 'Confirm'}
      tone={confirm === 'delete' ? 'danger' : 'primary'}
      busy={saving}
      onCancel={() => { if (!saving) setConfirm(''); }}
      onConfirm={confirmAction}
    />}
  </>;
}

function QuizDetail({ go }) {
  const quizId = portalRecordId('/teacher');
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(window.location.hash === '#results' ? 'results' : 'questions');
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState('');
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [form, setForm] = useState({});
  const [confirm, setConfirm] = useState('');
  const [review, setReview] = useState(null);
  const [scores, setScores] = useState({});
  const [saving, setSaving] = useState(false);
  async function refresh() {
    try { setData(await teacherApi.quiz(quizId)); setError(''); }
    catch (loadError) { setError(loadError.message || 'Could not load this quiz.'); }
  }
  useEffect(() => { refresh(); }, [quizId]);
  function openQuestion(question = null) {
    setEditingQuestion(question);
    setForm(question ? { ...question, options: [...(question.options || [])] } : { type: 'mcq', text: '', marks: '1', options: ['', ''], correct: [], model: '' });
    setDialog('question');
  }
  async function saveQuestion(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await teacherApi.saveQuestion(quizId, { ...form, marks: String(form.marks), id: editingQuestion?.id });
      setDialog('');
      setError('');
      await refresh();
    } catch (saveError) { setError(errorText(saveError, 'Could not save this question.')); }
    finally { setSaving(false); }
  }
  function updateOption(index, value) {
    setForm((current) => ({ ...current, options: current.options.map((option, i) => i === index ? value : option) }));
  }
  function toggleCorrect(index) {
    const current = Array.isArray(form.correct) ? form.correct : [];
    const next = form.type === 'multi' ? (current.includes(index) ? current.filter((value) => value !== index) : [...current, index]) : [index];
    setForm({ ...form, correct: next });
  }
  function setQuizStatus(status) {
    const action = status === 'Active' ? (data.stored === 'Closed' ? 'reopen' : 'publish') : status === 'Closed' ? 'close' : 'move to draft';
    setConfirm(`${action}:${status}`);
  }
  async function runConfirm() {
    if (saving) return;
    setSaving(true);
    try {
      if (confirm.startsWith('deleteQuestion:')) await teacherApi.deleteQuestion(quizId, confirm.split(':')[1]);
      else if (confirm === 'delete') { await teacherApi.deleteQuiz(quizId); go('module', { module: data.section.id }); return; }
      else if (confirm.includes(':')) await teacherApi.setQuizStatus(quizId, confirm.split(':')[1]);
      setConfirm('');
      await refresh();
    } catch (actionError) { setError(errorText(actionError, 'Could not complete the action.')); setConfirm(''); }
    finally { setSaving(false); }
  }
  async function openReview(studentId) {
    try {
      const attempt = await teacherApi.attempt(quizId, studentId);
      setScores(Object.fromEntries(attempt.questions.filter((question) => question.manual).map((question) => [question.id, question.score ?? ''])));
      setReview(attempt);
    } catch (reviewError) { setError(errorText(reviewError, 'Could not load this attempt.')); }
  }
  async function submitReview(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      for (const question of review.questions.filter((item) => item.manual && String(scores[item.id] ?? '').trim() !== '')) {
        await teacherApi.gradeAnswer(quizId, review.student.id, { question: question.id, score: String(scores[question.id]) });
      }
      setReview(null);
      await refresh();
    } catch (gradeError) { setError(errorText(gradeError, 'Could not save marks.')); }
    finally { setSaving(false); }
  }
  function settings() {
    setForm({ title: data.title, desc: data.desc || '', mins: data.mins, opens: data.opens, closes: data.closes });
    setDialog('settings');
  }
  async function saveSettings(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try { await teacherApi.updateQuiz(quizId, { ...form, mins: String(form.mins) }); setDialog(''); await refresh(); }
    catch (saveError) { setError(errorText(saveError, 'Could not save quiz settings.')); }
    finally { setSaving(false); }
  }
  if (error && !data) return <><PageHead title="Quiz unavailable" subtitle={error} /><Empty>{error}<button className="l" onClick={() => go('quizzes')}>Back to quizzes</button></Empty></>;
  if (!data) return <Skeleton lines={4} label="Loading quiz" />;
  const pending = data.rows.filter((row) => row.state === 'Pending review').length;
  function answerText(question) {
    if (question.answer == null || question.answer === '') return 'No answer';
    if (question.type === 'mcq') return question.options[question.answer] || '';
    if (question.type === 'multi') return (question.answer || []).map((index) => question.options[index]).join(', ');
    if (question.type === 'tf') return question.answer ? 'True' : 'False';
    return String(question.answer);
  }
  return <>
    <Breadcrumbs items={[
      { label: 'My Modules', href: teacherHref('modules'), onClick: (event) => { event.preventDefault(); go('modules'); } },
      { label: data.section.name, href: teacherHref('module', { module: data.section.id }), onClick: (event) => { event.preventDefault(); go('module', { module: data.section.id }); } },
      { label: 'Quiz' }
    ]} />
    <PageHead title={data.title} subtitle={`${data.course || ''} · ${data.mins} min · ${data.opens} – ${data.closes}`} action={<><span className="pill">{data.status}</span>{data.stored === 'Draft' ? <button className="p" onClick={() => setQuizStatus('Active')}>Publish</button> : data.stored === 'Active' ? <><button onClick={() => setQuizStatus('Closed')}>Close quiz</button>{!data.locked && <button onClick={() => setQuizStatus('Draft')}>Unpublish</button>}</> : <button className="p" onClick={() => setQuizStatus('Active')}>Reopen</button>}<button onClick={settings}>Settings</button><button className="d" onClick={() => setConfirm('delete')}>Delete</button></>} />
    {error && <div className="alert" role="alert">{error}</div>}
    {data.stored === 'Draft' && <div className="alert">Draft: students cannot see this quiz. Add questions, then publish.</div>}
    {data.locked && <div className="alert">Students have attempted this quiz, so questions and time limit are locked.</div>}
    <div className="grid">{[['Questions', data.questions.length, 'in this quiz'], ['Total marks', data.marks, 'sum of questions'], ['Attempts', data.attempts, data.inProgress ? `${data.inProgress} in progress` : `of ${data.rows.length} students`], ['To grade', pending, 'short answers waiting']].map(([label, value, note]) => <section className="card" key={label}><div className="k">{label}</div><div className="big">{value}</div><div className="note">{note}</div></section>)}</div>
    {data.desc && <p className="note">{data.desc}</p>}
    <div className="tabs"><button className={tab === 'questions' ? 'on' : ''} onClick={() => { setTab('questions'); window.history.replaceState({}, '', '#questions'); }}>Questions ({data.questions.length})</button><button className={tab === 'results' ? 'on' : ''} onClick={() => { setTab('results'); window.history.replaceState({}, '', '#results'); }}>Results ({data.rows.filter((row) => row.state !== 'Not attempted').length})</button></div>
    {tab === 'questions' ? <section className="card panel"><div className="ch"><h2>Questions</h2>{!data.locked && <button className="p" onClick={() => openQuestion()}>Add question</button>}</div>{data.questions.map((question, index) => <article className="q" key={question.id}><div className="qh"><b>{index + 1}.</b><span className="pill">{({ mcq: 'Single choice', multi: 'Multiple answers', tf: 'True / False', short: 'Short answer' })[question.type]}</span><span className="pill">{question.marks} mark{question.marks === 1 ? '' : 's'}</span>{!data.locked && <span className="btns ml-auto"><button onClick={() => openQuestion(question)}>Edit</button><button className="d" onClick={() => setConfirm(`deleteQuestion:${question.id}`)}>Delete</button></span>}</div><p>{question.text}</p>{question.type === 'mcq' || question.type === 'multi' ? question.options.map((option, optionIndex) => <div className={`opt ${question.correct.includes(optionIndex) ? 'ok' : ''}`} key={optionIndex}>{question.correct.includes(optionIndex) ? '✓ ' : '○ '}{option}</div>) : question.type === 'tf' ? <div className="note">Correct answer: {question.correct ? 'True' : 'False'}</div> : <div className="note">{question.model ? `Model answer: ${question.model}` : 'Graded by teacher after submission.'}</div>}</article>)}{!data.questions.length && <div className="pad note">No questions yet. Add multiple choice, true/false, or short-answer questions.</div>}</section> : <section className="card tbl"><div className="ch"><h2>Results</h2></div><table><thead><tr><th>Student</th><th>Status</th><th>Score</th><th>Submitted</th><th></th></tr></thead><tbody>{data.rows.map((row) => <tr key={row.student.id}><td><b>{row.student.name}</b><div className="note mono">{row.student.id}</div></td><td><span className={`pill ${row.state === 'Graded' ? 'ok' : row.state === 'Pending review' || row.state === 'In progress' ? 'wn' : 'er'}`}>{row.state}</span></td><td>{row.score == null ? '—' : `${row.score} / ${data.marks}`}</td><td>{row.at ? new Date(row.at).toLocaleString() : '—'}</td><td>{(row.state === 'Pending review' || row.state === 'Graded') && <button className={row.state === 'Pending review' ? 'p' : ''} onClick={() => openReview(row.student.id)}>{row.state === 'Pending review' ? 'Grade' : 'View'}</button>}</td></tr>)}</tbody></table></section>}
    {dialog === 'question' && <Modal onClose={() => setDialog('')}><form className="mb" role="dialog" aria-modal="true" aria-label="Quiz question" onSubmit={saveQuestion}><h2>{editingQuestion ? 'Edit question' : 'Add question'}</h2><label>Question type</label><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value, correct: event.target.value === 'tf' ? null : [] })}><option value="mcq">Multiple choice (one answer)</option><option value="multi">Multiple choice (several answers)</option><option value="tf">True / False</option><option value="short">Short answer</option></select><label htmlFor="question-text">Question</label><textarea id="question-text" rows="3" maxLength="1000" required value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} /><label htmlFor="question-marks">Marks</label><input id="question-marks" type="number" min="1" max="100" required value={form.marks} onChange={(event) => setForm({ ...form, marks: event.target.value })} />
      {(form.type === 'mcq' || form.type === 'multi') && <fieldset className="meeting-audience"><legend>Options (select correct answer)</legend>{Array.from({ length: Math.max(2, form.options.length) }, (_, index) => <label className="optrow" key={index}><input type={form.type === 'multi' ? 'checkbox' : 'radio'} checked={(form.correct || []).includes(index)} onChange={() => toggleCorrect(index)} /><input aria-label={`Option ${index + 1}`} maxLength="200" value={form.options[index] || ''} onChange={(event) => updateOption(index, event.target.value)} /></label>)}</fieldset>}
      {form.type === 'tf' && <><label>Correct answer</label><select value={form.correct == null ? '' : String(form.correct)} onChange={(event) => setForm({ ...form, correct: event.target.value === 'true' })}><option value="">Choose answer</option><option value="true">True</option><option value="false">False</option></select></>}
      {form.type === 'short' && <><label htmlFor="question-model">Model answer (only you see this)</label><textarea id="question-model" rows="3" maxLength="1000" value={form.model || ''} onChange={(event) => setForm({ ...form, model: event.target.value })} /></>}
      {error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={() => setDialog('')}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Saving…' : 'Save question'}</button></div></form></Modal>}
    {dialog === 'settings' && <Modal onClose={() => setDialog('')}><form className="mb" role="dialog" aria-modal="true" aria-label="Quiz settings" onSubmit={saveSettings}><h2>Quiz settings</h2><label>Title</label><input maxLength="120" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /><label>Instructions</label><textarea rows="3" maxLength="2000" value={form.desc} onChange={(event) => setForm({ ...form, desc: event.target.value })} /><div className="f"><div><label>Opens</label><input type="date" required value={form.opens} onChange={(event) => setForm({ ...form, opens: event.target.value })} /></div><div><label>Closes</label><input type="date" required value={form.closes} onChange={(event) => setForm({ ...form, closes: event.target.value })} /><label>Time limit (minutes)</label><input type="number" min="1" max="300" required value={form.mins} onChange={(event) => setForm({ ...form, mins: event.target.value })} /></div></div>{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={() => setDialog('')}>Cancel</button><button className="p" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button></div></form></Modal>}
    {review && <Modal onClose={() => setReview(null)}><form className="mb" role="dialog" aria-modal="true" aria-label={`Answers from ${review.student.name}`} onSubmit={submitReview}><h2>Answers: {review.student.name}</h2><p className="note">Submitted {new Date(review.at).toLocaleString()} · Total {review.total} / {review.max}</p>{review.questions.map((question, index) => <article className="q" key={question.id}><b>{index + 1}. {question.text}</b><div className="ans">{answerText(question)}</div>{question.manual ? <><label>Marks (0–{question.marks})</label><input type="number" min="0" max={question.marks} step="any" value={scores[question.id] ?? ''} onChange={(event) => setScores({ ...scores, [question.id]: event.target.value })} />{question.model && <p className="note">Model answer: {question.model}</p>}</> : <p className="note">{question.score > 0 ? 'Correct' : 'Incorrect'} · {question.score ?? 0} / {question.marks} (auto-graded)</p>}</article>)}{error && <p className="err" role="alert">{error}</p>}<div className="btns justify-end mt-4"><button type="button" disabled={saving} onClick={() => setReview(null)}>Close</button>{review.questions.some((question) => question.manual) && <button className="p" disabled={saving}>{saving ? 'Saving…' : 'Save marks'}</button>}</div></form></Modal>}
    {confirm && <ConfirmDialog
      title={confirm === 'delete' || confirm.startsWith('deleteQuestion:') ? 'Delete?' : 'Change quiz status?'}
      message={confirm === 'delete' ? 'Delete this quiz and its questions? Quizzes with attempts cannot be deleted.' : confirm.startsWith('deleteQuestion:') ? 'Delete this question? This cannot be undone.' : 'This changes whether students can access the quiz.'}
      error={error}
      confirmLabel="Confirm"
      tone={confirm === 'delete' || confirm.startsWith('deleteQuestion:') ? 'danger' : 'primary'}
      busy={saving}
      onCancel={() => { if (!saving) setConfirm(''); }}
      onConfirm={runConfirm}
    />}
  </>;
}

export { Assignments, Quizzes, AssignmentDetail, QuizDetail };
