export function readNotifications(storage,uid){try{const rows=JSON.parse(storage.getItem('esas.notifications.'+uid)||'[]');return Array.isArray(rows)?rows.filter(n=>typeof n?.id==='string'):[];}catch{return [];}}
export function addNotification(storage,uid,event,now=Date.now()){
 if(!uid||!event.id)return false;const rows=readNotifications(storage,uid);if(rows.some(x=>x.id===event.id))return false;
 storage.setItem('esas.notifications.'+uid,JSON.stringify([{...event,createdAt:now,read:false},...rows].slice(0,100)));return true;
}
export function activationEvent(current,previous={},now=Date.now()){
 const paid=Number(current.paidUntil??current.accessUntil)||0,premium=Number(current.premiumUntil)||0;
 if(current.source==='Free trial'&&current.paidUntil===undefined)return null;
 if(paid<=now&&premium<=now)return null;
 if(paid<=Number(previous.paid||0)&&premium<=Number(previous.premium||0))return null;
 const plan=premium>now?'Premium':'Pro';return {id:`activation:${paid}:${premium}`,title:`${plan} access activated`,body:`Your access is active until ${new Date(Math.max(paid,premium)).toLocaleDateString()}.`,target:'profile'};
}

// Derive inbox alerts from the current snapshot. Never copy chat bodies to local storage.
export function messageThreads(items,uid,users,markers,owner){
 const groups=new Map(),directory=new Map(users.map(user=>[user.uid,user]));
 for(const item of items){
   if(!uid||!item.threadUid||(!owner&&item.threadUid!==uid))continue;
   if(!groups.has(item.threadUid))groups.set(item.threadUid,[]);
   groups.get(item.threadUid).push(item);
 }
 return [...groups].map(([threadUid,messages])=>{
   messages.sort((a,b)=>Number(a.createdAt)-Number(b.createdAt));
   const latest=messages[messages.length-1],user=directory.get(threadUid);
   const incoming=messages.filter(m=>m.senderUid!==uid&&!m.unsent);
   const lastIncoming=incoming[incoming.length-1],mark=markers?.[threadUid];
   const name=owner?(user?.name||lastIncoming?.senderName||user?.email||'Learner'):'ESAS Reviewer Support';
   const email=owner?(user?.email||lastIncoming?.senderEmail||''):'';
   const lastReply=messages.reduce((time,m)=>m.senderUid===uid&&!m.unsent?Math.max(time,Number(m.createdAt)||0):time,0);
   const unread=incoming.filter(m=>m.createdAt>lastReply&&(!mark||m.createdAt>mark.time||(m.createdAt===mark.time&&!mark.ids.includes(m.id))));
   return {threadUid,messages,latest,name,email,lastIncoming,unread};
 }).sort((a,b)=>b.latest.createdAt-a.latest.createdAt);
}

export function seenThrough(thread){
 const time=thread.lastIncoming.createdAt;
 return {time,ids:thread.messages.filter(m=>m.createdAt===time).map(m=>m.id)};
}
