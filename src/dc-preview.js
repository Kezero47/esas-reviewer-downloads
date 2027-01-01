import {dcCircuits} from './dc-circuits.js';

export const dcSubject = {
  id:'dc-circuits', name:'DC Circuits', icon:'ϟ', color:'cyan',
  topics:dcCircuits.questions.filter(q=>q.number%50===1).map(q=>q.section)
};

// Include the bundled DC Circuits collection after catalog validation, without rewriting
// a signed-off snapshot or replacing a newer question with the same ID.
export function withDcPreview({questions,sources}){
  const merge=(existing,extra)=>{
    const ids=new Set(existing.map(row=>row.id));
    return [...existing,...extra.filter(row=>!ids.has(row.id))];
  };
  return {
    sources:merge(sources,dcCircuits.sources),
    questions:merge(questions,dcCircuits.questions)
  };
}
