import {getAuth,connectAuthEmulator,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,show} from './identity.js';
import {ROSTER_YEAR,EXAM_ID,$,esc,compute} from './results-shared.js';
import {TRACK,className,idOf,byName} from './years-logic.js';
import {EMPTY,NOG,SEX,flat,phone,phoneOk,PHONEERR,twins,missing,hit,changes} from './students-logic.js';
import {COLS,cell,makePlan,head0} from './students-import.js';
const auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
let me=null,own=false,all=[],G=new Map(),year=ROSTER_YEAR,ready=false,cur=null,tab='info',linkTo='';
const say=(t,ok)=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className=ok?'ok':'';if(t)scrollTo(0,0)};
const why=(e,t)=>e.message==='STALE'?'عدّل مستخدم آخر هذا الملف للتو. حدّث الصفحة وراجع البيانات قبل الحفظ.':e.message==='YEAR'?`سنة ${year} غير مسجّلة بعد. يسجّلها المدير الرئيسي من صفحة الفصول والسنوات.`:e.code==='permission-denied'?`${t} لا يملك هذا الحساب الصلاحية.`:`${t} تحقّق من الاتصال بالإنترنت وأعد المحاولة.`;
const R=(c,i)=>doc(db,c,i),stamp=()=>({updatedBy:me,updatedAt:serverTimestamp()}),newLog=()=>doc(collection(db,'imtsLog'));
const logDoc=(kind,id,title,changes=[],reason='')=>({kind,area:'pupil',pupilId:id,target:id,year,title,reason,changes,by:me,at:serverTimestamp()});
const KEYS=[4,5,6].flatMap(g=>['arabic','languages'].map(t=>[`${g}-${t}`,className(g,t)]));
$('fc').innerHTML='<option value="">جميع الفصول</option>'+KEYS.map(([k,t])=>`<option value="${k}">${t}</option>`).join('');
$('e_cls').innerHTML='<option value="">اختيار الفصل</option>'+KEYS.map(([k,t])=>`<option value="${k}">${t}</option>`).join('');

