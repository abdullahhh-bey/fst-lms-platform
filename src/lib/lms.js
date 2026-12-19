/* FutureSort LMS: mock data layer + role-scoped API, as one ES module.

   This is the browser-only stand-in for the backend (see docs/BACKEND.md).
   Part 1 is the data layer (seed data persisted in localStorage); part 2 is the access layer (`LMS.*`)
   that React components call. Replace the bodies of `LMS.*` with fetch() calls when a real server exists. */
import { iso } from './iso.js';

/* ====================== Part 1: data layer ====================== */
/* DATA LAYER (mock). Everything the portal reads or writes lives in the global object D.
   Backend developer: this is the ONE place to replace. D comes from seed() and is persisted in
   localStorage by save(). Replace loadDB() with API fetches and save() with per-entity API calls
   (see README.md, "Connecting your backend"). Dates are iso(n) = today + n days.

   Hierarchy:  batches -> courses (batch) -> sections (course) -> enrollments (section, student)
               sections.teacher -> teachers.id   (one teacher per section, independent per section) */
const STORE_KEY='fs_admin_v4';
const seed=()=>({
  teachers:[
    {"id":"t1","name":"Dr. Sarah Al-Mansoor","role":"Lead Instructor","spec":"Deep Learning & Systems","email":"sarah.m@futuresort.ai","type":"Full-time","on":1,"fid":"#FAC-0104"},
    {"id":"t2","name":"Prof. Vikram K.","role":"Senior Instructor","spec":"Applied AI & Solutions","email":"vikram.k@futuresort.ai","type":"Full-time","on":1,"fid":"#FAC-0108"},
    {"id":"t3","name":"Evan Lin","role":"Instructor","spec":"Systems & MLOps","email":"evan.l@futuresort.ai","type":"Full-time","on":1,"fid":"#FAC-0112"},
    {"id":"t4","name":"Dr. Aris Thorne","role":"Guest Faculty","spec":"GPU Architecture","email":"aris.t@futuresort.ai","type":"Visiting","on":1,"fid":"#FAC-0116"}
  ],
  batches:[
    {"id":"b1","num":1,"name":"Fall Intake","desc":"First cohort of the applied AI/ML programme.","start":iso(-60),"status":"Active"},
    {"id":"b2","num":2,"name":"Winter Intake","desc":"","start":iso(20),"status":"Upcoming"}
  ],
  courses:[
    {"id":"c1","batch":"b1","cat":"Technical","name":"AI & ML Engineering","desc":"Core AI/ML engineering track."},
    {"id":"c2","batch":"b1","cat":"Technical","name":"MCP","desc":"Model Context Protocol and agent tooling."},
    {"id":"c3","batch":"b1","cat":"Non-Technical","name":"Digital Marketing","desc":"Marketing fundamentals for AI products."}
  ],
  sections:[
    {"id":"sec1","course":"c1","name":"Python Learning","desc":"Python for data and ML.","cap":30,"teacher":"t1"},
    {"id":"sec2","course":"c1","name":"Machine Learning","desc":"","cap":30,"teacher":"t2"},
    {"id":"sec3","course":"c1","name":"Deep Learning","desc":"","cap":30,"teacher":""},
    {"id":"sec4","course":"c2","name":"Module 1","desc":"","cap":0,"teacher":"t3"},
    {"id":"sec5","course":"c3","name":"Module 1","desc":"","cap":25,"teacher":"t4"}
  ],
  students:[
    {"id":"FS-2025-842","name":"Alex Henderson","email":"alex.h@example.com","status":"Active","att":100,"trk":"Computer Vision Track","on":iso(-30)},
    {"id":"FS-2025-843","name":"Elena Rostova","email":"e.rostova@tech.io","status":"Active","att":96,"trk":"LLM Fine-tuning Track","on":iso(-27)},
    {"id":"FS-2025-844","name":"Kiran Patel","email":"kiran.p@domain.org","status":"Active","att":92,"trk":"MLOps Infrastructure Track","on":iso(-24)},
    {"id":"FS-2025-845","name":"Chloe Bennet","email":"cbennet@ai-labs.com","status":"Active","att":88,"trk":"Reinforcement Learning Track","on":iso(-21)},
    {"id":"FS-2025-846","name":"Marcus Vance","email":"marcus.v@example.com","status":"Pending Fee","att":100,"trk":"Deep Neural Networks Track","on":iso(-18)},
    {"id":"FS-2025-847","name":"Sophia Martinez","email":"s.martinez@cloud.io","status":"On Leave","att":81,"trk":"Autonomous Agents Track","on":iso(-15)},
    {"id":"FS-2025-848","name":"Nadia Khan","email":"nadia.khan@example.com","status":"Active","att":80,"on":iso(-1),"trk":"MLOps Infrastructure Track"},
    {"id":"FS-2025-849","name":"Omar Siddiqui","email":"omar.siddiqui@example.com","status":"Active","att":87,"on":iso(-2),"trk":"Reinforcement Learning Track"},
    {"id":"FS-2025-850","name":"Hina Malik","email":"hina.malik@example.com","status":"Active","att":94,"on":iso(-3),"trk":"Deep Neural Networks Track"},
    {"id":"FS-2025-851","name":"Bilal Ahmed","email":"bilal.ahmed@example.com","status":"Pending Fee","att":81,"on":iso(-4),"trk":"Autonomous Agents Track"},
    {"id":"FS-2025-852","name":"Sara Qureshi","email":"sara.qureshi@example.com","status":"Active","att":88,"on":iso(-5),"trk":"Computer Vision Track"},
    {"id":"FS-2025-853","name":"Zain Ali","email":"zain.ali@example.com","status":"Active","att":95,"on":iso(-6),"trk":"LLM Fine-tuning Track"},
    {"id":"FS-2025-854","name":"Ayesha Noor","email":"ayesha.noor@example.com","status":"Active","att":82,"on":iso(-7),"trk":"MLOps Infrastructure Track"},
    {"id":"FS-2025-855","name":"Hamza Raza","email":"hamza.raza@example.com","status":"Active","att":89,"on":iso(-8),"trk":"Reinforcement Learning Track"},
    {"id":"FS-2025-856","name":"Fatima Zahra","email":"fatima.zahra@example.com","status":"Active","att":96,"on":iso(-9),"trk":"Deep Neural Networks Track"},
    {"id":"FS-2025-857","name":"Usman Tariq","email":"usman.tariq@example.com","status":"Active","att":83,"on":iso(-10),"trk":"Autonomous Agents Track"},
    {"id":"FS-2025-858","name":"Rida Farooq","email":"rida.farooq@example.com","status":"Pending Verification","att":100,"on":iso(-11),"trk":"Computer Vision Track"},
    {"id":"FS-2025-859","name":"Taha Mirza","email":"taha.mirza@example.com","status":"Pending Verification","att":100,"on":iso(-12),"trk":"LLM Fine-tuning Track"}
  ],
  enrollments:[
    {"section":"sec1","student":"FS-2025-842","on":iso(-7)},
    {"section":"sec1","student":"FS-2025-844","on":iso(-9)},
    {"section":"sec1","student":"FS-2025-846","on":iso(-2)},
    {"section":"sec1","student":"FS-2025-850","on":iso(-6)},
    {"section":"sec1","student":"FS-2025-853","on":iso(-9)},
    {"section":"sec1","student":"FS-2025-857","on":iso(-4)},
    {"section":"sec2","student":"FS-2025-842","on":iso(-7)},
    {"section":"sec2","student":"FS-2025-844","on":iso(-9)},
    {"section":"sec2","student":"FS-2025-845","on":iso(-10)},
    {"section":"sec2","student":"FS-2025-849","on":iso(-5)},
    {"section":"sec4","student":"FS-2025-847","on":iso(-3)},
    {"section":"sec4","student":"FS-2025-849","on":iso(-5)},
    {"section":"sec4","student":"FS-2025-852","on":iso(-8)},
    {"section":"sec4","student":"FS-2025-856","on":iso(-3)},
    {"section":"sec5","student":"FS-2025-843","on":iso(-8)},
    {"section":"sec5","student":"FS-2025-848","on":iso(-4)},
    {"section":"sec5","student":"FS-2025-851","on":iso(-7)}
  ],
  demos:[
    {"id":"d0","name":"Marcus Vance","email":"marcus.v@example.com","phone":"+1 (555) 234-8901","track":"Technical Track","exp":"3 yrs Software Eng","status":"Pending","on":iso(0)},
    {"id":"d1","name":"Priya Sharma","email":"priya.s@ai-startup.co","track":"Applied Track","exp":"Data Analyst","status":"Approved","phone":"+1 (555) 234-8901","on":iso(-1)},
    {"id":"d2","name":"James Wilson","email":"j.wilson@corp.org","track":"Technical Track","exp":"CS Student","status":"Pending","phone":"+1 (555) 331-9212","on":iso(-2)},
    {"id":"d3","name":"Anita Roy","email":"anita.r@techfirm.io","track":"Applied Track","exp":"Product Manager","status":"Contacted","phone":"+1 (555) 428-9523","on":iso(-3)},
    {"id":"d9","name":"Daniel Kim","email":"dkim@engineer.dev","phone":"+1 (555) 901-2345","track":"Technical Track","exp":"Backend Developer","status":"Approved","on":iso(-3)}
  ],
  inv:[
    {"id":"INV-0981","who":"Alex Henderson","what":"Batch A Tuition (Full)","amt":2400,"st":"Paid","d":iso(0),"m":"Credit Card (Stripe)"},
    {"id":"INV-0980","who":"Elena Rostova","what":"Batch B Installment 1/2","amt":1000,"st":"Paid","d":iso(-3),"m":"Bank Transfer"},
    {"id":"INV-0979","who":"Marcus Vance","what":"Batch A Installment 1/2","amt":1200,"st":"Pending","d":iso(-6),"m":"Net Banking"},
    {"id":"PAY-0412","who":"Dr. Sarah Al-Mansoor","what":"Faculty Honorarium","amt":4500,"st":"Processed","out":1,"d":iso(-9),"m":"Direct Deposit"}
  ],
  set:{"demoReg":1,"welcome":1,"seatCap":1,"cap":30,"emailNew":1,"emailPay":0},
  sessions:[
    {"id":"ses1","date":iso(0),"time":"10:00","mins":90,"topic":"Transformer Attention Kernels","link":"","section":"sec1"},
    {"id":"ses2","date":iso(0),"time":"19:00","mins":90,"topic":"RLHF Evaluation Paradigms","link":"","section":"sec2"},
    {"id":"ses3","date":iso(1),"time":"10:00","mins":90,"topic":"Distributed Training with Ray","link":"","section":"sec4"}
  ],
  meetings:[],
  attendance:[],
  demoS:[
    {"id":"ds1","date":iso(2),"time":"18:00","track":"Technical Track","cap":30,"link":"","title":"LLM Fine-Tuning & Weights Architecture","lead":"t4","room":"ROOM-GPU-ALPHA","reg":24},
    {"id":"ds2","title":"Applied Computer Vision in Production","date":iso(3),"time":"18:00","cap":30,"reg":18,"lead":"t1","room":"ROOM-GPU-BETA","link":"","track":"Applied Track"},
    {"id":"ds3","title":"Autonomous Agents & RAG Frameworks","date":iso(5),"time":"15:00","cap":30,"reg":29,"lead":"t2","room":"ROOM-GPU-GAMMA","link":"","track":"Technical Track"}
  ],
  users:[
    {"id":"u1","name":"Root Admin","email":"root@futuresort.ai","role":"Super Admin"}
  ],
  form:[["Full Name","Required"],["Email Address","Required"],["Phone Number","Required"],["Technical Background","Required"],["LinkedIn URL","Optional"],["GPU Experience","Optional"]],
  api:{"key":"fs_live_wmh1eximh6","hook":""},
  ann:[],
  log:[]
});
function loadDB(){try{const d=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(d&&d.sections)return d}catch(e){}return seed()}
let D=loadDB();
const save=()=>{try{localStorage.setItem(STORE_KEY,JSON.stringify(D))}catch(e){}};
if(!Array.isArray(D.meetings)){D.meetings=[];save()}
const migrateModuleNames=()=>{let changed=false;D.sections.forEach(s=>{if(/^Section \d+$/.test(s.name)){s.name=s.name.replace(/^Section/,'Module');changed=true}});if(changed)save()};
migrateModuleNames();


/* ====================== Part 2: access layer ====================== */
/* FutureSort LMS: shared access layer (auth + role-scoped API).
   Load order: shared/iso.js -> admin-portal/js/data.js -> shared/lms-api.js

   THIS FILE IS THE BACKEND CONTRACT. A browser has no real security boundary, so every function below is written the
   way the server endpoint must behave: identify the caller from the session, re-read the admin-owned data
   (Batch > Course > Section > teacher + enrollments), authorise, validate, and return ONLY what that caller may see.
   UI code never touches D directly. With a real backend, replace each body with a fetch() (see docs/BACKEND.md).

   Rules enforced here (and required server-side):
   - Every object (class, material, assignment, quiz, attendance record) belongs to a section; a teacher may touch it only if
     sections.teacher = their id. Anything else answers 404 (not 403) so ids cannot be probed.
   - Students shown to a teacher: only those enrolled in that section; minimal fields.
   - Deactivated teachers are rejected on every call. Login failures use one generic message.
   - Links must be http(s); uploads are checked for type and size; all text is length-checked. Output is escaped by the UI.
   - Content that students have already acted on (submissions, quiz attempts) cannot be deleted or silently changed. */
