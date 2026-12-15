import {uniqueExamPool} from './exam-library.js';
import {unusedExamPool,normalizeExamPath} from './exam-workspace.js';

export function mixValues(data,ids){
 return Object.fromEntries(ids.map(id=>[id,Object.fromEntries(['Terminology','Solving'].map(type=>{
  const value=data.get(type+':'+id);
  return [type,value==null||value===''?NaN:Number(value)];
 }))]));
}

// Share the total fairly, then redistribute any overflow to rows with capacity.
export function spreadItems(total,limits){
 const counts=limits.map(()=>0);
 let left=Math.min(total,limits.reduce((a,b)=>a+b,0));
 while(left>0){
  const before=left;
  limits.forEach((max,i)=>{if(left>0&&counts[i]<max){counts[i]++;left--;}});
  if(left===before)break;
 }
 return counts;
}
function mixPanel(subjects,ids,pool,sets,value,total){
 const rows=ids.map(id=>{
  const limits=['Terminology','Solving'].map(type=>Math.floor(pool.filter(q=>q.subject===id&&q.type===type).length/sets));
  return {id,name:subjects.find(s=>s.id===id)?.name||id,limits};
 });
 const split=spreadItems(total,rows.map(r=>r.limits[0]+r.limits[1]));
 return `<section class="print-mix"><div class="print-head"><h3>Items per set</h3><button type="button" class="link-button" data-print-even>Split evenly</button></div>
 ${rows.map(({id,name,limits},i)=>{
  const initial=spreadItems(split[i],limits);
  return `<div class="print-subject"><div class="print-head"><strong>${esc(name)}</strong><span data-print-subtotal></span></div>
   <div class="exam-builder-grid">${['Terminology','Solving'].map((type,j)=>`<label class="field">${type}
    <input data-print-count type="number" inputmode="numeric" name="${type}:${esc(id)}" min="0" step="1" max="${limits[j]}" value="${esc(value(type+':'+id,initial[j]))}" aria-label="${esc(name)} ${type}" required>
    <small>${limits[j]} available per set</small></label>`).join('')}</div></div>`;
 }).join('')}
 <p data-print-summary role="status"></p></section>`;
}
export function refreshExamMix(form,even=false){
 if(!form?.querySelector?.('.print-mix'))return;
 const rows=[...form.querySelectorAll('.print-subject')];
 const limits=rows.map(row=>[...row.querySelectorAll('[data-print-count]')].map(input=>Number(input.max)));
 const split=even?spreadItems(Number(form.elements.count.value),limits.map(pair=>pair[0]+pair[1])):null;
 const sums=[0,0];
 let invalid=false;
 rows.forEach((row,i)=>{
  const values=even?spreadItems(split[i],limits[i]):null;
  let subtotal=0;
  row.querySelectorAll('[data-print-count]').forEach((input,j)=>{
   if(even)input.value=values[j];
   const n=Number(input.value);
   invalid ||= !input.validity.valid;
   input.setAttribute('aria-invalid',String(!input.validity.valid));
   sums[j]+=n;subtotal+=n;
  });
  row.querySelector('[data-print-subtotal]').textContent=subtotal+' items';
 });
 const total=sums[0]+sums[1],summary=form.querySelector('[data-print-summary]');
 form.elements.count.value=total;
 const footer=form.querySelector('[data-print-total]');if(footer)footer.textContent=total;
 summary.textContent=invalid?'Check the highlighted counts against availability.':`${sums[0]} terms + ${sums[1]} solving = ${total} per set`;
 form.querySelector('[data-print-create]').disabled=invalid||total<1;
}
import {questionMediaHtml} from './question-media.js';
import {examQuestions} from './printable-exam.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function manualQuestionPickerView(bank,{filters={},selected=[],search='',page=0,selectedOnly=false}={},registry=[]){
 const chosen=new Set(selected),sources=new Map(registry.map(s=>[s.id,s.title]));
 let pool=selectedOnly?examQuestions(bank).filter(q=>chosen.has(q.id)):filters.subjects?.length&&filters.sources?.length?examQuestions(bank,filters):[];
 const term=search.trim().toLocaleLowerCase();if(term)pool=pool.filter(q=>`${q.prompt} ${q.number||''} ${q.section||''} ${sources.get(q.sourceId)||''}`.toLocaleLowerCase().includes(term));
 const pages=Math.max(1,Math.ceil(pool.length/20)),current=Math.min(page,pages-1),rows=pool.slice(current*20,current*20+20);
 return `<section class="exam-question-picker" aria-label="Choose exam questions"><div class="exam-panel-heading"><div><h3>Choose your questions</h3><p class="small muted">Selections stay checked while you search or change filters.</p></div><strong class="exam-selected-count" role="status">${selected.length} selected</strong></div><label class="field">Search questions<input type="search" data-exam-search value="${esc(search)}" placeholder="Question text, number or source"></label><div class="exam-picker-tools"><button type="button" class="btn secondary" data-exam-selected-only aria-pressed="${selectedOnly}">${selectedOnly?'Show matching questions':'Show selected only'}</button><button type="button" class="btn secondary" data-exam-select-page>Select this page</button><button type="button" class="btn secondary" data-exam-clear-selection>Clear selection</button></div><p class="small muted">${pool.length} ${selectedOnly?'selected':'matching'} questions · ${rows.length?current*20+1:0}–${Math.min((current+1)*20,pool.length)} shown</p><div class="exam-question-list">${rows.map(q=>`<article class="exam-question-option ${chosen.has(q.id)?'is-selected':''}"><label><input type="checkbox" data-exam-select="${esc(q.id)}" ${chosen.has(q.id)?'checked':''}><span><small>${esc(q.section||'Question')} · ${esc(q.number||'')} · ${esc(q.type)}</small><strong>${esc(q.prompt)}</strong><small>${esc(sources.get(q.sourceId)||q.sourceId)}</small></span></label><details><summary>View choices and diagram</summary>${questionMediaHtml(q)}<ol type="A">${q.choices.map(c=>`<li>${esc(c)}</li>`).join('')}</ol></details></article>`).join('')||'<p class="empty">No questions match. Try another search or broaden your filters.</p>'}</div><div class="exam-picker-pagination"><button type="button" class="btn secondary" data-exam-picker-page="${current-1}" ${current===0?'disabled':''}>Previous</button><span>Page ${current+1} of ${pages}</span><button type="button" class="btn secondary" data-exam-picker-page="${current+1}" ${current+1>=pages?'disabled':''}>Next</button></div></section>`;
}
export function examBuilderView({bank,registry,subjects,sourceMarkup,draft=null,manual={},unlocked=true,parent=[],library=[]}={}){
 const value=(name,fallback='')=>draft?.get(name)??fallback;
 const subjectIds=draft?draft.getAll('subjects'):[],sourceIds=draft?draft.getAll('sources'):[];
 const mixed=value('selectionMode','automatic')==='automatic'&&draft?.has('exactMix');
 const filters={subjects:subjectIds,sources:sourceIds,type:mixed?'All':value('type','All')};
 const mode=value('selectionMode','automatic'),pool=subjectIds.length&&sourceIds.length?examQuestions(bank,filters):[];
 const sets=value('setMode','different')==='different'?Math.max(1,Number(value('setCount',1))||1):1;
 let eligible=pool;
 if(value('setMode','different')==='different'&&(!draft||draft.has('excludeSaved'))){
  try{eligible=unusedExamPool(bank,pool,library,normalizeExamPath(value('folder',parent.length?parent:'ESAS Practice Exams')));}catch{}
 }
 const unique=uniqueExamPool(eligible),showMix=mixed&&subjectIds.length&&sourceIds.length;
 const total=Number(value('count',80)),base=subjectIds.length?Math.floor(total/subjectIds.length):0;
 const quota=id=>Number(value('subjectCount:'+id,base+(subjectIds.indexOf(id)<total%subjectIds.length?1:0)));
 const chosen=new Set(manual.selected||[]);
 const selectedCount=id=>bank.filter(q=>chosen.has(q.id)&&q.subject===id).length;
 const radio=(name,val,label,description='',fallback)=>`<label><input type="radio" name="${name}" value="${val}" ${value(name,fallback)===val?'checked':''}><span><b>${label}</b>${description?`<small>${description}</small>`:''}</span></label>`;
 return `<section class="exam-builder" id="exam-builder"><div class="section-head"><div><h2>Create your exam</h2></div></div><form id="exam-form" class="glass pad"><div class="exam-step"><span>1</span><h3>Exam details</h3></div><label class="field">Exam folder<input name="folder" maxlength="400" value="${esc(value('folder',parent.length?parent.join(' / '):'ESAS Practice Exams'))}" required><small>Use / for subfolders.</small></label><label class="field">Exam title<input name="title" value="${esc(value('title','ESAS PRACTICE EXAM'))}" required maxlength="160"></label><label class="field">Set label<input name="set" maxlength="30" value="${esc(value('set','A'))}" placeholder="A, B or Practice 1"></label><details class="exam-optional" data-exam-section="school"><summary>School, department and course (optional)</summary>${[['institution','School / institution'],['department','Department'],['course','Course']].map(([name,label])=>`<label class="field">${label}<input name="${name}" maxlength="160" value="${esc(value(name))}"></label>`).join('')}</details><div class="exam-step" id="print-questions"><span>2</span><h3>Select questions</h3></div><div class="exam-choice-group exam-selection-mode">${radio('selectionMode','automatic','Automatic selection','','automatic')}${radio('selectionMode','manual','Choose manually','','automatic')}</div><div class="exam-builder-grid"><label class="field">${showMix?'Items per set':'Questions per set'}<input name="count" type="number" inputmode="numeric" ${showMix?'readonly aria-describedby="mix-note"':''} min="1" max="${bank.length}" value="${esc(value('count',80))}" required></label><label class="field">Number of sets<input type="number" name="setCount" value="${esc(value('setCount',1))}" min="1" max="20" required></label></div>${showMix?'<small id="mix-note">Calculated from the subject mix below</small>':`<div class="print-presets">${[20,50,80,100].map(n=>`<button type="button" data-print-size="${n}" aria-pressed="${total===n}">${n}</button>`).join('')}</div>`}
 <fieldset class="subject-picker exam-choice-group" ${Number(value('setCount',1))===1?'hidden':''}><legend>When creating multiple sets</legend>${radio('setMode','different','Different questions','No repeated questions between the new sets.','different')}${radio('setMode','shuffle','Same questions, shuffled','Change question order across sets.','different')}</fieldset><details class="exam-filter-panel" data-exam-section="filters" ${manual.filtersOpen===false?'':'open'}><summary>Subjects and sources <small>${unique.length} available</small></summary><fieldset class="subject-picker"><legend>Subjects</legend><button type="button" class="btn secondary" data-exam-toggle-choices="subjects">${subjects.filter(s=>bank.some(q=>q.subject===s.id)).every(s=>subjectIds.includes(s.id))?'Deselect all subjects':'Select all subjects'}</button>${subjects.filter(s=>bank.some(q=>q.subject===s.id)).map(s=>`<label class="switch-row"><span><strong>${esc(s.name)}</strong><small>${bank.filter(q=>q.subject===s.id).length} available${subjectIds.includes(s.id)&&!mixed?` · ${mode==='manual'?selectedCount(s.id):quota(s.id)} ${mode==='manual'?'selected':'per set'}`:''}</small></span><input type="checkbox" name="subjects" aria-label="${esc(s.name)}" value="${esc(s.id)}" ${subjectIds.includes(s.id)?'checked':''}></label>${subjectIds.includes(s.id)&&mode==='automatic'&&!mixed?`<label class="field subject-quota">Questions from ${esc(s.name)}<input type="number" name="subjectCount:${esc(s.id)}" min="0" step="1" value="${quota(s.id)}" required></label>`:''}`).join('')}${mode==='automatic'&&!mixed&&subjectIds.length?'<p class="footnote">Counts must add up to the total per set.</p>':''}</fieldset><fieldset class="subject-picker"><legend>Sources</legend>${subjectIds.length?`<button type="button" class="btn secondary" data-exam-toggle-choices="sources">${registry.length&&registry.every(s=>sourceIds.includes(s.id))?'Deselect all sources':'Select all sources'}</button>${sourceMarkup}`:'<p class="small muted">Select a subject to see its sources.</p>'}</fieldset>${mixed?'':`<fieldset class="subject-picker"><legend>Question type</legend><div class="exam-choice-group">${['All','Terminology','Solving'].map(type=>radio('type',type,type,'','All')).join('')}</div></fieldset>`}</details>
 ${mode==='automatic'?`<label class="switch-row print-toggle"><span><strong>Exact mix by subject</strong><small>Set terminology and solving counts</small></span><input type="checkbox" name="exactMix" ${mixed?'checked':''}></label>`:''}
 ${showMix?mixPanel(subjects,subjectIds,unique,sets,value,total):''}
 ${mode==='manual'?`<p class="exam-selection-summary"><strong>${manual.selected?.length||0} selected</strong> · Select exactly ${Number(value('count',80))*(value('setMode','different')==='different'?Number(value('setCount',1)):1)} questions for this configuration.</p>${!unlocked?'<p class="small muted">Unlock printable exams to browse and select questions.</p>':manual.open?manualQuestionPickerView(bank,{...manual,filters},registry):'<button type="button" class="btn secondary wide" data-exam-open-picker>Choose questions</button>'}`:`<p class="exam-selection-summary"><strong>${unique.length} unique questions available</strong> · ${sets} distinct set${sets===1?'':'s'}</p><label class="switch-row"><span>Exclude questions already used in this exam folder</span><input type="checkbox" name="excludeSaved" ${value('setMode')==='shuffle'?'disabled':''} ${!draft||draft.has('excludeSaved')?'checked':''}></label>`}<div class="exam-step" id="print-layout"><span>3</span><h3>Layout and answer key</h3></div><label class="field">Paper size<select name="paperSize">${[['a4','A4 (210 × 297 mm)'],['letter','Letter (8.5 × 11 in)'],['legal13','Legal (8.5 × 13 in)']].map(([key,label])=>`<option value="${key}" ${value('paperSize','a4')===key?'selected':''}>${label}</option>`).join('')}</select></label><fieldset class="subject-picker"><legend>Page layout</legend><div class="exam-layout-options">${radio('columns','1','One column','Room for longer questions.','2')}${radio('columns','2','Two columns','Compact exam pages.','2')}</div></fieldset><details class="exam-optional" data-exam-section="answers"><summary>Answer-key distribution</summary><div class="exam-choice-group">${radio('answerLayout','original','Keep source choice order','Aggregate all/none choices stay in D.','original')}${radio('answerLayout','balanced','Balance A / B / C / D','','original')}${radio('answerLayout','custom','Custom counts per set','','original')}</div><div class="answer-counts">${['A','B','C','D'].map(letter=>`<label class="field">${letter}<input type="number" name="answer${letter}" min="0" step="1" value="${esc(value('answer'+letter,20))}" aria-label="Correct answers in ${letter}"></label>`).join('')}</div><p class="footnote">Custom counts must total the questions per set. Aggregate choices stay in D; automatic balance accounts for them.</p></details><label class="switch-row"><span>Randomize question order</span><input type="checkbox" name="random" ${!draft||draft.has('random')?'checked':''}></label><p class="footnote">Includes a separate answer key page.</p><p class="exam-requirements" role="status">${!subjectIds.length?'Select at least one subject to continue.':!sourceIds.length?'Select at least one source to continue.':`${subjectIds.length} subject${subjectIds.length===1?'':'s'} · ${sourceIds.length} source${sourceIds.length===1?'':'s'}`}</p><div class="print-order"><strong><span data-print-total>${esc(total)}</span> items × ${esc(value('setCount',1))} set${Number(value('setCount',1))===1?'':'s'}</strong><button type="button" class="link-button" data-print-back>Edit questions ↑</button></div><button class="btn wide" data-print-create ${subjectIds.length&&sourceIds.length?'':'disabled'}>Create Word exam (.docx)</button></form></section>`;
}
