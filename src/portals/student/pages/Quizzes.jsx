import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { Breadcrumbs, ConfirmDialog, Empty, ErrorBox, PageHead, ProgressBar, SearchInput, Skeleton, Tabs } from '../../../components/index.jsx';
import { errorText, fmtDate, percent, quizStatus, store } from '../helpers.js';
import { clock, useCountdown, useDraft, useUnsavedWarning } from '../hooks.js';
import { useNotify } from '../notify.jsx';
import { Pill, Ring, SectionCard } from '../ui.jsx';

const TABS = ['all', 'todo', 'done', 'review', 'closed'];
const TAB_LABEL = { all: 'All', todo: 'To do', done: 'Completed', review: 'Pending review', closed: 'Missed or closed' };
const inTab = (item, tab) => tab === 'all'
  || (tab === 'todo' && item.state === 'Not attempted' && item.status === 'Active')
  || (tab === 'done' && item.state !== 'Not attempted' && item.state !== 'Pending review')
  || (tab === 'review' && item.state === 'Pending review')
  || (tab === 'closed' && item.state === 'Not attempted' && item.status !== 'Active');

export function Quizzes({ go }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('closes');

  useEffect(() => {
    try { setItems(LMS.studentQuizzes()); }
    catch (loadError) { setError(errorText(loadError, 'Could not load quizzes.')); }
  }, []);

  const counts = useMemo(() => Object.fromEntries(TABS.map((key) => [key, (items || []).filter((item) => inTab(item, key)).length])), [items]);
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = (items || []).filter((item) => inTab(item, tab) && (!query || `${item.title} ${item.sectionName}`.toLowerCase().includes(query)));
    const sorters = {
      closes: (a, b) => a.closes.localeCompare(b.closes),
      title: (a, b) => a.title.localeCompare(b.title),
      module: (a, b) => a.sectionName.localeCompare(b.sectionName) || a.title.localeCompare(b.title),
      marks: (a, b) => b.marks - a.marks
    };
    return [...list].sort(sorters[sort]);
  }, [items, tab, search, sort]);

  if (!items) return error ? <><PageHead title="Quizzes unavailable" subtitle={error} /><ErrorBox title="" message={error} /></> : <Skeleton lines={5} label="Loading quizzes" />;

  return <>
    <PageHead title="Quizzes" subtitle="Take available quizzes and review your results." />
    <Tabs label="Quiz filters" value={tab} onChange={setTab} items={TABS.map((key) => ({ id: key, label: `${TAB_LABEL[key]} (${counts[key]})` }))} />
    <div className="student-toolbar">
      <SearchInput label="Search quizzes" placeholder="Search title or module" value={search} onChange={setSearch} />
      <label className="student-sort">Sort by
        <select value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="closes">Closing date</option><option value="title">Title</option><option value="module">Module</option><option value="marks">Points</option>
        </select>
      </label>
    </div>
    {visible.length ? <section className="card tbl"><table><thead><tr><th>Quiz</th><th>Module</th><th>Availability</th><th>Duration</th><th>Status</th><th>Score</th><th><span className="sr-only">Open</span></th></tr></thead><tbody>
      {visible.map((item) => {
        const status = quizStatus(item);
        const canTake = item.state === 'Not attempted' && item.status === 'Active';
        return <tr key={item.id} className="row" onClick={() => go('quiz', { id: item.id })}>
          <td><b>{item.title}</b><div className="note">{item.questions} questions · {item.marks} points</div></td>
          <td>{item.sectionName}</td>
          <td><Pill tone={item.status === 'Active' ? 'ok' : item.status === 'Scheduled' ? 'wn' : ''}>{item.status}</Pill><div className="note">Closes {fmtDate(item.closes)}</div></td>
          <td>{item.mins} min</td>
          <td><Pill tone={status.tone}>{status.label}</Pill></td>
          <td>{item.score != null && item.state !== 'Pending review' ? <b>{item.score} / {item.marks}</b> : <span className="note">—</span>}</td>
          <td><button type="button" className={canTake ? 'p' : ''} onClick={(event) => { event.stopPropagation(); go('quiz', { id: item.id }); }}>{canTake ? 'Take quiz' : 'View'}</button></td>
        </tr>;
      })}
    </tbody></table></section> : <Empty icon="quiz" title={items.length ? 'No quizzes match' : 'No quizzes yet'} description={items.length ? 'Change the filter or search to see more.' : 'Published quizzes from your teachers will appear here.'} />}
  </>;
}

