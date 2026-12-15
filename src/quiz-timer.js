export const questionMinutes=type=>type==='Solving'?4:1;
export const quizDurationMs=questions=>questions.reduce((ms,q)=>ms+questionMinutes(q.type)*60000,0);
export function quizDeadline(questions,now=Date.now()){
 const durationMs=quizDurationMs(questions);
 return {durationMs,deadlineAt:now+durationMs};
}
export const quizRemainingMs=(session,now=Date.now())=>session?.deadlineAt?Math.max(0,session.deadlineAt-now):null;
export const quizExpired=(session,now=Date.now())=>!!session?.deadlineAt&&now>=session.deadlineAt;
export function countdown(ms){const seconds=Math.max(0,Math.ceil(ms/1000));return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');}
