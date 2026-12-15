import {savedAnswers} from './study-recommendations.js';
import {isScorableQuestion,quizQuestionPool,quizQuestionKey} from './quiz-engine.js';
import {filterSavedQuizQuestions} from './quiz-library.js';

// Calendar days stay stable across midnight and daylight saving changes.
function day(time){
 const d=new Date(time);
 return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
const topicKey=q=>JSON.stringify([q.subject,q.topic]);
const stats=()=>({answered:0,correct:0});
function count(row,right){
 row.answered++;
 if(right)row.correct++;
 row.accuracy=Math.round(100*row.correct/row.answered);
}
function record(group,key,q,right,id){
 if(!group.has(key))group.set(key,{...stats(),subject:q.subject,topic:q.topic,type:q.type,items:new Set()});
 const row=group.get(key);
 row.items.add(id);
 count(row,right);
 // Limit the effect of tiny samples and repeated retries.
 row.priority=row.items.size<5?0:(row.answered-row.correct)/(row.answered+2);
}
const weakest=group=>[...group.values()].sort((a,b)=>b.priority-a.priority||b.answered-a.answered);
function rotation(id,today){
 let hash=2166136261;
 for(const c of id+'|'+today)hash=Math.imul(hash^c.charCodeAt(0),16777619);
 return hash>>>0;
}

// Inputs are already scoped to one signed-in learner and one study space.
export function studyCoach(library,available,setup,now=Date.now()){
 const today=day(now),subjects=new Map(),topics=new Map(),types=new Map(),history=new Map();
 const weeks=[stats(),stats()],total=stats();
 const live=available.filter(isScorableQuestion),byId=new Map(live.map(q=>[q.id,q]));
 const identity=q=>q.canonicalQuestionId||quizQuestionKey(q)||q.id;
 const ordered=[...library].sort((a,b)=>(a.result?.finishedAt||a.updatedAt||a.createdAt||0)-(b.result?.finishedAt||b.updatedAt||b.createdAt||0));
 for(const {q,answer,entry} of savedAnswers(ordered,live)){
  const item=byId.get(q.id),id=identity(item),right=answer===q.answer;
  count(total,right);
  record(subjects,item.subject,item,right,id);
  record(topics,topicKey(item),item,right,id);
  record(types,item.type,item,right,id);
  const h=history.get(id)||{misses:0,streak:0,due:null};
  history.set(id,h);
  if(!right){h.misses++;h.streak=0;}
  else if(h.misses)h.streak++;
  h.item=item;
  // Only a completed, dated attempt belongs in a weekly comparison or due queue.
  const finished=entry.result?.finishedAt;
  if(!Number.isFinite(finished)||finished<=0||finished>now)continue;
  const age=today-day(finished);
  if(age<14)count(weeks[Math.floor(age/7)],right);
  if(h.misses)h.due=h.streak>=4?null:day(finished)+[1,3,7,14][h.streak];
 }
 const {matches,unique}=quizQuestionPool(live,setup);
 const eligible=filterSavedQuizQuestions(unique,library.filter(e=>e.status!=='Completed'),true,live,matches);
 const fresh=new Set(filterSavedQuizQuestions(unique,library,true,live,matches).map(q=>q.id));
 const candidates=[];
 for(const q of eligible){
  const h=history.get(identity(q));
  if(h? h.due==null||h.due>today : !fresh.has(q.id))continue;
  const weight=(topics.get(topicKey(q))?.priority||0)*3+(subjects.get(q.subject)?.priority||0)+(types.get(q.type)?.priority||0)*.5;
  candidates.push({q,due:h?.due,weight,tie:rotation(q.id,today)});
 }
 candidates.sort((a,b)=>(a.due??Infinity)-(b.due??Infinity)||b.weight-a.weight||a.tie-b.tie);
 const plan=candidates.slice(0,10);
 return {total,weeks,subjects:weakest(subjects),topics:weakest(topics),types:weakest(types),
  repeated:[...history.values()].filter(h=>h.misses>=2&&!h.streak).sort((a,b)=>b.misses-a.misses),
  questions:plan.map(x=>x.q),reviews:plan.filter(x=>x.due!=null).length};
}
