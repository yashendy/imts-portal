import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js';
import {getAuth,connectAuthEmulator,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {getFirestore,connectFirestoreEmulator,doc,getDoc,updateDoc,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app as base,LOCAL} from './results-firebase.js';
import {EXAM,EXAM_ID,ROSTER_YEAR,GRADES,$,esc,render,compute} from './results-shared.js';
import {CODEMAX,cleanCode,niceCode,phoneKey,showPhone,parentMail,parentKey} from './parents-logic.js';
// اتصال منفصل عن صفحات الإدارة: دخول ولي الأمر ما يخرّجش الموظف من حسابه على نفس الجهاز، والعكس
const app=initializeApp(base.options,'parent'),auth=getAuth(app),db=getFirestore(app);
if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);$('local').hidden=false}
const FIRST=2026,yid=y=>y.replace('/','-');let me=null,key='',found=null,kids=new Map(),kid=null,making=false,pending='';
const view=v=>{document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!=='v-'+v);$('acc').hidden=!(me&&!me.mustChange&&['home','child'].includes(v));scrollTo(0,0)};
const NET='تحقّق من الاتصال بالإنترنت وأعد المحاولة.',AUTH={'auth/too-many-requests':'محاولات كثيرة. يرجى الانتظار قليلًا ثم إعادة المحاولة.','auth/network-request-failed':'لا يوجد اتصال بالإنترنت.','auth/admin-restricted-operation':'إنشاء الحسابات مغلق حاليًا. يرجى مراجعة إدارة المعهد.','auth/weak-password':'كلمة المرور ضعيفة. يرجى اختيار كلمة أطول.'};
const pref=k=>doc(db,'imtsParents',k),cref=c=>doc(db,'imtsCodes',c);
// الرمز بييجي من الباركود بعد علامة #، فما بيتبعتش للسيرفر. بنشيله من العنوان بعد القراءة
const grab=()=>{const c=cleanCode(location.hash.slice(1));if(location.hash)history.replaceState(null,'',location.pathname);return c.length===8?c:''};
pending=grab();addEventListener('hashchange',()=>{const c=grab();if(c)openCode(c)});
onAuthStateChanged(auth,u=>{if(!making)start(u)});
async function start(u){
 me=null;kids.clear();if(!u){if(pending)return openCode(pending);return view('login')}
 view('wait');key=parentKey(u);
 try{const s=await getDoc(pref(key));me=s.exists()?s.data():null}
 catch(e){console.error(e);return view(e.code==='permission-denied'?'off':'fail')}
 if(!me?.active){me=null;return view('off')}
 if(me.mustChange)return account();
 if(pending)return openCode(pending);home();
}
$('again').onclick=()=>start(auth.currentUser);
document.querySelectorAll('[data-out]').forEach(b=>b.onclick=()=>signOut(auth));
document.querySelectorAll('[data-home]').forEach(b=>b.onclick=()=>home());
// ===== الدخول =====
$('forgot').onclick=()=>{$('fh').hidden=!$('fh').hidden};
$('lf').onsubmit=async e=>{e.preventDefault();const k=phoneKey($('lp').value),b=$('lf').querySelector('.btn'),bad='رقم الهاتف أو كلمة المرور غير صحيحة.';$('le').textContent='';if(!k){$('le').textContent='يرجى كتابة رقم الهاتف كما سجّلته.';return}
 b.disabled=true;try{const s=await getDoc(doc(db,'imtsParentLogins',k));await signInWithEmailAndPassword(auth,parentMail(k,s.exists()?s.data().v:1),$('lw').value);$('lf').reset()}
 catch(x){console.error(x.code||x);$('le').textContent=AUTH[x.code]||(String(x.code).startsWith('auth/')?bad:`تعذّر تسجيل الدخول. ${NET}`)}finally{b.disabled=false}};
