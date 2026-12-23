import {getAuth,connectAuthEmulator,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,show} from './identity.js';
import {EXAM,EXAM_ID,ROSTER_YEAR,$,esc} from './results-shared.js';
import {classTitle,subjects,sheetId,STATE,done,wrong,list,resync,mergeRows} from './sheets-logic.js';
const auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
let me=null,uid='',own=false,staff=[],sheets=new Map(),lines=[],cur=null;
const say=(t,ok)=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className=ok?'ok':'';if(t)$('msg').scrollIntoView({block:'nearest'})};
const why=(e,t)=>e.message==='STALE'?'عُدّل الكشف للتو من جهاز آخر. حدّث الصفحة وأعد المراجعة.':e.code==='permission-denied'?`${t} لا يملك هذا الحساب الصلاحية.`:`${t} تحقّق من الاتصال بالإنترنت وأعد المحاولة.`;
const ref=id=>doc(db,'imtsTeacherSheets',id),stamp=()=>({updatedBy:me,updatedAt:serverTimestamp()});
onAuthStateChanged(auth,async u=>{
 $('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;
 if(!u){$('why').textContent='يرجى تسجيل الدخول أولًا.';$('go').hidden=false;return}
 try{const s=await getDoc(doc(db,'imtsAdmins',keyOf(u))),d=s.exists()?s.data():{};if(d.mustChange){location.replace('profile.html');return}if(!known(u,d)||!d.active||!['owner','results'].includes(d.role)){$('why').textContent='هذه الصفحة مخصصة للمدير الرئيسي ومسؤول النتائج فقط.';return}
  me=keyOf(u);uid=u.uid;own=d.role==='owner';document.querySelectorAll('[data-own]').forEach(x=>x.hidden=!own);await load();$('gate').hidden=true;$('work').hidden=false}
 catch(e){console.error(e);$('why').textContent='تعذّر تحميل الصفحة. تحقّق من الاتصال بالإنترنت وحدّث الصفحة.'}
});
async function load(){
 const [en,pu,sh,st]=await Promise.all([getDocs(query(collection(db,'imtsPupilEnrollments'),where('year','==',ROSTER_YEAR))),getDocs(collection(db,'imtsPrivatePupils')),getDocs(query(collection(db,'imtsTeacherSheets'),where('examId','==',EXAM_ID))),own?getDocs(collection(db,'imtsAdmins')):null]);
 staff=st?st.docs.map(d=>d.data()).filter(x=>x.role==='teacher').sort((a,b)=>a.name.localeCompare(b.name,'ar')):[];sheets=new Map(sh.docs.map(d=>[d.id,{id:d.id,...d.data()}]));
 // كل صف وشعبة، ولو اتقسم لأ وب كل فصل لوحده
 const P=new Map(pu.docs.map(d=>[d.id,d.data()])),C=new Map();
 for(const e of en.docs.map(d=>d.data())){const p=P.get(e.pupilId);if(e.status!=='active'||!e.seat||!p||(p.active===false&&p.inactiveReason!=='finished'))continue;const k=`${e.classKey}|${e.section||''}`;if(!C.has(k))C.set(k,{});C.get(k)[e.seat]=p.name}
 lines=[...C].sort((a,b)=>a[0]<b[0]?-1:1).flatMap(([k,roster])=>{const[ck,sec]=k.split('|');return subjects(ck).map(s=>({ck,sec,s,roster,id:sheetId(EXAM_ID,ck,sec,s.k)}))});
 let fixed=0;for(const l of lines){const x=sheets.get(l.id),d=x&&resync(x,l.roster);if(d){await change(x,d);fixed++}}
 $('sub').textContent=`${EXAM}، ${ROSTER_YEAR}`;const F=new Map(lines.map(l=>[`${l.ck}|${l.sec}`,classTitle(l.ck,l.sec)])),T=new Map([...sheets.values()].filter(x=>x.teacher).map(x=>[x.teacher,x.teacherName]));staff.forEach(x=>T.set(x.email,x.name));
 const keep=[$('fc').value,$('ft').value];$('fc').innerHTML='<option value="">جميع الفصول</option>'+[...F].map(([k,t])=>`<option value="${esc(k)}">${esc(t)}</option>`).join('');$('ft').innerHTML='<option value="">جميع المعلمين</option>'+[...T].map(([k,t])=>`<option value="${esc(k)}">${esc(t)}</option>`).join('');[$('fc').value,$('ft').value]=keep;
 $('noT').hidden=!own||staff.length>0;draw();if(fixed)say(`تم تحديث أسماء الطلاب في الكشوف وفق قائمة الطلاب. عدد الكشوف: ${fixed}.`,true);
}
async function change(x,o){await runTransaction(db,async t=>{const s=await t.get(ref(x.id));if(!s.exists()||s.data().rev!==x.rev)throw Error('STALE');t.update(ref(x.id),{...o,rev:x.rev+1,...stamp()})});Object.assign(x,o);x.rev++}
const stateOf=l=>{const x=sheets.get(l.id);return!x||!x.teacher?'none':x.state};
function draw(){
 const n=k=>lines.filter(l=>stateOf(l)===k).length;$('k').innerHTML=[['none','بدون معلم'],['open','قيد الرصد'],['submitted','بانتظار المراجعة'],['returned','مُعاد للمعلم'],['approved','معتمد']].map(([k,t])=>`<div data-k="${k}"${k==='submitted'&&n(k)?' class="hot"':''}><b>${n(k)}</b>${t}</div>`).join('');
 const c=$('fc').value,t=$('ft').value,s=$('fs').value;
 $('tb').innerHTML=lines.map((l,i)=>{const x=sheets.get(l.id),k=stateOf(l);if(c&&c!==`${l.ck}|${l.sec}`||t&&x?.teacher!==t||s&&s!==k)return'';
  const known=staff.some(y=>y.email===x?.teacher),opts=staff.filter(y=>y.active||y.email===x?.teacher).map(y=>`<option value="${esc(y.email)}"${y.email===x?.teacher?' selected':''}>${esc(y.name)}${y.active?'':' (حسابه موقوف)'}</option>`).join('')+(x?.teacher&&!known?`<option value="${esc(x.teacher)}" selected>${esc(x.teacherName)}</option>`:'');
  return`<tr data-i="${i}"><th scope="row">${classTitle(l.ck,l.sec)}</th><td>${l.s.name}</td><td>${own?`<select aria-label="معلم ${l.s.name} ${classTitle(l.ck,l.sec)}"><option value="">بدون معلم</option>${opts}</select>`:esc(x?.teacherName||'–')}</td><td>${x?`<bdi dir="ltr">${done(x)} / ${Object.keys(x.roster).length}</bdi>`:'–'}</td><td><span class="c ${{none:'off',open:'off',submitted:'wait',returned:'wait',approved:''}[k]}">${k==='none'?'بدون معلم':STATE[k]}</span></td><td>${x&&done(x)?`<button type="button" class="lnk">${k==='submitted'?'مراجعة واعتماد':'عرض الدرجات'}</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="6">لا توجد كشوف مطابقة لهذه الاختيارات.</td></tr>';
}
for(const i of['fc','ft','fs'])$(i).onchange=draw;
// ===== تحديد المعلم: مادة الفصل ليها معلم واحد، والدرجات بتفضل لو المعلم اتغير =====
$('tb').addEventListener('change',async e=>{if(e.target.tagName!=='SELECT')return;const l=lines[e.target.closest('tr').dataset.i],x=sheets.get(l.id),email=e.target.value,name=staff.find(y=>y.email===email)?.name||'';e.target.disabled=true;say('');
 try{if(x)await change(x,{teacher:email,teacherName:name});
  else{const n={examId:EXAM_ID,year:ROSTER_YEAR,classKey:l.ck,section:l.sec,subject:l.s.k,max:l.s.max,teacher:email,teacherName:name,roster:l.roster,marks:{},state:'open',note:'',rev:1};await runTransaction(db,async t=>{if((await t.get(ref(l.id))).exists())throw Error('STALE');t.set(ref(l.id),{...n,...stamp()})});sheets.set(l.id,{id:l.id,...n})}
  say(name?`${l.s.name}، ${classTitle(l.ck,l.sec)}: ${name}.`:`${l.s.name}، ${classTitle(l.ck,l.sec)}: بدون معلم.`,true)}
 catch(x2){console.error(x2);say(why(x2,'تعذّر تحديد المعلم.'))}draw()});
// ===== المراجعة =====
$('rx').onclick=()=>$('rv').close();
$('tb').addEventListener('click',async e=>{if(e.target.tagName!=='BUTTON')return;const l=lines[e.target.closest('tr').dataset.i];say('');
 try{const [s,m]=await Promise.all([getDoc(ref(l.id)),getDoc(doc(db,'imtsMarkSheets',`${EXAM_ID}_${l.ck}`))]);cur={id:l.id,...s.data()};sheets.set(l.id,cur);
  const bad=wrong(cur),old=m.exists()?m.data().rows:{},dif=Object.keys(cur.roster).filter(k=>{const v=old[k]?.marks?.[cur.subject];return v&&v!==cur.marks[k]}),nums=Object.values(cur.marks).filter(v=>/^\d/.test(v)).map(Number),low=nums.filter(v=>v<cur.max/2).length;
  $('rt').textContent=`${l.s.name}، ${classTitle(l.ck,l.sec)}`;$('rs').textContent=`المعلم: ${cur.teacherName||'–'}. ${STATE[cur.state]}. ${done(cur)} من ${Object.keys(cur.roster).length}، من ${cur.max}.${nums.length?` المتوسط ${Math.round(nums.reduce((a,b)=>a+b,0)/nums.length*10)/10}، أقل من النصف: ${low}.`:''}`;
  $('rw').hidden=!bad.length&&!(dif.length&&cur.state!=='approved');$('rw').textContent=bad.length?`درجات غير صحيحة: ${bad.length}. يرجى إعادة الكشف إلى المعلم.`:`درجات مختلفة في كشف النتائج لهذه المادة: ${dif.length}. عند الاعتماد ستحل درجات المعلم محلها.`;
  $('rb').innerHTML=list(cur).map(r=>{const v=cur.marks[r.seat]??'';return`<tr><th scope="row">${esc(r.name)}</th><td>${r.seat}</td><td style="font-weight:700${bad.includes(r.seat)||/^\d/.test(v)&&Number(v)<cur.max/2?';color:var(--red)':''}">${esc(v||'لم يُحدَّد')}${dif.includes(r.seat)&&cur.state!=='approved'?` <small>(في النتائج: ${esc(old[r.seat].marks[cur.subject])})</small>`:''}</td></tr>`}).join('');
  $('ok').hidden=cur.state!=='submitted';$('ok').disabled=bad.length>0;$('ret').hidden=$('ra').hidden=!['submitted','approved'].includes(cur.state);$('rn').value='';$('re').textContent='';$('rv').showModal()}
 catch(x){console.error(x);say(why(x,'تعذّر فتح الكشف.'))}});
// الاعتماد بينقل درجات المادة لكشف النتائج في نفس العملية
$('ok').onclick=async()=>{const x=cur,mr=doc(db,'imtsMarkSheets',`${EXAM_ID}_${x.classKey}`);$('ok').disabled=true;
 try{await runTransaction(db,async t=>{const s=await t.get(ref(x.id)),m=await t.get(mr);if(s.data().rev!==x.rev||s.data().state!=='submitted')throw Error('STALE');const o=m.exists()?m.data():{rev:0,rows:{}};
   t.set(mr,{examId:EXAM_ID,classKey:x.classKey,rev:o.rev+1,rows:mergeRows(o.rows,x),updatedBy:uid,updatedAt:serverTimestamp()});t.update(ref(x.id),{state:'approved',note:'',rev:x.rev+1,...stamp()})});
  x.state='approved';x.note='';x.rev++;$('rv').close();draw();say('تم اعتماد الدرجات وإدراجها في كشف النتائج.',true)}
 catch(e){console.error(e);$('re').textContent=why(e,'تعذّر الاعتماد.')}finally{$('ok').disabled=false}};
$('ret').onclick=async()=>{const note=$('rn').value.replace(/\s+/g,' ').trim();if(note.length<3){$('re').textContent='يرجى كتابة ملاحظة للمعلم توضح المطلوب تعديله.';$('rn').focus();return}$('ret').disabled=true;
 try{await change(cur,{state:'returned',note});$('rv').close();draw();say('تمت إعادة الكشف إلى المعلم.',true)}catch(e){console.error(e);$('re').textContent=why(e,'تعذّرت إعادة الكشف.')}finally{$('ret').disabled=false}};