const LMS=(()=>{
const SKEY='fs_lms_session',DEMO_PW='Teacher@123',DEMO_PW_S='Student@123',TTL=8*36e5,V=2,FILE_OK=/\.(pdf|pptx?|docx?|xlsx?|txt|zip|png|jpe?g|ipynb)$/i,MAXF=1048576;
class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(s,m)=>{throw new ApiError(s,m)};
const bad=f=>{const x=new ApiError(422,'Please fix the highlighted fields.');x.fields=f;throw x};
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const fresh=()=>{D=loadDB();let dirty=false;if(!D.lms||D.lms.v<V){seedLms();dirty=true}if(!D.messages){seedMessages();dirty=true}if(!Array.isArray(D.attendance)){D.attendance=[];dirty=true}if(normalizeAttempts())dirty=true;if(dirty)save();return D};
const commit=()=>{try{localStorage.setItem(STORE_KEY,JSON.stringify(D))}catch(e){fail(507,'Browser storage is full. Remove large files and try again.')}};

/* ---------- quiz scoring helpers ---------- */
const same=(a,b)=>a.length===b.length&&a.every(v=>b.includes(v));
const autoScore=(x,a)=>x.type==='mcq'?(a===x.correct[0]?x.marks:0):x.type==='multi'?(Array.isArray(a)&&same([...a].sort(),x.correct)?x.marks:0):x.type==='tf'?(a===x.correct?x.marks:0):0;
const qMax=q=>q.questions.reduce((n,x)=>n+x.marks,0);
const tot=a=>Object.values(a.scores).reduce((n,v)=>n+v,0);
const attemptStatus=a=>!a?'':a.status==='in_progress'?'in_progress':'submitted';
const paperOf=(quiz,attempt)=>Array.isArray(attempt?.snapshot)&&attempt.snapshot.length?attempt.snapshot:quiz.questions;
const pend=(q,a)=>!!a&&attemptStatus(a)==='submitted'&&paperOf(q,a).some(x=>x.type==='short'&&!(x.id in (a.scores||{})));
const qState=(q,a)=>!a?'Not attempted':attemptStatus(a)==='in_progress'?'In progress':pend(q,a)?'Pending review':'Graded';
const dayEnd=date=>new Date(`${date}T23:59:59`).getTime();
const SCRATCH_LIMIT=100000;
function normalizeAttempts(){
  if(!Array.isArray(D.attempts)){D.attempts=[];return true}
  let dirty=false;
  D.attempts.forEach(a=>{
    if(a.status!=='in_progress'&&a.status!=='submitted'){a.status='submitted';dirty=true}
    if(a.status==='submitted'&&!a.submittedAt){a.submittedAt=a.at||'';dirty=true}
    ['answers','scores','review','scratch','revisions'].forEach(key=>{if(!a[key]||typeof a[key]!=='object'||Array.isArray(a[key])){a[key]={};dirty=true}});
  });
  return dirty;
}
function markingFor(quiz,attempt,questionId){
  const saved=Array.isArray(attempt?.marking)?attempt.marking.find(item=>item.id===questionId):null;
  return saved||quiz.questions.find(item=>item.id===questionId)||null;
}
function attemptDue(quiz,attempt){
  if(attemptStatus(attempt)!=='in_progress')return false;
  if(quiz.status==='Closed')return true;
  const windowEnd=dayEnd(quiz.closes),stored=Number(attempt.deadline);
  const end=Number.isFinite(stored)?Math.min(stored,Number.isFinite(windowEnd)?windowEnd:stored):windowEnd;
  return !Number.isFinite(end)||Date.now()>=end;
}
function scorePaper(quiz,attempt){
  const scores={};
  paperOf(quiz,attempt).forEach(question=>{
    if(question.type==='short')return;
    const mark=markingFor(quiz,attempt,question.id);
    scores[question.id]=autoScore({type:question.type,marks:question.marks,correct:mark?.correct??null},attempt.answers?.[question.id]);
  });
  return scores;
}
function finalizeAttempt(quiz,attempt){
  if(attemptStatus(attempt)!=='in_progress')return false;
  attempt.scores=scorePaper(quiz,attempt);
  attempt.status='submitted';
  attempt.submittedAt=new Date().toISOString();
  attempt.at=attempt.submittedAt;
  return true;
}
function settleAttempt(quiz,attempt){return attemptDue(quiz,attempt)?finalizeAttempt(quiz,attempt):false}
function settleQuiz(quiz){let changed=false;attemptsOf(quiz).forEach(attempt=>{if(settleAttempt(quiz,attempt))changed=true});return changed}
function settleMany(quizzes){let changed=false;quizzes.forEach(quiz=>{if(settleQuiz(quiz))changed=true});if(changed)commit()}
function snapshotOf(quiz){return quiz.questions.map(question=>({id:question.id,type:question.type,text:question.text,marks:question.marks,options:[...(question.options||[])]}))}
function markingOf(quiz){return quiz.questions.map(question=>({id:question.id,correct:Array.isArray(question.correct)?[...question.correct]:question.correct,model:question.model||''}))}
function createAttempt(quiz,studentId){
  const startedAt=Date.now(),windowEnd=dayEnd(quiz.closes),durationEnd=startedAt+quiz.mins*60000;
  return{id:uid('at'),quiz:quiz.id,student:studentId,status:'in_progress',startedAt,deadline:Math.min(durationEnd,windowEnd),submittedAt:null,at:'',
    snapshot:snapshotOf(quiz),marking:markingOf(quiz),answers:{},review:{},scores:{},scratch:{},revisions:{}};
}
function parseAnswer(question,raw){
  const key='q_'+question.id;
  if(question.type==='mcq'){
    if(raw==null||raw==='')return{empty:true};
    if(!Number.isInteger(raw)||raw<0||raw>=question.options.length)return{error:key,message:'Choose one answer'};
    return{value:raw};
  }
  if(question.type==='multi'){
    if(raw==null||(Array.isArray(raw)&&!raw.length))return{empty:true};
    if(!Array.isArray(raw)||new Set(raw).size!==raw.length||raw.some(value=>!Number.isInteger(value)||value<0||value>=question.options.length))return{error:key,message:'Choose at least one valid answer'};
    return{value:[...raw].sort((a,b)=>a-b)};
  }
  if(question.type==='tf'){
    if(raw==null||raw==='')return{empty:true};
    if(typeof raw!=='boolean')return{error:key,message:'Choose True or False'};
    return{value:raw};
  }
  const response=String(raw??'').trim();
  if(!response)return{empty:true};
  if(response.length>4000)return{error:key,message:'Keep your answer under 4000 characters'};
  return{value:response};
}
function collectAnswers(questions,provided){
  const source=provided&&typeof provided==='object'&&!Array.isArray(provided)?provided:{};
  const answers={},errors={};
  questions.forEach(question=>{
    if(!(question.id in source))return;
    const parsed=parseAnswer(question,source[question.id]);
    if(parsed.error)errors[parsed.error]=parsed.message;
    else if(!parsed.empty)answers[question.id]=parsed.value;
  });
  if(Object.keys(errors).length)bad(errors);
  return answers;
}
function collectReview(questions,provided){
  const source=provided&&typeof provided==='object'&&!Array.isArray(provided)?provided:{};
  const review={};
  questions.forEach(question=>{if(source[question.id]===true)review[question.id]=true});
  return review;
}
function readScratch(notes,strokes){
  const text=String(notes??'');
  const errors={};
  if(text.length>20000)errors.notes='Keep notes under 20000 characters';
  const list=strokes==null?[]:strokes;
  if(!Array.isArray(list))errors.strokes='Drawing data is invalid';
  else if(list.length>2000)errors.strokes='This drawing is too large';
  if(Object.keys(errors).length)bad(errors);
  const clean=list.map(stroke=>{
    if(!stroke||typeof stroke!=='object'||Array.isArray(stroke))bad({strokes:'Drawing data is invalid'});
    const tool=stroke.tool==='eraser'?'eraser':'pen';
    const color=String(stroke.color||'#1d4ed8').slice(0,9);
    if(tool==='pen'&&!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color))bad({color:'Choose a pencil color'});
    if(!Array.isArray(stroke.points)||!stroke.points.length||stroke.points.length>5000)bad({strokes:'Drawing data is invalid'});
    const points=stroke.points.map(point=>{
      const x=Number(point?.x),y=Number(point?.y);
      if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)bad({strokes:'Drawing coordinates must stay between 0 and 1'});
      return{x:Math.round(x*10000)/10000,y:Math.round(y*10000)/10000};
    });
    return{tool,color:tool==='pen'?color:'',points};
  });
  if(JSON.stringify({notes:text,strokes:clean}).length>SCRATCH_LIMIT)bad({scratch:'Scratchpad content must stay under 100 KB for each question'});
  return{notes:text,strokes:clean};
}
function cloneScratch(scratch){
  const copy={};
  Object.entries(scratch||{}).forEach(([id,page])=>{
    copy[id]={notes:String(page?.notes||''),strokes:Array.isArray(page?.strokes)?page.strokes.map(stroke=>({tool:stroke.tool,color:stroke.color,points:(stroke.points||[]).map(point=>({x:point.x,y:point.y}))})):[]};
  });
  return copy;
}
function presentStudentQuiz(student,item){
  if(settleQuiz(item))commit();
  const attempt=attemptsOf(item).find(entry=>entry.student===student.id);
  const submitted=attemptStatus(attempt)==='submitted';
  const paper=attempt?paperOf(item,attempt):item.questions;
  const max=paper.reduce((sum,question)=>sum+question.marks,0);
  return{id:item.id,title:item.title,desc:item.desc||'',section:item.section,sectionName:sName(item.section),status:eff(item),
    opens:item.opens,closes:item.closes,mins:item.mins,marks:max,serverNow:Date.now(),
    questions:paper.map(question=>({id:question.id,type:question.type,text:question.text,marks:question.marks,options:[...(question.options||[])]})),
    attempt:attempt?{id:attempt.id,status:attemptStatus(attempt),startedAt:attempt.startedAt||null,deadline:attempt.deadline||null,at:attempt.at||'',
      state:qState(item,attempt),score:submitted?tot(attempt):null,max,answers:{...(attempt.answers||{})},review:{...(attempt.review||{})},
      scores:submitted?{...attempt.scores}:{},scratch:cloneScratch(attempt.scratch)}:null};
}
const eff=q=>q.status==='Active'?(q.closes<iso(0)?'Closed':q.opens>iso(0)?'Scheduled':'Active'):q.status;

function seedLms(){
  const keepT=D.tann;D.lms={v:V};
  const L=(id,section,title,order,status,desc='')=>({id,section,title,order,status,desc});
  D.lessons=[L('ls1','sec1','Class 1: Python Basics',1,'Published','Variables, control flow and functions.'),L('ls2','sec1','Class 2: NumPy & Pandas',2,'Published','Arrays, DataFrames and cleaning data.'),
    L('ls3','sec1','Class 3: Exploratory Data Analysis',3,'Published'),L('ls4','sec1','Class 4: Functions & OOP',4,'Draft'),
    L('ls5','sec2','Class 1: Linear Regression',1,'Published'),L('ls6','sec2','Class 2: Model Evaluation',2,'Published'),L('ls7','sec4','Class 1: MCP Basics',1,'Published'),L('ls8','sec5','Class 1: Campaign Planning',1,'Published')];
  const M=(id,lesson,type,title,url,text)=>({id,lesson,type,title,url:url||'',text:text||'',file:null,added:iso(-10)}),GS='https://docs.google.com/presentation/';
  D.materials=[M('m1','ls1','slides','Class 1 slides (sample link)',GS),M('m2','ls1','link','Python tutorial','https://docs.python.org/3/tutorial/'),M('m3','ls2','slides','Class 2 slides (sample link)',GS),
    M('m4','ls2','link','NumPy absolute beginners guide','https://numpy.org/doc/stable/user/absolute_beginners.html'),M('m5','ls2','link','10 minutes to pandas','https://pandas.pydata.org/docs/user_guide/10min.html'),
    M('m6','ls3','note','Reading list',null,'Read the EDA chapter before the next class and bring one dataset you want to explore.'),M('m7','ls5','slides','Regression slides (sample link)',GS),
    M('m8','ls7','link','Model Context Protocol docs','https://modelcontextprotocol.io/'),M('m9','ls8','note','Brief template',null,'Use the one-page brief template shared in class.')];
  const A=(id,section,lesson,title,due,desc,status='Published')=>({id,section,lesson,title,desc,opens:iso(-14),due,dueTime:'23:59',pts:100,type:'file',status,created:iso(-14)});
  D.assignments=[A('as1','sec1','ls1','Lab 1: NumPy Fundamentals',iso(-3),'Complete the notebook exercises and upload your .ipynb file.'),A('as2','sec1','ls2','Lab 2: Pandas Data Cleaning',iso(2),'Clean the provided CSV and submit your notebook.'),
    A('as3','sec1','ls3','Project: Exploratory Data Analysis',iso(9),'Pick a dataset, explore it, and submit a short PDF report.'),A('as4','sec2','ls5','Lab 1: Linear Regression from Scratch',iso(1),'Implement gradient descent without scikit-learn.'),
    A('as5','sec2','ls6','Lab 2: Model Evaluation & Validation',iso(6),'Compare three validation strategies on the provided data.'),A('as6','sec2','ls6','Capstone Proposal (draft)',iso(12),'One-page proposal.','Draft'),
    A('as7','sec4','ls7','Build a Minimal MCP Server',iso(4),'Expose one tool over MCP and demo it.'),A('as8','sec5','ls8','Campaign Brief: Launch Plan',iso(3),'Submit a one-page launch plan.')];
  const S=(a,st,status,score,file,off,tm)=>({assignment:a,student:st,status,score:score??null,feedback:score!=null?'Good work.':'',file,at:iso(off)+'T'+tm});
  D.submissions=[S('as1','FS-2025-842','Graded',92,'lab1_numpy.ipynb',-4,'09:30'),S('as1','FS-2025-844','Graded',85,'lab1_kiran.ipynb',-3,'22:10'),S('as1','FS-2025-850','Submitted',null,'lab1_hina.ipynb',-2,'08:00'),
    S('as2','FS-2025-842','Submitted',null,'lab2_alex.ipynb',-1,'11:15'),S('as2','FS-2025-844','Submitted',null,'lab2_kiran.ipynb',-1,'18:40'),
    S('as4','FS-2025-842','Submitted',null,'regression_alex.pdf',-1,'10:05'),S('as4','FS-2025-845','Submitted',null,'regression_chloe.pdf',-1,'13:20'),S('as4','FS-2025-849','Submitted',null,'regression_omar.pdf',0,'07:45'),
    S('as7','FS-2025-849','Submitted',null,'mcp_server.zip',-1,'16:00'),S('as8','FS-2025-843','Submitted',null,'brief_elena.pdf',-1,'12:00'),S('as8','FS-2025-848','Submitted',null,'brief_nadia.pdf',0,'09:10')]
    .map((x,i)=>({id:'sb'+i,...x}));
  const Q=(id,type,text,marks,o={})=>({id,type,text,marks,options:o.options||[],correct:o.correct??null,model:o.model||''});
  const QZ=(id,section,title,status,opens,closes,mins,questions,desc='')=>({id,section,title,desc,status,opens,closes,mins,questions});
  D.quizzes=[QZ('qz1','sec1','Python Fundamentals Quiz','Active',iso(-1),iso(2),20,[Q('q1','mcq','Which keyword defines a function in Python?',2,{options:['func','def','function','lambda'],correct:[1]}),
      Q('q2','multi','Which of these are mutable types?',3,{options:['list','tuple','dict','set'],correct:[0,2,3]}),Q('q3','tf','A tuple can be modified after it is created.',1,{correct:false}),
      Q('q4','short','Explain the difference between a list and a tuple.',5,{model:'Lists are mutable; tuples are immutable.'})],'Covers Class 1.'),
    QZ('qz2','sec2','ML Concepts Check','Active',iso(-2),iso(5),30,[Q('q1','mcq','Which metric suits a regression task?',2,{options:['Accuracy','RMSE','F1','AUC'],correct:[1]}),Q('q2','tf','Overfitting means high training error.',1,{correct:false})]),
    QZ('qz3','sec1','Functions & OOP','Draft',iso(7),iso(9),25,[Q('q1','mcq','What does self refer to in a method?',2,{options:['The class','The instance','The module','A global'],correct:[1]})]),
    QZ('qz4','sec4','MCP Protocol Basics','Closed',iso(-8),iso(-4),20,[Q('q1','tf','MCP servers can expose tools.',1,{correct:true}),Q('q2','mcq','MCP is mainly used to connect…',1,{options:['Models and tools','Databases only','GPUs','Browsers'],correct:[0]})]),
    QZ('qz5','sec5','Funnel Metrics','Active',iso(0),iso(7),15,[Q('q1','mcq','CTR is…',1,{options:['Clicks / impressions','Sales / clicks','Reach / spend','Spend / sales'],correct:[0]}),Q('q2','tf','CAC means customer acquisition cost.',1,{correct:true})])];
  const T=(qid,st,answers,short={})=>{const q=D.quizzes.find(x=>x.id===qid),scores={};q.questions.forEach(x=>{if(x.type!=='short')scores[x.id]=autoScore(x,answers[x.id]);else if(short[x.id]!==undefined)scores[x.id]=short[x.id]});const at=iso(-1)+'T10:00';return{id:uid('at'),quiz:qid,student:st,answers,scores,at,status:'submitted',submittedAt:at,review:{},scratch:{},revisions:{}}};
  D.attempts=[T('qz1','FS-2025-842',{q1:1,q2:[0,2,3],q3:false,q4:'Lists can change after creation; tuples cannot.'}),T('qz1','FS-2025-844',{q1:1,q2:[0,2],q3:true,q4:'Lists use square brackets and tuples use round ones.'},{q4:2}),
    T('qz2','FS-2025-842',{q1:1,q2:false}),T('qz2','FS-2025-845',{q1:0,q2:true}),T('qz4','FS-2025-849',{q1:true,q2:0}),T('qz4','FS-2025-852',{q1:true,q2:1})];
  D.tann=keepT||[{id:'ta1',teacher:'t1',section:'sec1',subj:'Lab 2 dataset updated',msg:'The CSV for Lab 2 now includes the missing region column. Re-download it before you start.',t:Date.now()-5*36e5},
    {id:'ta2',teacher:'t2',section:'sec2',subj:'Office hours moved',msg:'Thursday office hours start at 4 pm instead of 3 pm this week.',t:Date.now()-30*36e5}];
  D.ann=D.ann||[];
  if(!D.ann.some(a=>a.aud==='teachers'))D.ann.unshift({id:'a-seed1',aud:'teachers',subj:'Grading turnaround',msg:'Please grade submitted assignments within 5 working days and mark attendance within 24 hours of each class.',t:Date.now()-20*36e5,n:D.teachers.length});
}


function seedMessages(){
  /* one conversation = one teacher + one student. `read` means the RECIPIENT has read it. */
  const M=(t,st,from,body,agoMin,read=true)=>({id:uid('ms'),teacher:t,student:st,from,body,at:Date.now()-agoMin*6e4,read});
  D.messages=[M('t1','FS-2025-842','student','Hi Dr. Sarah, for Lab 2 can we use polars instead of pandas?',1500),M('t1','FS-2025-842','teacher','Please stay with pandas for this lab. You can try polars in the project.',1440),
    M('t1','FS-2025-842','student','Understood, thank you! Is the region column in the new CSV mandatory?',95,false),M('t1','FS-2025-850','student','Assalam o Alaikum, my Lab 1 upload shows late because of a power cut. Could you please review it?',300,false),
    M('t1','FS-2025-844','teacher','Great job on Lab 1, Kiran. Your feedback is on the assignment page.',2000),M('t2','FS-2025-842','student','Is Thursday office hours open for the regression lab?',200,false),M('t2','FS-2025-845','student','Where can I find the validation dataset?',60,false)];
}

/* ---------- auth ---------- */
const pub=t=>({id:t.id,name:t.name,role:t.role,email:t.email,spec:t.spec});
function login(email,pw){
  fresh();
  const t=D.teachers.find(x=>x.email.toLowerCase()===String(email||'').trim().toLowerCase());
  if(!t||!t.on||pw!==DEMO_PW)fail(401,'Email or password is incorrect, or the account is inactive.');
  sessionStorage.setItem(SKEY,JSON.stringify({role:'teacher',ref:t.id,exp:Date.now()+TTL}));
  return pub(t);
}
function establishTeacherSession(email,name){
  fresh();
  const address=String(email||'').trim().toLowerCase();
  let t=D.teachers.find(x=>x.email.toLowerCase()===address);
  if(!t&&address){
    t={id:uid('t'),on:1,fid:'#FAC-API',name:String(name||address).trim()||address,role:'Instructor',spec:'',email:String(email).trim(),type:'Full-time'};
    D.teachers.push(t);commit();
  }else if(t&&name){
    t.name=String(name).trim()||t.name;commit();
  }
  if(!t||!t.on)fail(401,'Email or password is incorrect, or the account is inactive.');
  sessionStorage.setItem(SKEY,JSON.stringify({role:'teacher',ref:t.id,exp:Date.now()+TTL}));
  return pub(t);
}
const logout=()=>sessionStorage.removeItem(SKEY);
function session(){try{const s=JSON.parse(sessionStorage.getItem(SKEY)||'null');return s&&s.exp>Date.now()?s:null}catch(e){return null}}
function updateOwnProfile(i){
  const t=me(),e={};
  const name=str(i?.name,120,'name',e),spec=str(i?.spec,120,'spec',e);
  if(Object.keys(e).length)bad(e);
  t.name=name;t.spec=spec;commit();
  return pub(t);
}
function me(){                                    /* runs at the top of EVERY teacher endpoint */
  const s=session();if(!s||s.role!=='teacher')fail(401,'Please sign in.');
  fresh();const t=D.teachers.find(x=>x.id===s.ref);
  if(!t||!t.on){logout();fail(401,'This account is no longer active.')}
  return t;
}