// ===== رمز الربط =====
$('toJoin').onclick=()=>openCode('');$('add').onclick=()=>openCode('');$('cb0').onclick=()=>{pending='';me?home():view('login')};
async function openCode(c){$('cc').value=niceCode(c);$('ce').textContent='';found=null;$('ct').textContent=me?'إضافة ابن برمز الربط':'أدخل رمز الربط';view('code');if(c)await check(c);else $('cc').focus()}
$('cc').oninput=()=>{$('ce').textContent=''};
$('cf').onsubmit=e=>{e.preventDefault();check(cleanCode($('cc').value))};
async function check(c){const b=$('cf').querySelector('.btn'),no='الرمز غير صحيح أو أُلغي. يرجى التحقق منه أو مراجعة إدارة المعهد.';$('ce').textContent='';if(c.length!==8){$('ce').textContent='يتكون الرمز من 8 أحرف وأرقام.';return}
 b.disabled=true;try{const s=await getDoc(cref(c));if(!s.exists()){$('ce').textContent=no;return}const d=s.data();
  if(me?.pupils[d.pupilId]){pending='';home('هذا الطالب مضاف إلى حسابك بالفعل.');return}
  if(d.n>=CODEMAX){$('ce').textContent='استُخدم هذا الرمز لحسابين، وهو الحد الأقصى. يرجى مراجعة إدارة المعهد.';return}
  found={code:c,...d};pending=c;$('jn').textContent=d.name;$('jc').textContent=d.cls;$('jf').hidden=$('jl').hidden=!!me;$('jb').textContent=me?'إضافة الطالب إلى حسابي':'إنشاء الحساب';$('je').textContent='';view('join')}
 catch(x){console.error(x);$('ce').textContent=x.code==='permission-denied'?no:`تعذّر التحقق من الرمز. ${NET}`}finally{b.disabled=false}}
$('jx').onclick=()=>{pending='';openCode('')};$('jl').onclick=()=>{view('login')};
$('jb').onclick=()=>me?link():$('jf').requestSubmit();
const stamp=()=>({updatedBy:key,updatedAt:serverTimestamp()});
// بيزوّد عداد الرمز ويربط الطالب في نفس العملية
async function claim(t){const s=await t.get(cref(found.code));if(!s.exists()||!s.data().on||s.data().n>=CODEMAX)throw Error('CODE');t.update(cref(found.code),{n:s.data().n+1})}
const joinErr=(x,t)=>x.message==='CODE'||x.code==='permission-denied'?'لم يعد الرمز صالحًا. يرجى مراجعة إدارة المعهد.':AUTH[x.code]||`${t} ${NET}`;
async function link(){$('jb').disabled=true;$('je').textContent='';try{const pupils={...me.pupils,[found.pupilId]:found.code};await runTransaction(db,async t=>{await claim(t);t.update(pref(key),{pupils,last:{pupil:found.pupilId,code:found.code},...stamp()})});me.pupils=pupils;pending='';home('تمت إضافة الطالب إلى حسابك.')}
 catch(x){console.error(x);$('je').textContent=joinErr(x,'تعذّرت إضافة الطالب.')}finally{$('jb').disabled=false}}
$('jf').onsubmit=async e=>{e.preventDefault();const err=t=>{$('je').textContent=t},name=$('j0').value.replace(/\s+/g,' ').trim(),k=phoneKey($('j1').value),pw=$('j2').value;err('');
 if(name.length<3)return err('يرجى كتابة الاسم كاملًا.');if(!k)return err('رقم الهاتف غير صحيح. اكتب رقمًا كويتيًا من 8 أرقام، أو ابدأ بـ + ثم رمز الدولة.');if(pw.length<8)return err('يجب ألّا تقل كلمة المرور عن 8 أحرف.');if(pw!==$('j3').value)return err('كلمتا المرور غير متطابقتين.');
 $('jb').disabled=true;making=true;let u=null;
 try{const has=await getDoc(doc(db,'imtsParentLogins',k));if(has.exists())return err('هذا الرقم مسجّل بالفعل. سجّل الدخول به لإضافة الطالب إلى حسابك.');
  // لو حد حجز الرقم من بره من غير رمز، بناخد النسخة اللي بعدها
  let v=1;for(;!u;v++){try{u=(await createUserWithEmailAndPassword(auth,parentMail(k,v),pw)).user;break}catch(x){if(x.code!=='auth/email-already-in-use'||v>20)throw x}}
  key=k;await runTransaction(db,async t=>{await claim(t);t.set(pref(k),{name,phone:k,uid:u.uid,v,active:true,mustChange:false,pupils:{[found.pupilId]:found.code},last:{pupil:found.pupilId,code:found.code},...stamp()});t.set(doc(db,'imtsParentLogins',k),{v})});
  $('jf').reset();pending='';making=false;await start(u)}
 catch(x){console.error(x);if(u)await u.delete().catch(()=>signOut(auth).catch(()=>{}));err(joinErr(x,'تعذّر إنشاء الحساب.'))}
 finally{making=false;$('jb').disabled=false}};
