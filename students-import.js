// قراءة ملف Excel وتجهيز خطة التغييرات من غير ما نحفظ حاجة. الخانة الفاضية معناها: سيب القديم زي ما هو
import {EMPTY,NOG,flat,digits,phone,phoneOk,PHONEERR,changes} from './students-logic.js';
export const COLS=[['code','رمز المنصة'],['name','الاسم'],['cls','الفصل'],['seat','رقم الجلوس'],['sex','النوع'],['birth','تاريخ الميلاد'],['address','العنوان'],['joinedOn','تاريخ الالتحاق'],['religionExempt','معفى من الدين'],['g_phone','هاتف ولي الأمر'],['g_name','اسم ولي الأمر'],['g_relation','صلة القرابة'],['g_phone2','هاتف الطوارئ'],['g_phone2Who','صاحب هاتف الطوارئ'],['g_pickup','المصرح لهم باستلام الطالب'],['civilCopy','صورة البطاقة المدنية'],['photos','صور شخصية'],['passCert','بيان النجاح']];
// ملفات اتنزلت قبل تغيير أسماء الأعمدة
const OLD={'كود المنصة':'رمز المنصة','تليفون ولي الأمر':'هاتف ولي الأمر','تليفون الطوارئ':'هاتف الطوارئ','صاحب تليفون الطوارئ':'صاحب هاتف الطوارئ','مسموح يستلم الطالب':'المصرح لهم باستلام الطالب'};
export const head0=h=>OLD[h]||h;
const tidy=v=>String(v??'').replace(/\s+/g,' ').trim();
export const cell=v=>v&&typeof v==='object'&&!(v instanceof Date)?(v.richText?v.richText.map(x=>x.text).join(''):v.text!==undefined?cell(v.text):v.result!==undefined?cell(v.result):''):v??'';
export function date(v){
 if(v instanceof Date)return v.toISOString().slice(0,10);
 const s=digits(v).trim();if(!s)return'';let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/),y,o,d;
 if(m)[,y,o,d]=m;else{m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);if(!m)return null;[,d,o,y]=m}
 const t=new Date(Date.UTC(+y,+o-1,+d));return+y>=2000&&t.getUTCMonth()===+o-1&&t.getUTCDate()===+d?t.toISOString().slice(0,10):null;
}
const yes=v=>{const s=flat(v);return s===''?'':['ايوه','نعم','تم','1','true','✓'].includes(s)?true:['لا','0','false'].includes(s)?false:null};
const sex=v=>{const s=flat(v);return s===''?'':['ذكر','ولد'].includes(s)?'male':['انثي','بنت'].includes(s)?'female':null};
export function makePlan(lines,all,guardians,today){
 const errors=[],rows=[],seen=new Map(),bad=(l,t)=>errors.push({line:l.line,name:tidy(l.name),t});
 for(const l of lines){
  const r=all.find(x=>x.id===tidy(l.code));if(!r){bad(l,'غير موجود في المنصة. يُسجَّل الطالب الجديد من زر «إضافة طالب».');continue}
  if(seen.has(r.id)){bad(l,`مكرر، موجود أيضًا في السطر ${seen.get(r.id)}`);continue}seen.set(r.id,l.line);
  if(flat(l.name)!==flat(r.name)){bad(l,`الاسم المسجل في المنصة هو «${r.name}». ربما تغيّر ترتيب السطور، أو يلزم تصحيح الاسم من ملف الطالب.`);continue}
  const old=r.f||EMPTY,f={...old,papers:{...old.papers}},g={};let ok=true;const no=t=>{bad(l,t);ok=false};
  const s=sex(l.sex);s===null?no(`النوع «${tidy(l.sex)}» يجب أن يكون ذكر أو أنثى`):s&&(f.sex=s);
  for(const[k,n]of[['birth','تاريخ الميلاد'],['joinedOn','تاريخ الالتحاق']]){const d=date(l[k]);if(d===null)no(`${n} «${tidy(l[k])}» غير صحيح. يُكتب بصيغة يوم/شهر/سنة`);else if(d&&k==='birth'&&d>today)no('تاريخ الميلاد في المستقبل');else if(d)f[k]=d}
  if(tidy(l.address)){f.address=tidy(l.address);if(f.address.length>200)no('العنوان أطول من 200 حرف')}
  for(const[k,n]of[['religionExempt','معفى من الدين'],['civilCopy','صورة البطاقة المدنية'],['photos','صور شخصية'],['passCert','بيان النجاح']]){const y=yes(l[k]);if(y===null)no(`${n} يجب أن تكون نعم أو لا`);else if(y!=='')k==='religionExempt'?f[k]=y:f.papers[k]=y}
  for(const k of['phone','phone2']){const p=phone(l['g_'+k]);if(!phoneOk(p))no(`الهاتف «${tidy(l['g_'+k])}» ${PHONEERR}`);else if(p)g[k]=p}
  for(const[k,m]of[['name',120],['relation',40],['phone2Who',60],['pickup',200]]){const v=tidy(l['g_'+k]);if(v.length>m)no(`النص أطول من المسموح: ${v.slice(0,30)}…`);else if(v)g[k]=v}
  if(ok)rows.push({r,l,f,g});
 }
 // ولي الأمر: نفس التليفون = نفس السجل، والإخوات لازم بياناتهم تتفق
 const byPhone=new Map([...guardians.values()].filter(x=>x.phone).map(x=>[x.phone,x.id])),groups=new Map();
 for(const x of rows){const cur=x.r.f?.guardianId||'',has=Object.keys(x.g).length>0;
  x.key=!has?cur:x.g.phone&&byPhone.has(x.g.phone)?byPhone.get(x.g.phone):cur||(x.g.phone?'new:'+x.g.phone:'new:'+x.r.id);
  if(!has||!x.key)continue;const q=groups.get(x.key)||{set:{},who:{}};groups.set(x.key,q);
  for(const k in x.g){if(k in q.set&&q.set[k]!==x.g[k])bad(x.l,`بيانات ولي الأمر مختلفة عن بيانات أخيه ${q.who[k]}: «${x.g[k]}» و«${q.set[k]}»`);else{q.set[k]=x.g[k];q.who[k]=x.r.name}}}
 const items=[];let same=0;const wrote=new Set();
 for(const x of rows){const base=guardians.get(x.key)||NOG,set=groups.get(x.key)?.set||{},g=Object.fromEntries(Object.keys(NOG).map(k=>[k,set[k]??base[k]])),
   diff=changes({name:x.r.name,file:x.r.f||EMPTY,g:x.r.g||NOG},{name:x.r.name,file:x.f,g:x.key?g:NOG});
  if(!diff.length&&x.key===(x.r.f?.guardianId||'')){same++;continue}
  const gw=!!x.key&&!wrote.has(x.key)&&(!guardians.has(x.key)||Object.keys(NOG).some(k=>base[k]!==g[k]));if(gw)wrote.add(x.key);
  items.push({r:x.r,file:x.f,key:x.key,g,gw,diff})}
 return{errors,items:errors.length?[]:items,same};
}