/* ---------- ownership gates: one place decides "is this mine?" ---------- */
const gate=(t,secId,what)=>{if(!secId||!D.sections.some(s=>s.id===secId&&s.teacher===t.id))fail(404,what+' not found.')};
const ownSection=(t,id)=>{gate(t,id,'Section');return D.sections.find(s=>s.id===id)};
const lessonOf=id=>D.lessons.find(x=>x.id===id);
const ownLesson=(t,id)=>{const l=lessonOf(id);gate(t,l?.section,'Session');return l};
const ownMaterial=(t,id)=>{const m=D.materials.find(x=>x.id===id);gate(t,lessonOf(m?.lesson)?.section,'Material');return m};
const ownAssignment=(t,id)=>{const a=D.assignments.find(x=>x.id===id);gate(t,a?.section,'Assignment');return a};
const ownQuiz=(t,id)=>{const q=D.quizzes.find(x=>x.id===id);gate(t,q?.section,'Quiz');return q};
const mySections=t=>D.sections.filter(s=>s.teacher===t.id);
const ctx=s=>{const c=D.courses.find(x=>x.id===s.course),b=c&&D.batches.find(x=>x.id===c.batch);return{c,b}};
const enrolled=sid=>D.enrollments.filter(e=>e.section===sid).map(e=>D.students.find(x=>x.id===e.student)).filter(Boolean);
const isEnrolled=(sid,st)=>D.enrollments.some(e=>e.section===sid&&e.student===st);
const sName=id=>(D.sections.find(s=>s.id===id)||{}).name||'';
const subsOf=a=>D.submissions.filter(x=>x.assignment===a.id);
const attemptsOf=q=>D.attempts.filter(x=>x.quiz===q.id);

/* ---------- validation helpers ---------- */
const str=(v,max,k,e,req=true)=>{v=String(v??'').trim();if(req&&!v)e[k]='Required';else if(v.length>max)e[k]='Keep it under '+max+' characters';return v};
const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')&&!isNaN(Date.parse(d));
const isTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t||'');
const httpUrl=u=>/^https?:\/\/[^\s]+$/i.test(u);
const whole=(v,lo,hi)=>{const n=Number(v);return Number.isInteger(n)&&n>=lo&&n<=hi?n:null};

/* ---------- GET /teacher/dashboard ---------- */
function dashboard(){
  const t=me(),secs=mySections(t),ids=new Set(secs.map(s=>s.id)),today=iso(0),end=iso(14);
  const byCourse=new Map();
  secs.forEach(s=>{const{c,b}=ctx(s);if(!c)return;
    if(!byCourse.has(c.id))byCourse.set(c.id,{id:c.id,name:c.name,cat:c.cat,batchNum:b?.num,batchName:b?.name||'',batchStatus:b?.status||'',sections:[]});
    byCourse.get(c.id).sections.push({id:s.id,name:s.name,students:enrolled(s.id).length,cap:s.cap||0})});
  const courses=[...byCourse.values()].sort((a,b)=>(a.batchNum-b.batchNum)||a.name.localeCompare(b.name));
  const asg=D.assignments.filter(a=>ids.has(a.section)&&a.status==='Published');
  const upcomingAssignments=asg.filter(a=>a.due>=today).sort((a,b)=>a.due.localeCompare(b.due))
    .map(a=>({id:a.id,title:a.title,section:a.section,sectionName:sName(a.section),due:a.due,submitted:subsOf(a).length,enrolled:enrolled(a.section).length}));
  const myQ=D.quizzes.filter(q=>ids.has(q.section));
  settleMany(myQ);
  const live=myQ.filter(q=>q.status==='Active'&&q.opens<=today&&q.closes>=today).sort((a,b)=>a.closes.localeCompare(b.closes))
    .map(q=>({id:q.id,title:q.title,section:q.section,sectionName:sName(q.section),closes:q.closes,mins:q.mins,qn:q.questions.length}));
  const deadlines=[...upcomingAssignments.filter(a=>a.due<=end).map(a=>({kind:'assignment',id:a.id,title:a.title,sectionName:a.sectionName,date:a.due})),
    ...live.filter(q=>q.closes<=end).map(q=>({kind:'quiz',id:q.id,title:q.title,sectionName:q.sectionName,date:q.closes}))].sort((a,b)=>a.date.localeCompare(b.date));
  const announcements=[...D.ann.filter(a=>a.aud==='teachers').map(a=>({id:a.id,from:'Admin',subj:a.subj,msg:a.msg,t:a.t,sectionName:''})),
    ...D.tann.filter(a=>a.teacher===t.id&&ids.has(a.section)).map(a=>({id:a.id,from:'You',subj:a.subj,msg:a.msg,t:a.t,sectionName:sName(a.section)}))].sort((a,b)=>b.t-a.t).slice(0,5);
  const students=new Set(D.enrollments.filter(e=>ids.has(e.section)).map(e=>e.student)).size;
  const toReview=asg.reduce((n,a)=>n+subsOf(a).filter(x=>x.status==='Submitted').length,0)+myQ.filter(q=>q.status!=='Draft').reduce((n,q)=>n+attemptsOf(q).filter(a=>pend(q,a)).length,0);
  return{teacher:pub(t),kpis:{courses:courses.length,sections:secs.length,students,upcomingAssignments:upcomingAssignments.length,activeQuizzes:live.length},
    courses,upcomingAssignments,activeQuizzes:live,deadlines,announcements,toReview,unreadQueries:unreadQueries(),mySections:secs.map(s=>({id:s.id,name:s.name}))};
}

/* ---------- GET /teacher/sections/:id (sessions + materials + assignments, quizzes, roster) ---------- */
function section(id){
  const t=me(),s=ownSection(t,id),{c,b}=ctx(s),n=enrolled(s.id).length;
  const lessons=D.lessons.filter(l=>l.section===s.id).sort((a,b)=>a.order-b.order).map(l=>({id:l.id,title:l.title,desc:l.desc||'',status:l.status,order:l.order,
    materials:D.materials.filter(m=>m.lesson===l.id).map(m=>({id:m.id,type:m.type,title:m.title,url:m.url,text:m.text,file:m.file?{name:m.file.name,size:m.file.size,data:m.file.data}:null})),
    assignments:D.assignments.filter(a=>a.lesson===l.id).sort((a,b)=>a.due.localeCompare(b.due)).map(a=>({id:a.id,title:a.title,opens:a.opens,due:a.due,dueTime:a.dueTime,pts:a.pts,status:a.status,type:a.type,
      submitted:subsOf(a).length,toGrade:subsOf(a).filter(x=>x.status==='Submitted').length}))}));
  const sectionQuizzes=D.quizzes.filter(q=>q.section===s.id);
  settleMany(sectionQuizzes);
  return{id:s.id,name:s.name,desc:s.desc||'',cap:s.cap||0,course:{id:c?.id,name:c?.name,cat:c?.cat},batch:{num:b?.num,name:b?.name||'',status:b?.status||''},enrolled:n,lessons,
    quizzes:sectionQuizzes.map(q=>({id:q.id,title:q.title,status:eff(q),opens:q.opens,closes:q.closes,mins:q.mins,questions:q.questions.length,marks:qMax(q),attempts:attemptsOf(q).length,pending:attemptsOf(q).filter(a=>pend(q,a)).length})),
    students:enrolled(s.id).map(x=>({id:x.id,name:x.name,email:x.email,status:x.status})),
    announcements:D.tann.filter(a=>a.teacher===t.id&&a.section===s.id).sort((a,b)=>b.t-a.t).map(a=>({id:a.id,subj:a.subj,msg:a.msg,t:a.t}))};
}

/* ---------- sessions ("Class 1", "Class 2", ...) ---------- */
function createLesson(i){
  const t=me(),s=ownSection(t,String(i?.section||'')),e={},title=str(i.title,120,'title',e),desc=str(i.desc,500,'desc',e,false);
  if(!e.title&&D.lessons.some(l=>l.section===s.id&&l.title.toLowerCase()===title.toLowerCase()))e.title='A session with this name already exists here';
  if(Object.keys(e).length)bad(e);
  const l={id:uid('ls'),section:s.id,title,desc,order:Math.max(0,...D.lessons.filter(x=>x.section===s.id).map(x=>x.order))+1,status:'Draft'};
  D.lessons.push(l);commit();return{id:l.id};
}
function updateLesson(id,i){
  const t=me(),l=ownLesson(t,id),e={},title=str(i.title??l.title,120,'title',e),desc=str(i.desc??l.desc,500,'desc',e,false),status=i.status??l.status;
  if(!['Draft','Published'].includes(status))e.status='Invalid status';
  if(!e.title&&D.lessons.some(x=>x.id!==l.id&&x.section===l.section&&x.title.toLowerCase()===title.toLowerCase()))e.title='A session with this name already exists here';
  if(Object.keys(e).length)bad(e);
  Object.assign(l,{title,desc,status});commit();
}
function moveLesson(id,dir){
  const t=me(),l=ownLesson(t,id),L=D.lessons.filter(x=>x.section===l.section).sort((a,b)=>a.order-b.order),i=L.indexOf(l),j=i+(dir<0?-1:1);
  if(j<0||j>=L.length)return;[L[i].order,L[j].order]=[L[j].order,L[i].order];commit();
}
function deleteLesson(id){
  const t=me(),l=ownLesson(t,id),as=D.assignments.filter(a=>a.lesson===l.id);
  if(as.some(a=>subsOf(a).length))fail(409,'This session has assignments with student submissions, so it cannot be deleted. Unpublish it instead.');
  if((D.attendance||[]).some(x=>x.lesson===l.id))fail(409,'This class has attendance records, so it cannot be deleted.');
  D.assignments=D.assignments.filter(a=>a.lesson!==l.id);D.materials=D.materials.filter(m=>m.lesson!==l.id);D.lessons=D.lessons.filter(x=>x.id!==l.id);commit();
}

/* ---------- learning material (slides, files, links, notes) ---------- */
function addMaterial(i){
  const t=me(),l=ownLesson(t,String(i?.lesson||'')),e={},type=i.type;
  if(!['slides','file','link','note'].includes(type))bad({type:'Choose a type'});
  const title=str(i.title,120,'title',e);let url='',text='',file=null;
  if(type==='note')text=str(i.text,5000,'text',e);
  else{url=String(i.url||'').trim();const f=i.file;
    if(f&&f.name){if(!FILE_OK.test(f.name))e.file='Allowed: pdf, ppt(x), doc(x), xls(x), txt, zip, png, jpg, ipynb';else if(!(f.size>0)||f.size>MAXF)e.file='Demo limit is 1 MB per file. The real backend lifts this.';
      else if(!/^data:/.test(f.data||''))e.file='The file could not be read';else{file={name:String(f.name).slice(0,150),size:f.size,data:f.data};url=''}}
    else if(!url)e[type==='link'?'url':'file']=type==='link'?'Required':'Choose a file or paste a link';
    else if(!httpUrl(url))e.url='Enter a full link starting with http:// or https://'}
  if(Object.keys(e).length)bad(e);
  D.materials.push({id:uid('m'),lesson:l.id,type,title,url,text,file,added:iso(0)});commit();
}
function deleteMaterial(id){const t=me(),m=ownMaterial(t,id);D.materials=D.materials.filter(x=>x.id!==m.id);commit()}

/* ---------- assignments ---------- */
function readAsg(i,prev){
  const e={},title=str(i.title,120,'title',e),desc=str(i.desc,5000,'desc',e,false),pts=whole(i.pts,1,1000),type=i.type,status=i.status;
  if(pts===null)e.pts='Whole number from 1 to 1000';
  if(!isDate(i.opens))e.opens='Pick a date';if(!isDate(i.due))e.due='Pick a date';if(!isTime(i.dueTime))e.dueTime='Use HH:MM';
  if(!e.opens&&!e.due&&i.due<i.opens)e.due='Due date must be on or after the open date';
  if(!['file','text'].includes(type))e.type='Choose a submission type';if(!['Draft','Published'].includes(status))e.status='Choose a status';
  if(Object.keys(e).length)bad(e);
  return{title,desc,pts,type,status,opens:i.opens,due:i.due,dueTime:i.dueTime};
}
function createAssignment(i){
  const t=me(),l=ownLesson(t,String(i?.lesson||'')),v=readAsg(i);
  const a={id:uid('as'),section:l.section,lesson:l.id,...v,created:iso(0)};D.assignments.push(a);commit();return{id:a.id};
}
function updateAssignment(id,i){const t=me(),a=ownAssignment(t,id);Object.assign(a,readAsg(i));commit()}
function deleteAssignment(id){
  const t=me(),a=ownAssignment(t,id);
  if(subsOf(a).length)fail(409,'Students have already submitted work, so this assignment cannot be deleted. Set it to Draft to hide it.');
  D.assignments=D.assignments.filter(x=>x.id!==a.id);commit();
}
function assignment(id){
  const t=me(),a=ownAssignment(t,id),s=D.sections.find(x=>x.id===a.section),{c,b}=ctx(s),l=lessonOf(a.lesson),due=a.due+'T'+a.dueTime;
  const rows=enrolled(a.section).map(st=>{const sb=D.submissions.find(x=>x.assignment===a.id&&x.student===st.id),late=!!sb&&sb.at>due;
    return{student:{id:st.id,name:st.name,email:st.email},state:!sb?'Not submitted':sb.status==='Graded'?'Graded':late?'Late':'Submitted',late,file:sb?.file||'',at:sb?.at||'',score:sb?.score??null,feedback:sb?.feedback||''}});
  return{id:a.id,title:a.title,desc:a.desc,opens:a.opens,due:a.due,dueTime:a.dueTime,pts:a.pts,type:a.type,status:a.status,section:{id:s.id,name:s.name},lesson:{id:l?.id,title:l?.title||''},
    course:c?.name,batch:b?.num,rows,stats:{enrolled:rows.length,submitted:rows.filter(r=>r.state!=='Not submitted').length,graded:rows.filter(r=>r.state==='Graded').length}};
}
function gradeSubmission(i){
  const t=me(),a=ownAssignment(t,String(i?.assignment||''));
  if(!isEnrolled(a.section,String(i.student||'')))fail(404,'Student not found.');
  const sb=D.submissions.find(x=>x.assignment===a.id&&x.student===i.student);if(!sb)fail(409,'This student has not submitted yet.');
  const e={},score=Number(i.score),fb=str(i.feedback,2000,'feedback',e,false);
  if(String(i.score??'').trim()===''||!isFinite(score)||score<0||score>a.pts)e.score='Enter a number from 0 to '+a.pts;
  if(Object.keys(e).length)bad(e);
  Object.assign(sb,{status:'Graded',score,feedback:fb,gradedAt:Date.now()});commit();
}