onAuthStateChanged(auth,async u=>{
 ready=false;$('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;$('out').hidden=!u;
 if(!u){$('why').textContent='يرجى تسجيل الدخول أولًا.';$('go').hidden=false;return}
 try{const s=await getDoc(R('imtsAdmins',keyOf(u))),d=s.exists()?s.data():{};if(d.mustChange){location.replace('profile.html');return}if(!known(u,d)||!d.active||!['owner','registrar'].includes(d.role)){$('why').textContent='هذه الصفحة مخصصة للمدير الرئيسي وموظف التسجيل فقط.';return}
  me=keyOf(u);own=d.role==='owner';document.querySelectorAll('[data-own]').forEach(x=>x.hidden=!own);await load();ready=true;const Q=new URLSearchParams(location.search);if(Q.get('file'))$('fs').value=Q.get('file');if(Q.get('cls'))$('fc').value=Q.get('cls');$('gate').hidden=true;$('work').hidden=false;route()}
 catch(e){console.error(e);$('why').textContent='تعذّر تحميل الصفحة. تحقّق من الاتصال بالإنترنت وحدّث الصفحة.'}
});
$('out').onclick=async()=>{await signOut(auth);location.href='results-admin.html'};
async function load(){
 const ys=(await getDocs(collection(db,'imtsYears'))).docs.map(d=>d.data()).filter(y=>y.rolledAt).map(y=>y.label).sort();year=ys.pop()||ROSTER_YEAR;
 const [pu,en,fi,gu]=await Promise.all([getDocs(collection(db,'imtsPrivatePupils')),getDocs(query(collection(db,'imtsPupilEnrollments'),where('year','==',year))),getDocs(collection(db,'imtsPupilFiles')),getDocs(collection(db,'imtsGuardians'))]);
 const E=new Map(en.docs.map(d=>[d.data().pupilId,d.data()])),F=new Map(fi.docs.map(d=>[d.id,d.data()]));G=new Map(gu.docs.map(d=>[d.id,{id:d.id,...d.data()}]));
 all=pu.docs.map(d=>{const p=d.data(),e=E.get(d.id),f=F.get(d.id);return{id:d.id,name:p.name,on:p.active!==false,reason:p.inactiveReason||'',e,cls:e?.classKey||'',seat:e?.seat||'',f,g:f?.guardianId?G.get(f.guardianId):null}}).sort((a,b)=>(a.cls||'9').localeCompare(b.cls||'9')||byName(a,b));
}
const clsName=r=>r.e?className(r.e.grade,r.e.track):'غير مقيّد هذا العام',WHY={left:'ترك المعهد',finished:'أنهى المرحلة',other:'سبب آخر'};
const chip=r=>{if(!r.on)return`<span class="c off">غير مفعّل: ${WHY[r.reason]||''}</span>`;const m=missing(r.f,r.g);return m.length?`<span class="c wait">ناقص: ${m.join('، ')}</span>`:'<span class="c">مكتمل</span>'};
function drawList(){
 const q=$('q').value,c=$('fc').value,s=$('fs').value,a=$('fa').value;
 const tw=s==='twin'?twins(all.filter(r=>r.on)):null,L=all.filter(r=>(!a||r.on===(a==='on'))&&(!c||r.cls===c)&&hit(r,q)&&(!s||(s==='seat'?r.e&&!r.seat:s==='twin'?tw.has(r.id):(m=>s==='ok'?!m.length:m.includes(s))(missing(r.f,r.g)))));
 $('sub').textContent=`الطلاب المفعّلون في ${year}: ${all.filter(r=>r.on).length}`;$('count').textContent=`عدد الظاهرين: ${L.length}`;
 $('tb').innerHTML=L.map(r=>`<tr><th scope="row"><a href="#p-${esc(r.id)}" style="display:flex;align-items:center;min-height:44px">${esc(r.name)}</a></th><td>${clsName(r)}</td><td>${r.seat||'لم يُحدَّد'}</td><td>${r.g?`${esc(r.g.name)}<br><bdi dir="ltr" style="color:var(--mid)">${esc(r.g.phone)}</bdi>`:'لم يُحدَّد'}</td><td>${chip(r)}</td></tr>`).join('')||'<tr><td colspan="5">لا يوجد طلاب مطابقون لهذه الاختيارات.</td></tr>';
}
for(const i of['q','fc','fs','fa'])$(i).addEventListener('input',drawList);
// ===== ملف الطالب =====
function route(){if(!ready)return;const id=location.hash.startsWith('#p-')?location.hash.slice(3):'';cur=all.find(r=>r.id===id)||null;$('listPage').style.display=cur?'none':'flex';$('filePage').hidden=!cur;if(cur){tab='info';drawFile()}else drawList();scrollTo(0,0)}
addEventListener('hashchange',()=>{say('');route()});
const day=v=>v?new Date(v+'T12:00').toLocaleDateString('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'}):'',when=t=>t.toDate().toLocaleString('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric',hour:'numeric',minute:'2-digit'});
const dl=o=>`<dl>${o.map(([k,v])=>`<dt>${k}</dt><dd>${v||'<span style="color:#8a5300">لم يُحدَّد</span>'}</dd>`).join('')}</dl>`,tel=v=>v?`<bdi dir="ltr">${esc(v)}</bdi>`:'';
const sibs=(gid,id)=>gid?all.filter(r=>r.id!==id&&r.f?.guardianId===gid):[];
async function drawFile(){
 const r=cur,f=r.f||EMPTY,g=r.g||NOG;$('nm').textContent=r.name;$('meta').innerHTML=`${clsName(r)}، رقم الجلوس <b>${r.seat||'لم يُحدَّد'}</b>، ${r.on?'<b style="color:#07543a">مفعّل</b>':`<b>غير مفعّل: ${WHY[r.reason]||''}</b>`}`;$('act').textContent=r.on?'إيقاف التفعيل':'إعادة التفعيل';$('enr').hidden=!(own&&r.on&&!r.e);$('enr').textContent=`قيد الطالب في ${year}`;
 document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tab));const B=$('body'),t=tab;
 if(t==='info'){const s=sibs(f.guardianId,r.id),pp=[['civilCopy','صورة البطاقة المدنية'],['photos','صور شخصية'],['passCert','بيان نجاح السنة السابقة']];
  B.innerHTML=`<div class="two"><section><h2>بيانات الطالب</h2>${dl([['النوع',SEX[f.sex]],['تاريخ الميلاد',day(f.birth)],['العنوان',esc(f.address)],['تاريخ الالتحاق',day(f.joinedOn)],['التربية الدينية',f.religionExempt?'معفى':'يؤدي امتحان المادة'],['تعديل ملف الوزارة',day(r.e?.ministryOn)||'لا يوجد']])}</section><section><h2>ولي الأمر</h2>${dl([['الاسم',esc(g.name)],['صلة القرابة',esc(g.relation)],['الهاتف',tel(g.phone)],['هاتف للطوارئ',tel(g.phone2)+(g.phone2&&g.phone2Who?` (${esc(g.phone2Who)})`:'')],['المصرح لهم باستلام الطالب',esc(g.pickup)],['إخوة في المعهد',s.map(x=>`<a href="#p-${esc(x.id)}">${esc(x.name)}</a>، ${clsName(x)}`).join('<br>')||'لا يوجد']])}</section></div><section style="margin-top:24px"><h2>أوراق الملف</h2>${dl(pp.map(([k,n])=>[n,f.papers[k]?'مستلمة':'']))}</section>`;return}
 B.innerHTML='<p>جارٍ التحميل…</p>';
 try{
  if(t==='log'){const L=(await getDocs(query(collection(db,'imtsLog'),where('area','==','pupil'),where('pupilId','==',r.id)))).docs.map(d=>d.data()).sort((a,b)=>b.at.toMillis()-a.at.toMillis());if(tab!==t||cur!==r)return;
   B.innerHTML=`<h2>سجل التعديلات</h2><p>يُسجَّل تلقائيًا، ولا يمكن لأحد تعديله أو حذفه.</p><ul class="log">${L.map(x=>`<li><span><b>${esc(x.title)}</b>${x.reason?`<br>${esc(x.reason)}`:''}${(x.changes||[]).map(c=>`<br>${esc(c.f)}: ${esc(c.from)} ← ${esc(c.to)}`).join('')}</span><span style="color:var(--mid)"><bdi>${esc(show(x.by))}</bdi>، ${when(x.at)}</span></li>`).join('')||'<li>لا توجد تعديلات بعد.</li>'}</ul>`;return}
  const en=(await getDocs(query(collection(db,'imtsPupilEnrollments'),where('pupilId','==',r.id)))).docs.map(d=>d.data()).sort((a,b)=>a.year<b.year?1:-1);if(tab!==t||cur!==r)return;
  if(t==='years'){B.innerHTML=`<h2>السجل الدراسي</h2><p>تبقى كل سنة محفوظة كما هي.</p><div class="tw" style="margin-top:12px"><table style="min-width:420px"><thead><tr><th>السنة</th><th>الفصل</th><th>رقم الجلوس</th></tr></thead><tbody>${en.map(e=>`<tr><th scope="row">${e.year}</th><td>${className(e.grade,e.track)}</td><td>${e.seat||'لم يُحدَّد'}</td></tr>`).join('')||'<tr><td colspan="3">لا يوجد قيد.</td></tr>'}</tbody></table></div>`;return}
  const T=[['t1','الفصل الدراسي الأول'],['t2','الفصل الدراسي الثاني']],jobs=en.filter(e=>e.seat).flatMap(e=>T.map(([k,n])=>({e,n,ex:`${idOf(e.year)}_${k}`}))),res=await Promise.all(jobs.map(j=>getDoc(R('imtsPublicResults',`${j.ex}_${j.e.seat}`))));if(tab!==t||cur!==r)return;
  B.innerHTML=`<h2>النتائج المنشورة</h2><div class="tw" style="margin-top:12px"><table style="min-width:560px"><thead><tr><th>السنة</th><th>الفصل الدراسي</th><th>المجموع</th><th>التقدير</th><th></th></tr></thead><tbody>${jobs.map((j,i)=>{if(!res[i].exists())return'';const d=res[i].data(),c=compute({g:'p'+d.grade,s:TRACK[d.track],exempt:d.exempt,m:d.marks});return`<tr><th scope="row">${j.e.year}</th><td>${j.n}</td><td><bdi dir="ltr">${c.got} / ${c.max}</bdi></td><td>${c.verdict}</td><td>${j.ex===EXAM_ID?`<a href="results.html?pdf=${esc(d.seat)}" target="_blank" rel="noopener">الشهادة PDF</a>`:''}</td></tr>`}).join('')||'<tr><td colspan="5">لا توجد نتائج منشورة.</td></tr>'}</tbody></table></div>`;
 }catch(e){console.error(e);if(tab===t)B.innerHTML='<p>تعذّر تحميل هذا الجزء. تحقّق من الاتصال بالإنترنت وأعد المحاولة.</p>'}
}
document.querySelector('.tabs').onclick=e=>{if(e.target.dataset.t){tab=e.target.dataset.t;drawFile()}};
// ===== إضافة وتعديل =====
let editing=null;
function openForm(r){
 editing=r;const f=r?.f||EMPTY,g=r?.g||NOG;$('et').textContent=r?`تعديل بيانات ${r.name}`:`إضافة طالب في ${year}`;$('ef').reset();$('e_name').value=r?.name||'';$('clsL').hidden=!!r;$('e_cls').required=!r;$('ee').textContent='';$('dupL').hidden=true;
 for(const k of['sex','birth','joinedOn','address'])$('e_'+k).value=f[k];$('e_religionExempt').checked=f.religionExempt;for(const k in f.papers)$('p_'+k).checked=f.papers[k];for(const k in NOG)$('g_'+k).value=g[k];linkTo=f.guardianId;links();$('ed').showModal();
}
// لو التليفون بتاع ولي أمر متسجل، نقترح الربط بدل ما نسجله مرتين
function links(){
 const p=phone($('g_phone').value),m=p&&[...G.values()].find(x=>x.phone===p&&x.id!==linkTo);$('link').hidden=!m;
 if(m){$('linkT').textContent=`هذا الهاتف مسجّل باسم ${m.name||'ولي أمر'}${sibs(m.id,editing?.id).length?`، ولي أمر ${sibs(m.id,editing?.id).map(x=>x.name).join(' و')}`:''}.`;$('linkB').textContent='ربط الطالب به';$('linkB').onclick=()=>{linkTo=m.id;for(const k in NOG)$('g_'+k).value=m[k];links()}}
 const s=sibs(linkTo,editing?.id);$('sib').textContent=s.length?`بيانات ولي الأمر مشتركة مع ${s.map(x=>x.name).join(' و')}، وأي تعديل سيظهر لديهم.`:'';
}
$('g_phone').oninput=links;$('e_name').oninput=()=>{$('ee').textContent='';$('dup').checked=false;$('dupL').hidden=true};$('ex').onclick=()=>$('ed').close();$('add').onclick=()=>openForm(null);$('edit').onclick=()=>openForm(cur);
const ms=t=>t?.toMillis?.()||0;
$('ef').onsubmit=async e=>{
 e.preventDefault();const r=editing,err=t=>{$('ee').textContent=t},tidy=v=>v.replace(/\s+/g,' ').trim(),name=tidy($('e_name').value);
 const file={sex:$('e_sex').value,birth:$('e_birth').value,address:tidy($('e_address').value),joinedOn:$('e_joinedOn').value,religionExempt:$('e_religionExempt').checked,papers:{civilCopy:$('p_civilCopy').checked,photos:$('p_photos').checked,passCert:$('p_passCert').checked}};
 const g=Object.fromEntries(Object.keys(NOG).map(k=>[k,k.startsWith('phone')&&k!=='phone2Who'?phone($('g_'+k).value):tidy($('g_'+k).value)]));
 if(name.length<3)return err('يرجى كتابة الاسم كاملًا.');if(!r&&!$('e_cls').value)return err('يرجى اختيار الفصل.');
 if(!phoneOk(g.phone)||!phoneOk(g.phone2))return err(`الهاتف ${PHONEERR}.`);
 const today=new Date();if(file.birth&&(new Date(file.birth)>today||file.birth<'2000'))return err('يرجى التحقق من تاريخ الميلاد.');
 const twin=all.find(x=>x.id!==r?.id&&flat(x.name)===flat(name));if(twin&&(!r||flat(r.name)!==flat(name))&&!$('dup').checked){$('dupL').hidden=false;return err(`يوجد طالب مسجّل بالاسم نفسه: ${clsName(twin)}، ${twin.on?'مفعّل':'غير مفعّل. إذا كان الطالب نفسه، فأعد تفعيله بدلًا من تسجيله مرة أخرى'}.`)}
 const hasG=Object.values(g).some(Boolean),base=linkTo?G.get(linkTo):null,before={name:r?.name||'',file:r?.f||EMPTY,g:r?.g||NOG},diff=changes(before,{name,file,g});
 if(r&&!diff.length&&linkTo===(r.f?.guardianId||'')){$('ed').close();return}
 const pid=r?.id||doc(collection(db,'imtsPrivatePupils')).id,gid=linkTo||(hasG?doc(collection(db,'imtsGuardians')).id:''),log=newLog(),gNew=hasG&&(!base||Object.keys(NOG).some(k=>base[k]!==g[k]));
 $('save').disabled=true;err('');
 try{
  await runTransaction(db,async t=>{
   const [ps,fs,gs,ys]=[await t.get(R('imtsPrivatePupils',pid)),await t.get(R('imtsPupilFiles',pid)),gid?await t.get(R('imtsGuardians',gid)):null,r?null:await t.get(R('imtsYears',idOf(year)))];
   if(!r&&!ys.exists())throw Error('YEAR');
   if(r&&(ps.data().name!==r.name||ms(fs.exists()&&fs.data().updatedAt)!==ms(r.f?.updatedAt))||base&&ms(gs.data().updatedAt)!==ms(base.updatedAt))throw Error('STALE');
   t.set(log,logDoc(r?'file':'new_pupil',pid,r?'تعديل البيانات':'تسجيل طالب جديد',r?diff:[]));
   if(!r){const[a,b]=$('e_cls').value.split('-'),serial=Math.max(0,...all.filter(x=>x.cls===`${a}-${b}`).map(x=>x.e.rosterSerial))+1;
    t.set(R('imtsPrivatePupils',pid),{pupilId:pid,name,active:true,log:log.id});
    t.set(R('imtsPupilEnrollments',`${idOf(year)}_${pid}`),{year,grade:Number(a),track:b,classKey:`${a}-${b}`,classLabel:className(Number(a),b),pupilId:pid,rosterSerial:serial,seat:'',status:'active',ministryOn:'',log:log.id,...stamp()})}
   else if(name!==r.name)t.update(R('imtsPrivatePupils',pid),{name});
   if(gNew)t.set(R('imtsGuardians',gid),{...g,log:log.id,...stamp()});
   t.set(R('imtsPupilFiles',pid),{...file,guardianId:gid,log:log.id,...stamp()});
  });
  $('ed').close();await load();if(r)route();else location.hash='p-'+pid;setTimeout(()=>say(r?'تم حفظ التعديلات.':`تم تسجيل ${name}. يُوزَّع رقم الجلوس من صفحة الفصول والسنوات.`,true),60);
 }catch(x){console.error(x);err(why(x,'تعذّر حفظ البيانات.'))}finally{$('save').disabled=false}
};
// ===== التفعيل: للمدير الرئيسي =====
$('act').onclick=()=>{const on=cur.on;$('at').textContent=on?`إيقاف تفعيل ${cur.name}`:`إعادة تفعيل ${cur.name}`;$('ax').textContent=on?'لن يظهر في القوائم والترحيل، ويبقى ملفه ونتائجه محفوظة.':'سيعود إلى الظهور في القوائم.'+(cur.e?'':` وهو غير مقيّد في ${year}.`);$('arL').hidden=!on;$('an').value='';$('ae').textContent='';$('ay').textContent=on?'إيقاف التفعيل':'إعادة التفعيل';$('ac').showModal()};
$('axx').onclick=()=>$('ac').close();
$('af').onsubmit=async e=>{e.preventDefault();const r=cur,on=!r.on,reason=on?'':$('ar').value,log=newLog();$('ay').disabled=true;
 try{await runTransaction(db,async t=>{const s=await t.get(R('imtsPrivatePupils',r.id));if((s.data().active!==false)!==r.on)throw Error('STALE');
   t.set(log,logDoc('active',r.id,on?'إعادة التفعيل':`إيقاف التفعيل: ${WHY[reason]}`,[],$('an').value.trim()));t.update(R('imtsPrivatePupils',r.id),{active:on,inactiveReason:reason,inactiveAt:serverTimestamp(),log:log.id})});
  $('ac').close();await load();route();say(on?'تمت إعادة التفعيل.':'تم إيقاف التفعيل.',true)}
 catch(x){console.error(x);$('ae').textContent=why(x,'تعذّر حفظ التغيير.')}finally{$('ay').disabled=false}};
