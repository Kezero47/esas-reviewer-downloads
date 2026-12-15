import {QUIZ_NAME_MAX_LENGTH,QUIZ_SORT_OPTIONS,savedQuizName,sortSavedQuizzes} from './quiz-library.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function savedQuizExclusionView(excludeSaved,eligible,available) {
  return `<div class="notice quiz-availability" role="status"><strong>${available} questions available</strong>${excludeSaved&&eligible!==available?`<span>${eligible-available} in saved quizzes</span>`:''}</div>
    <div class="switch-row saved-quiz-exclusion"><div><strong id="exclude-saved-exams-label">Do not include saved exams</strong><div id="exclude-saved-exams-help" class="small muted">Skip items already in saved quizzes and mock exams.</div></div><button type="button" class="toggle ${excludeSaved?'on':''}" data-exclude-saved-exams role="switch" aria-checked="${excludeSaved}" aria-labelledby="exclude-saved-exams-label" aria-describedby="exclude-saved-exams-help"></button></div>`;
}

export function filterQuizLibrary(library,{query='',filter='all',sort='newest'}={}){
 const term=query.trim().toLocaleLowerCase();
 const rows=library.filter(entry=>{
  const done=entry.status==='Completed';
  if(filter==='paused'&&done||filter==='done'&&!done||filter==='pinned'&&!entry.pinned)return false;
  if(!term)return true;
  const session=entry.session;
  return [savedQuizName(entry),session.category,...(session.subjects||[]),...(session.sources||[])].join(' ').toLocaleLowerCase().includes(term)
   ||session.questions?.some(q=>[q.topic,q.sourceTitle].join(' ').toLocaleLowerCase().includes(term));
 });
 return sortSavedQuizzes(rows,sort).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
}

export function quizRowsView(library,options={}){
 const rows=filterQuizLibrary(library,options),limit=options.limit||10;
 return `<p class="quiz-matches" role="status">${rows.length} of ${library.length} saved</p>${rows.slice(0,limit).map(entry=>{
  const key=esc(entry.id),name=esc(savedQuizName(entry)),done=entry.status==='Completed',s=entry.session;
  const answered=s.ids.filter(id=>Number.isInteger(s.answers?.[id])).length;
  const total=done?entry.result?.total??s.ids.length:s.ids.length;
  const value=done?entry.result?.correct??0:answered;
  const date=entry.updatedAt||entry.createdAt;
  const timed=!done&&s.deadlineAt;
  const status=done?'Completed':timed?(Date.now()>=s.deadlineAt?'Time up':'Ends '+new Date(s.deadlineAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})):'Paused';
  if(entry.id===options.renameId)return `<form class="glass pad saved-quiz-rename" data-quiz-rename-form="${key}"><label class="field">Quiz name<input name="quizName" maxlength="${QUIZ_NAME_MAX_LENGTH}" required value="${name}"></label><div class="row"><button class="btn" type="submit">Save name</button><button class="btn secondary" type="button" data-cancel-quiz-rename="${key}">Cancel</button></div></form>`;
  return `<article class="quiz-record">
   <button type="button" class="saved-quiz-open" data-open-quiz="${key}" aria-label="${done?'Review':'Resume'} ${name}">
    <span class="quiz-line"><small>${entry.pinned?'Pinned · ':''}${status}</small><small>${date?esc(new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})):''}</small></span>
    <strong>${name}</strong>
    <span class="meter"><i style="width:${Math.round(100*value/Math.max(1,total))}%"></i></span>
    <span class="quiz-line"><small>${value}/${total} ${done?'correct':'answered'}</small><b>${done?'Review':timed&&Date.now()>=s.deadlineAt?'Open':'Resume'} ›</b></span>
   </button>
   <div class="quiz-record-tools">
    <button data-pin-quiz="${key}" aria-pressed="${!!entry.pinned}">${entry.pinned?'Unpin':'Pin'}</button>
    <button data-rename-quiz="${key}" aria-label="Rename ${name}">Rename</button>
    <button class="danger-text" data-delete-quiz="${key}" aria-label="Delete saved quiz: ${name}">Delete</button>
   </div></article>`;
 }).join('')||'<p class="empty">No matching quizzes</p>'}
 ${rows.length>limit?'<button class="btn secondary wide" data-quiz-more>Show more</button>':''}`;
}

export function savedQuizLibraryView(library,options={}) {
 const {sort='newest',filter='all',query=''}=options;
 return `<section class="quiz-library" aria-labelledby="saved-quizzes-heading">
  <div class="section-head"><h2 id="saved-quizzes-heading">Saved quizzes</h2><button class="link-button" data-go="attempt-history">History ›</button></div>
  ${library.length?`<div class="print-find"><input type="search" data-quiz-search aria-label="Search saved quizzes" placeholder="Quiz, topic or source" value="${esc(query)}"><select aria-label="Sort saved quizzes" data-quiz-library-sort>${QUIZ_SORT_OPTIONS.map(([id,label])=>`<option value="${id}"${id===sort?' selected':''}>${label}</option>`).join('')}</select></div>
  <div class="quiz-filters" role="group" aria-label="Filter saved quizzes">${[['all','All'],['paused','Ongoing'],['done','Completed'],['pinned','Pinned']].map(([id,label])=>`<button data-quiz-filter="${id}" aria-pressed="${filter===id}">${label}</button>`).join('')}</div>
  <div data-quiz-results>${quizRowsView(library,options)}</div>`:'<p class="small muted">No saved quizzes.</p>'}
 </section>`;
}
