import fs from 'fs';
import * as M from '/home/user/content/skedaddle/shared/match.js';
const Q=JSON.parse(fs.readFileSync(process.argv[2]));
let bad=0;
const extra={ "A country with a one-syllable name":["Frace","spain","the gambia"], "A number whose English name has three letters":["six","ten","one"],"A three-digit cube number":["three hundred and forty-three"],"A Pixar film with a one-word title":["Incredibles","Wall E","walle"],"A Shakespeare play with a one-word title":["Tempest"],"A UK city with a one-syllable name":["Hull","hove"],"A 2025–26 Premier League club with an animal nickname":["magpies","the eagles","liverpool","foxes"],"A Chinese zodiac animal with a three-letter name":["rat","cat","ox"]};
for(const q of Q){
  const qq={...q, question:q.prompt};
  for(const a of q.answers){ for(const n of [].concat(a)){ const r=M.judgeAny?M.judgeAny(n,qq):M.judge(n,qq); const ok=r===true||r?.ok||r?.correct; if(!ok){bad++;console.log("ANSWER FAIL",q.prompt,n,JSON.stringify(r));} } }
  for(const r0 of q.reject){ const r=M.judgeAny?M.judgeAny(r0,qq):M.judge(r0,qq); const ok=r===true||r?.ok||r?.correct; if(ok){bad++;console.log("REJECT PASSES",q.prompt,r0,JSON.stringify(r));} }
  for(const x of (extra[q.prompt]||[])){ const r=M.judgeAny?M.judgeAny(x,qq):M.judge(x,qq); console.log("probe",q.prompt,"|",x,"=>",JSON.stringify(r)); }
}
console.log("problems:",bad);
