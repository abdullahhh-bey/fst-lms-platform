import { Icon } from '../../../components/Icon.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import LMS from '../../../lib/lms.js';
import { Breadcrumbs, ConfirmDialog, Empty, ErrorBox, PageHead, ProgressBar, SearchInput, Skeleton, Tabs } from '../../../components/index.jsx';
import { errorText, fmtDate, percent, quizStatus, store } from '../helpers.js';
import { clock, useServerCountdown, useUnsavedWarning } from '../hooks.js';
import { Scratchpad } from './Scratchpad.jsx';
import { useNotify } from '../notify.jsx';
import { Pill, Ring, SectionCard } from '../ui.jsx';

const TABS = ['all', 'todo', 'done', 'review', 'closed'];
const TAB_LABEL = { all: 'All', todo: 'To do', done: 'Completed', review: 'Pending review', closed: 'Missed or closed' };
const inTab = (item, tab) => tab === 'all'
  || (tab === 'todo' && ((item.state === 'Not attempted' && item.status === 'Active') || item.state === 'In progress'))
  || (tab === 'done' && item.state !== 'Not attempted' && item.state !== 'Pending review' && item.state !== 'In progress')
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
        const action = item.state === 'In progress' ? 'Resume' : item.state === 'Not attempted' && item.status === 'Active' ? 'Start quiz' : 'View';
        return <tr key={item.id} className="row" onClick={() => go('quiz', { id: item.id })}>
          <td><b>{item.title}</b><div className="note">{item.questions} questions · {item.marks} points</div></td>
          <td>{item.sectionName}</td>
          <td><Pill tone={item.status === 'Active' ? 'ok' : item.status === 'Scheduled' ? 'wn' : ''}>{item.status}</Pill><div className="note">Closes {fmtDate(item.closes)}</div></td>
          <td>{item.mins} min</td>
          <td><Pill tone={status.tone}>{status.label}</Pill></td>
          <td>{item.score != null && item.state !== 'Pending review' ? <b>{item.score} / {item.marks}</b> : <span className="note">—</span>}</td>
          <td><button type="button" className={action === 'View' ? '' : 'p'} onClick={(event) => { event.stopPropagation(); go('quiz', { id: item.id }); }}>{action}</button></td>
        </tr>;
      })}
    </tbody></table></section> : <Empty icon="quiz" title={items.length ? 'No quizzes match' : 'No quizzes yet'} description={items.length ? 'Change the filter or search to see more.' : 'Published quizzes from your teachers will appear here.'} />}
  </>;
}

const isAnswered = (question, answer) => question.type === 'mcq' ? Number.isInteger(answer)
  : question.type === 'multi' ? Array.isArray(answer) && answer.length > 0
    : question.type === 'tf' ? typeof answer === 'boolean'
      : String(answer ?? '').trim().length > 0;

const answerStatusText = {
  idle: 'Answers save automatically',
  pending: 'Unsaved answer',
  saving: 'Saving answer…',
  saved: 'Answer saved',
  error: 'Answer not saved'
};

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
        <p className="note">Submitted {attempt.at ? new Date(attempt.at).toLocaleString() : 'just now'}. {data.questions.filter((question) => isAnswered(question, attempt.answers[question.id])).length} of {data.questions.length} questions answered. {pending ? `${data.questions.length - gradedCount} written answer${data.questions.length - gradedCount === 1 ? '' : 's'} still need grading, so this score may rise.` : 'Correct answers are not shown.'} Private notes are not part of this score.</p>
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

function questionLabel(question, position, answers, current) {
  const parts = [`Question ${position + 1}`, isAnswered(question, answers[question.id]) ? 'answered' : 'not answered'];
  if (current) parts.push('current');
  return parts.join(', ');
}