/* ---------- quizzes ---------- */
function readQuiz(i,prevAttempts){
  const e={},title=str(i.title,120,'title',e),desc=str(i.desc,2000,'desc',e,false),mins=whole(i.mins,1,300);
  if(mins===null)e.mins='Whole number from 1 to 300';if(!isDate(i.opens))e.opens='Pick a date';if(!isDate(i.closes))e.closes='Pick a date';
  if(!e.opens&&!e.closes&&i.closes<i.opens)e.closes='Close date must be on or after the open date';
  if(Object.keys(e).length)bad(e);return{title,desc,mins,opens:i.opens,closes:i.closes};
}
function createQuiz(i){
  const t=me(),s=ownSection(t,String(i?.section||'')),v=readQuiz(i);
  const q={id:uid('qz'),section:s.id,...v,status:'Draft',questions:[]};D.quizzes.push(q);commit();return{id:q.id};
}
function updateQuiz(id,i){
  const t=me(),q=ownQuiz(t,id),v=readQuiz(i);
  if(attemptsOf(q).length&&v.mins!==q.mins)fail(409,'Students have already attempted this quiz, so the time limit cannot change.');
  Object.assign(q,v);commit();
}
function deleteQuiz(id){const t=me(),q=ownQuiz(t,id);if(attemptsOf(q).length)fail(409,'Students have already attempted this quiz, so it cannot be deleted.');D.quizzes=D.quizzes.filter(x=>x.id!==q.id);commit()}
function setQuizStatus(id,status){
  const t=me(),q=ownQuiz(t,id);
  if(status==='Active'){if(!q.questions.length)fail(409,'Add at least one question before publishing.');if(q.closes<iso(0))fail(409,'The close date has passed. Extend it in the quiz settings first.')}
  else if(status==='Draft'){if(attemptsOf(q).length)fail(409,'Students have already attempted this quiz, so it cannot go back to draft.')}
  else if(status==='Closed'){if(q.status!=='Active')fail(409,'Only a published quiz can be closed.')}
  else bad({status:'Invalid status'});
  q.status=status;
  if(status==='Closed')attemptsOf(q).forEach(attempt=>finalizeAttempt(q,attempt));
  commit();
}
function quiz(id){
  const t=me(),q=ownQuiz(t,id);
  if(settleQuiz(q))commit();
  const s=D.sections.find(x=>x.id===q.section),{c,b}=ctx(s),att=attemptsOf(q),max=qMax(q);
  const rows=enrolled(q.section).map(st=>{const a=att.find(x=>x.student===st.id);const submitted=attemptStatus(a)==='submitted';return{student:{id:st.id,name:st.name,email:st.email},state:qState(q,a),score:submitted?tot(a):null,at:submitted?(a?.at||''):''}});
  return{id:q.id,title:q.title,desc:q.desc,mins:q.mins,opens:q.opens,closes:q.closes,stored:q.status,status:eff(q),section:{id:s.id,name:s.name},course:c?.name,batch:b?.num,
    questions:q.questions.map(x=>({...x})),marks:max,attempts:att.filter(a=>attemptStatus(a)==='submitted').length,inProgress:att.filter(a=>attemptStatus(a)==='in_progress').length,rows,locked:att.length>0};
}
function readQuestion(i){
  const e={},type=['mcq','multi','tf','short'].includes(i.type)?i.type:null;if(!type)bad({type:'Choose a question type'});
  const text=str(i.text,1000,'text',e),marks=whole(i.marks,1,100);if(marks===null)e.marks='Whole number from 1 to 100';
  let options=[],correct=null,model='';
  if(type==='mcq'||type==='multi'){
    const raw=(Array.isArray(i.options)?i.options:[]).map(o=>String(o??'').trim()),keep=raw.map((o,ix)=>o?ix:-1).filter(ix=>ix>=0);options=keep.map(ix=>raw[ix]);
    correct=[...new Set((Array.isArray(i.correct)?i.correct:[i.correct]).map(Number).filter(n=>Number.isInteger(n)&&keep.includes(n)).map(n=>keep.indexOf(n)))].sort((a,b)=>a-b);
    if(options.length<2)e.options='Add at least 2 options';else if(options.length>6)e.options='Use at most 6 options';else if(options.some(o=>o.length>200))e.options='Keep each option under 200 characters';
    else if(!correct.length)e.correct=type==='mcq'?'Mark the correct answer':'Mark at least one correct answer';else if(type==='mcq'&&correct.length!==1)e.correct='Choose exactly one correct answer';
  }else if(type==='tf'){if(i.correct===true||i.correct==='true')correct=true;else if(i.correct===false||i.correct==='false')correct=false;else e.correct='Choose True or False'}
  else model=str(i.model,1000,'model',e,false);
  if(Object.keys(e).length)bad(e);return{type,text,marks,options,correct,model};
}
function saveQuestion(i){
  const t=me(),q=ownQuiz(t,String(i?.quiz||''));
  if(attemptsOf(q).length)fail(409,'Students have already attempted this quiz, so its questions are locked.');
  const v=readQuestion(i);
  if(i.id){const x=q.questions.find(y=>y.id===i.id);if(!x)fail(404,'Question not found.');Object.assign(x,v)}else q.questions.push({id:uid('q'),...v});
  commit();
}
function deleteQuestion(quizId,qid){
  const t=me(),q=ownQuiz(t,quizId);if(attemptsOf(q).length)fail(409,'Students have already attempted this quiz, so its questions are locked.');
  if(!q.questions.some(x=>x.id===qid))fail(404,'Question not found.');q.questions=q.questions.filter(x=>x.id!==qid);
  if(!q.questions.length&&q.status==='Active')q.status='Draft';commit();
}
function attempt(quizId,studentId){
  const t=me(),q=ownQuiz(t,quizId);if(!isEnrolled(q.section,String(studentId)))fail(404,'Student not found.');
  if(settleQuiz(q))commit();
  const a=attemptsOf(q).find(x=>x.student===studentId);if(!a)fail(404,'Attempt not found.');
  if(attemptStatus(a)!=='submitted')fail(409,'This attempt is still in progress.');
  const st=D.students.find(x=>x.id===studentId),paper=paperOf(q,a);
  return{student:{id:st.id,name:st.name},at:a.at,total:tot(a),max:paper.reduce((sum,question)=>sum+question.marks,0),questions:paper.map(x=>{
    const mark=markingFor(q,a,x.id);
    return{id:x.id,type:x.type,text:x.text,marks:x.marks,options:x.options,correct:mark?.correct??null,model:mark?.model||'',answer:a.answers[x.id]??null,
      score:x.id in a.scores?a.scores[x.id]:null,manual:x.type==='short'};
  })};
}
function gradeAnswer(i){
  const t=me(),q=ownQuiz(t,String(i?.quiz||''));if(!isEnrolled(q.section,String(i.student||'')))fail(404,'Student not found.');
  if(settleQuiz(q))commit();
  const a=attemptsOf(q).find(x=>x.student===i.student);if(!a)fail(404,'Attempt not found.');
  if(attemptStatus(a)!=='submitted')fail(409,'This attempt is still in progress.');
  const x=paperOf(q,a).find(y=>y.id===i.question);if(!x)fail(404,'Question not found.');if(x.type!=='short')fail(409,'This question is graded automatically.');
  const n=Number(i.score);if(String(i.score??'').trim()===''||!isFinite(n)||n<0||n>x.marks)bad({['s_'+x.id]:'Enter a number from 0 to '+x.marks});
  a.scores[x.id]=n;commit();
}


/* ---------- list pages for the sidebar: My Classes / Assignments / Quizzes / Announcements ---------- */
function classes(){
  const t=me(),by=new Map();
  mySections(t).forEach(s=>{const{c,b}=ctx(s);if(!c)return;
    if(!by.has(c.id))by.set(c.id,{id:c.id,name:c.name,cat:c.cat,batchNum:b?.num,batchName:b?.name||'',batchStatus:b?.status||'',sections:[]});
    by.get(c.id).sections.push({id:s.id,name:s.name,students:enrolled(s.id).length,sessions:D.lessons.filter(l=>l.section===s.id).length,assignments:D.assignments.filter(a=>a.section===s.id).length,quizzes:D.quizzes.filter(q=>q.section===s.id).length})});
  return[...by.values()].sort((a,b)=>(a.batchNum-b.batchNum)||a.name.localeCompare(b.name));
}
function myAssignments(){
  const t=me(),ids=new Set(mySections(t).map(s=>s.id));
  return D.assignments.filter(a=>ids.has(a.section)).sort((a,b)=>a.due.localeCompare(b.due)).map(a=>({id:a.id,title:a.title,sectionName:sName(a.section),lesson:lessonOf(a.lesson)?.title||'',due:a.due,dueTime:a.dueTime,status:a.status,pts:a.pts,
    submitted:subsOf(a).length,enrolled:enrolled(a.section).length,toGrade:subsOf(a).filter(x=>x.status==='Submitted').length}));
}
function myQuizzes(){
  const t=me(),ids=new Set(mySections(t).map(s=>s.id)),quizzes=D.quizzes.filter(q=>ids.has(q.section));
  settleMany(quizzes);
  return quizzes.map(q=>({id:q.id,title:q.title,sectionName:sName(q.section),status:eff(q),opens:q.opens,closes:q.closes,mins:q.mins,questions:q.questions.length,marks:qMax(q),attempts:attemptsOf(q).length,pending:attemptsOf(q).filter(a=>pend(q,a)).length}));
}
function myAnnouncements(){
  const t=me(),secs=mySections(t),ids=new Set(secs.map(s=>s.id));
  return{sections:secs.map(s=>({id:s.id,name:s.name})),items:[...D.ann.filter(a=>a.aud==='teachers').map(a=>({id:a.id,from:'Admin',subj:a.subj,msg:a.msg,t:a.t,sectionName:''})),
    ...D.tann.filter(a=>a.teacher===t.id&&ids.has(a.section)).map(a=>({id:a.id,from:'You',subj:a.subj,msg:a.msg,t:a.t,sectionName:sName(a.section)}))].sort((a,b)=>b.t-a.t)};
}
function meetings(){
  const t=me();
  return(D.meetings||[]).filter(m=>m.organizerId===t.id||(m.targets?.teachers||[]).includes(t.id))
    .sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(meetingView);
}
const meetingView=m=>({id:m.id,title:m.title,date:m.date,time:m.time,mins:m.mins,section:m.section||'',lesson:m.lesson||'',
  moduleName:sName(m.section),organizerName:m.organizerName,organizerId:m.organizerId,organizerRole:m.organizerRole,withType:m.withType||'students',
  withName:m.withName||'',status:m.status,autoAttendance:!!m.autoAttendance,startedAt:m.startedAt||null,endedAt:m.endedAt||null,
  audienceLabel:m.audienceLabel||m.withName||'',participantCount:m.participants?.length||0});
