import {QUIZ_NAME_MAX_LENGTH,QUIZ_SORT_OPTIONS,savedQuizName,sortSavedQuizzes} from './quiz-library.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function savedQuizExclusionView(excludeSaved,eligible,available) {
  return `<div class="notice quiz-availability" role="status"><strong>${available} questions available</strong>${excludeSaved&&eligible!==available?`<span>${eligible-available} in saved quizzes</span>`:''}</div>
    <div class="switch-row saved-quiz-exclusion"><div><strong id="exclude-saved-exams-label">Do not include saved exams</strong><div id="exclude-saved-exams-help" class="small muted">Skip questions in your saved quizzes and mock exams.</div></div><button type="button" class="toggle ${excludeSaved?'on':''}" data-exclude-saved-exams role="switch" aria-checked="${excludeSaved}" aria-labelledby="exclude-saved-exams-label" aria-describedby="exclude-saved-exams-help"></button></div>`;
}

export function savedQuizLibraryView(library,{sort='newest',renameId=null}={}) {
  const rows=sortSavedQuizzes(library,sort);
  return `<section aria-labelledby="saved-quizzes-heading"><div class="section-head"><h2 id="saved-quizzes-heading">Saved quizzes</h2><span class="small muted">${rows.length} saved</span></div>
    ${rows.length?`<label class="field saved-quiz-sort">Sort by<select data-quiz-library-sort>${QUIZ_SORT_OPTIONS.map(([id,label])=>`<option value="${id}"${id===sort?' selected':''}>${label}</option>`).join('')}</select></label>`:''}
    ${rows.map(entry=>{
      const key=esc(entry.id),name=esc(savedQuizName(entry)),done=entry.status==='Completed';
      if(entry.id===renameId)return `<form class="glass pad saved-quiz-rename" data-quiz-rename-form="${key}"><label class="field">Quiz name<input name="quizName" maxlength="${QUIZ_NAME_MAX_LENGTH}" required value="${name}"></label><div class="row"><button class="btn" type="submit">Save name</button><button class="btn secondary" type="button" data-cancel-quiz-rename="${key}">Cancel</button></div></form>`;
      return `<div class="action-row saved-quiz"><button type="button" class="saved-quiz-open grow" data-open-quiz="${key}" aria-label="${done?'Review':'Resume'} ${name}"><span class="glyph cyan" aria-hidden="true">${done?'✓':'↻'}</span><span class="grow"><strong>${name}</strong><small>${done?`${entry.result.correct}/${entry.result.total} correct`:`Question ${(entry.session.index||0)+1} of ${entry.session.ids.length}`} · ${esc(entry.status)}</small></span></button><button type="button" class="btn secondary saved-quiz-rename-button" data-rename-quiz="${key}" aria-label="Rename ${name}">Rename</button><button type="button" class="icon-btn danger-text" data-delete-quiz="${key}" aria-label="Delete saved quiz: ${name}">⌫</button></div>`;
    }).join('')||'<p class="small muted">Your practice quizzes and mock exams will be saved here.</p>'}</section>`;
}
