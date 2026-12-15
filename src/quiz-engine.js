const identity=value=>value;

export function normalizeSelectedSubjects(value,availableSubjectIds=[]){
  const allowed=new Set(availableSubjectIds);
  const requested=Array.isArray(value)?value:value&&value!=='all'?[value]:availableSubjectIds;
  return [...new Set(requested)].filter(id=>allowed.has(id));
}

export function normalizeSelectedSources(value,availableSourceIds=[]){
  const allowed=new Set(availableSourceIds);
  const requested=Array.isArray(value)?value:value&&value!=='all'?[value]:availableSourceIds;
  return [...new Set(requested)].filter(id=>allowed.has(id));
}

export function sourceIdsForSubjects(questions,selectedSubjects=[]){
  const selected=new Set(selectedSubjects);
  return [...new Set(questions
    .filter(question=>selected.has(question.subject))
    .map(question=>question.sourceId))];
}

export function reconcileSelectedSources(value,availableSourceIds=[]){
  return normalizeSelectedSources(value,availableSourceIds);
}

export function quizQuestionPool(questions,setup){
  const availableSubjectIds=[...new Set(questions.map(question=>question.subject))];
  const availableSourceIds=[...new Set(questions.map(question=>question.sourceId))];
  const selectedSubjects=normalizeSelectedSubjects(setup.subjects??setup.subject,availableSubjectIds);
  const selectedSources=normalizeSelectedSources(setup.sources??setup.source,availableSourceIds);
  const selected=new Set(selectedSubjects);
  const sources=new Set(selectedSources);
  const matches=questions.filter(question=>
    selected.has(question.subject)
    &&(!setup.topic||question.topic===setup.topic)
    &&sources.has(question.sourceId)
    &&(setup.type==='All'||question.type===setup.type)
    &&(!question.canonicalQuestionId||isScorableQuestion(question))
  );
  return {matches,unique:uniqueQuizQuestions(matches,selectedSources.length>1)};
}

export function filterQuizQuestions(questions,setup){
  return quizQuestionPool(questions,setup).unique;
}

export function shuffleValues(values,random=Math.random){
  const output=[...values];
  for(let index=output.length-1;index>0;index--){
    const swapIndex=Math.floor(random()*(index+1));
    [output[index],output[swapIndex]]=[output[swapIndex],output[index]];
  }
  return output;
}

export const MIX_TYPES=['Terminology','Solving'];
export function quizMixLimits(pool,subjects){
 const limits=new Map(subjects.map(id=>[id,[0,0]]));
 for(const q of pool){
  const index=MIX_TYPES.indexOf(q.type),row=limits.get(q.subject);
  if(row&&index>=0)row[index]++;
 }
 return limits;
}

// Quotas apply only after source filtering, duplicate removal and saved exclusions.
export function selectQuizMix(pool,subjects,counts){
 const limits=quizMixLimits(pool,subjects),remaining=new Map();
 for(const [id,max] of limits){
  const requested=counts?.[id];
  if(!Array.isArray(requested)||requested.length!==2||max.some((limit,i)=>!Number.isInteger(requested[i])||requested[i]<0||requested[i]>limit))
   throw Error('Check the terminology and solving counts for each subject.');
  remaining.set(id,[...requested]);
 }
 const chosen=pool.filter(q=>{
  const row=remaining.get(q.subject),index=MIX_TYPES.indexOf(q.type);
  if(!row||index<0||!row[index])return false;
  row[index]--;return true;
 });
 if(!chosen.length)throw Error('Choose at least one question.');
 return chosen;
}

export function createQuizSelection(questions,setup,random=Math.random){
  let matches=filterQuizQuestions(questions,setup.exactMix?{...setup,type:'All'}:setup);
  if(setup.random)matches=shuffleValues(matches,random);
  const selected=setup.exactMix?selectQuizMix(matches,setup.subjects,setup.mixCounts):matches.slice(0,Number(setup.count));
  const ids=selected.map(question=>question.id);
  const byId=new Map(selected.map(q=>[q.id,q]));
  const choiceOrders=Object.fromEntries(ids.map(id=>[
    id,
    setup.shuffleChoices?choiceOrder(byId.get(id),random):[0,1,2,3]
  ]));
  return {ids,choiceOrders};
}