const meetingById=id=>{fresh();const m=(D.meetings||[]).find(x=>x.id===String(id||''));if(!m)fail(404,'Meeting not found.');return m};
const meetingAttendee=(m,role,id)=>role==='teacher'?(m.targets?.teachers||[]).includes(id)||m.organizerId===id:role==='student'?(m.targets?.students||[]).includes(id):false;
const meetingParticipant=(m,role,id)=>m.participants?.find(p=>p.role===role&&p.id===id);
function addMeetingParticipant(m,role,id,name){
  m.participants=m.participants||[];
  let p=meetingParticipant(m,role,id);
  if(!p){p={role,id,name,sessions:[]};m.participants.push(p)}
  const last=p.sessions[p.sessions.length-1];
  if(!last||last.leftAt) p.sessions.push({joinedAt:Date.now(),leftAt:null});
  commit();
  return p;
}
function meetingJoinData(m){
  return{meeting:meetingView(m),participants:(m.participants||[]).map(p=>({role:p.role,id:p.id,name:p.name,sessions:p.sessions.map(s=>({joinedAt:s.joinedAt,leftAt:s.leftAt||null}))})),
    requests:(m.joinRequests||[]).filter(r=>r.status==='pending').map(r=>({...r}))};
}
function teacherStartMeeting(id){
  const t=me(),m=meetingById(id);
  if(m.organizerRole!=='teacher'||m.organizerId!==t.id)fail(404,'Meeting not found.');
  if(m.status==='Scheduled'){m.status='Live';m.startedAt=Date.now();commit()}
  if(m.status!=='Live')fail(409,'This meeting is no longer live.');
  addMeetingParticipant(m,'teacher',t.id,t.name);return meetingJoinData(m);
}
function teacherMeetingRoom(id){
  const t=me(),m=meetingById(id);
  if(!meetingAttendee(m,'teacher',t.id))fail(404,'Meeting not found.');
  const p=meetingParticipant(m,'teacher',t.id),request=(m.joinRequests||[]).find(r=>r.teacherId===t.id);
  return{...meetingJoinData(m),admitted:m.organizerId===t.id||request?.status==='admitted',joined:!!(p?.sessions.some(s=>!s.leftAt)),requested:request?.status==='pending'};
}
function teacherRequestMeetingJoin(id){
  const t=me(),m=meetingById(id);
  if(!(m.targets?.teachers||[]).includes(t.id))fail(404,'Meeting invitation not found.');
  if(m.status!=='Live')fail(409,'This meeting is not live.');
  m.joinRequests=m.joinRequests||[];
  if(!m.joinRequests.some(r=>r.teacherId===t.id&&r.status==='pending'))m.joinRequests.push({teacherId:t.id,name:t.name,status:'pending',requestedAt:Date.now()});
  commit();return{requested:true,meetingId:m.id};
}
function teacherJoinMeeting(id){
  const t=me(),m=meetingById(id);
  if(!meetingAttendee(m,'teacher',t.id))fail(404,'Meeting invitation not found.');
  if(m.status!=='Live')fail(409,'This meeting is not live.');
  if(m.organizerId!==t.id&&!(m.joinRequests||[]).some(r=>r.teacherId===t.id&&r.status==='admitted'))fail(409,'The Admin must admit you before you can join.');
  addMeetingParticipant(m,'teacher',t.id,t.name);return meetingJoinData(m);
}
function studentMeetings(){
  const st=meS();
  return(D.meetings||[]).filter(m=>(m.targets?.students||[]).includes(st.id))
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(meetingView);
}
function studentJoinMeeting(id){
  const st=meS(),m=meetingById(id);
  if(!meetingAttendee(m,'student',st.id))fail(404,'Meeting not found.');
  if(m.status!=='Live')fail(409,'This meeting is not live.');
  addMeetingParticipant(m,'student',st.id,st.name);return meetingJoinData(m);
}
function studentMeetingRoom(id){
  const st=meS(),m=meetingById(id);
  if(!meetingAttendee(m,'student',st.id))fail(404,'Meeting not found.');
  return meetingJoinData(m);
}
function meetingLeave(id){
  const sessionUser=session();if(!sessionUser||!['teacher','student'].includes(sessionUser.role))fail(401,'Please sign in.');
  const who=sessionUser.role==='teacher'?me():meS(),m=meetingById(id);
  if(!meetingAttendee(m,sessionUser.role,who.id)&&m.organizerId!==who.id)fail(404,'Meeting not found.');
  const p=meetingParticipant(m,sessionUser.role,who.id),active=p?.sessions.find(s=>!s.leftAt);
  if(active){active.leftAt=Date.now();commit()}
  return{left:true};
}
function adminLeaveMeeting(id){
  const m=meetingById(id),p=meetingParticipant(m,'admin','admin'),active=p?.sessions.find(s=>!s.leftAt);
  if(active){active.leftAt=Date.now();commit()}
  return{left:true};
}
function autoRecordMeetingAttendance(m){
  if(!m.autoAttendance||!m.section||!m.lesson||!m.startedAt||!m.endedAt)return;
  const total=m.endedAt-m.startedAt;if(total<=0)return;
  const attendanceDate=new Date(m.startedAt).toISOString().slice(0,10),roster=enrolled(m.section);
  const presentIds=new Set((m.participants||[]).filter(p=>p.role==='student').filter(p=>
    p.sessions.reduce((sum,s)=>sum+Math.max(0,(s.leftAt||m.endedAt)-Math.max(s.joinedAt,m.startedAt)),0)>=total*.75
  ).map(p=>p.id));
  const students=roster.map(st=>({studentId:st.id,name:st.name,present:presentIds.has(st.id)}));
  const records=D.attendance=D.attendance||[],existing=records.find(r=>r.section===m.section&&r.lesson===m.lesson&&r.date===attendanceDate);
  const now=Date.now();
  if(existing)Object.assign(existing,{students,source:'meeting',meetingId:m.id,updatedAt:now});
  else records.push({id:uid('att'),section:m.section,lesson:m.lesson,date:attendanceDate,students,source:'meeting',meetingId:m.id,createdAt:now,updatedAt:now});
}
function finishMeeting(m){
  if(m.status!=='Live')fail(409,'This meeting is not live.');
  m.status='Completed';m.endedAt=Date.now();
  (m.participants||[]).forEach(p=>p.sessions.forEach(s=>{if(!s.leftAt)s.leftAt=m.endedAt}));
  autoRecordMeetingAttendance(m);commit();
  return meetingJoinData(m);
}
function teacherEndMeeting(id){
  const t=me(),m=meetingById(id);
  if(m.organizerRole!=='teacher'||m.organizerId!==t.id)fail(404,'Meeting not found.');
  return finishMeeting(m);
}
function adminMeetings(){
  fresh();return(D.meetings||[]).slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(meetingView);
}
function adminMeetingOptions(){
  fresh();
  return{
    courses:D.courses.map(c=>({id:c.id,name:c.name,batchName:D.batches.find(b=>b.id===c.batch)?.name||''})),
    teachers:D.teachers.filter(t=>t.on).map(t=>({id:t.id,name:t.name,role:t.role}))
  };
}
function adminDashboard(){
  fresh();
  const recent=[...D.students].sort((a,b)=>String(b.on).localeCompare(String(a.on))||String(b.id).localeCompare(String(a.id))).slice(0,4)
    .map(student=>({id:student.id,name:student.name,email:student.email,status:student.status,on:student.on,
      modules:D.enrollments.filter(enrollment=>enrollment.student===student.id).length}));
  const unassignedModules=D.sections.filter(section=>{
    const course=D.courses.find(item=>item.id===section.course);
    const batch=D.batches.find(item=>item.id===course?.batch);
    return !section.teacher&&batch?.status!=='Completed';
  }).length;
  return{students:D.students.length,activeBatches:D.batches.filter(batch=>batch.status==='Active').length,
    faculty:D.teachers.filter(teacher=>teacher.on).length,newDemos:D.demos.filter(demo=>demo.on>=iso(-7)).length,
    unassignedModules,recent};
}
function adminBatches(){
  fresh();
  return D.batches.map(batch=>{
    const courses=D.courses.filter(course=>course.batch===batch.id),sectionIds=new Set(D.sections.filter(section=>courses.some(course=>course.id===section.course)).map(section=>section.id));
    const students=new Set(D.enrollments.filter(enrollment=>sectionIds.has(enrollment.section)).map(enrollment=>enrollment.student));
    return{...batch,courses:courses.length,modules:sectionIds.size,students:students.size};
  }).sort((a,b)=>b.num-a.num);
}
function adminBatch(id){
  fresh();
  const batch=D.batches.find(item=>item.id===String(id));
  if(!batch)fail(404,'Batch not found.');
  const courses=D.courses.filter(course=>course.batch===batch.id).map(course=>{
    const sections=D.sections.filter(section=>section.course===course.id),studentIds=new Set(D.enrollments.filter(enrollment=>sections.some(section=>section.id===enrollment.section)).map(enrollment=>enrollment.student));
    return{...course,modules:sections.length,students:studentIds.size};
  });
  const sectionIds=new Set(D.sections.filter(section=>courses.some(course=>course.id===section.course)).map(section=>section.id));
  return{...batch,courses,modules:sectionIds.size,students:new Set(D.enrollments.filter(enrollment=>sectionIds.has(enrollment.section)).map(enrollment=>enrollment.student)).size};
}
function adminCourse(id){
  fresh();
  const course=D.courses.find(item=>item.id===String(id));
  if(!course)fail(404,'Course not found.');
  const batch=D.batches.find(item=>item.id===course.batch);
  if(!batch)fail(404,'Batch not found.');
  const modules=D.sections.filter(section=>section.course===course.id).map(section=>{
    const teacher=D.teachers.find(item=>item.id===section.teacher);
    return{...section,teacherName:teacher?.name||'',students:D.enrollments.filter(enrollment=>enrollment.section===section.id).length};
  });
  return{...course,batch:{id:batch.id,num:batch.num,name:batch.name},modules,students:new Set(D.enrollments.filter(enrollment=>modules.some(section=>section.id===enrollment.section)).map(enrollment=>enrollment.student)).size};
}
function adminBatchInput(input,id=''){
  const errors={},num=whole(input?.num,1,100000),name=str(input?.name,120,'name',errors,false),desc=str(input?.desc,500,'desc',errors,false),start=str(input?.start,10,'start',errors,false),status=str(input?.status,20,'status',errors);
  if(num===null)errors.num='Enter a batch number (1 or more)';
  else if(D.batches.some(batch=>batch.id!==id&&batch.num===num))errors.num='Batch '+num+' already exists';
  if(start&&!validAttendanceDate(start))errors.start='Enter a valid start date';
  if(!['Upcoming','Active','Completed'].includes(status))errors.status='Choose a valid status';
  if(Object.keys(errors).length)bad(errors);
  return{num,name,desc,start,status};
}
function adminCreateBatch(input){
  fresh();
  const batch={id:uid('b'),...adminBatchInput(input)};
  D.batches.push(batch);commit();return batch;
}
function adminUpdateBatch(id,input){
  fresh();
  const batch=D.batches.find(item=>item.id===String(id));
  if(!batch)fail(404,'Batch not found.');
  Object.assign(batch,adminBatchInput(input,batch.id));commit();return batch;
}
function adminDeleteBatch(id){
  fresh();
  const batch=D.batches.find(item=>item.id===String(id));
  if(!batch)fail(404,'Batch not found.');
  if(D.courses.some(course=>course.batch===batch.id))fail(409,'This batch still has courses. Remove its courses before deleting the batch.');
  D.batches=D.batches.filter(item=>item.id!==batch.id);commit();
}
function adminCourseInput(batchId,input,id=''){
  const errors={},name=str(input?.name,120,'name',errors),cat=str(input?.cat,30,'cat',errors),desc=str(input?.desc,500,'desc',errors,false);
  if(!D.batches.some(batch=>batch.id===batchId))fail(404,'Batch not found.');
  if(!errors.name&&D.courses.some(course=>course.id!==id&&course.batch===batchId&&course.name.toLowerCase()===name.toLowerCase()))errors.name='This batch already has a course with that name';
  if(!['Technical','Non-Technical'].includes(cat))errors.cat='Choose a valid category';
  if(Object.keys(errors).length)bad(errors);
  return{name,cat,desc};
}
function adminCreateCourse(batchId,input){
  fresh();
  const course={id:uid('c'),batch:String(batchId),...adminCourseInput(String(batchId),input)};
  D.courses.push(course);commit();return course;
}
function adminUpdateCourse(id,input){
  fresh();
  const course=D.courses.find(item=>item.id===String(id));
  if(!course)fail(404,'Course not found.');
  Object.assign(course,adminCourseInput(course.batch,input,course.id));commit();return course;
}
function adminDeleteCourse(id){
  fresh();
  const course=D.courses.find(item=>item.id===String(id));
  if(!course)fail(404,'Course not found.');
  if(D.sections.some(section=>section.course===course.id))fail(409,'This course still has modules. Remove its modules before deleting the course.');
  D.courses=D.courses.filter(item=>item.id!==course.id);commit();
}
function adminStudents(){
  fresh();
  return D.students.map(student=>{
    const enrollments=D.enrollments.filter(enrollment=>enrollment.student===student.id);
    const modules=enrollments.map(enrollment=>{
      const section=D.sections.find(item=>item.id===enrollment.section),course=D.courses.find(item=>item.id===section?.course),batch=D.batches.find(item=>item.id===course?.batch);
      return section&&course?{id:section.id,name:section.name,course:course.name,batchId:batch?.id||'',batchNum:batch?.num??null,path:[batch?`Batch ${batch.num}`:'Batch',course.name,section.name].join(' › ')}:null;
    }).filter(Boolean);
    return{id:student.id,name:student.name,email:student.email,status:student.status,attendance:student.att,track:student.trk||'',added:student.on,modules};
  });
}
function adminStudent(id){
  fresh();
  const student=D.students.find(item=>item.id===String(id));
  if(!student)fail(404,'Student not found.');
  const record=adminStudents().find(item=>item.id===student.id);
  return{...record,invoices:D.inv.filter(invoice=>invoice.who===student.name).map(invoice=>({id:invoice.id,title:invoice.what,amount:invoice.amt,status:invoice.st,date:invoice.d}))};
}
function adminStudentInput(input,id=''){
  const errors={},name=str(input?.name,120,'name',errors),email=str(input?.email,254,'email',errors),track=str(input?.trk,120,'trk',errors,false),status=str(input?.status,30,'status',errors);
  if(email&&!/^\S+@\S+\.\S+$/.test(email))errors.email='Enter a valid email address';
  if(!errors.email&&D.students.some(student=>student.id!==id&&student.email.toLowerCase()===email.toLowerCase()))errors.email='A student with this email already exists';
  if(!['Active','Pending Fee','Pending Verification','On Leave','Graduated'].includes(status))errors.status='Choose a valid student status';
  const attendance=input?.att===''||input?.att==null?null:Number(input.att);
  if(id&&(!Number.isFinite(attendance)||attendance<0||attendance>100))errors.att='Enter an attendance percentage from 0 to 100';
  if(Object.keys(errors).length)bad(errors);
  return{name,email,track,status,attendance};
}
function adminCreateStudent(input){
  fresh();
  const value=adminStudentInput(input);
  const maxId=Math.max(841,...D.students.map(student=>Number(String(student.id).match(/(\d+)$/)?.[1])||0));
  const student={id:'FS-2025-'+(maxId+1),name:value.name,email:value.email,status:value.status,att:100,trk:value.track,on:iso(0)};
  D.students.push(student);commit();return adminStudent(student.id);
}
function adminUpdateStudent(id,input){
  fresh();
  const student=D.students.find(item=>item.id===String(id));
  if(!student)fail(404,'Student not found.');
  const value=adminStudentInput(input,student.id);
  if(student.name!==value.name)(D.inv||[]).filter(invoice=>invoice.who===student.name).forEach(invoice=>{invoice.who=value.name});
  Object.assign(student,{name:value.name,email:value.email,status:value.status,att:value.attendance,trk:value.track});
  commit();return adminStudent(student.id);
}
function adminApproveStudent(id){
  fresh();
  const student=D.students.find(item=>item.id===String(id));
  if(!student)fail(404,'Student not found.');
  student.status='Active';commit();return adminStudent(student.id);
}
function adminDeleteStudent(id){
  fresh();
  const student=D.students.find(item=>item.id===String(id));
  if(!student)fail(404,'Student not found.');
  const studentId=student.id;
  D.students=D.students.filter(item=>item.id!==studentId);
  D.enrollments=D.enrollments.filter(item=>item.student!==studentId);
  D.submissions=(D.submissions||[]).filter(item=>item.student!==studentId);
  D.attempts=(D.attempts||[]).filter(item=>item.student!==studentId);
  D.attendance=(D.attendance||[]).map(record=>({...record,students:(record.students||[]).filter(item=>item.studentId!==studentId)}));
  D.messages=(D.messages||[]).filter(item=>item.student!==studentId);
  D.inv=(D.inv||[]).filter(invoice=>invoice.who!==student.name);
  (D.meetings||[]).forEach(meeting=>{
    if(meeting.targets?.students)meeting.targets.students=meeting.targets.students.filter(id=>id!==studentId);
  });
  commit();
}
function adminTeachers(){
  fresh();
  return D.teachers.map(teacher=>{
    const modules=D.sections.filter(section=>section.teacher===teacher.id).map(section=>({id:section.id,name:section.name,course:D.courses.find(course=>course.id===section.course)?.name||''}));
    return{...teacher,active:!!teacher.on,modules,upcomingClasses:D.sessions.filter(session=>session.date>=iso(0)&&modules.some(module=>module.id===session.section)).length};
  });
}
function adminTeacherInput(input,id=''){
  const errors={},name=str(input?.name,120,'name',errors),email=str(input?.email,254,'email',errors),role=str(input?.role,100,'role',errors),spec=str(input?.spec,120,'spec',errors),type=str(input?.type,30,'type',errors);
  if(email&&!/^\S+@\S+\.\S+$/.test(email))errors.email='Enter a valid email address';
  if(!errors.email&&D.teachers.some(teacher=>teacher.id!==id&&teacher.email.toLowerCase()===email.toLowerCase()))errors.email='This email is already used';
  if(!['Full-time','Visiting'].includes(type))errors.type='Choose Full-time or Visiting';
  if(Object.keys(errors).length)bad(errors);
  return{name,email,role,spec,type};
}
function adminCreateTeacher(input){
  fresh();
  const teacher={id:uid('t'),on:1,fid:'#FAC-0'+(104+D.teachers.length*4),...adminTeacherInput(input)};
  D.teachers.push(teacher);commit();return teacher;
}
function adminUpdateTeacher(id,input){
  fresh();
  const teacher=D.teachers.find(item=>item.id===String(id));
  if(!teacher)fail(404,'Teacher not found.');
  Object.assign(teacher,adminTeacherInput(input,teacher.id));commit();return teacher;
}
function adminSetTeacherActive(id,active){
  fresh();
  const teacher=D.teachers.find(item=>item.id===String(id));
  if(!teacher)fail(404,'Teacher not found.');
  if(typeof active!=='boolean')bad({active:'Choose an active state'});
  if(!active&&D.sections.some(section=>section.teacher===teacher.id))fail(409,'Reassign this teacher’s modules before deactivating them.');
  teacher.on=active?1:0;commit();return{...teacher,active:!!teacher.on};
}
function adminModules(courseId){
  fresh();
  const course=D.courses.find(item=>item.id===String(courseId));
  if(!course)fail(404,'Course not found.');
  return D.sections.filter(section=>section.course===course.id).map(section=>({
    ...section,students:D.enrollments.filter(enrollment=>enrollment.section===section.id).length,
    teacherName:D.teachers.find(teacher=>teacher.id===section.teacher)?.name||'',
    roster:D.enrollments.filter(enrollment=>enrollment.section===section.id).map(enrollment=>{
      const student=D.students.find(item=>item.id===enrollment.student);
      return student?{id:student.id,name:student.name,email:student.email,status:student.status,enrolled:enrollment.on}:null;
    }).filter(Boolean)
  }));
}
function adminModule(id){
  fresh();
  const module=D.sections.find(item=>item.id===String(id));
  if(!module)fail(404,'Module not found.');
  const course=D.courses.find(item=>item.id===module.course),batch=D.batches.find(item=>item.id===course?.batch);
  const teacher=D.teachers.find(item=>item.id===module.teacher);
  const data=adminModules(module.course).find(item=>item.id===module.id);
  return{...data,course:{id:course.id,name:course.name,cat:course.cat},batch:{id:batch.id,num:batch.num,name:batch.name||''},teacher:teacher?{id:teacher.id,name:teacher.name,email:teacher.email,spec:teacher.spec}:null};
}
function adminModuleInput(courseId,input,id=''){
  const errors={},name=str(input?.name,120,'name',errors),desc=str(input?.desc,500,'desc',errors,false),cap=input?.cap===''||input?.cap==null?0:whole(input.cap,1,100000);
  if(!D.courses.some(course=>course.id===courseId))fail(404,'Course not found.');
  if(!errors.name&&D.sections.some(section=>section.id!==id&&section.course===courseId&&section.name.toLowerCase()===name.toLowerCase()))errors.name='This course already has a module with that name';
  if(input?.cap!==''&&input?.cap!=null&&cap===null)errors.cap='Enter a positive capacity, or leave blank for no limit';
  if(Object.keys(errors).length)bad(errors);
  return{name,desc,cap};
}
function adminCreateModule(courseId,input){
  fresh();
  const module={id:uid('sec'),course:String(courseId),teacher:'',...adminModuleInput(String(courseId),input)};
  D.sections.push(module);commit();return module;
}
function adminUpdateModule(id,input){
  fresh();
  const module=D.sections.find(item=>item.id===String(id));
  if(!module)fail(404,'Module not found.');
  const values=adminModuleInput(module.course,input,module.id);
  if(values.cap&&values.cap<D.enrollments.filter(enrollment=>enrollment.section===module.id).length)bad({cap:'Capacity cannot be below current enrollment'});
  Object.assign(module,values);commit();return module;
}
function adminAssignModuleTeacher(id,teacherId){
  fresh();
  const module=D.sections.find(item=>item.id===String(id));
  if(!module)fail(404,'Module not found.');
  if(teacherId===''||teacherId==null)module.teacher='';
  else{
    const teacher=D.teachers.find(item=>item.id===String(teacherId));
    if(!teacher||!teacher.on)fail(404,'Active teacher not found.');
    module.teacher=teacher.id;
  }
  commit();return{...module};
}
function adminEnrollModule(id,studentIds){
  fresh();
  const module=D.sections.find(item=>item.id===String(id));
  if(!module)fail(404,'Module not found.');
  if(!Array.isArray(studentIds)||!studentIds.length)bad({students:'Select at least one student'});
  const unique=[...new Set(studentIds.map(String))],known=new Set(D.students.map(student=>student.id));
  if(unique.some(studentId=>!known.has(studentId)))bad({students:'One or more selected students are unavailable'});
  const current=new Set(D.enrollments.filter(enrollment=>enrollment.section===module.id).map(enrollment=>enrollment.student));
  const newIds=unique.filter(studentId=>!current.has(studentId));
  const capacity=module.cap||Infinity,room=capacity-current.size;
  if(D.set.seatCap&&newIds.length>room)bad({students:`Only ${Math.max(0,room)} seat(s) remain in this module`});
  newIds.forEach(student=>D.enrollments.push({section:module.id,student,on:iso(0)}));
  if(newIds.length)commit();
  return adminModules(module.course).find(item=>item.id===module.id);
}
function adminUnenrollModule(id,studentId){
  fresh();
  const module=D.sections.find(item=>item.id===String(id));
  if(!module||!D.enrollments.some(enrollment=>enrollment.section===module.id&&enrollment.student===String(studentId)))fail(404,'Enrollment not found.');
  D.enrollments=D.enrollments.filter(enrollment=>!(enrollment.section===module.id&&enrollment.student===String(studentId)));
  commit();
}
function adminDeleteModule(id){
  fresh();
  const module=D.sections.find(item=>item.id===String(id));
  if(!module)fail(404,'Module not found.');
  if(D.enrollments.some(enrollment=>enrollment.section===module.id))fail(409,'Remove enrolled students before deleting this module.');
  const lessons=D.lessons.filter(lesson=>lesson.section===module.id),lessonIds=new Set(lessons.map(lesson=>lesson.id));
  const assignments=D.assignments.filter(assignment=>assignment.section===module.id),assignmentIds=new Set(assignments.map(assignment=>assignment.id));
  const quizzes=D.quizzes.filter(quiz=>quiz.section===module.id),quizIds=new Set(quizzes.map(quiz=>quiz.id));
  D.sections=D.sections.filter(item=>item.id!==module.id);
  D.sessions=D.sessions.filter(session=>session.section!==module.id);
  D.meetings=(D.meetings||[]).filter(meeting=>meeting.section!==module.id);
  D.materials=D.materials.filter(material=>!lessonIds.has(material.lesson));
  D.lessons=D.lessons.filter(lesson=>lesson.section!==module.id);
  D.submissions=D.submissions.filter(submission=>!assignmentIds.has(submission.assignment));
  D.assignments=D.assignments.filter(assignment=>assignment.section!==module.id);
  D.attempts=D.attempts.filter(attempt=>!quizIds.has(attempt.quiz));
  D.quizzes=D.quizzes.filter(quiz=>quiz.section!==module.id);
  D.attendance=(D.attendance||[]).filter(record=>record.section!==module.id);
  D.tann=(D.tann||[]).filter(announcement=>announcement.section!==module.id);
  commit();
}
function adminSessions(){
  fresh();
  return D.sessions.map(session=>{
    const module=D.sections.find(item=>item.id===session.section),course=D.courses.find(item=>item.id===module?.course),teacher=D.teachers.find(item=>item.id===module?.teacher);
    return{...session,moduleName:module?.name||'',courseName:course?.name||'',teacherName:teacher?.name||'',modulePath:module&&course?course.name+' · '+module.name:''};
  }).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
}
function adminScheduleSession(input){
  fresh();
  const errors={},topic=str(input?.topic,120,'topic',errors),sectionId=String(input?.section||''),date=str(input?.date,10,'date',errors),time=str(input?.time,5,'time',errors),duration=whole(input?.mins,1,600),link=str(input?.link,500,'link',errors,false);
  const module=D.sections.find(item=>item.id===sectionId);
  if(!module)errors.section='Choose a module';
  if(!validAttendanceDate(date))errors.date='Enter a valid date';
  else if(date<iso(0))errors.date='Date cannot be in the past';
  if(!isTime(time))errors.time='Enter a valid time';
  if(duration===null)errors.mins='Enter a duration from 1 to 600 minutes';
  if(link&&!httpUrl(link))errors.link='Enter an http(s) URL';
  const startMinutes=isTime(time)?Number(time.slice(0,2))*60+Number(time.slice(3)):0;
  if(!Object.keys(errors).length&&module.teacher&&D.sessions.some(session=>{
    if(session.section===String(input?.id||'')||session.date!==date||D.sections.find(item=>item.id===session.section)?.teacher!==module.teacher)return false;
    const otherStart=Number(session.time.slice(0,2))*60+Number(session.time.slice(3));
    return startMinutes<otherStart+session.mins&&otherStart<startMinutes+duration;
  }))errors.time='This teacher already has an overlapping class scheduled at that time';
  if(Object.keys(errors).length)bad(errors);
  const session={id:uid('ses'),topic,section:sectionId,date,time,mins:duration,link};
  D.sessions.push(session);commit();return adminSessions().find(item=>item.id===session.id);
}
function adminDeleteSession(id){
  fresh();
  const session=D.sessions.find(item=>item.id===String(id));
  if(!session)fail(404,'Live class not found.');
  D.sessions=D.sessions.filter(item=>item.id!==session.id);commit();
}
function adminAnnouncements(){
  fresh();
  return D.ann.map(item=>{
    const batch=D.batches.find(value=>value.id===item.aud);
    return{...item,audience: item.aud==='all'?'All students':item.aud==='teachers'?'All teachers':batch?`Batch ${batch.num}${batch.name?' · '+batch.name:''}`:'Unknown audience'};
  }).sort((a,b)=>b.t-a.t);
}
function adminCreateAnnouncement(input){
  fresh();
  const errors={},subj=str(input?.subj,120,'subj',errors),msg=str(input?.msg,2000,'msg',errors),aud=str(input?.aud,80,'aud',errors);
  if(aud!=='all'&&aud!=='teachers'&&!D.batches.some(batch=>batch.id===aud))errors.aud='Choose an available audience';
  if(Object.keys(errors).length)bad(errors);
  const n=aud==='teachers'?D.teachers.filter(teacher=>teacher.on).length:aud==='all'?D.students.length:new Set(D.enrollments.filter(enrollment=>{
    const section=D.sections.find(item=>item.id===enrollment.section),course=D.courses.find(item=>item.id===section?.course);
    return course?.batch===aud;
  }).map(enrollment=>enrollment.student)).size;
  const announcement={id:uid('ann'),aud,subj,msg,t:Date.now(),n};
  D.ann.push(announcement);commit();return{...announcement,audience:aud==='all'?'All students':aud==='teachers'?'All teachers':D.batches.find(batch=>batch.id===aud)?.name||aud};
}
function adminDemos(){
  fresh();
  return D.demos.map(demo=>({...demo})).sort((a,b)=>String(b.on).localeCompare(String(a.on)));
}
function adminSetDemoStatus(id,status){
  fresh();
  const demo=D.demos.find(item=>item.id===String(id));
  if(!demo)fail(404,'Demo registration not found.');
  if(!['Pending','Approved','Contacted','Rejected','Enrolled'].includes(status))bad({status:'Choose a valid registration status'});
  demo.status=status;commit();return{...demo};
}
function adminDemoSessions(){
  fresh();
  return D.demoS.map(item=>({...item,leadName:D.teachers.find(teacher=>teacher.id===item.lead)?.name||''})).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
}
function adminCreateDemoSession(input){
  fresh();
  const errors={},title=str(input?.title,120,'title',errors),date=str(input?.date,10,'date',errors),time=str(input?.time,5,'time',errors),capacity=whole(input?.cap,1,100000),lead=str(input?.lead,80,'lead',errors,false),room=str(input?.room,120,'room',errors,false),link=str(input?.link,500,'link',errors,false);
  if(!validAttendanceDate(date)||date<iso(0))errors.date='Choose a valid date that is not in the past';
  if(!isTime(time))errors.time='Enter a valid time';
  if(capacity===null)errors.cap='Enter a positive capacity';
  if(lead&&!D.teachers.some(teacher=>teacher.id===lead&&teacher.on))errors.lead='Choose an active instructor';
  if(link&&!httpUrl(link))errors.link='Enter an http(s) URL';
  if(Object.keys(errors).length)bad(errors);
  const session={id:uid('ds'),title,date,time,cap:capacity,lead,room,link,track:'Technical Track',reg:0};
  D.demoS.push(session);commit();return session;
}
function adminCancelDemoSession(id){
  fresh();
  const session=D.demoS.find(item=>item.id===String(id));
  if(!session)fail(404,'Demo session not found.');
  D.demoS=D.demoS.filter(item=>item.id!==session.id);commit();
}
function adminConvertDemo(id,sectionId=''){
  fresh();
  const demo=D.demos.find(item=>item.id===String(id));
  if(!demo)fail(404,'Demo registration not found.');
  if(demo.status!=='Approved')fail(409,'Approve this registration before converting it to a student.');
  const section=sectionId?D.sections.find(item=>item.id===String(sectionId)):null;
  if(sectionId&&!section)fail(404,'Module not found.');
  if(D.students.some(student=>student.email.toLowerCase()===demo.email.toLowerCase()))bad({section:'A student with this email already exists'});
  if(section&&section.cap&&D.set.seatCap&&D.enrollments.filter(item=>item.section===section.id).length>=section.cap)bad({section:'That module is full'});
  const maxId=Math.max(841,...D.students.map(student=>Number(String(student.id).match(/(\d+)$/)?.[1])||0));
  const student={id:'FS-2025-'+(maxId+1),name:demo.name,email:demo.email,status:'Active',att:100,on:iso(0),trk:demo.track||''};
  D.students.push(student);
  if(section)D.enrollments.push({section:section.id,student:student.id,on:iso(0)});
  demo.status='Enrolled';commit();
  return{...student,module:section?.name||''};
}
function adminInvoices(){
  fresh();
  return D.inv.map(invoice=>({...invoice})).sort((a,b)=>String(b.d||'').localeCompare(String(a.d||'')));
}
function adminCreateInvoice(input){
  fresh();
  const errors={},who=str(input?.who,120,'who',errors),what=str(input?.what,200,'what',errors),amount=Number(input?.amt);
  if(!Number.isFinite(amount)||amount<=0||amount>10000000)errors.amt='Enter an amount greater than 0 and below 10,000,000';
  if(Object.keys(errors).length)bad(errors);
  const invoice={id:'INV-'+String(1000+D.inv.length),who,what,amt:amount,st:'Pending',d:iso(0),out:0,m:''};
  D.inv.unshift(invoice);commit();return invoice;
}
function adminSetInvoiceStatus(id,status){
  fresh();
  const invoice=D.inv.find(item=>item.id===String(id));
  if(!invoice)fail(404,'Invoice not found.');
  if(status==='Paid'&&invoice.st==='Pending'&&!invoice.out)invoice.st='Paid';
  else if(status==='Refunded'&&invoice.st==='Paid'&&!invoice.out)invoice.st='Refunded';
  else fail(409,'This invoice cannot be changed to that status.');
  commit();return{...invoice};
}
function adminSettings(){
  fresh();
  return{...D.set,...Object.fromEntries(['demoReg','welcome','seatCap','emailNew','emailPay','remFee','remSes','remHw','cert','stripe','zoom','smtp'].map(k=>[k,!!D.set[k]]))};
}
function adminUpdateSetting(key,value){
  fresh();
  const booleans=new Set(['demoReg','welcome','seatCap','emailNew','emailPay','remFee','remSes','remHw','cert','stripe','zoom','smtp']);
  if(booleans.has(key)&&typeof value!=='boolean')bad({value:'Choose an enabled or disabled state'});
  if(key==='cap'&&(!Number.isInteger(Number(value))||Number(value)<1||Number(value)>100000))bad({value:'Enter a default capacity from 1 to 100,000'});
  if(!booleans.has(key)&&key!=='cap')bad({key:'This setting cannot be changed here'});
  D.set[key]=key==='cap'?Number(value):value?1:0;commit();return adminSettings();
}
function adminActivityLog(){
  fresh();
  return D.log.map(item=>({at:item[0],action:item[1]})).reverse();
}
function adminCreateMeeting(i){
  fresh();
  const e={},title=str(i?.title,120,'title',e),date=str(i?.date,10,'date',e),time=str(i?.time,5,'time',e),mins=whole(i?.mins,15,240);
  if(!mins)e.mins='Choose a duration from 15 to 240 minutes';
  if(date&&!validAttendanceDate(date))e.date='Enter a valid date';
  if(date&&date<iso(0))e.date='Meeting date cannot be in the past';
  if(time&&!isTime(time))e.time='Enter a valid time';
  const courseIds=[...new Set((Array.isArray(i?.courses)?i.courses:[]).map(String))];
  const chosenSections=[...new Set((Array.isArray(i?.sections)?i.sections:[]).map(String))];
  const teacherIds=[...new Set((Array.isArray(i?.teachers)?i.teachers:[]).map(String))];
  if(courseIds.some(id=>!D.courses.some(c=>c.id===id)))e.courses='Choose valid courses';
  if(chosenSections.some(id=>!D.sections.some(s=>s.id===id)))e.sections='Choose valid modules';
  if(teacherIds.some(id=>!D.teachers.some(t=>t.id===id&&t.on)))e.teachers='Choose active teachers or faculty';
  const sectionIds=[...new Set([...chosenSections,...D.sections.filter(s=>courseIds.includes(s.course)).map(s=>s.id)])];
  if(!sectionIds.length&&!teacherIds.length)e.audience='Select at least one course or teacher/faculty member';
  if(Object.keys(e).length)bad(e);
  const studentIds=[...new Set(D.enrollments.filter(en=>sectionIds.includes(en.section)).map(en=>en.student))];
  const targets={students:studentIds,teachers:teacherIds};
  const moduleNames=courseIds.map(id=>D.courses.find(c=>c.id===id)?.name).filter(Boolean);
  const teacherNames=teacherIds.map(id=>D.teachers.find(t=>t.id===id)?.name).filter(Boolean);
  const m={id:uid('mt'),title,date,time,mins,section:sectionIds[0]||'',lesson:'',withType:'admin',withName:'Admin team',
    organizerRole:'admin',organizerId:'admin',organizerName:'Admin User',status:'Scheduled',createdAt:Date.now(),targets,
    participants:[],joinRequests:[],autoAttendance:false,audienceLabel:[...moduleNames,...teacherNames].join(', '),courses:courseIds};
  (D.meetings=D.meetings||[]).unshift(m);
  teacherIds.forEach(id=>D.messages.push({id:uid('ms'),teacher:id,student:null,thread:'admin',from:'admin',
    body:'Admin invited you to "'+title+'". Open the meeting from Messages when it is live.',
    at:Date.now(),read:false,meetingId:m.id}));
  commit();return meetingView(m);
}
function adminStartMeeting(id){
  const m=meetingById(id);
  if(m.status==='Scheduled'){m.status='Live';m.startedAt=Date.now();commit()}
  if(m.status!=='Live')fail(409,'This meeting is no longer live.');
  addMeetingParticipant(m,'admin','admin','Admin User');return meetingJoinData(m);
}
function adminMeetingRoom(id){const m=meetingById(id);return{...meetingJoinData(m),invitedTeacherIds:[...(m.targets?.teachers||[])]}}
function adminJoinMeeting(id){const m=meetingById(id);if(m.status!=='Live')fail(409,'This meeting is not live.');addMeetingParticipant(m,'admin','admin','Admin User');return meetingJoinData(m)}
function adminInviteTeacher(i){
  const m=meetingById(i?.meeting),t=D.teachers.find(x=>x.id===String(i?.teacher||'')&&x.on);
  if(!t)fail(404,'Active teacher not found.');
  if(m.status!=='Live')fail(409,'Only live meetings can invite a teacher.');
  m.targets=m.targets||{students:[],teachers:[]};
  if(m.targets.teachers.includes(t.id))fail(409,'This teacher has already been invited.');
  m.targets.teachers.push(t.id);
  m.joinRequests=m.joinRequests||[];
  const body='Admin wants you to join the live meeting "'+m.title+'".';
  D.messages.push({id:uid('ms'),teacher:t.id,student:null,thread:'admin',from:'admin',body,at:Date.now(),read:false,meetingId:m.id});
  commit();return{teacher:{id:t.id,name:t.name},meeting:meetingView(m)};
}
function adminAdmitTeacher(i){
  const m=meetingById(i?.meeting),id=String(i?.teacher||'');
  if(m.status!=='Live')fail(409,'This meeting is no longer live.');
  const request=(m.joinRequests||[]).find(r=>r.teacherId===id&&r.status==='pending');
  if(!request)fail(404,'Pending teacher request not found.');
  request.status='admitted';request.admittedAt=Date.now();
  const p=meetingParticipant(m,'teacher',id);if(p)p.admitted=true;
  commit();return{admitted:true,teacherId:id};
}
function adminEndMeeting(id){return finishMeeting(meetingById(id))}
function adminCancelMeeting(id){
  const m=meetingById(id);if(m.status==='Live')fail(409,'End a live meeting before cancelling it.');
  if(m.status==='Completed')fail(409,'A completed meeting cannot be cancelled.');
  m.status='Cancelled';commit();return meetingView(m);
}
function adminMeetingHistory(id){
  const m=meetingById(id);
  return{meeting:meetingView(m),participants:(m.participants||[]).map(p=>({role:p.role,name:p.name,sessions:p.sessions.map(s=>({...s}))}))};
}
function attendanceContext(t,sectionId,lessonId){
  const s=ownSection(t,String(sectionId||'')),l=ownLesson(t,String(lessonId||''));
  if(l.section!==s.id)fail(404,'Class not found.');
  return{s,l};
}
function attendance(sectionId,lessonId,date){
  const t=me(),{s,l}=attendanceContext(t,sectionId,lessonId);
  if(!validAttendanceDate(date))bad({date:'Choose a valid attendance date'});
  const record=(D.attendance||[]).find(x=>x.section===s.id&&x.lesson===l.id&&x.date===date);
  const saved=new Map((record?.students||[]).map(x=>[x.studentId,x]));
  const current=enrolled(s.id),currentIds=new Set(current.map(x=>x.id));
  const students=current.map(x=>({id:x.id,name:x.name,email:x.email,present:saved.get(x.id)?.present===true}));
  (record?.students||[]).filter(x=>!currentIds.has(x.studentId)).forEach(x=>students.push({
    id:x.studentId,name:x.name,email:'',present:x.present===true,enrolled:false
  }));
  return{section:{id:s.id,name:s.name},lesson:{id:l.id,title:l.title},date,exists:!!record,updatedAt:record?.updatedAt||null,source:record?.source||null,students};
}
function attendanceHistory(sectionId,lessonId){
  const t=me(),{s,l}=attendanceContext(t,sectionId,lessonId);
  return(D.attendance||[]).filter(x=>x.section===s.id&&x.lesson===l.id)
    .sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({
     date:x.date,total:x.students.length,present:x.students.filter(st=>st.present).length,updatedAt:x.updatedAt,source:x.source||'manual'
    }));
}
const validAttendanceDate=date=>isDate(date)&&new Date(date+'T00:00:00.000Z').toISOString().slice(0,10)===date;
function saveAttendance(i){
  const t=me(),{s,l}=attendanceContext(t,i?.section,i?.lesson),e={};
  const date=String(i?.date||'');
  if(!validAttendanceDate(date))e.date='Choose a valid attendance date';
  const roster=enrolled(s.id),currentIds=new Set(roster.map(x=>x.id));
  if(!roster.length)e.students='There are no enrolled students to mark attendance for';
  const records=D.attendance=D.attendance||[];
  const existing=records.find(x=>x.section===s.id&&x.lesson===l.id&&x.date===date);
  const previous=new Map((existing?.students||[]).map(x=>[x.studentId,x]));
  const rows=Array.isArray(i?.students)?i.students:[];const submitted=new Set();
  const students=[];
  if(!Array.isArray(i?.students))e.students='Submit attendance for the class roster';
  rows.forEach((row,index)=>{
    const id=String(row?.studentId||'');
    if(!id||submitted.has(id)){e.students='Each student must appear once';return}
    submitted.add(id);
    if(!currentIds.has(id)&&!previous.has(id)){e.students='Attendance can only be recorded for this module’s enrolled students';return}
    if(typeof row.present!=='boolean'){e.students='Choose present or absent for every student';return}
    const student=roster.find(x=>x.id===id),old=previous.get(id);
    students.push({studentId:id,name:student?.name||old.name,present:row.present});
  });
  if([...currentIds].some(id=>!submitted.has(id)))e.students='Submit attendance for every enrolled student';
  if(Object.keys(e).length)bad(e);
  const now=Date.now();
  if(existing)Object.assign(existing,{students,source:'manual',updatedAt:now});
  else records.push({id:uid('att'),section:s.id,lesson:l.id,date,students,source:'manual',createdAt:now,updatedAt:now});
  commit();
  return{date,updated:!!existing,updatedAt:now};
}
function createMeeting(i){
  const t=me(),e={},withType=String(i?.withType||'');
  const s=withType==='module'?ownSection(t,String(i?.section||'')):null;
  const title=str(i?.title,120,'title',e),date=str(i?.date,10,'date',e),time=str(i?.time,5,'time',e),mins=whole(i?.mins,15,240);
  if(withType!=='admin'&&withType!=='module')e.withType='Choose Admin or students in one of your modules';
  if(withType==='module'&&!s)e.section='Choose one of your modules';
  if(date&&!validAttendanceDate(date))e.date='Enter a valid date';
  if(time&&!isTime(time))e.time='Enter a valid time';
  if(date&&date<iso(0))e.date='Meeting date cannot be in the past';
  if(!mins)e.mins='Choose a duration from 15 to 240 minutes';
  if(Object.keys(e).length)bad(e);
  const students=s?enrolled(s.id):[];
  if(s&&!students.length)bad({section:'This module has no enrolled students to invite'});
  const m={id:uid('mt'),section:s?.id||'',lesson:'',title,date,time,mins,withType,withName:s?'Students · '+s.name:'Admin team',
    organizerRole:'teacher',organizerId:t.id,organizerName:t.name,status:'Scheduled',createdAt:Date.now(),
    targets:{students:students.map(st=>st.id),teachers:[]},participants:[],joinRequests:[],autoAttendance:false};
  (D.meetings=D.meetings||[]).unshift(m);commit();
  return meetingView(m);
}
function createModuleMeeting(i){
  const t=me(),s=ownSection(t,String(i?.section||'')),lesson=ownLesson(t,String(i?.lesson||'')),e={};
  if(lesson.section!==s.id)e.lesson='Choose a class from this module';
  const title=str(i?.title,120,'title',e),date=str(i?.date,10,'date',e),time=str(i?.time,5,'time',e),mins=whole(i?.mins,15,240);
  if(!mins)e.mins='Choose a duration from 15 to 240 minutes';
  if(date&&!validAttendanceDate(date))e.date='Enter a valid date';
  if(date&&date<iso(0))e.date='Meeting date cannot be in the past';
  if(time&&!isTime(time))e.time='Enter a valid time';
  const students=enrolled(s.id);
  if(!students.length)e.section='This module has no enrolled students to invite';
  if(Object.keys(e).length)bad(e);
  const m={id:uid('mt'),section:s.id,lesson:lesson.id,title,date,time,mins,withType:'students',withName:'Students · '+s.name,
    organizerRole:'teacher',organizerId:t.id,organizerName:t.name,status:'Scheduled',createdAt:Date.now(),
    targets:{students:students.map(st=>st.id),teachers:[]},participants:[],joinRequests:[],autoAttendance:true};
  (D.meetings=D.meetings||[]).unshift(m);commit();return meetingView(m);
}