export function QuizDetail({ quizId, go }) {
  const notify = useNotify();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState({});
  const [scratch, setScratch] = useState({});
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState('question');
  const [navOpen, setNavOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [answerStatus, setAnswerStatus] = useState('idle');
  const [scratchStatus, setScratchStatus] = useState('idle');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const answersRef = useRef({});
  const scratchRef = useRef({});
  const answerRev = useRef({});
  const answerAck = useRef({});
  const answerTimers = useRef({});
  const scratchRev = useRef({});
  const scratchAck = useRef({});
  const scratchTimers = useRef({});
  const submittingRef = useRef(false);
  const wantFullscreen = useRef(false);
  const examRef = useRef(null);
  const running = data?.attempt?.status === 'in_progress';
  const [left, announce] = useServerCountdown(running ? data.attempt.deadline : null, data?.serverNow);
  const locked = running && left === 0;
  useUnsavedWarning(answerStatus === 'pending' || answerStatus === 'error' || scratchStatus === 'pending' || scratchStatus === 'error');

  function applyPaper(saved, replaceDrafts) {
    setData(saved);
    if (replaceDrafts || saved.attempt?.status === 'submitted') {
      const nextAnswers = saved.attempt?.answers || {};
      const nextScratch = saved.attempt?.scratch || {};
      answersRef.current = nextAnswers;
      scratchRef.current = nextScratch;
      setAnswers(nextAnswers);
      setScratch(nextScratch);
    }
    return saved;
  }

  function reloadSubmitted() {
    try { return applyPaper(LMS.studentQuiz(quizId), true); }
    catch (reloadError) { setError(errorText(reloadError, 'Could not refresh this quiz.')); return null; }
  }

  useEffect(() => {
    setIndex(0);
    setMode('question');
    setConfirming(false);
    setAnswerStatus('idle');
    setScratchStatus('idle');
    answerRev.current = {};
    answerAck.current = {};
    scratchRev.current = {};
    scratchAck.current = {};
    try {
      store.remove(`quiz.${quizId}.answers`);
      store.remove(`quiz.${quizId}.start`);
      applyPaper(LMS.studentQuiz(quizId), true);
      setError('');
    } catch (loadError) {
      setData(null);
      setError(errorText(loadError, 'Could not load this quiz.'));
    }
  }, [quizId]);

  useEffect(() => {
    if (!running || left !== 0) return undefined;
    let cancelled = false;
    let tries = 0;
    const finish = () => {
      if (cancelled || tries > 4) return;
      tries += 1;
      try {
        const saved = LMS.studentExpireQuiz(quizId);
        if (cancelled) return;
        if (saved.attempt?.status === 'submitted') applyPaper(saved, true);
        else window.setTimeout(finish, 500);
      } catch (expireError) {
        if (!cancelled) setError(errorText(expireError, 'Time is up, but the quiz could not be submitted. Use Review and submit to retry.'));
      }
    };
    const timer = window.setTimeout(finish, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [running, left, quizId]);

  function persistAnswer(questionId, value, revision) {
    if (answerAck.current[questionId] === revision) return true;
    setAnswerStatus('saving');
    try {
      const saved = LMS.studentSaveAnswer({ quiz: quizId, question: questionId, answer: value, revision });
      answerAck.current[questionId] = revision;
      if ((answerRev.current[questionId] || 0) === revision) setAnswerStatus('saved');
      if (saved.attempt?.status === 'submitted') applyPaper(saved, true);
      else setData((current) => current ? { ...current, serverNow: saved.serverNow, attempt: { ...current.attempt, deadline: saved.attempt?.deadline, status: saved.attempt?.status } } : saved);
      return true;
    } catch (saveError) {
      if (saveError?.status === 409) { reloadSubmitted(); return false; }
      setAnswerStatus('error');
      setError(errorText(saveError, 'Could not save this answer.'));
      return false;
    }
  }

  function queueAnswer(question, value, immediate) {
    const nextAnswers = { ...answersRef.current, [question.id]: value };
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);
    const revision = (answerRev.current[question.id] || 0) + 1;
    answerRev.current[question.id] = revision;
    const run = () => persistAnswer(question.id, value, revision);
    window.clearTimeout(answerTimers.current[question.id]);
    if (question.type === 'short' && !immediate) {
      setAnswerStatus('pending');
      answerTimers.current[question.id] = window.setTimeout(run, 500);
    } else run();
  }

  function persistScratch(questionId, page, revision) {
    if (!revision || scratchAck.current[questionId] === revision) return true;
    setScratchStatus('saving');
    try {
      const saved = LMS.studentSaveScratch({ quiz: quizId, question: questionId, notes: page?.notes || '', strokes: page?.strokes || [], revision });
      scratchAck.current[questionId] = revision;
      if ((scratchRev.current[questionId] || 0) === revision) setScratchStatus('saved');
      if (saved.attempt?.status === 'submitted') applyPaper(saved, true);
      else setData((current) => current ? { ...current, serverNow: saved.serverNow } : saved);
      return true;
    } catch (saveError) {
      if (saveError?.status === 409) { reloadSubmitted(); return false; }
      setScratchStatus('error');
      setError(errorText(saveError, 'Could not save your notes.'));
      return false;
    }
  }

  function scheduleScratch(questionId, page) {
    const next = { ...scratchRef.current, [questionId]: page };
    scratchRef.current = next;
    setScratch(next);
    const revision = (scratchRev.current[questionId] || 0) + 1;
    scratchRev.current[questionId] = revision;
    setScratchStatus('pending');
    window.clearTimeout(scratchTimers.current[questionId]);
    scratchTimers.current[questionId] = window.setTimeout(() => persistScratch(questionId, page, revision), 700);
  }

  function flushScratch(questionId) {
    window.clearTimeout(scratchTimers.current[questionId]);
    const revision = scratchRev.current[questionId];
    return persistScratch(questionId, scratchRef.current[questionId], revision);
  }

  function flushAnswer(question) {
    window.clearTimeout(answerTimers.current[question.id]);
    const revision = answerRev.current[question.id];
    if (!revision || answerAck.current[question.id] === revision) return true;
    return persistAnswer(question.id, answersRef.current[question.id], revision);
  }

  function showQuestion(next) {
    const current = data?.questions?.[index];
    if (current) flushScratch(current.id);
    setIndex(next);
    setMode('question');
    setNavOpen(false);
  }

  async function enterFullscreen() {
    const target = examRef.current || document.documentElement;
    try {
      if (!document.fullscreenElement) await target.requestFullscreen?.();
    } catch { /* browser may block without a gesture */ }
  }

  function startExam() {
    setStarting(true);
    setError('');
    try {
      applyPaper(LMS.studentStartQuiz(quizId), true);
      wantFullscreen.current = true;
    } catch (startError) { setError(errorText(startError, 'Could not start this quiz.')); }
    finally { setStarting(false); }
  }

  function requestSubmit() {
    const questions = data?.questions || [];
    const missing = questions.filter((question) => !isAnswered(question, answersRef.current[question.id]));
    if (missing.length) {
      setError(`Answer every question before submitting. ${missing.length} question${missing.length === 1 ? '' : 's'} still unanswered.`);
      setMode('review');
      setConfirming(false);
      return;
    }
    setError('');
    setConfirming(true);
  }

  function submitExam() {
    if (submittingRef.current) return;
    const questions = data?.questions || [];
    const missing = questions.filter((question) => !isAnswered(question, answersRef.current[question.id]));
    if (missing.length) {
      setConfirming(false);
      setError(`Answer every question before submitting. ${missing.length} still unanswered.`);
      setMode('review');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    const answersOk = questions.every((question) => flushAnswer(question));
    const notesOk = answersOk && questions.every((question) => flushScratch(question.id));
    if (!answersOk || !notesOk) {
      submittingRef.current = false;
      setSubmitting(false);
      setConfirming(false);
      return;
    }
    try {
      const saved = LMS.studentSubmitQuiz({ quiz: quizId, answers: answersRef.current });
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      applyPaper(saved, true);
      setConfirming(false);
      setMode('question');
      notify('Quiz submitted.');
    } catch (submitError) {
      const saved = submitError?.status === 409 ? reloadSubmitted() : null;
      setConfirming(false);
      if (saved?.attempt?.status === 'submitted') notify('Quiz submitted.');
      else setError(errorText(submitError, 'Could not submit this quiz.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    onChange();
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!running || !wantFullscreen.current) return undefined;
    wantFullscreen.current = false;
    enterFullscreen();
    return undefined;
  }, [running]);

  useEffect(() => {
    if (running) return undefined;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    return undefined;
  }, [running]);

  if (error && !data) return <><PageHead title="Quiz unavailable" subtitle={error} action={<button onClick={() => go('quizzes')}>Back to quizzes</button>} /><ErrorBox title="" message={error} /></>;
  if (!data) return <Skeleton lines={5} label="Loading quiz" />;

  const crumbs = <Breadcrumbs items={[{ label: 'Quizzes', href: '/student/quizzes', onClick: (event) => { event.preventDefault(); go('quizzes'); } }, { label: data.title }]} />;
  const head = <PageHead breadcrumbs={crumbs} title={data.title} subtitle={`${data.sectionName} · ${data.mins} minutes · ${data.marks} points · 1 attempt`} action={<button onClick={() => go('quizzes')}>Back to quizzes</button>} />;
  if (data.attempt?.status === 'submitted') return <>{head}<QuizResult data={data} go={go} /></>;
  if (!running) return <>{head}
    {error && <p className="err" role="alert">{error}</p>}
    {data.status !== 'Active' ? <Empty icon="lock_clock" title={`This quiz is ${data.status.toLowerCase()}`} description={data.status === 'Scheduled' ? `It opens on ${fmtDate(data.opens)}.` : data.status === 'Closed' ? 'The availability window has ended.' : 'It is not available to take right now.'} /> : <section className="card student-intro">
      <Icon name="quiz" className="student-module-icon i" aria-hidden="true" />
      <h2>Before you start</h2>
      {data.desc && <p className="sub">{data.desc}</p>}
      <ul className="student-rules">
        <li>Open {fmtDate(data.opens)} through {fmtDate(data.closes)}</li>
        <li><b>{data.questions.length}</b> questions worth <b>{data.marks}</b> points</li>
        <li><b>{data.mins} minutes</b>, or until the quiz closes, whichever comes first. The timer continues if you leave and come back.</li>
        <li><b>1 attempt.</b> You must answer every question before you can submit.</li>
        <li>The quiz opens in full screen. Press Escape if you want to leave full screen.</li>
        <li>Answers and the private scratchpad save with this attempt. Notes are not graded.</li>
      </ul>
      <button className="p" onClick={startExam} disabled={starting}><Icon name="play_arrow" className="i" aria-hidden="true" />{starting ? 'Starting…' : 'Start quiz'}</button>
    </section>}
  </>;

  const safeIndex = Math.min(index, Math.max(data.questions.length - 1, 0));
  const question = data.questions[safeIndex];
  const answeredCount = data.questions.filter((item) => isAnswered(item, answers[item.id])).length;
  const unansweredCount = data.questions.length - answeredCount;
  const confirmMessage = `You have answered all ${data.questions.length} questions. You cannot change your answers after you submit.`;

  function retryAnswer() {
    const revision = (answerRev.current[question.id] || 0) + 1;
    answerRev.current[question.id] = revision;
    persistAnswer(question.id, answersRef.current[question.id], revision);
  }

  return <div className="student-exam-mode" ref={examRef}>
    {confirming && <ConfirmDialog tone="primary" title="Submit your quiz?" message={confirmMessage} confirmLabel={submitting ? 'Submitting…' : 'Submit quiz'} onCancel={() => { if (!submitting) setConfirming(false); }} onConfirm={submitExam} />}
    <header className="student-exam-top">
      <div className="student-exam-heading">
        <p className="student-exam-kicker">{data.sectionName}</p>
        <h1>{data.title}</h1>
        <p className="student-exam-fs-hint" role="note"><Icon name="info" className="i" aria-hidden="true" />{isFullscreen ? 'Press Escape to leave full screen.' : 'Quiz runs in full screen. Press Escape to leave full screen after it opens.'}{!isFullscreen && <> <button type="button" className="l" onClick={enterFullscreen}>Enter full screen</button></>}</p>
      </div>
      <div className={`student-timer-block${left != null && left <= 300 ? ' is-low' : ''}`} role="timer" aria-label={left === 0 ? 'Time is up' : `${clock(left)} remaining`}>
        <span className="student-timer-label"><Icon name="timer" className="i" aria-hidden="true" />Time left</span>
        <strong className="student-timer-value">{left === 0 ? '0:00' : clock(left)}</strong>
      </div>
    </header>
    <div className={`student-quiz-bar card${left != null && left <= 300 ? ' is-urgent' : ''}`}>
      <div className="grow"><ProgressBar value={answeredCount} max={data.questions.length} label={`${answeredCount} of ${data.questions.length} answered`} /></div>
      <span className="note">{unansweredCount ? `${unansweredCount} left` : 'All answered'}</span>
    </div>
    <p className="sr-only" aria-live="polite">{announce}</p>
    {locked && <div className="alert student-auth-error" role="alert"><Icon name="alarm" className="i" aria-hidden="true" />Time is up. Your answers are being submitted.</div>}
    {error && <p className="err" role="alert">{error}</p>}

    <div className="student-quiz-layout">
      <nav className={`card student-navigator${navOpen ? ' is-open' : ''}`} aria-label="Question navigator">
        <button type="button" className="student-nav-toggle" aria-expanded={navOpen} onClick={() => setNavOpen((open) => !open)}>{navOpen ? 'Hide questions' : 'Show questions'}</button>
        <span className="k">Questions</span>
        <div className="student-nav-grid">
          {data.questions.map((item, position) => {
            const answered = isAnswered(item, answers[item.id]);
            const current = position === safeIndex;
            return <button key={item.id} type="button" aria-label={questionLabel(item, position, answers, current)} aria-current={current ? 'true' : undefined}
              className={`${answered ? 'is-done ' : ''}${current ? 'is-current' : ''}`}
              onClick={() => showQuestion(position)}>{position + 1}</button>;
          })}
        </div>
        <p className="student-nav-key"><span><i className="student-key-answered" />Answered</span><span><i className="student-key-current" />Current</span></p>
        <p role="status">{answerStatusText[answerStatus] || answerStatusText.idle}{answerStatus === 'error' && <> <button type="button" className="l" onClick={retryAnswer}>Retry</button></>}</p>
      </nav>

      <div className="student-workspace">
        {mode === 'review' ? <section className="card student-question-card">
          <div className="student-question-meta"><span>Review before submit</span></div>
          <h2 className="student-question-prompt">Check every question</h2>
          <p className="note">{answeredCount} answered · {unansweredCount} unanswered. You must answer all questions to submit.</p>
          <div className="student-review-list">
            {data.questions.map((item, position) => <button type="button" key={item.id} onClick={() => showQuestion(position)}>
              <b>Q{position + 1}</b>
              <span>{item.text}</span>
              <Pill tone={isAnswered(item, answers[item.id]) ? 'ok' : 'wn'}>{isAnswered(item, answers[item.id]) ? 'Answered' : 'Unanswered'}</Pill>
            </button>)}
          </div>
          <div className="student-quiz-actions">
            <button type="button" onClick={() => setMode('question')}>Back to question {safeIndex + 1}</button>
            <button type="button" className="p" onClick={requestSubmit} disabled={submitting || unansweredCount > 0}>{unansweredCount > 0 ? `Answer ${unansweredCount} more` : 'Submit quiz'}</button>
          </div>
        </section> : <section className="card student-question-card">
          <fieldset className="student-question" disabled={locked || submitting}>
            <legend className="sr-only">Question {safeIndex + 1}</legend>
            <div className="student-question-meta">
              <span>Question {safeIndex + 1} of {data.questions.length}</span>
              <span>{question.marks} point{question.marks === 1 ? '' : 's'}</span>
            </div>
            <h2 className="student-question-prompt">{question.text}</h2>
            {(question.type === 'mcq' || question.type === 'multi') && question.options.map((option, optionIndex) => {
              const checked = question.type === 'mcq' ? answers[question.id] === optionIndex : Array.isArray(answers[question.id]) && answers[question.id].includes(optionIndex);
              return <label className={`student-option${checked ? ' is-checked' : ''}`} key={optionIndex}>
                <input type={question.type === 'mcq' ? 'radio' : 'checkbox'} name={question.id} checked={checked} onChange={(event) => {
                  if (question.type === 'mcq') queueAnswer(question, optionIndex, true);
                  else {
                    const selected = new Set(answers[question.id] || []);
                    if (event.target.checked) selected.add(optionIndex); else selected.delete(optionIndex);
                    queueAnswer(question, [...selected].sort((a, b) => a - b), true);
                  }
                }} />{option}
              </label>;
            })}
            {question.type === 'multi' && <p className="note">Select all that apply.</p>}
            {question.type === 'tf' && <div className="student-options">{[[true, 'True'], [false, 'False']].map(([value, label]) => <label key={label} className={`student-option${answers[question.id] === value ? ' is-checked' : ''}`}><input type="radio" name={question.id} checked={answers[question.id] === value} onChange={() => queueAnswer(question, value, true)} />{label}</label>)}</div>}
            {question.type === 'short' && <><textarea aria-label={`Answer to question ${safeIndex + 1}`} rows="6" maxLength="4000" value={answers[question.id] || ''} onChange={(event) => queueAnswer(question, event.target.value, false)} onBlur={() => queueAnswer(question, answersRef.current[question.id] || '', true)} /><div className="student-counter"><span /><span className="note">{(answers[question.id] || '').length} / 4000</span></div></>}
          </fieldset>
          <div className="student-quiz-actions">
            <button type="button" disabled={safeIndex === 0} onClick={() => showQuestion(safeIndex - 1)}><Icon name="arrow_back" className="i" aria-hidden="true" />Previous</button>
            {safeIndex < data.questions.length - 1
              ? <button type="button" className="p" onClick={() => showQuestion(safeIndex + 1)}>Next<Icon name="arrow_forward" className="i" aria-hidden="true" /></button>
              : <button type="button" className="p" onClick={() => { flushScratch(question.id); setMode('review'); }}>Review and submit</button>}
            {safeIndex < data.questions.length - 1 && <button type="button" className="l student-submit-early" onClick={() => { flushScratch(question.id); setMode('review'); }}>Review and submit</button>}
          </div>
        </section>}

        <Scratchpad page={scratch[question.id]} disabled={locked || submitting} status={scratchStatus} onChange={(page) => scheduleScratch(question.id, page)} onCommit={() => flushScratch(question.id)} onRetry={() => { const revision = (scratchRev.current[question.id] || 0) + 1; scratchRev.current[question.id] = revision; persistScratch(question.id, scratchRef.current[question.id], revision); }} />
      </div>
    </div>
  </div>;
}