export function isScorableQuestion(q){
  return !!q && Array.isArray(q.choices) && q.choices.length>1
    && Number.isInteger(q.answer) && q.answer>=0 && q.answer<q.choices.length
    && !['held','needs_review','needs-review','review-only'].includes(q.quality)
    && !['Needs Review','Draft','Rejected'].includes(q.status)
    && q.eligibleForScoredQuiz!==false;
}

export function scoreQuiz(questions,ids,answers={}){
  const byId=new Map(questions.map(question=>[question.id,question]));
  const subjectStats={};
  const topicStats={};
  let correct=0,total=0;
  for(const id of new Set(ids)){
    const question=byId.get(id);
    if(!isScorableQuestion(question))continue;
    total++;
    const isCorrect=answers[id]===question.answer;
    if(isCorrect)correct++;
    const subject=subjectStats[question.subject]??={attempts:0,correct:0};
    subject.attempts++;
    if(isCorrect)subject.correct++;
    const topicKey=`${question.subject} / ${question.topic}`;
    const topic=topicStats[topicKey]??={attempts:0,correct:0};
    topic.attempts++;
    if(isCorrect)topic.correct++;
  }
  return {correct,total,subjectStats,topicStats};
}

export function displayedAnswerLetter(choiceOrder,originalChoiceIndex){
  const displayedIndex=(choiceOrder??[0,1,2,3]).indexOf(originalChoiceIndex);
  return displayedIndex<0?'?':'ABCD'[displayedIndex];
}

// Only a complete answer-reference expression is rewritten: object labels such
// as "Methods A and C" and the name "C Language" are not option references.
export function displayedChoiceText(question, originalIndex, order = [0,1,2,3]) {
  const text = question.choices[originalIndex];
  if (!/^(?:both|either|neither|only)\s+[A-D]\s+(?:and|or|nor|&)\s+[A-D](?:\s+(?:are\s+correct|above))?[.!]?$/i.test(String(text).trim())) return text;
  if (!Array.isArray(order) || order.length !== question.choices.length || new Set(order).size !== order.length || order.some(i => !Number.isInteger(i) || i < 0 || i >= order.length)) return text;
  if (order.every((original,index) => original === index)) return text;
  // Replace simultaneously, so A -> B -> C cannot cascade. "Above" ceases to
  // describe the positions after shuffling; explicit letters remain sufficient.
  return text.replace(/\b[A-D]\b/gi, letter => displayedAnswerLetter(order, 'ABCD'.indexOf(letter.toUpperCase()))).replace(/\s+above\b/i,'');
}

export function practiceChoiceState(originalChoiceIndex,selectedAnswer,correctAnswer,practiceMode=true){
  if(!practiceMode||selectedAnswer===undefined)return originalChoiceIndex===selectedAnswer?'selected':'';
  if(originalChoiceIndex===correctAnswer)return 'correct';
  if(originalChoiceIndex===selectedAnswer)return 'incorrect';
  return '';
}

const normalizedText = value => String(value).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
export function quizQuestionKey(q) {
  if(!q?.prompt||!q.choices?.length)return null;
  return JSON.stringify([q.subject,normalizedText(q.prompt),q.choices.map(normalizedText).sort()]);
}
function uniqueBy(rows,keyFor) {
  const seen=new Set();
  return rows.filter(q=>{
    const key=keyFor(q);
    if(key===null)return true;
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  });
}
export const uniqueQuestions=rows=>uniqueBy(rows,quizQuestionKey);
export const uniqueQuizQuestions=(rows,matchOtherSources)=>uniqueBy(rows,q=>q.canonicalQuestionId??(matchOtherSources?quizQuestionKey(q):null));
export function choiceOrder(question, random=Math.random) {
  const indices=question.choices.map((_,i)=>i);
  const fixed=indices.find(i=>isAggregateChoice(question.choices[i]));
  if(fixed===undefined)return shuffleValues(indices,random);
  const order=shuffleValues(indices.filter(i=>i!==fixed),random);order.splice(Math.min(3,order.length),0,fixed);return order;
}

export function isAggregateChoice(choice) {
  return /^(all|none)\s+(?:of\s+)?(?:the\s+)?(?:above|these|mentioned|choices|options)\b/i.test(String(choice).trim().replace(/\bo\s+f\b/i,'of'));
}

export const usesPracticeDoubleTap = session => !!session?.practice && !session.timer && !['ranked','tournament'].includes(session.mode);

export function pendingPracticeAnswer(pending,session,questionId){
  return usesPracticeDoubleTap(session)&&pending?.session===session&&pending.questionId===questionId
    ? pending.answer : undefined;
}