/* ---------- messages: private threads (teacher <-> student, teacher <-> admin, or student <-> admin) ----------
   Student chats are scoped by the teacher/student pair and enrollment. Admin support threads are scoped to the signed-in teacher;
   the real backend must authenticate Admin endpoints independently because this browser-only demo has no Admin login. */
const myStudents=t=>{const m=new Map();mySections(t).forEach(s=>enrolled(s.id).forEach(st=>{if(!m.has(st.id))m.set(st.id,{st,secs:[]});m.get(st.id).secs.push(s.name)}));return m};
const msgs=(tid,sid)=>D.messages.filter(m=>m.teacher===tid&&m.student===sid).sort((a,b)=>a.at-b.at);
const adminMsgs=tid=>D.messages.filter(m=>m.thread==='admin'&&m.teacher===tid).sort((a,b)=>a.at-b.at);
const adminStudentMsgs=sid=>D.messages.filter(m=>m.thread==='admin-student'&&m.student===sid).sort((a,b)=>a.at-b.at);
const view=m=>({id:m.id,from:m.from,body:m.body,at:m.at,meetingId:m.meetingId||null});
function msgBody(i){const e={},body=str(i?.body,2000,'body',e);if(Object.keys(e).length)bad(e);return body}
function conversations(){
  const t=me();
  return[...myStudents(t).values()].map(({st,secs})=>{const L=msgs(t.id,st.id),last=L[L.length-1];
    return{student:{id:st.id,name:st.name},sections:secs,last:last?{body:last.body.slice(0,140),at:last.at,from:last.from}:null,unread:L.filter(m=>m.from==='student'&&!m.read).length}})
    .sort((a,b)=>(b.unread>0)-(a.unread>0)||(b.last?.at||0)-(a.last?.at||0)||a.student.name.localeCompare(b.student.name));
}
function conversation(studentId){
  const t=me(),e=myStudents(t).get(String(studentId));if(!e)fail(404,'Student not found.');
  const L=msgs(t.id,e.st.id);let ch=false;L.forEach(m=>{if(m.from==='student'&&!m.read){m.read=true;ch=true}});if(ch)commit();
  return{student:{id:e.st.id,name:e.st.name,email:e.st.email},sections:e.secs,messages:L.map(view)};
}
function sendMessage(i){
  const t=me(),e=myStudents(t).get(String(i?.student||''));if(!e)fail(404,'Student not found.');const body=msgBody(i);
  const m={id:uid('ms'),teacher:t.id,student:e.st.id,from:'teacher',body,at:Date.now(),read:false};D.messages.push(m);commit();return view(m);
}
const unreadQueries=()=>{const t=me();const ok=myStudents(t);return D.messages.filter(m=>m.teacher===t.id&&m.from==='student'&&!m.read&&ok.has(m.student)).length};
function teacherAdminInbox(){
  const t=me(),L=adminMsgs(t.id),last=L[L.length-1];
  return{admin:{id:'admin',name:'Admin team'},last:last?{body:last.body.slice(0,140),at:last.at,from:last.from}:null,unread:L.filter(m=>m.from==='admin'&&!m.read).length};
}
function teacherAdminConversation(){
  const t=me(),L=adminMsgs(t.id);let changed=false;
  L.forEach(m=>{if(m.from==='admin'&&!m.read){m.read=true;changed=true}});
  if(changed)commit();
  return{admin:{id:'admin',name:'Admin team'},messages:L.map(view)};
}
function sendAdminMessage(i){
  const t=me(),body=msgBody(i);
  const m={id:uid('ms'),teacher:t.id,student:null,thread:'admin',from:'teacher',body,at:Date.now(),read:false};
  D.messages.push(m);commit();return view(m);
}
function adminConversations(){
  fresh();
  return D.teachers.filter(t=>t.on||adminMsgs(t.id).length).map(t=>{
    const L=adminMsgs(t.id),last=L[L.length-1];
    return{teacher:{id:t.id,name:t.name,email:t.email,role:t.role,active:!!t.on},last:last?{body:last.body.slice(0,140),at:last.at,from:last.from}:null,unread:L.filter(m=>m.from==='teacher'&&!m.read).length};
  }).sort((a,b)=>(b.unread>0)-(a.unread>0)||(b.last?.at||0)-(a.last?.at||0)||a.teacher.name.localeCompare(b.teacher.name));
}
function adminConversation(teacherId){
  fresh();
  const teacher=D.teachers.find(t=>t.id===String(teacherId));
  if(!teacher)fail(404,'Teacher not found.');
  const L=adminMsgs(teacher.id);let changed=false;
  L.forEach(m=>{if(m.from==='teacher'&&!m.read){m.read=true;changed=true}});
  if(changed)commit();
  return{teacher:{id:teacher.id,name:teacher.name,email:teacher.email,role:teacher.role,active:!!teacher.on},messages:L.map(view)};
}
function adminSendMessage(i){
  fresh();
  const teacher=D.teachers.find(t=>t.id===String(i?.teacher||''));
  if(!teacher)fail(404,'Teacher not found.');
  const body=msgBody(i);
  const m={id:uid('ms'),teacher:teacher.id,student:null,thread:'admin',from:'admin',body,at:Date.now(),read:false};
  D.messages.push(m);commit();return view(m);
}
const adminUnreadMessages=()=>{fresh();return D.messages.filter(m=>m.thread==='admin'&&m.from==='teacher'&&!m.read).length};
function adminStudentConversations(){
  fresh();
  return D.students.map(student=>{
    const L=adminStudentMsgs(student.id),last=L[L.length-1];
    return{student:{id:student.id,name:student.name,email:student.email,status:student.status},last:last?{body:last.body.slice(0,140),at:last.at,from:last.from}:null,unread:L.filter(m=>m.from==='student'&&!m.read).length};
  }).sort((a,b)=>(b.unread>0)-(a.unread>0)||(b.last?.at||0)-(a.last?.at||0)||a.student.name.localeCompare(b.student.name));
}
function adminStudentConversation(studentId){
  fresh();
  const student=D.students.find(s=>s.id===String(studentId));
  if(!student)fail(404,'Student not found.');
  const L=adminStudentMsgs(student.id);let changed=false;
  L.forEach(m=>{if(m.from==='student'&&!m.read){m.read=true;changed=true}});
  if(changed)commit();
  return{student:{id:student.id,name:student.name,email:student.email,status:student.status},messages:L.map(view)};
}
function adminSendStudentMessage(i){
  fresh();
  const student=D.students.find(s=>s.id===String(i?.student||''));
  if(!student)fail(404,'Student not found.');
  const body=msgBody(i);
  const m={id:uid('ms'),teacher:null,student:student.id,thread:'admin-student',from:'admin',body,at:Date.now(),read:false};
  D.messages.push(m);commit();return view(m);
}
const adminUnreadStudentMessages=()=>{fresh();return D.messages.filter(m=>m.thread==='admin-student'&&m.from==='student'&&!m.read).length};

