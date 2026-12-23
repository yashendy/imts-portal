import {initializeApp,deleteApp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js';
import {getAuth,connectAuthEmulator,onAuthStateChanged,setPersistence,inMemoryPersistence,createUserWithEmailAndPassword} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,writeBatch,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,tempPass} from './identity.js';
import {ROSTER_YEAR,SITE,$,esc} from './results-shared.js';
import {classTitle} from './sheets-logic.js';
import {flat} from './students-logic.js';
import {CODEMAX,newCode,niceCode,showPhone,parentMail,shortName} from './parents-logic.js';
const auth=getAuth(app),HOME=SITE.replace('results.html','parent.html');if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
let me='',rows=[],parents=[],shown=[];
const say=(t,ok)=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className=ok?'ok':'';if(t)$('msg').scrollIntoView({block:'nearest'})};
const why=(e,t)=>e.message==='STALE'?'عدّل مستخدم آخر هذه البيانات للتو. حدّث الصفحة وأعد المحاولة.':e.code==='auth/admin-restricted-operation'?`${t} إنشاء الحسابات مغلق من إعدادات Firebase.`:e.code==='permission-denied'?`${t} لا يملك هذا الحساب الصلاحية.`:`${t} تحقّق من الاتصال بالإنترنت وأعد المحاولة.`;
const by=()=>({by:me,at:serverTimestamp()}),stamp=()=>({updatedBy:me,updatedAt:serverTimestamp()}),cref=c=>doc(db,'imtsCodes',c),pref=k=>doc(db,'imtsParents',k);
onAuthStateChanged(auth,async u=>{
 $('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;if(!u){$('why').textContent='يرجى تسجيل الدخول أولًا.';$('go').hidden=false;return}
 try{const s=await getDoc(doc(db,'imtsAdmins',keyOf(u))),d=s.exists()?s.data():{};if(d.mustChange){location.replace('profile.html');return}if(!known(u,d)||!d.active||!['owner','registrar'].includes(d.role)){$('why').textContent='هذه الصفحة مخصصة للمدير الرئيسي وموظف التسجيل فقط.';return}
  me=keyOf(u);document.querySelectorAll('[data-own]').forEach(x=>x.hidden=d.role!=='owner');await load();$('gate').hidden=true;$('work').hidden=false}
 catch(e){console.error(e);$('why').textContent='تعذّر تحميل الصفحة. تحقّق من الاتصال بالإنترنت وحدّث الصفحة.'}
});
async function load(){
 const[en,pu,co,pa]=await Promise.all([getDocs(query(collection(db,'imtsPupilEnrollments'),where('year','==',ROSTER_YEAR))),getDocs(collection(db,'imtsPrivatePupils')),getDocs(query(collection(db,'imtsCodes'),where('on','==',true))),getDocs(collection(db,'imtsParents'))]);
 const P=new Map(pu.docs.map(d=>[d.id,d.data()])),C=new Map(co.docs.map(d=>[d.data().pupilId,{id:d.id,...d.data()}]));parents=pa.docs.map(d=>({k:d.id,...d.data()}));
 rows=en.docs.map(d=>d.data()).filter(e=>e.status==='active'&&P.has(e.pupilId)&&P.get(e.pupilId).active!==false).map(e=>({id:e.pupilId,name:P.get(e.pupilId).name,ck:`${e.classKey}|${e.section||''}`,cls:classTitle(e.classKey,e.section||''),code:C.get(e.pupilId)||null})).sort((a,b)=>a.ck<b.ck?-1:a.ck>b.ck?1:a.name.localeCompare(b.name,'ar'));
 const F=new Map(rows.map(r=>[r.ck,r.cls])),keep=$('fc').value;$('fc').innerHTML='<option value="">جميع الفصول</option>'+[...F].map(([k,t])=>`<option value="${esc(k)}">${esc(t)}</option>`).join('');$('fc').value=F.has(keep)?keep:'';draw();
}
const fam=r=>parents.filter(p=>r.id in p.pupils);
function draw(){
 const q=flat($('fq').value).replace(/\s/g,''),c=$('fc').value,s=$('fs').value,no=rows.filter(r=>!r.code).length,has=rows.filter(r=>fam(r).length).length;
 shown=rows.filter(r=>{const f=fam(r);return(!c||r.ck===c)&&(!s||(s==='nocode'?!r.code:s==='has'?f.length:!f.length))&&(!q||flat(r.name+'|'+f.map(p=>p.name+'|'+p.k).join('|')).replace(/\s/g,'').includes(q))});
 $('k').innerHTML=[['الطلاب المفعّلون',rows.length],['لديهم حساب ولي أمر',has],['لم يُنشأ لهم حساب',rows.length-has],['بدون رمز',no]].map(([t,n])=>`<div><b>${n}</b>${t}</div>`).join('');
 $('mk').hidden=!no;$('mk').textContent=`إصدار الرموز الناقصة (${no})`;$('cnt').textContent=`عدد الظاهرين: ${shown.length}`;$('pr').disabled=!shown.some(r=>r.code);
 $('tb').innerHTML=shown.map(r=>`<tr data-id="${esc(r.id)}"><th scope="row">${esc(r.name)}</th><td>${esc(r.cls)}</td><td>${r.code?`<b dir="ltr">${niceCode(r.code.id)}</b> <span class="c ${r.code.n>=CODEMAX?'off':r.code.n?'':'wait'}">${r.code.n?`استُخدم ${r.code.n} من ${CODEMAX}`:'لم يُستخدم'}</span><br><button class="lnk" data-a="new">رمز جديد</button>`:'–'}</td><td>${fam(r).map(p=>`<div class="pa" data-k="${esc(p.k)}">${esc(p.name)}، <bdi dir="ltr">${esc(showPhone(p.k))}</bdi>${p.active?'':' <span class="c off">موقوف</span>'}<br><button class="lnk" data-a="pw">كلمة مرور جديدة</button><button class="lnk" data-a="un">إلغاء الربط</button></div>`).join('')||'–'}</td></tr>`).join('')||'<tr><td colspan="4">لا يوجد طلاب مطابقون لهذه الاختيارات.</td></tr>';
}
$('fq').oninput=$('fc').onchange=$('fs').onchange=draw;
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function ask(t,p,yes,run){$('qt').textContent=t;$('qp').textContent=p;$('qy').textContent=yes;$('qy').disabled=false;$('qy').onclick=async()=>{$('qy').disabled=true;say('');try{await run();$('ask').close()}catch(e){console.error(e);$('ask').close();say(why(e,'تعذّر حفظ التغيير.'))}};$('ask').showModal()}
const fresh=r=>({pupilId:r.id,name:shortName(r.name).slice(0,60),cls:r.cls,on:true,n:0,...by()});
// 15 رمز في المرة عشان حدود القواعد. لو وقف في النص، الزرار يكمل الباقي
$('mk').onclick=async()=>{const L=rows.filter(r=>!r.code);let n=0;$('mk').disabled=true;say('');
 try{for(let i=0;i<L.length;i+=15){const b=writeBatch(db),part=L.slice(i,i+15).map(r=>[r,newCode()]);part.forEach(([r,c])=>b.set(cref(c),fresh(r)));await b.commit();n+=part.length}await load();say(`تم إصدار الرموز. العدد: ${n}. يمكنك الآن طباعة ورقة الرموز.`,true)}
 catch(e){console.error(e);await load().catch(()=>{});say(why(e,'توقف إصدار الرموز.')+(n?` صدر منها ${n}.`:''))}finally{$('mk').disabled=false}};
$('tb').onclick=e=>{const a=e.target.dataset.a;if(!a)return;const r=rows.find(x=>x.id===e.target.closest('tr').dataset.id),p=parents.find(x=>x.k===e.target.closest('[data-k]')?.dataset.k);
 if(a==='new')ask(`رمز جديد لـ ${r.name}؟`,'يتوقف الرمز القديم فورًا، ويلزم طباعة ورقة جديدة. تبقى الحسابات المرتبطة كما هي.','إصدار رمز جديد',async()=>{const c=newCode(),b=writeBatch(db);b.update(cref(r.code.id),{on:false,...by()});b.set(cref(c),fresh(r));await b.commit();await load();say(`تم إصدار رمز جديد لـ ${r.name}.`,true)});
 if(a==='un')ask(`إلغاء ربط ${r.name} بحساب ${p.name}؟`,'لن يتمكن هذا الحساب من الاطلاع على بيانات الطالب. لمنع إعادة الربط بالورقة القديمة، أصدر رمزًا جديدًا للطالب.','إلغاء الربط',async()=>{await runTransaction(db,async t=>{const s=await t.get(pref(p.k)),x={...s.data().pupils};delete x[r.id];t.update(pref(p.k),{pupils:x,...stamp()})});await load();say(`تم إلغاء ربط ${r.name} بحساب ${p.name}.`,true)});
 if(a==='pw')ask(`كلمة مرور جديدة لـ ${p.name}؟`,'ستتوقف كلمة المرور القديمة فورًا، وستصدر كلمة مرور مؤقتة جديدة. يبقى ربط الأبناء كما هو.','إصدار كلمة مرور جديدة',()=>reset(p))};
async function reset(p){const pw=tempPass(),side=initializeApp(app.options,'maker'+Date.now()),a=getAuth(side);if(LOCAL)connectAuthEmulator(a,'http://127.0.0.1:9099',{disableWarnings:true});
 try{await setPersistence(a,inMemoryPersistence);let v=p.v+1,u=null;for(;!u;v++){try{u=(await createUserWithEmailAndPassword(a,parentMail(p.k,v),pw)).user;break}catch(e){if(e.code!=='auth/email-already-in-use'||v>p.v+30)throw e}}
  await runTransaction(db,async t=>{const s=await t.get(pref(p.k));if(s.data().v!==p.v)throw Error('STALE');t.update(pref(p.k),{uid:u.uid,v,mustChange:true,...stamp()});t.set(doc(db,'imtsParentLogins',p.k),{v})});await load();
  $('cht').textContent=`كلمة مرور جديدة لـ ${p.name}`;$('cm').textContent=`السلام عليكم ${p.name}،\n\nهذه كلمة مرور جديدة لحسابكم في بوابة ولي الأمر:\n${HOME}\nرقم الهاتف: ${showPhone(p.k)}\nكلمة المرور المؤقتة: ${pw}\n\nعند تسجيل الدخول سيُطلب منكم اختيار كلمة مرور خاصة بكم. يرجى عدم مشاركتها مع أي شخص.`;$('cs').textContent='';$('cred').showModal()}
 finally{deleteApp(side).catch(()=>{})}}
$('cc').onclick=async()=>{try{await navigator.clipboard.writeText($('cm').textContent);$('cs').textContent='تم النسخ'}catch{$('cs').textContent='حدّد النص وانسخه يدويًا'}};
$('cred').onclose=()=>{$('cm').textContent=''};
// ===== ورقة الرموز: 8 في الصفحة، وكل فصل في صفحة لوحده =====
const qr=c=>{const q=qrcode(0,'M');q.addData(`${HOME}#${c}`);q.make();return q.createSvgTag({cellSize:4,margin:0,scalable:true})};
$('pr').onclick=async()=>{const L=shown.filter(r=>r.code),old=L.filter(r=>r.code.name!==shortName(r.name).slice(0,60)||r.code.cls!==r.cls);$('pr').disabled=true;say('');
 try{for(let i=0;i<old.length;i+=100){const b=writeBatch(db);old.slice(i,i+100).forEach(r=>b.update(cref(r.code.id),{name:shortName(r.name).slice(0,60),cls:r.cls,...by()}));await b.commit()}old.forEach(r=>{r.code.name=shortName(r.name).slice(0,60);r.code.cls=r.cls})
  const pages=[];for(const k of new Set(L.map(r=>r.ck))){const G=L.filter(r=>r.ck===k);for(let i=0;i<G.length;i+=8)pages.push(G.slice(i,i+8))}
  $('sheets').innerHTML=pages.map(g=>`<div class="pg">${g.map(r=>`<div class="sl"><div class="a"><div><div class="h"><img src="logo.png" alt=""><span><b>${esc(r.name)}</b>${esc(r.cls)}</span></div><div class="k">رمز الربط<b dir="ltr">${niceCode(r.code.id)}</b></div></div>${qr(r.code.id)}</div><div>امسح الرمز المربع لإنشاء حسابك، أو افتح الموقع وأدخل رمز الربط. لا تشارك هذه الورقة مع أحد.</div></div>`).join('')}</div>`).join('');
  await Promise.all([...$('sheets').querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));window.print()}
 catch(e){console.error(e);say(why(e,'تعذّر تجهيز الورقة.'))}finally{$('pr').disabled=false}};