const isAnswered = (question, answer) => question.type === 'mcq' ? Number.isInteger(answer)
  : question.type === 'multi' ? Array.isArray(answer) && answer.length > 0
    : question.type === 'tf' ? typeof answer === 'boolean'
      : String(answer ?? '').trim().length > 0;

function showAnswer(question, answer) {
  if (answer == null || answer === '') return 'No answer';
  if (question.type === 'mcq') return question.options[answer] ?? 'No answer';
  if (question.type === 'multi') return (Array.isArray(answer) ? answer : []).map((index) => question.options[index]).filter(Boolean).join(', ') || 'No answer';
  if (question.type === 'tf') return answer ? 'True' : 'False';
  return String(answer);
}

function QuizResult({ data, go }) {
  const { attempt } = data;
  const pending = attempt.state === 'Pending review';
  const pct = percent(attempt.score, attempt.max);
  const gradedCount = data.questions.filter((question) => question.id in attempt.scores).length;
  return <>
    <div className="student-result-hero card">
      <Ring value={pending ? percent(attempt.score, attempt.max) : pct} label={pending ? 'so far' : 'score'} tone={pct >= 60 || pending ? 'ac' : 'er'} />
      <div>
        <h2>{pending ? 'Submitted · waiting for your teacher' : pct >= 60 ? 'Well done' : 'Keep practising'}</h2>
        <p className="student-score"><b>{attempt.score}</b> / {attempt.max} points</p>
        <p className="note">Submitted {new Date(attempt.at).toLocaleString()}. {pending ? `${data.questions.length - gradedCount} written answer${data.questions.length - gradedCount === 1 ? '' : 's'} still need grading, so this score may rise.` : 'Correct answers are not shown.'}</p>
        <div className="btns"><button onClick={() => go('quizzes')}>Back to quizzes</button><button onClick={() => go('grades')}>View all grades</button></div>
      </div>
    </div>
    <SectionCard title="Question review" className="student-mt">
      {data.questions.map((question, index) => {
        const graded = question.id in attempt.scores;
        const earned = attempt.scores[question.id] ?? 0;
        const full = graded && earned >= question.marks;
        return <article className={`student-review ${!graded ? 'is-pending' : full ? 'is-correct' : earned > 0 ? 'is-partial' : 'is-wrong'}`} key={question.id}>
          <Icon name={!graded ? 'hourglass_top' : full ? 'check_circle' : earned > 0 ? 'timelapse' : 'cancel'} className="i" aria-hidden="true" />
          <div className="grow">
            <b>{index + 1}. {question.text}</b>
            <p className="student-preserve"><span className="note">Your answer: </span>{showAnswer(question, attempt.answers[question.id])}</p>
            <span className="note">{graded ? `${earned} / ${question.marks} points` : 'Waiting for your teacher to grade this answer.'}</span>
          </div>
        </article>;
      })}
    </SectionCard>
  </>;
}