// ===== الأبناء =====
const toR=d=>({seat:d.seat,name:d.name,f:d.female,g:'p'+d.grade,s:d.track==='languages'?'لغات':'عربي',exempt:d.exempt,m:d.marks});
const cls=e=>`الصف ${GRADES['p'+e.grade]} الابتدائي، ${e.track==='languages'?'لغات':'عربي'}${e.section?' '+e.section:''}`,seat=e=>e.seat?`، رقم الجلوس ${e.seat}`:'';
const result=async(exam,s)=>{if(!s)return null;const d=await getDoc(doc(db,'imtsPublicResults',`${exam}_${s}`));return d.exists()?toR(d.data()):null};
const enrol=async(y,id)=>{const s=await getDoc(doc(db,'imtsPupilEnrollments',`${yid(y)}_${id}`));return s.exists()?s.data():null};
async function home(note=''){view('home');$('hm').hidden=!note;$('hm').textContent=note;$('hy').textContent=`العام الدراسي ${ROSTER_YEAR}`;const ids=Object.keys(me.pupils);
 $('kids').innerHTML=ids.length?ids.map(i=>`<div class="card" data-id="${esc(i)}"><div role="status">جارٍ التحميل…</div></div>`).join(''):'<p class="box">لا يوجد طلاب مرتبطون بحسابك. أضف الطالب برمز الربط.</p>';
 await Promise.all(ids.map(async i=>{const c=$('kids').querySelector(`[data-id="${CSS.escape(i)}"]`);
  try{let k=kids.get(i);if(!k){const[p,e]=await Promise.all([getDoc(doc(db,'imtsPrivatePupils',i)),enrol(ROSTER_YEAR,i)]);k={id:i,name:p.data().name,e,r:await result(EXAM_ID,e?.seat)};kids.set(i,k)}
   const x=k.r&&compute(k.r);c.innerHTML=`<div><h2>${esc(k.name)}</h2><p>${k.e?esc(cls(k.e)+seat(k.e)):`غير مقيّد في العام ${ROSTER_YEAR}`}</p></div><button type="button" class="go${x?' pub':''}"><span><b>نتيجة ${EXAM}</b>${x?x.verdict:'لم تُنشر بعد.'}</span>${x&&!x.absent?`<bdi class="n" dir="ltr">${x.got} / ${x.max}</bdi>`:''}</button>`;c.querySelector('.go').onclick=()=>child(k)}
  catch(x){console.error(x);c.innerHTML='<div role="alert">تعذّر تحميل بيانات الطالب. تحقّق من الاتصال بالإنترنت وحدّث الصفحة.</div>'}}))}
