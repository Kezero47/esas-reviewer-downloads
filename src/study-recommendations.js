import {isScorableQuestion,quizQuestionKey} from './quiz-engine.js';

// Non-ranked saved attempts only. Count answered items, never skipped/held items.
export function* savedAnswers(library,available){
 const live=new Map(available.filter(isScorableQuestion).map(q=>[q.id,q]));
 const seen=new Set();
 for(const entry of library){
  const session=entry.session;if(!session||session.recovered||session.recoveryExpired||(['ranked','tournament','recovery'].includes(session.mode)||session.originalMode==='ranked'))continue;
  const attemptId=session.attemptId||entry.id||session;if(seen.has(attemptId))continue;seen.add(attemptId);
  const result=entry.result,snapshots=result?.questions||session.questions,bank=snapshots?new Map(snapshots.map(q=>[q.id,q])):live;
  const excluded=new Set((result?.excluded||[]).map(q=>q.id));
  for(const id of new Set(result?.scoredIds||session.ids||[])){
   const q=bank.get(id),answer=(result?.answers||session.answers)?.[id];
   if(!live.has(id)||excluded.has(id)||!isScorableQuestion(q)||!Number.isInteger(answer)||answer<0||answer>=q.choices.length)continue;
   yield {q,answer,entry};
  }
 }
}

export function recommendedTopics(library,available,minimum=5){
 const rows=new Map(),distinct=new Map();
 for(const {q,answer} of savedAnswers(library,available)){
   const key=JSON.stringify([q.subject,q.topic]),row=rows.get(key)||{subject:q.subject,topic:q.topic,answered:0,incorrect:0};
   if(!distinct.has(key))distinct.set(key,new Set());
   distinct.get(key).add(q.canonicalQuestionId||quizQuestionKey(q)||q.id);
   row.answered++;if(answer!==q.answer)row.incorrect++;rows.set(key,row);
 }
 return [...rows.values()].filter(row=>distinct.get(JSON.stringify([row.subject,row.topic])).size>=minimum&&row.incorrect>0)
  .sort((a,b)=>b.incorrect/b.answered-a.incorrect/a.answered||b.answered-a.answered||a.subject.localeCompare(b.subject)||a.topic.localeCompare(b.topic));
}
