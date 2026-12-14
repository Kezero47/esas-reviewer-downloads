import {reviewedPastBoardGroups} from './past-board-reviewed-groups.js';
import {reviewedOtherGroups} from './reviewed-other-question-groups.js';
import {isScorableQuestion} from './quiz-engine.js';

const normalizeText = value => String(value).normalize('NFC')
  .replace(/[‘’]/g,"'").replace(/[“”]/g,'"')
  .replace(/\s+/g,' ').trim();
const normalizeProse = value => normalizeText(value)
  .replace(/\b[A-Z][a-z]{2,}\b/g,word=>word.toLowerCase())
  .replace(/\b(?:NOT|EXCEPT)\b/g,word=>word.toLowerCase())
  .replace(/_{2,}/g,'_')
  .replace(/([a-z]{3}|_)[.?!:]$/,'$1');

// Choices that refer to positions or letters can change meaning when reordered.
const refersToChoiceOrder = /\b(?:above|below|(?:both|either|neither|only|options?|choices?)\s+[A-D]\b|[A-D]\s+(?:and|or|nor|&)\s+[A-D]\b)/i;
const containsCode = /\b(?:MATLAB|Python|FORTRAN|program segment|code snippet|source code|case-sensitive)\b/i;

export function exactQuestionKey(question, hasDiagram = false) {
  if(hasDiagram||question.assets?.length||typeof question.prompt!=='string'||!question.prompt.trim()||!isScorableQuestion(question))return null;
  const normalize=containsCode.test(question.prompt)?normalizeText:normalizeProse;
  const choices=question.choices.map(normalize);
  const answer=choices[question.answer];
  const ordered=refersToChoiceOrder.test(question.prompt)||question.choices.some(text=>refersToChoiceOrder.test(text));
  return JSON.stringify([normalize(question.prompt),ordered?choices:[...choices].sort(),answer]);
}

export function withCanonicalQuestionIds(questions,hasDiagram=()=>false) {
  const keys=new Map(questions.map(question=>[question.id,exactQuestionKey(question,hasDiagram(question))]));
  const reviewedIds=new Map();
  const aliases=new Map();
  const reviewedRoot=id=>{
    while(aliases.has(id))id=aliases.get(id);
    return id;
  };
  for(const [groupId,...members] of [...reviewedPastBoardGroups,...reviewedOtherGroups]){
    let group=reviewedRoot(groupId);
    for(const member of [groupId,...members]){
      const key=keys.get(member);
      if(!key)continue;
      const existing=reviewedRoot(reviewedIds.get(key));
      if(existing&&existing!==group){
        aliases.set(group,existing);
        group=existing;
      }
      reviewedIds.set(key,group);
    }
  }
  return questions.map(question=>{
    const key=keys.get(question.id);
    const group=reviewedRoot(reviewedIds.get(key));
    const canonicalQuestionId=group?`reviewed:${group}`:key?`exact:${key}`:`row:${question.id}`;
    // Quiz attempts persist source rows. Keep the derived ID in memory only.
    return Object.defineProperty({...question},'canonicalQuestionId',{value:canonicalQuestionId});
  });
}