export function QuizDetail({ quizId, go }) {
  const notify = useNotify();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [answers, setAnswers, savedAt, clearAnswers] = useDraft(`quiz.${quizId}.answers`, {});
  const [startedAt, setStartedAt] = useState(() => store.get(`quiz.${quizId}.start`, null));
  const [index, setIndex] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try { setData(LMS.studentQuiz(quizId)); setError(''); }
    catch (loadError) { setError(errorText(loadError, 'Could not load this quiz.')); }
  }, [quizId]);

  const endAt = startedAt && data?.mins ? startedAt + data.mins * 60000 : null;
  const left = useCountdown(endAt);
  const available = !!data && !data.attempt && data.status === 'Active';
  const running = available && !!startedAt;
  const answeredCount = data ? data.questions.filter((question) => isAnswered(question, answers[question.id])).length : 0;
  useUnsavedWarning(running && answeredCount > 0);

  if (error && !data) return <><PageHead title="Quiz unavailable" subtitle={error} action={<button onClick={() => go('quizzes')}>Back to quizzes</button>} /><ErrorBox title="" message={error} /></>;
  if (!data) return <Skeleton lines={5} label="Loading quiz" />;

  const crumbs = <Breadcrumbs items={[{ label: 'Quizzes', href: '?page=quizzes', onClick: (event) => { event.preventDefault(); go('quizzes'); } }, { label: data.title }]} />;
  const head = <PageHead breadcrumbs={crumbs} title={data.title} subtitle={`${data.sectionName} · ${data.mins} minutes · ${data.marks} points`} action={<button onClick={() => go('quizzes')}>Back to quizzes</button>} />;

  if (data.attempt) return <>{head}<QuizResult data={data} go={go} /></>;
  if (!available) return <>{head}<Empty icon="lock_clock" title={`This quiz is ${data.status.toLowerCase()}`} description={data.status === 'Scheduled' ? `It opens on ${fmtDate(data.opens)}.` : 'It is not available to take right now.'} /></>;

  function start() {
    const now = Date.now();
    store.set(`quiz.${quizId}.start`, now);
    setStartedAt(now);
  }

  if (!running) return <>{head}
    {data.desc && <p className="sub student-mb">{data.desc}</p>}
    <section className="card student-intro">
      <Icon name="quiz" className="student-module-icon i" aria-hidden="true" />
      <h2>Before you start</h2>
      <ul className="student-rules">
        <li><b>{data.questions.length}</b> questions worth <b>{data.marks}</b> points</li>
        <li>You have <b>{data.mins} minutes</b>. The timer starts when you press Start and keeps running if you reload.</li>
        <li>You get <b>one attempt</b>. All questions must be answered before you can submit.</li>
        <li>Your answers are saved on this device as you go.</li>
      </ul>
      <button className="p" onClick={start}><Icon name="play_arrow" className="i" aria-hidden="true" />Start quiz</button>
    </section>
  </>;

  const question = data.questions[index];
  const unanswered = data.questions.map((item, position) => isAnswered(item, answers[item.id]) ? null : position + 1).filter(Boolean);
  const setAnswer = (id, value) => setAnswers((current) => ({ ...current, [id]: value }));

  function askSubmit() {
    setError('');
    setConfirm(unanswered.length ? 'missing' : 'ready');
  }

  function submit() {
    setSaving(true);
    try {
      const saved = LMS.studentSubmitQuiz({ quiz: quizId, answers });
      clearAnswers(); store.remove(`quiz.${quizId}.start`);
      setData(saved); setConfirm(null); setStartedAt(null);
      notify('Quiz submitted.');
    } catch (submitError) {
      setConfirm(null);
      setError(errorText(submitError, 'Could not submit this quiz.'));
    } finally { setSaving(false); }
  }

  return <>
    {head}
    {confirm === 'ready' && <ConfirmDialog tone="primary" title="Submit your quiz?" message={`You answered all ${data.questions.length} questions. You cannot change your answers after submitting.`} confirmLabel={saving ? 'Submitting…' : 'Submit quiz'} onCancel={() => setConfirm(null)} onConfirm={submit} />}
    {confirm === 'missing' && <ConfirmDialog tone="primary" title="Some questions are unanswered" message={`Question${unanswered.length === 1 ? '' : 's'} ${unanswered.join(', ')} ${unanswered.length === 1 ? 'has' : 'have'} no answer yet. Every question needs an answer before you can submit.`} confirmLabel={`Go to question ${unanswered[0]}`} cancelLabel="Stay here" onCancel={() => setConfirm(null)} onConfirm={() => { setIndex(unanswered[0] - 1); setConfirm(null); }} />}

    <div className="student-quiz-bar card" role="status">
      <div className="grow"><ProgressBar value={answeredCount} max={data.questions.length} label={`${answeredCount}/${data.questions.length} answered`} /></div>
      {left != null && <span className={`student-timer${left <= 60 ? ' is-low' : ''}`}><Icon name="timer" className="i" aria-hidden="true" />{left === 0 ? 'Time is up' : clock(left)}</span>}
    </div>
    {left === 0 && <div className="alert student-auth-error" role="alert"><Icon name="alarm" className="i" aria-hidden="true" />The suggested time has run out. Finish and submit when you are ready.</div>}

    <div className="student-quiz-layout">
      <nav className="card student-navigator" aria-label="Question navigator">
        <span className="k">Questions</span>
        <div className="student-nav-grid">
          {data.questions.map((item, position) => <button key={item.id} type="button" aria-label={`Question ${position + 1}${isAnswered(item, answers[item.id]) ? ', answered' : ', not answered'}`} aria-current={position === index ? 'step' : undefined}
            className={`${isAnswered(item, answers[item.id]) ? 'is-done ' : ''}${position === index ? 'is-current' : ''}`} onClick={() => setIndex(position)}>{position + 1}</button>)}
        </div>
        <p className="note">{savedAt ? `Saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Answers save automatically'}</p>
      </nav>

      <section className="card student-question-card">
        <fieldset className="student-question">
          <legend><span className="note">Question {index + 1} of {data.questions.length} · {question.marks} point{question.marks === 1 ? '' : 's'}</span>{question.text}</legend>
          {(question.type === 'mcq' || question.type === 'multi') && question.options.map((option, optionIndex) => {
            const checked = question.type === 'mcq' ? answers[question.id] === optionIndex : Array.isArray(answers[question.id]) && answers[question.id].includes(optionIndex);
            return <label className={`student-option${checked ? ' is-checked' : ''}`} key={optionIndex}>
              <input type={question.type === 'mcq' ? 'radio' : 'checkbox'} name={question.id} checked={checked} onChange={(event) => {
                if (question.type === 'mcq') setAnswer(question.id, optionIndex);
                else {
                  const selected = new Set(answers[question.id] || []);
                  if (event.target.checked) selected.add(optionIndex); else selected.delete(optionIndex);
                  setAnswer(question.id, [...selected].sort());
                }
              }} />{option}
            </label>;
          })}
          {question.type === 'multi' && <p className="note">Select all that apply.</p>}
          {question.type === 'tf' && <div className="student-options">{[[true, 'True'], [false, 'False']].map(([value, label]) => <label key={label} className={`student-option${answers[question.id] === value ? ' is-checked' : ''}`}><input type="radio" name={question.id} checked={answers[question.id] === value} onChange={() => setAnswer(question.id, value)} />{label}</label>)}</div>}
          {question.type === 'short' && <><textarea aria-label={`Answer to question ${index + 1}`} rows="6" maxLength="4000" value={answers[question.id] || ''} onChange={(event) => setAnswer(question.id, event.target.value)} /><div className="student-counter"><span /><span className="note">{(answers[question.id] || '').length} / 4000</span></div></>}
        </fieldset>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="student-quiz-actions">
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}><Icon name="arrow_back" className="i" aria-hidden="true" />Previous</button>
          {index < data.questions.length - 1
            ? <button type="button" className="p" onClick={() => setIndex(index + 1)}>Next<Icon name="arrow_forward" className="i" aria-hidden="true" /></button>
            : <button type="button" className="p" onClick={askSubmit}>Review and submit</button>}
          {index < data.questions.length - 1 && <button type="button" className="l student-submit-early" onClick={askSubmit}>Submit quiz</button>}
        </div>
      </section>
    </div>
  </>;
}