/* student side of the same conversations */
function studentLogin(email,pw){
  fresh();const s=D.students.find(x=>x.email.toLowerCase()===String(email||'').trim().toLowerCase());
  if(!s||s.status!=='Active'||pw!==(s.pw||DEMO_PW_S))fail(401,'Email or password is incorrect, or the account is inactive.');
  sessionStorage.setItem(SKEY,JSON.stringify({role:'student',ref:s.id,exp:Date.now()+TTL}));return{id:s.id,name:s.name};
}
function establishStudentSession(email,name){
  fresh();
  const address=String(email||'').trim().toLowerCase();
  let s=D.students.find(x=>x.email.toLowerCase()===address);
  if(!s&&address){
    const maxId=Math.max(841,...D.students.map(student=>Number(String(student.id).match(/(\d+)$/)?.[1])||0));
    s={id:'FS-2025-'+(maxId+1),name:String(name||address).trim()||address,email:String(email).trim(),status:'Active',att:100,trk:'',on:iso(0)};
    D.students.push(s);commit();
  }
  if(!s||s.status!=='Active')fail(401,'Email or password is incorrect, or the account is inactive.');
  sessionStorage.setItem(SKEY,JSON.stringify({role:'student',ref:s.id,exp:Date.now()+TTL}));return{id:s.id,name:s.name};
}
function meS(){const s=session();if(!s||s.role!=='student')fail(401,'Please sign in.');fresh();const st=D.students.find(x=>x.id===s.ref);if(!st||st.status!=='Active'){logout();fail(401,'This account is no longer active.')}return st}
const myTeachers=st=>{const m=new Map();D.enrollments.filter(e=>e.student===st.id).forEach(e=>{const sec=D.sections.find(x=>x.id===e.section),t=sec&&D.teachers.find(x=>x.id===sec.teacher&&x.on);if(t){if(!m.has(t.id))m.set(t.id,{t,secs:[]});m.get(t.id).secs.push(sec.name)}});return m};
function studentInbox(){
  const st=meS();
  const inbox=[...myTeachers(st).values()].map(({t,secs})=>{const L=msgs(t.id,st.id),last=L[L.length-1];return{teacher:{id:t.id,name:t.name},sections:secs,last:last?{body:last.body.slice(0,140),at:last.at,from:last.from}:null,unread:L.filter(m=>m.from==='teacher'&&!m.read).length}});
  const admin=adminStudentMsgs(st.id),last=admin[admin.length-1];
  inbox.unshift({teacher:{id:'admin',name:'Admin team'},sections:[],last:last?{body:last.body.slice(0,140),at:last.at,from:last.from}:null,unread:admin.filter(m=>m.from==='admin'&&!m.read).length});
  return inbox;
}
function studentConversation(teacherId){
  const st=meS();
  if(String(teacherId)==='admin'){
    const L=adminStudentMsgs(st.id);
    let changed=false;L.forEach(m=>{if(m.from==='admin'&&!m.read){m.read=true;changed=true}});if(changed)commit();
    return{teacher:{id:'admin',name:'Admin team'},sections:[],messages:L.map(view)};
  }
  const e=myTeachers(st).get(String(teacherId));if(!e)fail(404,'Teacher not found.');
  const L=msgs(e.t.id,st.id);let ch=false;L.forEach(m=>{if(m.from==='teacher'&&!m.read){m.read=true;ch=true}});if(ch)commit();
  return{teacher:{id:e.t.id,name:e.t.name},sections:e.secs,messages:L.map(view)};
}
function studentSend(i){
  const st=meS(),body=msgBody(i);
  if(String(i?.teacher||'')==='admin'){
    const m={id:uid('ms'),teacher:null,student:st.id,thread:'admin-student',from:'student',body,at:Date.now(),read:false};D.messages.push(m);commit();return view(m);
  }
  const e=myTeachers(st).get(String(i?.teacher||''));if(!e)fail(404,'Teacher not found.');
  const m={id:uid('ms'),teacher:e.t.id,student:st.id,from:'student',body,at:Date.now(),read:false};D.messages.push(m);commit();return view(m);
}

