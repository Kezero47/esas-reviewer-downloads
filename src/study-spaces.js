export const STUDY_SPACES = {
  esas: {label:'ESAS', title:'Engineering Sciences and Allied Subjects'},
  math: {label:'Math', title:'Mathematics'},
  ee: {label:'EE Professional', title:'EE Professional Subjects'},
  other: {label:'Other', title:'Other Review Subjects'}
};

export function studySpaceFor(question) {
  // Existing catalog rows have no explicit space assignment.
  return Object.hasOwn(STUDY_SPACES,question?.studySpace)?question.studySpace:'esas';
}

export function savedStudySpace(record, lookup) {
  if(Object.hasOwn(STUDY_SPACES,record?.studySpace))return record.studySpace;
  const snapshots=record?.questions;
  const questions=snapshots?.length?snapshots:(record?.ids||[]).map(lookup).filter(Boolean);
  const spaces=new Set(questions.map(studySpaceFor));
  // Keep legacy mixed and unresolved attempts together in the original space.
  return spaces.size===1?spaces.values().next().value:'esas';
}
