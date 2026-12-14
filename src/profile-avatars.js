// Original portrait icons. Only known preset IDs are stored, never markup.
const portraits = {
  fox: ['#ffdfb6','#e86d36','<path d="M12 37 9 9l26 14h10L71 9l-3 28 6 14-34 23L6 51Z"/><path fill="#fff4dd" d="M6 51q15-12 34 7 19-19 34-7L40 74Z"/>'],
  panda: ['#bce9d5','#263044','<circle cx="19" cy="22" r="13"/><circle cx="61" cy="22" r="13"/><ellipse fill="#fffaf0" cx="40" cy="44" rx="32" ry="29"/><ellipse cx="27" cy="43" rx="10" ry="12"/><ellipse cx="53" cy="43" rx="10" ry="12"/>'],
  cat: ['#e2d8ff','#8b7ad1','<path d="M10 43 12 9l20 13q8-2 16 0L68 9l2 34Q72 71 40 71T10 43"/><path fill="#ffc7c7" d="m17 18 10 7-11 6m47-13-10 7 11 6"/><path stroke="#56479b" stroke-width="2.5" d="m4 48 15 3M5 58l14-3m57-7-15 3m14 7-14-3"/>'],
  bear: ['#cfe4ff','#b2764c','<circle cx="19" cy="23" r="14"/><circle cx="61" cy="23" r="14"/><path fill="#75402b" d="M12 23a7 7 0 1 0 14 0 7 7 0 1 0-14 0m42 0a7 7 0 1 0 14 0 7 7 0 1 0-14 0"/><ellipse cx="40" cy="44" rx="31" ry="29"/><ellipse fill="#ffe2b5" cx="40" cy="55" rx="15" ry="12"/>'],
  bunny: ['#ffd8e5','#fff9ec','<ellipse cx="25" cy="25" rx="10" ry="23"/><ellipse cx="55" cy="25" rx="10" ry="23"/><path stroke="#efa6aa" stroke-width="7" stroke-linecap="round" d="M25 11v16m30-16v16"/><ellipse cx="40" cy="49" rx="30" ry="24"/>'],
  koala: ['#b3ecec','#869ab6','<circle cx="15" cy="32" r="17"/><circle cx="65" cy="32" r="17"/><circle fill="#f4cfc9" cx="15" cy="32" r="10"/><circle fill="#f4cfc9" cx="65" cy="32" r="10"/><ellipse cx="40" cy="44" rx="26" ry="29"/><ellipse fill="#233148" cx="40" cy="46" rx="7" ry="10"/>'],
  tiger: ['#fff0b8','#ffac3d','<circle cx="18" cy="23" r="13"/><circle cx="62" cy="23" r="13"/><ellipse cx="40" cy="44" rx="32" ry="29"/><path fill="#553625" d="m33 15 7 17 7-17m-27 5 11 10-4-13m33 3L49 30l4-13M8 41l12 4-12 3m64-7-12 4 12 3"/><ellipse fill="#fff2d2" cx="40" cy="56" rx="19" ry="12"/>'],
  penguin: ['#99dbff','#233852','<rect x="11" y="8" width="58" height="74" rx="29"/><path fill="#fff9ec" d="M16 74V45q0-27 24-12 24-15 24 12v29Z"/><path fill="#ffaa35" d="m29 53 11-6 11 6-11 9Z"/>']
};
export const presetIds=Object.keys(portraits);
export function portrait(id){
  if(!presetIds.includes(id))return '';
  const [sky,coat,face]=portraits[id];
  const eyes=id==='panda'?'white':'#192239';
  const smile=['penguin','koala'].includes(id)?'':'<path fill="#192239" d="M35 51q5-3 10 0l-5 5Z"/><path d="M34 57q3 4 6-1 3 5 6 1" stroke="#192239" fill="none" stroke-width="2" stroke-linecap="round"/>';
  return `<svg class="portrait" viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="${sky}"/><g fill="${coat}">${face}</g><g fill="${eyes}"><circle cx="27" cy="42" r="3.5"/><circle cx="53" cy="42" r="3.5"/></g>${smile}</svg>`;
}