/* ---------- student learning workspace ---------- */
function studentModules(){
  const st=meS();
  return D.enrollments.filter(enrollment=>enrollment.student===st.id).map(enrollment=>{
    const section=D.sections.find(item=>item.id===enrollment.section);if(!section)return null;
    const{c,b}=ctx(section),teacher=D.teachers.find(item=>item.id===section.teacher&&item.on);
    const lessons=D.lessons.filter(item=>item.section===section.id&&item.status==='Published').sort((a,b)=>a.order-b.order).map(lesson=>({
      id:lesson.id,title:lesson.title,desc:lesson.desc||'',order:lesson.order,
      materials:D.materials.filter(item=>item.lesson===lesson.id).map(item=>({
        id:item.id,type:item.type,title:item.title,url:item.url||'',text:item.text||'',
        file:item.file?{name:item.file.name,size:item.file.size,data:item.file.data}:null
      }))
    }));
    const sessions=(D.sessions||[]).filter(item=>item.section===section.id).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
      .map(item=>({id:item.id,title:item.topic,date:item.date,time:item.time,mins:item.mins}));
    return{id:section.id,name:section.name,desc:section.desc||'',course:{id:c?.id||'',name:c?.name||'',cat:c?.cat||''},
      batch:{num:b?.num||'',name:b?.name||'',status:b?.status||''},teacher:teacher?.name||'Not assigned',lessons,sessions};
  }).filter(Boolean).sort((a,b)=>a.course.name.localeCompare(b.course.name)||a.name.localeCompare(b.name));
}
function studentAssignments(){
  const st=meS(),ids=new Set(D.enrollments.filter(item=>item.student===st.id).map(item=>item.section));
  return D.assignments.filter(item=>ids.has(item.section)&&item.status==='Published').sort((a,b)=>a.due.localeCompare(b.due)).map(item=>{
    const submission=D.submissions.find(entry=>entry.assignment===item.id&&entry.student===st.id);
    return{id:item.id,title:item.title,section:item.section,sectionName:sName(item.section),lesson:lessonOf(item.lesson)?.title||'',
      opens:item.opens,due:item.due,dueTime:item.dueTime,pts:item.pts,type:item.type,desc:item.desc||'',
      state:!submission?'Not submitted':submission.status==='Graded'?'Graded':submission.at>item.due+'T'+item.dueTime?'Late':'Submitted',
      score:submission?.score??null,feedback:submission?.feedback||'',submittedAt:submission?.at||'',file:submission?.file||''};
  });
}
function studentAssignment(id){
  const st=meS(),item=D.assignments.find(entry=>entry.id===String(id));
  if(!item||item.status!=='Published'||!isEnrolled(item.section,st.id))fail(404,'Assignment not found.');
  const lesson=lessonOf(item.lesson),submission=D.submissions.find(entry=>entry.assignment===item.id&&entry.student===st.id);
  return{id:item.id,title:item.title,desc:item.desc||'',opens:item.opens,due:item.due,dueTime:item.dueTime,pts:item.pts,type:item.type,
    section:item.section,sectionName:sName(item.section),lesson:lesson?.title||'',
    submission:submission?{status:submission.status,score:submission.score??null,feedback:submission.feedback||'',at:submission.at||'',file:submission.file||'',text:submission.text||''}:null};
}
function studentSubmitAssignment(i){
  const st=meS(),item=D.assignments.find(entry=>entry.id===String(i?.assignment||''));
  if(!item||item.status!=='Published'||!isEnrolled(item.section,st.id))fail(404,'Assignment not found.');
  if(item.opens>iso(0))fail(409,'This assignment is not open yet.');
  const existing=D.submissions.find(entry=>entry.assignment===item.id&&entry.student===st.id);
  if(existing?.status==='Graded')fail(409,'This submission has already been graded and cannot be changed.');
  const errors={},text=String(i?.text??'').trim(),file=i?.file;
  if(item.type==='text'){
    if(!text)errors.text='Enter your response';
    else if(text.length>10000)errors.text='Keep your response under 10000 characters';
  }else if(!file?.name)errors.file='Choose a file to submit';
  else if(!FILE_OK.test(String(file.name)))errors.file='Choose a supported file type';
  else if(!(Number(file.size)>0)||Number(file.size)>MAXF)errors.file='The demo upload limit is 1 MB per file';
  else if(!/^data:/.test(String(file.data||'')))errors.file='The file could not be read';
  if(Object.keys(errors).length)bad(errors);
  const submitted={assignment:item.id,student:st.id,status:'Submitted',score:null,feedback:'',file:item.type==='file'?String(file.name).slice(0,150):'',text:item.type==='text'?text:'',
    fileData:item.type==='file'?String(file.data):'',at:new Date().toISOString()};
  if(existing)Object.assign(existing,submitted);
  else D.submissions.push({id:uid('sb'),...submitted});
  commit();return studentAssignment(item.id);
}
function studentVisibleQuiz(student,id){
  const item=D.quizzes.find(entry=>entry.id===String(id||''));
  if(!item||item.status==='Draft'||!isEnrolled(item.section,student.id))fail(404,'Quiz not found.');
  return item;
}
function activeAttempt(student,item){
  const attempt=attemptsOf(item).find(entry=>entry.student===student.id);
  if(!attempt)fail(409,'Start the quiz before saving answers.');
  if(settleAttempt(item,attempt)){commit();fail(409,'Time is up. Your quiz has been submitted.');}
  if(attemptStatus(attempt)!=='in_progress')fail(409,'This quiz has already been submitted.');
  return attempt;
}
function studentQuizzes(){
  const st=meS(),ids=new Set(D.enrollments.filter(item=>item.student===st.id).map(item=>item.section));
  const visible=D.quizzes.filter(item=>ids.has(item.section)&&item.status!=='Draft');
  settleMany(visible);
  return visible.map(item=>{
    const attempt=attemptsOf(item).find(entry=>entry.student===st.id);
    const submitted=attemptStatus(attempt)==='submitted';
    return{id:item.id,title:item.title,desc:item.desc||'',section:item.section,sectionName:sName(item.section),status:eff(item),
      opens:item.opens,closes:item.closes,mins:item.mins,questions:item.questions.length,marks:qMax(item),
      state:attempt?qState(item,attempt):'Not attempted',score:submitted?tot(attempt):null,at:submitted?(attempt.at||''):''};
  }).sort((a,b)=>a.closes.localeCompare(b.closes));
}
function studentQuiz(id){const st=meS();return presentStudentQuiz(st,studentVisibleQuiz(st,id))}
function studentStartQuiz(id){
  const st=meS(),item=studentVisibleQuiz(st,id);
  if(settleQuiz(item))commit();
  const existing=attemptsOf(item).find(entry=>entry.student===st.id);
  if(existing&&attemptStatus(existing)==='in_progress')return presentStudentQuiz(st,item);
  if(existing)fail(409,'You have already submitted this quiz.');
  if(eff(item)!=='Active')fail(409,'This quiz is not currently open.');
  if(!item.questions.length)fail(409,'This quiz has no questions.');
  const attempt=createAttempt(item,st.id);
  if(!(attempt.deadline>attempt.startedAt))fail(409,'This quiz is not currently open.');
  D.attempts.push(attempt);commit();return presentStudentQuiz(st,item);
}
function studentSaveAnswer(i){
  const st=meS(),item=studentVisibleQuiz(st,i?.quiz),attempt=activeAttempt(st,item);
  const questionId=String(i?.question||''),question=paperOf(item,attempt).find(entry=>entry.id===questionId);
  if(!question)fail(404,'Question not found.');
  const revision=Number(i?.revision),stored=attempt.revisions[questionId]||0;
  if(Number.isInteger(revision)&&revision<stored)return presentStudentQuiz(st,item);
  const parsed=parseAnswer(question,i?.answer);
  if(parsed.error)bad({[parsed.error]:parsed.message});
  if(parsed.empty)delete attempt.answers[questionId];
  else attempt.answers[questionId]=parsed.value;
  if(i?.review===true)attempt.review[questionId]=true;
  else if(i?.review===false)delete attempt.review[questionId];
  if(Number.isInteger(revision))attempt.revisions[questionId]=revision;
  commit();return presentStudentQuiz(st,item);
}
function studentSaveScratch(i){
  const st=meS(),item=studentVisibleQuiz(st,i?.quiz),attempt=activeAttempt(st,item);
  const questionId=String(i?.question||'');
  if(!paperOf(item,attempt).some(entry=>entry.id===questionId))fail(404,'Question not found.');
  const revKey='scratch:'+questionId,revision=Number(i?.revision),stored=attempt.revisions[revKey]||0;
  if(Number.isInteger(revision)&&revision<stored)return presentStudentQuiz(st,item);
  attempt.scratch[questionId]=readScratch(i?.notes,i?.strokes);
  if(Number.isInteger(revision))attempt.revisions[revKey]=revision;
  commit();return presentStudentQuiz(st,item);
}
function studentExpireQuiz(id){
  const st=meS(),item=studentVisibleQuiz(st,id);
  const attempt=attemptsOf(item).find(entry=>entry.student===st.id);
  if(!attempt)fail(409,'Start the quiz before it can be submitted.');
  if(attemptStatus(attempt)==='in_progress'&&attemptDue(item,attempt)){finalizeAttempt(item,attempt);commit()}
  return presentStudentQuiz(st,item);
}
function studentSubmitQuiz(i){
  const st=meS(),item=studentVisibleQuiz(st,i?.quiz);
  let attempt=attemptsOf(item).find(entry=>entry.student===st.id);
  if(attempt&&attemptStatus(attempt)==='submitted')fail(409,'You have already submitted this quiz.');
  if(attempt&&settleAttempt(item,attempt)){commit();return presentStudentQuiz(st,item)}
  const paper=attempt?paperOf(item,attempt):item.questions;
  const hasAnswers=i?.answers&&typeof i.answers==='object'&&!Array.isArray(i.answers);
  const nextAnswers=hasAnswers?collectAnswers(paper,i.answers):null;
  const nextReview=i?.review&&typeof i.review==='object'&&!Array.isArray(i.review)?collectReview(paper,i.review):null;
  if(!attempt){
    if(eff(item)!=='Active')fail(409,'This quiz is not currently open.');
    if(!item.questions.length)fail(409,'This quiz has no questions.');
    attempt=createAttempt(item,st.id);
    if(nextAnswers)attempt.answers=nextAnswers;
    if(nextReview)attempt.review=nextReview;
    D.attempts.push(attempt);
  }else if(attemptDue(item,attempt)){
    finalizeAttempt(item,attempt);commit();return presentStudentQuiz(st,item);
  }else{
    if(nextAnswers)attempt.answers=nextAnswers;
    if(nextReview)attempt.review=nextReview;
  }
  finalizeAttempt(item,attempt);commit();return presentStudentQuiz(st,item);
}
function studentUpdateProfile(i){const st=meS(),name=String(i?.name??'').trim();if(name.length<2||name.length>80)bad({name:'Enter your name (2 to 80 characters)'});st.name=name;commit();return{id:st.id,name:st.name,email:st.email};}
function studentChangePassword(i){const st=meS(),cur=String(i?.current??''),next=String(i?.next??''),errors={};if(cur!==(st.pw||DEMO_PW_S))errors.current='Your current password is not correct';if(next.length<8)errors.next='Use at least 8 characters';else if(next===cur)errors.next='Choose a password different from your current one';if(Object.keys(errors).length)bad(errors);st.pw=next;commit();return{ok:true};}
function studentAnnouncements(){
  const st=meS(),enrollments=D.enrollments.filter(item=>item.student===st.id),sectionIds=new Set(enrollments.map(item=>item.section));
  const batchIds=new Set(enrollments.map(item=>{const section=D.sections.find(value=>value.id===item.section);return section&&D.courses.find(value=>value.id===section.course)?.batch}).filter(Boolean));
  const admin=D.ann.filter(item=>item.aud==='all'||batchIds.has(item.aud)).map(item=>({
    id:item.id,from:'Admin',subj:item.subj,msg:item.msg,t:item.t,audience:item.aud==='all'?'All students':D.batches.find(batch=>batch.id===item.aud)?.name||'Your batch'
  }));
  const teachers=D.tann.filter(item=>sectionIds.has(item.section)).map(item=>({
    id:item.id,from:D.teachers.find(teacher=>teacher.id===item.teacher)?.name||'Teacher',subj:item.subj,msg:item.msg,t:item.t,audience:sName(item.section)
  }));
  return[...admin,...teachers].sort((a,b)=>b.t-a.t);
}
function studentAttendance(){
  const st=meS(),sectionIds=new Set(D.enrollments.filter(item=>item.student===st.id).map(item=>item.section));
  return(D.attendance||[]).filter(record=>sectionIds.has(record.section)&&record.students?.some(item=>item.studentId===st.id))
    .map(record=>{
      const section=D.sections.find(item=>item.id===record.section),lesson=lessonOf(record.lesson),entry=record.students.find(item=>item.studentId===st.id);
      return{id:record.id,section:record.section,sectionName:section?.name||'',lesson:lesson?.title||'Class',date:record.date,
        present:entry.present===true,source:record.source||'manual'};
    }).sort((a,b)=>b.date.localeCompare(a.date)||a.sectionName.localeCompare(b.sectionName));
}
function studentDashboard(){
  const st=meS(),modules=studentModules(),assignments=studentAssignments(),quizzes=studentQuizzes(),meetings=studentMeetings(),announcements=studentAnnouncements(),inbox=studentInbox();
  const today=iso(0),end=iso(14),deadlines=[
    ...assignments.filter(item=>item.state==='Not submitted'&&item.due>=today&&item.due<=end).map(item=>({id:item.id,title:item.title,type:'assignment',sectionName:item.sectionName,date:item.due})),
    ...quizzes.filter(item=>(item.state==='Not attempted'||item.state==='In progress')&&item.status==='Active'&&item.closes>=today&&item.closes<=end).map(item=>({id:item.id,title:item.title,type:'quiz',sectionName:item.sectionName,date:item.closes}))
  ].sort((a,b)=>a.date.localeCompare(b.date));
  return{student:{id:st.id,name:st.name,email:st.email},modules:modules.length,assignments:assignments.length,
    pendingAssignments:assignments.filter(item=>item.state==='Not submitted'||item.state==='Late').length,
    quizzes:quizzes.length,unreadMessages:inbox.reduce((sum,item)=>sum+item.unread,0),
    upcomingMeetings:meetings.filter(item=>item.status==='Scheduled'||item.status==='Live').length,
    announcements:announcements.length,deadlines,announcementsPreview:announcements.slice(0,4)};
}

/* ---------- Admin: advanced settings (registration form, admin roles, API & integrations) ---------- */
const ADMIN_ROLES=['Super Admin','Academic Admin','Finance Admin','Support'],FIELD_MODES=['Required','Optional','Hidden'],CORE_FIELDS=4;
const superAdmins=()=>D.users.filter(u=>u.role==='Super Admin').length;
function adminAdvancedSettings(){
  fresh();
  return{
    form:D.form.map(([name,mode],index)=>({index,name,mode,removable:index>=CORE_FIELDS})),
    users:D.users.map(user=>({...user})),
    roles:[...ADMIN_ROLES],modes:[...FIELD_MODES],
    api:{keyHint:D.api.key.slice(0,12)+'••••••••',hook:D.api.hook||''}
  };
}
function adminSetFormField(index,mode){
  fresh();
  const field=D.form[Number(index)];
  if(!field)fail(404,'Form field not found.');
  if(!FIELD_MODES.includes(mode))bad({mode:'Choose Required, Optional or Hidden'});
  field[1]=mode;commit();return adminAdvancedSettings();
}
function adminAddFormField(name){
  fresh();
  const e={},label=str(name,60,'name',e);
  if(Object.keys(e).length)bad(e);
  if(D.form.some(field=>field[0].toLowerCase()===label.toLowerCase()))bad({name:'This field already exists'});
  D.form.push([label,'Optional']);commit();return adminAdvancedSettings();
}
function adminRemoveFormField(index){
  fresh();
  const i=Number(index);
  if(!D.form[i])fail(404,'Form field not found.');
  if(i<CORE_FIELDS)fail(409,'The first four registration fields cannot be removed.');
  D.form.splice(i,1);commit();return adminAdvancedSettings();
}
function adminInviteAdmin(){
  fail(409,'This system has one administrator.');
}
function adminSetAdminRole(id,role){
  fresh();
  const user=D.users.find(item=>item.id===String(id));
  if(!user)fail(404,'Admin not found.');
  if(!ADMIN_ROLES.includes(role))bad({role:'Choose a role'});
  if(user.role==='Super Admin'&&role!=='Super Admin'&&superAdmins()<2)fail(409,'Keep at least one Super Admin.');
  user.role=role;commit();return adminAdvancedSettings();
}
function adminRemoveAdmin(id){
  fresh();
  const user=D.users.find(item=>item.id===String(id));
  if(!user)fail(404,'Admin not found.');
  if(user.role==='Super Admin'&&superAdmins()<2)fail(409,'Keep at least one Super Admin.');
  D.users=D.users.filter(item=>item.id!==user.id);commit();return adminAdvancedSettings();
}
function adminRevealApiKey(){fresh();return{key:D.api.key}}
function adminRegenerateApiKey(){fresh();D.api.key='fs_live_'+uid('')+uid('');commit();return adminAdvancedSettings()}
function adminSetWebhook(url){
  fresh();
  const value=String(url??'').trim();
  if(value&&!/^https?:\/\//i.test(value))bad({hook:'Must start with http:// or https://'});
  D.api.hook=value;commit();return adminAdvancedSettings();
}
function adminResetSettings(){fresh();D.set=seed().set;D.form=seed().form;commit();return adminSettings()}

/* ---------- POST /teacher/announcements ---------- */
function postAnnouncement(i){
  const t=me(),s=ownSection(t,String(i?.section||'')),e={};
  const subj=str(i.subj,120,'subj',e),msg=str(i.msg,2000,'msg',e);
  if(Object.keys(e).length)bad(e);
  const a={id:uid('ta'),teacher:t.id,section:s.id,subj,msg,t:Date.now()};D.tann.unshift(a);commit();return a;
}
return{ApiError,adminAdvancedSettings,adminSetFormField,adminAddFormField,adminRemoveFormField,adminInviteAdmin,adminSetAdminRole,adminRemoveAdmin,adminRevealApiKey,adminRegenerateApiKey,adminSetWebhook,adminResetSettings,login,logout,session,me,updateOwnProfile,dashboard,section,createLesson,updateLesson,moveLesson,deleteLesson,addMaterial,deleteMaterial,createAssignment,updateAssignment,deleteAssignment,assignment,gradeSubmission,
  createQuiz,updateQuiz,deleteQuiz,setQuizStatus,quiz,saveQuestion,deleteQuestion,attempt,gradeAnswer,postAnnouncement,classes,myAssignments,myQuizzes,myAnnouncements,meetings,createMeeting,createModuleMeeting,teacherStartMeeting,teacherMeetingRoom,teacherRequestMeetingJoin,teacherJoinMeeting,teacherEndMeeting,studentMeetings,studentJoinMeeting,studentMeetingRoom,meetingLeave,adminMeetings,adminMeetingOptions,adminDashboard,adminBatches,adminBatch,adminCourse,adminCreateBatch,adminUpdateBatch,adminDeleteBatch,adminCreateCourse,adminUpdateCourse,adminDeleteCourse,adminStudents,adminStudent,adminCreateStudent,adminUpdateStudent,adminApproveStudent,adminDeleteStudent,adminTeachers,adminCreateTeacher,adminUpdateTeacher,adminSetTeacherActive,adminModules,adminModule,adminCreateModule,adminUpdateModule,adminAssignModuleTeacher,adminEnrollModule,adminUnenrollModule,adminDeleteModule,adminSessions,adminScheduleSession,adminDeleteSession,adminAnnouncements,adminCreateAnnouncement,adminDemos,adminSetDemoStatus,adminDemoSessions,adminCreateDemoSession,adminCancelDemoSession,adminConvertDemo,adminInvoices,adminCreateInvoice,adminSetInvoiceStatus,adminSettings,adminUpdateSetting,adminActivityLog,adminCreateMeeting,adminStartMeeting,adminMeetingRoom,adminJoinMeeting,adminLeaveMeeting,adminInviteTeacher,adminAdmitTeacher,adminEndMeeting,adminCancelMeeting,adminMeetingHistory,attendance,attendanceHistory,saveAttendance,conversations,conversation,sendMessage,unreadQueries,teacherAdminInbox,teacherAdminConversation,sendAdminMessage,adminConversations,adminConversation,adminSendMessage,adminUnreadMessages,adminStudentConversations,adminStudentConversation,adminSendStudentMessage,adminUnreadStudentMessages,studentLogin,establishStudentSession,establishTeacherSession,studentInbox,studentConversation,studentSend,studentModules,studentAssignments,studentAssignment,studentSubmitAssignment,studentQuizzes,studentQuiz,studentStartQuiz,studentSaveAnswer,studentSaveScratch,studentExpireQuiz,studentSubmitQuiz,studentAnnouncements,studentAttendance,studentDashboard,studentUpdateProfile,studentChangePassword,demoTeachers:()=>{fresh();return D.teachers.filter(t=>t.on).map(pub)},demoStudents:()=>{fresh();return D.students.filter(s=>s.status==='Active').map(s=>({id:s.id,name:s.name,email:s.email}))},storeKey:()=>STORE_KEY};
})();



/* Test hook: lets tests reach the raw store. Not used by the UI. */
export const __test = {
  get D() { return D; },
  set D(value) { D = value; },
  loadDB, save, seed, STORE_KEY
};
export { LMS, iso };
export default LMS;