// ===== قيد طالب رجع بعد غياب سنة =====
$('nc').innerHTML=$('e_cls').innerHTML;$('nx').onclick=()=>$('en').close();
$('enr').onclick=()=>{$('nt').textContent=`قيد ${cur.name} في ${year}`;$('nc').value='';$('ne').textContent='';$('en').showModal()};
$('nf').onsubmit=async e=>{e.preventDefault();const r=cur,ck=$('nc').value,[a,b]=ck.split('-'),b0=$('nf').querySelector('.btn'),log=newLog(),ref=R('imtsPupilEnrollments',`${idOf(year)}_${r.id}`);b0.disabled=true;
 try{await runTransaction(db,async t=>{if((await t.get(ref)).exists())throw Error('STALE');if(!(await t.get(R('imtsYears',idOf(year)))).exists())throw Error('YEAR');
   t.set(log,logDoc('enroll',r.id,`قيد في ${className(Number(a),b)}، ${year}`));
   t.set(ref,{year,grade:Number(a),track:b,classKey:ck,classLabel:className(Number(a),b),pupilId:r.id,rosterSerial:Math.max(0,...all.filter(x=>x.cls===ck).map(x=>x.e.rosterSerial))+1,seat:'',status:'active',ministryOn:'',log:log.id,...stamp()})});
  $('en').close();await load();route();say('تم قيد الطالب. يُوزَّع رقم الجلوس من صفحة الفصول والسنوات.',true)}
 catch(x){console.error(x);$('ne').textContent=why(x,'تعذّر حفظ القيد.')}finally{b0.disabled=false}};
