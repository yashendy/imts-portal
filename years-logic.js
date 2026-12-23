// حسابات الترحيل من غير أي اتصال بقاعدة البيانات، عشان تتجرب لوحدها
import {GRADES,MAX} from './results-shared.js';
export const TRACK={arabic:'عربي',languages:'لغات'};
export const className=(g,t)=>`${GRADES['p'+g]} ${TRACK[t]}`;
export const idOf=y=>y.replace('/','-');
export const nextYear=y=>{const a=Number(y.slice(0,4))+1;return`${a}/${a+1}`};
// الدرجات ما بتوقفش الترفيع. اللي بيستنى قرار المدير: غايب في كل مواد الترم، أو نتيجته لسه ما اتنشرتش
export function outcome(terms,grade,track){
 const subs=Object.keys(MAX[`p${grade}-${TRACK[track]}`]),NAME=['الفصل الدراسي الأول','الفصل الدراسي الثاني'];
 const st=[0,1].map(i=>{const t=terms[i];if(!t)return'none';const v=subs.filter(s=>!(s==='religion'&&t.exempt)).map(s=>t.marks[s]);
  return v.some(x=>x===undefined||x==='')?'none':v.every(x=>x==='غ')?'absent':'took'});
 const out=st.flatMap((x,i)=>x==='absent'?[NAME[i]]:[]);
 if(out.length===2)return{k:'absent',t:'لم يؤد الامتحان'};
 if(out.length)return{k:'absent',t:`لم يؤد امتحان ${out[0]}`};
 return st.includes('none')?{k:'none',t:'نتيجة ناقصة'}:{k:'took',t:'أدى الامتحان'};
}
export const suggest=(o,grade)=>o.k!=='took'?'':grade===6?'done':'up';
export function kind(x){
 if(!x.act)return'wait';if(x.act==='again')return'again';if(x.act!=='up')return'off';
 return x.newTrack===x.track?'same':/^20\d\d-\d\d-\d\d$/.test(x.ministryOn)?'changed':'wait';
}
export const target=x=>({grade:x.act==='up'?x.grade+1:x.grade,track:x.act==='up'?x.newTrack:x.track});
export const byName=(a,b)=>a.name.localeCompare(b.name,'ar');
// أرقام الجلوس: لكل صف سلسلة واحدة، عربي وبعده لغات بالترتيب الأبجدي. اللي له رقم يفضل برقمه
export function assignSeats(rows,used){
 const out=[],last={4:0,5:0,6:0};for(const s of Object.keys(used)){const g=s[0];if(g in last)last[g]=Math.max(last[g],Number(s.slice(1)))}
 for(const g of[4,5,6])for(const t of['arabic','languages'])for(const r of rows.filter(x=>x.grade===g&&x.track===t&&!x.seat).sort(byName))out.push({...r,seat:g+String(++last[g]).padStart(5,'0')});
 return out;
}