// ===== صفحة الطالب =====
function child(k){kid=k;$('kn').textContent=k.name;$('ks').textContent=k.e?cls(k.e)+seat(k.e):'';view('child');tab('res')}
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>tab(b.dataset.t));
const TERM=['الفصل الدراسي الأول','الفصل الدراسي الثاني'],date=s=>s?new Intl.DateTimeFormat('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z')):'';
const pdf=s=>`results.html?pdf=${encodeURIComponent(s)}`;
async function tab(t){document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));const k=kid,B=$('cb'),still=()=>kid===k&&document.querySelector(`[data-t=${t}]`).getAttribute('aria-pressed')==='true';
 if(t==='res'){if(!k.r){B.innerHTML=`<p class="box">لم تُنشر نتيجة ${EXAM} بعد.</p>`;return}
  B.innerHTML=`<h2>${EXAM}</h2><div class="slip"></div><a class="btn" target="_blank" rel="noopener" href="${pdf(k.r.seat)}">فتح الشهادة PDF</a>`;render(k.r,B.querySelector('.slip'),document.createElement('div'));return}
 B.innerHTML='<p role="status">جارٍ التحميل…</p>';
 try{
  if(t==='past'){if(!k.past){const ys=[];for(let y=+ROSTER_YEAR.slice(0,4);y>=FIRST;y--)ys.push(`${y}/${y+1}`);k.past=(await Promise.all(ys.map(async y=>{const e=y===ROSTER_YEAR?k.e:await enrol(y,k.id);return e&&{y,e,r:await Promise.all([1,2].map(n=>result(`${yid(y)}_t${n}`,e.seat)))}}))).filter(Boolean)}
   if(still())B.innerHTML=(k.past.map(h=>`<div class="card"><div><h2><bdi>${h.y}</bdi></h2><p>${esc(cls(h.e)+seat(h.e))}</p></div>${h.r.map((r,i)=>{const c=r&&compute(r);return`<div class="row"><span><b>${TERM[i]}</b><br>${c?c.verdict+(c.absent?'':`، <bdi dir="ltr">${c.got} / ${c.max}</bdi>`):'لم تُنشر النتيجة.'}</span>${c&&`${yid(h.y)}_t${i+1}`===EXAM_ID?`<a class="lnk" target="_blank" rel="noopener" href="${pdf(r.seat)}">الشهادة</a>`:''}</div>`}).join('')}</div>`).join('')||'<p class="box">لا توجد سنوات مسجّلة.</p>')+'<p>تبقى نتائج كل عام محفوظة هنا بعد انتقال الطالب إلى الصف التالي.</p>'}
  else{if(k.f===undefined){const s=await getDoc(doc(db,'imtsPupilFiles',k.id));k.f=s.exists()?s.data():null}
   const f=k.f,L=[['الاسم',k.name],['تاريخ الميلاد',date(f?.birth)],['العنوان',f?.address],['تاريخ الالتحاق',date(f?.joinedOn)]],P={civilCopy:'صورة البطاقة المدنية',photos:'الصور الشخصية',passCert:'بيان نجاح السنة السابقة'},no=Object.keys(P).filter(x=>f&&!f.papers[x]).map(x=>P[x]);
   if(still())B.innerHTML=`<div class="card"><div><dl>${L.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b||'غير مسجّل')}</dd></div>`).join('')}</dl></div></div>${no.length?`<p class="warn">أوراق لم تُستلم بعد: ${no.join('، ')}. يرجى تسليمها إلى إدارة المعهد.</p>`:''}<p>لتعديل أي بيان، يرجى مراجعة إدارة المعهد.</p>`}
 }catch(x){console.error(x);if(still())B.innerHTML=`<p class="err" role="alert">تعذّر تحميل هذا الجزء. ${NET}</p>`}}
// ===== الحساب =====
$('acc').onclick=()=>account();
function account(){$('an').textContent=me.name;$('ap').textContent=showPhone(key);$('pu').value=showPhone(key);$('am').hidden=!me.mustChange;$('ah').hidden=!!me.mustChange;$('po').hidden=true;$('pe').textContent='';$('pf').reset();view('acc')}
$('pf').onsubmit=async e=>{e.preventDefault();const err=t=>{$('pe').textContent=t},a=$('p0').value,b=$('p1').value,x=$('pf').querySelector('.btn');err('');$('po').hidden=true;
 if(b.length<8)return err('يجب ألّا تقل كلمة المرور الجديدة عن 8 أحرف.');if(b!==$('p2').value)return err('كلمتا المرور غير متطابقتين.');if(a===b)return err('يرجى اختيار كلمة مرور مختلفة عن الحالية.');
 x.disabled=true;try{const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,a));await updatePassword(u,b);$('pf').reset();
  if(me.mustChange){await updateDoc(pref(key),{mustChange:false,...stamp()});me.mustChange=false;pending?openCode(pending):home('تم تغيير كلمة المرور.')}else $('po').hidden=false}
 catch(z){console.error(z.code||z);err(/credential|wrong-password/.test(z.code)?'كلمة المرور الحالية غير صحيحة.':AUTH[z.code]||`تعذّر تغيير كلمة المرور. ${NET}`)}finally{x.disabled=false}};