// ===== Excel =====
const XL='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',SRI='sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';
const lib=()=>window.ExcelJS?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=XL;s.integrity=SRI;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{s.remove();no(Error('LIB'))};document.head.append(s)});
$('xd').onclick=async()=>{$('xd').disabled=true;try{await lib();
 const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('الطلاب',{views:[{rightToLeft:true,state:'frozen',xSplit:2,ySplit:1}]}),L=all.filter(r=>r.on),yn=v=>v?'نعم':'لا';
 ws.columns=COLS.map(([k,h])=>({key:k,header:h,width:{name:32,address:34,g_name:26,g_pickup:28}[k]||17}));
 for(const r of L){const f=r.f||EMPTY,g=r.g||NOG,d=v=>v?new Date(v+'T00:00:00Z'):'';ws.addRow({code:r.id,name:r.name,cls:clsName(r),seat:r.seat,sex:SEX[f.sex],birth:d(f.birth),address:f.address,joinedOn:d(f.joinedOn),religionExempt:yn(f.religionExempt),g_phone:g.phone,g_name:g.name,g_relation:g.relation,g_phone2:g.phone2,g_phone2Who:g.phone2Who,g_pickup:g.pickup,civilCopy:yn(f.papers.civilCopy),photos:yn(f.papers.photos),passCert:yn(f.papers.passCert)})}
 const n=L.length+1,list=(k,v)=>{for(let i=2;i<=n;i++)ws.getCell(i,COLS.findIndex(c=>c[0]===k)+1).dataValidation={type:'list',allowBlank:true,formulae:[`"${v}"`]}};list('sex','ذكر,أنثى');for(const k of['religionExempt','civilCopy','photos','passCert'])list(k,'نعم,لا');
 for(const k of['birth','joinedOn'])ws.getColumn(k).numFmt='dd/mm/yyyy';for(const k of['seat','g_phone','g_phone2'])ws.getColumn(k).numFmt='@';ws.getColumn('code').hidden=true;
 ws.eachRow((w,i)=>w.eachCell({includeEmpty:true},(c,j)=>{if(i===1){c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF083751'}}}else if(j<=4)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE6ECEF'}}}));
 const u=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=u;a.download=`بيانات الطلاب ${idOf(year)}.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(u),2e3);say('تم تنزيل الملف. املأ الخانات البيضاء، واترك الرمادية كما هي، ثم ارفعه.',true)}
 catch(e){console.error(e);say('تعذّر إنشاء الملف. تحقّق من الاتصال بالإنترنت وأعد المحاولة.')}finally{$('xd').disabled=false}};
let plan=null;$('xu').onclick=()=>$('xf').click();$('ix').onclick=()=>$('im').close();
$('xf').onchange=async()=>{const file=$('xf').files[0];$('xf').value='';if(!file)return;say('');
 try{await lib();await load();const wb=new ExcelJS.Workbook();await wb.xlsx.load(await file.arrayBuffer());const ws=wb.worksheets[0],head=new Map();ws.getRow(1).eachCell((c,j)=>head.set(head0(String(cell(c.value)).trim()),j));
  const lost=COLS.filter(([,h])=>!head.has(h)).map(c=>c[1]);if(lost.length){say(`تنقص الملف أعمدة: ${lost.join('، ')}. يرجى تنزيل الملف من هنا وتعبئته دون حذف أي عمود.`);return}
  const lines=[];ws.eachRow((w,i)=>{if(i===1)return;const l={line:i};for(const[k,h]of COLS)l[k]=cell(w.getCell(head.get(h)).value);if(String(l.code||l.name).trim())lines.push(l)});
  plan=makePlan(lines,all,G,new Date().toISOString().slice(0,10));const{errors:E,items:I}=plan;
  $('is').innerHTML=E.length?`<b style="color:var(--red)">عدد الأخطاء في الملف: ${E.length}. لن يُحفظ شيء قبل تصحيحها.</b>`:I.length?`<b>الطلاب الذين ستتغير بياناتهم: ${I.length}.</b> بدون تغيير: ${plan.same}.`:'<b>لا توجد تغييرات في الملف.</b>';
  $('ie').innerHTML=E.map(x=>`<li><span><b>السطر ${x.line}، ${esc(x.name)}</b><br>${esc(x.t)}</span></li>`).join('');$('ie').hidden=!E.length;$('ie').style.cssText='max-height:48vh;overflow:auto';$('iw').hidden=!I.length;
  $('ib').innerHTML=I.map(x=>`<tr><th scope="row">${esc(x.r.name)}</th><td>${x.diff.map(c=>`${esc(c.f)}: ${esc(c.from)} ← ${esc(c.to)}`).join('<br>')||'ربط بولي أمر مسجّل'}</td></tr>`).join('');$('iy').hidden=!I.length;$('im').showModal()}
 catch(e){console.error(e);say('تعذّرت قراءة الملف. يجب أن يكون ملف Excel بصيغة xlsx.')}};
// كل 15 طالب في عملية واحدة، عشان حد مراجعات القواعد في Firebase (20). لو وقفت في النص، ارفع الملف تاني وهيكمّل الباقي بس
$('iy').onclick=async()=>{const I=plan.items,ids=new Map(),gid=k=>{if(!k.startsWith('new:'))return k;if(!ids.has(k))ids.set(k,doc(collection(db,'imtsGuardians')).id);return ids.get(k)};let done=0;$('iy').disabled=$('ix').disabled=true;
 try{for(let i=0;i<I.length;i+=15){const part=I.slice(i,i+15);
   await runTransaction(db,async t=>{
    for(const x of part){const s=await t.get(R('imtsPupilFiles',x.r.id));if(ms(s.exists()&&s.data().updatedAt)!==ms(x.r.f?.updatedAt))throw Error('STALE');if(x.gw&&G.has(x.key)&&ms((await t.get(R('imtsGuardians',x.key))).data().updatedAt)!==ms(G.get(x.key).updatedAt))throw Error('STALE')}
    for(const x of part){const log=newLog(),id=x.key?gid(x.key):'';t.set(log,logDoc('file',x.r.id,'استيراد من Excel',x.diff));if(x.gw)t.set(R('imtsGuardians',id),{...x.g,log:log.id,...stamp()});t.set(R('imtsPupilFiles',x.r.id),{...x.file,guardianId:id,log:log.id,...stamp()})}});
   done+=part.length;$('is').textContent=`تم حفظ ${done} من ${I.length}…`}
  $('im').close();await load();route();say(`تم تحديث بيانات الطلاب. العدد: ${done}.`,true)}
 catch(e){console.error(e);$('im').close();await load().catch(()=>{});route();say(`${why(e,'توقف الحفظ.')} تم حفظ ${done} من ${I.length}. أعد رفع الملف نفسه لاستكمال الباقي.`)}
 finally{$('iy').disabled=$('ix').disabled=false}};
