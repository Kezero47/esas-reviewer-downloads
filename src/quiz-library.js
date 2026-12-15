import {choiceOrder,quizQuestionKey,quizQuestionPool,shuffleValues} from './quiz-engine.js';
export const quizId = () => globalThis.crypto?.randomUUID?.() || `quiz-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function migrateQuizLibrary(value, legacySession=null, legacyResult=null) {
  const entries=(Array.isArray(value)?value:[]).filter(x=>x?.id&&x.session?.ids?.length&&x.session.mode!=='ranked');
  const library=[...new Map(entries.map(x=>[x.id,x])).values()];
  if(legacySession?.ids?.length&&legacySession.mode!=='ranked'&&!library.some(x=>x.id===legacySession.libraryId||JSON.stringify(x.session.ids)===JSON.stringify(legacySession.ids))){const id=legacySession.libraryId||quizId();library.push({id,createdAt:legacySession.startedAt||Date.now(),status:'Paused',session:{...legacySession,libraryId:id}});}
  if(legacyResult?.ids?.length&&legacyResult.mode!=='ranked'&&!library.some(x=>x.result?.finishedAt===legacyResult.finishedAt)){const id=quizId();library.push({id,createdAt:legacyResult.finishedAt||Date.now(),status:'Completed',session:{...legacyResult,libraryId:id,category:'Previous quiz'},result:legacyResult});}
  return library;
}
export function saveLibrarySession(library, session, result=null) {
  if(!session||session.mode==='ranked')return library;
  const id=session.libraryId||quizId(),previous=library.find(x=>x.id===id);
  const entry={...(!previous&&session.quizName?{name:session.quizName}:{}),...previous,id,createdAt:previous?.createdAt||Date.now(),updatedAt:Date.now(),status:result?'Completed':'Paused',session:{...session,libraryId:id},...(result?{result}:{})};
  return [entry,...library.filter(x=>x.id!==id)];
}
export function wrongAnswerIds(questions,result) {
  if(!result||result.mode==='ranked')return [];
  const byId=new Map((result.questions||questions).map(q=>[q.id,q])),available=new Set(questions.map(q=>q.id)),excluded=new Set((result.excluded||[]).map(q=>q.id));
  return [...new Set(result.ids)].filter(id=>{const q=byId.get(id);return available.has(id)&&!excluded.has(id)&&q&&result.answers?.[id]!==undefined&&result.answers[id]!==q.answer;});
}
export function createWrongAnswerRetry(questions,result) {
  const ids=wrongAnswerIds(questions,result);if(!ids.length)return null;
  return {libraryId:quizId(),ids,choiceOrders:Object.fromEntries(ids.map(id=>[id,result.choiceOrders?.[id]||[0,1,2,3]])),answers:{},index:0,category:'Retry wrong answers',mode:'retry',practice:true,timer:false,elapsedMs:0,segmentStartedAt:Date.now(),startedAt:null};
}

export function createExamRetry(questions,result,shuffle=false) {
  if(!result || result.mode==='ranked')return null;
  const pool=new Map(questions.map(q=>[q.id,q]));
  let ids=result.ids.filter(id=>pool.has(id));if(!ids.length)return null;
  if(shuffle)ids=shuffleValues(ids);
  return {...createWrongAnswerRetry(questions,{...result,answers:Object.fromEntries(ids.map(id=>[id,-1]))}),ids,
    choiceOrders:Object.fromEntries(ids.map(id=>[id,shuffle?choiceOrder(pool.get(id)):result.choiceOrders?.[id]||[0,1,2,3]])),category:shuffle?'Retry and shuffle':'Retry exam'};
}

// Read-only backup recoveries must not permanently reserve the live question pool.
export function reservedQuestionIds(library,now=Date.now()) {
  return new Set(library.filter(entry=>entry.status!=='Completed'&&entry.session?.mode!=='retry'
    &&entry.session?.mode!=='recovery'&&entry.session?.originalMode!=='ranked'&&!entry.session?.recoveryExpired
    &&!(entry.session?.recovered&&entry.session?.deadlineAt&&entry.session.deadlineAt<=now))
    .flatMap(entry=>entry.session?.ids||[]));
}

export const QUIZ_SORT_OPTIONS = [
  ['newest','Newest first'],['recent','Last opened'],['longest','Most questions'],['oldest','Oldest first'],['name-asc','Name A–Z'],['name-desc','Name Z–A']
];
export const QUIZ_NAME_MAX_LENGTH=80;
export const savedQuizName = entry => entry?.name || entry?.session?.category || 'Quiz';

export function quizPreferences(value) {
  return {
    excludeSaved:value?.excludeSaved!==false,
    sort:QUIZ_SORT_OPTIONS.some(([id])=>id===value?.sort)?value.sort:'newest'
  };
}

export function sortSavedQuizzes(library,sort) {
  const byDate=(a,b)=>(b.createdAt||0)-(a.createdAt||0);
  const byName=(a,b)=>savedQuizName(a).localeCompare(savedQuizName(b),undefined,{numeric:true,sensitivity:'base'});
  return [...library].sort((a,b)=>{
    if(sort==='recent')return (b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0);
    if(sort==='longest')return b.session.ids.length-a.session.ids.length||byDate(a,b);
    if(sort==='oldest')return byDate(b,a);
    if(sort==='name-asc')return byName(a,b)||byDate(a,b);
    if(sort==='name-desc')return byName(b,a)||byDate(a,b);
    return byDate(a,b);
  });
}

export function renameSavedQuiz(library,id,value) {
  const name=String(value??'').trim();
  if(!name||name.length>QUIZ_NAME_MAX_LENGTH||/[\u0000-\u001f\u007f]/.test(name))throw Error('Enter a name of 1–80 characters.');
  if(!library.some(entry=>entry.id===id))throw Error('This saved quiz is no longer available.');
  return library.map(entry=>entry.id===id?{...entry,name}:entry);
}

export function quizSelectionPool(questions,setup,library,excludeSaved,bank=questions) {
  const {matches:scope,unique:matches}=quizQuestionPool(questions,setup.exactMix?{...setup,type:'All'}:setup);
  return {matches,remaining:filterSavedQuizQuestions(matches,library,excludeSaved,bank,scope)};
}

export function filterSavedQuizQuestions(questions,library,excludeSaved,bank=questions,scope=questions) {
  if(!excludeSaved||!library.length)return questions;
  const byId=new Map(bank.map(q=>[q.id,q]));
  const scopedCanonicalIds=new Map(scope.filter(q=>q.canonicalQuestionId).map(q=>[q.id,q.canonicalQuestionId]));
  const savedIds=new Set(), savedKeys=new Set(), savedCanonicalIds=new Set();
  for(const {session} of library) {
    if(!session||session.recovered||session.recoveryExpired||['ranked','recovery'].includes(session.mode)||session.originalMode==='ranked')continue;
    for(const id of session.ids||[]){
      savedIds.add(id);
      const scopedId=scopedCanonicalIds.get(id);
      if(scopedId)savedCanonicalIds.add(scopedId);
      const question=byId.get(id);
      if(!question?.canonicalQuestionId){
        const key=quizQuestionKey(question);
        if(key)savedKeys.add(key);
      }
    }
    for(const question of session.questions||[]){
      const scopedId=scopedCanonicalIds.get(question.id);
      if(scopedId)savedCanonicalIds.add(scopedId);
      if(byId.get(question.id)?.canonicalQuestionId)continue;
      const key=quizQuestionKey(question);
      if(key)savedKeys.add(key);
    }
  }
  return questions.filter(q=>!savedIds.has(q.id)&&!(q.canonicalQuestionId?savedCanonicalIds.has(q.canonicalQuestionId):savedKeys.has(quizQuestionKey(q))));
}
