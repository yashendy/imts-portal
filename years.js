import {getAuth,connectAuthEmulator,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,orderBy,limit,runTransaction,setDoc,serverTimestamp,Timestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,show} from './identity.js';
import {ROSTER_YEAR,$,esc} from './results-shared.js';
import {TRACK,className,idOf,nextYear,outcome,suggest,kind,target,byName,assignSeats} from './years-logic.js';
const auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
const shown=new Set();
let me=null,years=[],cur=null,rows=[],plan=[],picked=null;
const say=(t,ok)=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className=ok?'ok':'';if(t)$('msg').scrollIntoView({block:'nearest'})};
const fail=(e,t)=>{console.error(e);say(e.message==='STALE'?'عدّل مستخدم آخر البيانات. حدّث الصفحة وأعد المراجعة.':e.code==='permission-denied'?`${t} انتهى الموعد أو لا يملك هذا الحساب الصلاحية.`:`${t} تحقّق من الاتصال بالإنترنت وأعد المحاولة.`)};
const flat=v=>String(v).toLowerCase().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim();
const hit=(r,q)=>flat(q).split(/\s+/).filter(Boolean).every(w=>flat(r.name).replace(/ /g,'').includes(w)||(r.seat||'').includes(w));
const yref=y=>doc(db,'imtsYears',idOf(y)),eref=id=>doc(db,'imtsPupilEnrollments',id),newLog=()=>doc(collection(db,'imtsLog'));
const stamp=()=>({updatedBy:me,updatedAt:serverTimestamp()});
const logDoc=(k,target,title,reason='',pupilId='')=>({kind:k,area:pupilId?'pupil':'year',pupilId,target,year:cur.label,title,reason,by:me,at:serverTimestamp()});
// التاريخ بيتحسب بيوم المستخدم: الامتحانات من أول اليوم، وآخر ميعاد لحد آخره
const toTs=(v,end)=>v?Timestamp.fromDate(new Date(`${v}T${end?'23:59:59':'00:00:00'}`)):null;
const toDay=t=>{if(!t)return'';const d=t.toDate();return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const confirmBox=(h,t)=>new Promise(ok=>{$('at').textContent=h;$('ax').textContent=t;$('ask').returnValue='';$('ask').onclose=()=>ok($('ask').returnValue==='yes');$('ask').showModal()});

onAuthStateChanged(auth,async u=>{
 $('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;
 if(!u){$('why').textContent='يرجى تسجيل الدخول بحساب الإدارة أولًا.';$('go').hidden=false;return}
 try{const s=await getDoc(doc(db,'imtsAdmins',keyOf(u)));const d=s.exists()?s.data():null;if(d?.mustChange){location.replace('profile.html');return}if(!known(u,d)||!d?.active||d.role!=='owner'){$('why').textContent='هذه الصفحة مخصصة للمدير الرئيسي فقط.';return}
  me=keyOf(u);await start();$('gate').hidden=true;$('work').hidden=false}
 catch(e){console.error(e);$('why').textContent='تعذّر تحميل الصفحة. تحقّق من الاتصال بالإنترنت وحدّث الصفحة.'}
});
async function start(want){
 years=(await getDocs(collection(db,'imtsYears'))).docs.map(d=>d.data()).sort((a,b)=>a.label<b.label?1:-1);
 const has=years.some(y=>y.label===ROSTER_YEAR);
 if(!has)years.push({label:ROSTER_YEAR,fromYear:null,examStart:null,trackDeadline:null,rolledAt:null,seats:{},ghost:true});
 $('yr').innerHTML=years.map(y=>`<option>${y.label}</option>`).join('');
 cur=years.find(y=>y.label===(want||cur?.label))||years.find(y=>y.label===ROSTER_YEAR);$('yr').value=cur.label;
 const top=years[0],n=nextYear(top.label);$('mkNext').hidden=!has||(top.fromYear&&!top.rolledAt);$('mkNext').textContent=`تجهيز سنة ${n}`;$('mkNext').dataset.y=n;$('mkNext').dataset.from=top.label;
 await openYear();
}
async function openYear(){
 $('setup').hidden=!cur.ghost;$('dates').hidden=!!cur.ghost;$('mkNow').textContent=`تسجيل سنة ${cur.label}`;
 $('ex').value=toDay(cur.examStart);$('tr').value=toDay(cur.trackDeadline);
 const planning=!!cur.fromYear&&!cur.rolledAt;$('roll').hidden=!planning;$('list').hidden=planning;
 const src=planning?cur.fromYear:cur.label;
 const [en,pu,lg]=await Promise.all([getDocs(query(collection(db,'imtsPupilEnrollments'),where('year','==',src))),getDocs(collection(db,'imtsPrivatePupils')),getDocs(query(collection(db,'imtsLog'),orderBy('at','desc'),limit(20)))]);
 const P=new Map(pu.docs.map(d=>[d.id,d.data()]));
 rows=en.docs.map(d=>({id:d.id,...d.data()})).filter(d=>d.status==='active'&&P.has(d.pupilId)).map(d=>({...d,name:P.get(d.pupilId).name,on:P.get(d.pupilId).active!==false}));
 if(planning){
  const Y=idOf(src),R=await getDocs(query(collection(db,'imtsPublicResults'),where('examId','in',[Y+'_t1',Y+'_t2']))),res=new Map(R.docs.map(d=>[d.id,d.data()]));
  plan=rows.filter(r=>r.on).map(r=>{const o=outcome([res.get(`${Y}_t1_${r.seat}`),res.get(`${Y}_t2_${r.seat}`)],r.grade,r.track);return{...r,o,act:suggest(o,r.grade),newTrack:r.track,ministryOn:''}}).sort((a,b)=>a.grade-b.grade||a.track.localeCompare(b.track)||byName(a,b));
  $('rt').textContent=`ترحيل الطلاب من ${src} إلى ${cur.label}`;$('sub').textContent='';drawPlan();
 }else drawList();
 $('log').innerHTML=lg.docs.map(d=>d.data()).map(x=>`<li><span>${esc(x.title)}${x.reason?`<br><span style="color:var(--mid)">${esc(x.reason)}</span>`:''}</span><span style="color:var(--mid)"><bdi>${esc(show(x.by))}</bdi>، ${x.at.toDate().toLocaleDateString('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'})}</span></li>`).join('')||'<li>لا توجد تعديلات بعد.</li>';
}
$('yr').onchange=async()=>{say('');cur=years.find(y=>y.label===$('yr').value);$('q').value=$('lq').value=$('lc').value='';shown.clear();$('view').value='ex';try{await openYear()}catch(e){fail(e,'تعذّر تحميل السنة.')}};
// ===== السنين والمواعيد =====
const blank=(label,fromYear,seats)=>({label,fromYear,examStart:null,trackDeadline:null,rolledAt:null,seats,...stamp()});
const createYear=async(label,from,seats)=>runTransaction(db,async t=>{if((await t.get(yref(label))).exists())throw Error('STALE');t.set(yref(label),blank(label,from,seats))});
$('mkNow').onclick=async()=>{$('mkNow').disabled=true;try{await createYear(cur.label,null,Object.fromEntries(rows.map(r=>[r.seat,r.pupilId])));await start(cur.label);say(`تم تسجيل سنة ${cur.label}. يرجى تحديد مواعيدها.`,true)}catch(e){fail(e,'تعذّر تسجيل السنة.')}finally{$('mkNow').disabled=false}};
$('mkNext').onclick=async()=>{const{y,from}=$('mkNext').dataset;$('mkNext').disabled=true;try{await createYear(y,from,{});await start(y);say(`سنة ${y} جاهزة للمراجعة. لم يُرحَّل أي طالب بعد.`,true)}catch(e){fail(e,'تعذّر تجهيز السنة.')}finally{$('mkNext').disabled=false}};
$('df').onsubmit=async e=>{e.preventDefault();const v={examStart:toTs($('ex').value),trackDeadline:toTs($('tr').value,true)};
 if(v.examStart&&v.trackDeadline&&v.trackDeadline>=v.examStart){say('يجب أن يكون آخر يوم لتحويل الشعبة قبل الامتحانات.');return}
 try{await runTransaction(db,async t=>{const s=await t.get(yref(cur.label));t.set(yref(cur.label),{...s.data(),...v,...stamp()})});Object.assign(cur,v);say('تم حفظ المواعيد.',true)}catch(x){fail(x,'تعذّر حفظ المواعيد.')}};
// ===== الترحيل =====
const LABEL={same:'يُرفَّع في الشعبة نفسها',changed:'يُرفَّع مع تغيير الشعبة',again:'يعيد السنة',off:'يصبح غير مفعّل',wait:'بحاجة إلى قرار أو تأكيد'};
const dest=x=>{const k=kind(x);if(k==='wait')return x.act?'بانتظار ملف الوزارة':'بحاجة إلى قرار';if(k==='off')return x.act==='done'?'غير مفعّل: أنهى المرحلة':'غير مفعّل: ترك المعهد';const t=target(x);return className(t.grade,t.track)+(k==='again'?'، إعادة':'')};
function sumPlan(){
 const n={same:0,changed:0,again:0,off:0,wait:0};plan.forEach(x=>n[kind(x)]++);
 $('sum').innerHTML=Object.keys(n).map(k=>`<div${k==='wait'&&n.wait?' class="hot"':''} data-n="${k}"><b>${n[k]}</b>${LABEL[k]}</div>`).join('');
 $('approve').disabled=!plan.length||n.wait>0;$('note').textContent=!plan.length?'لا يوجد طلاب مفعّلون في السنة السابقة.':n.wait?`الاعتماد مغلق. حالات بانتظار القرار: ${n.wait}.`:`جميع الطلاب جاهزون، وعددهم ${plan.length}.`;return n;
}

function drawPlan(){
 sumPlan();const q=$('q').value,all=$('view').value==='all'||flat(q);if(!all)plan.forEach(x=>{if(!['same'].includes(kind(x))&&!(kind(x)==='off'&&x.act==='done'))shown.add(x.id)});
 const L=plan.map((x,i)=>({x,i})).filter(({x})=>hit(x,q)&&(all||shown.has(x.id)));
 $('rb').innerHTML=L.map(({x,i})=>{const k=kind(x),opt=[['','اختيار القرار'],x.grade<6?['up','يُرفَّع']:['done','أنهى المرحلة'],['again','يعيد السنة'],['left','ترك المعهد']];
  return`<tr data-i="${i}"><th scope="row">${esc(x.name)}</th><td>${className(x.grade,x.track)}</td><td>${x.o.t}</td><td><select data-k="act" aria-label="قرار ${esc(x.name)}">${opt.map(([v,t])=>`<option value="${v}"${v===x.act?' selected':''}>${t}</option>`).join('')}</select></td><td>${x.act==='up'?`<select data-k="newTrack" aria-label="شعبة ${esc(x.name)}">${Object.entries(TRACK).map(([v,t])=>`<option value="${v}"${v===x.newTrack?' selected':''}>${t}</option>`).join('')}</select>${x.newTrack!==x.track?`<label>تاريخ تعديل ملف الوزارة<input type="date" data-k="ministryOn" value="${x.ministryOn}"></label>`:''}`:''}</td><td><span class="c ${k}">${dest(x)}</span></td></tr>`}).join('')||`<tr><td colspan="6">${q?'لا يوجد طالب مطابق للبحث.':'لا توجد استثناءات. اختر «جميع الطلاب» لمراجعتهم.'}</td></tr>`;
}
$('rb').onchange=e=>{const k=e.target.dataset.k;if(!k)return;const x=plan[e.target.closest('tr').dataset.i];x[k]=e.target.value;if(k==='newTrack')x.ministryOn='';shown.add(x.id);drawPlan()};
$('q').oninput=$('view').onchange=drawPlan;
$('approve').onclick=async()=>{
 const n=sumPlan();if(n.wait)return;
 if(!await confirmBox(`اعتماد ترحيل الطلاب؟ العدد: ${plan.length}`,`المرفَّعون: ${n.same+n.changed}، منهم بتغيير الشعبة: ${n.changed}. المعيدون للسنة: ${n.again}. غير المفعّلين: ${n.off}. يتم الترحيل مرة واحدة لكل سنة.`))return;
 $('approve').disabled=true;const Y=idOf(cur.label),log=newLog(),serial={};
 try{await runTransaction(db,async t=>{
   const s=await t.get(yref(cur.label));if(!s.exists()||s.data().rolledAt)throw Error('STALE');
   t.set(yref(cur.label),{...s.data(),rolledAt:serverTimestamp(),...stamp()});
   t.set(log,logDoc('rollover',Y,`ترحيل الطلاب من ${cur.fromYear} إلى ${cur.label}، العدد: ${plan.length}`,`المرفَّعون: ${n.same+n.changed}، المعيدون: ${n.again}، غير المفعّلين: ${n.off}`));
   for(const x of plan){
    if(kind(x)==='off'){t.update(doc(db,'imtsPrivatePupils',x.pupilId),{active:false,inactiveReason:x.act==='done'?'finished':'left',inactiveAt:serverTimestamp(),log:log.id});continue}
    const g=target(x),ck=`${g.grade}-${g.track}`;serial[ck]=(serial[ck]||0)+1;
    t.set(eref(`${Y}_${x.pupilId}`),{year:cur.label,grade:g.grade,track:g.track,classKey:ck,classLabel:className(g.grade,g.track),pupilId:x.pupilId,rosterSerial:serial[ck],seat:'',status:'active',ministryOn:x.ministryOn||'',log:log.id,...stamp()});
   }});
  await start(cur.label);say(`تم ترحيل الطلاب إلى سنة ${cur.label}. العدد: ${plan.length}.`,true)}
 catch(e){fail(e,'تعذّر الترحيل، ولم تتغير بيانات أي طالب.');sumPlan()}
};
// ===== الفصول وأرقام الجلوس =====
const KEYS=[4,5,6].flatMap(g=>['arabic','languages'].map(t=>[`${g}-${t}`,className(g,t)]));
$('lc').innerHTML='<option value="">جميع الفصول</option>'+KEYS.map(([k,t])=>`<option value="${k}">${t}</option>`).join('');
function drawList(){
 // سنة اترحّل منها: تفضل كاملة زي ما كانت، حتى اللي بقى غير مفعل بعدها
 const past=years.some(y=>y.fromYear===cur.label&&y.rolledAt),on=rows.filter(r=>past||r.on),miss=past?0:on.filter(r=>!r.seat).length;$('sub').textContent=past?`عدد طلاب سنة ${cur.label}: ${on.length}. هذه السنة محفوظة للرجوع إليها.`:`الطلاب المفعّلون في ${cur.label}: ${on.length}`;$('dates').hidden=!!cur.ghost||past;
 $('cls').innerHTML=KEYS.map(([k,t])=>`<div data-c="${k}"><b>${on.filter(r=>r.classKey===k).length}</b>${t}</div>`).join('');
 $('seatBar').hidden=!miss||!!cur.ghost;$('seatNote').innerHTML=`<b>طلاب بدون رقم جلوس: ${miss}.</b><br>يُفضَّل التوزيع بعد انتهاء التحويلات والتسجيل، إذ يبقى الرقم ثابتًا طوال السنة.`;
 const q=$('lq').value,c=$('lc').value;
 $('lb').innerHTML=on.filter(r=>(!c||r.classKey===c)&&hit(r,q)).sort((a,b)=>a.classKey<b.classKey?-1:a.classKey>b.classKey?1:byName(a,b)).map(r=>`<tr><th scope="row">${esc(r.name)}${r.on?'':' <span class="c off">غير مفعّل</span>'}</th><td>${className(r.grade,r.track)}</td><td>${r.seat||'لم يُحدَّد'}</td><td>${cur.ghost||past?'':`<button type="button" class="lnk" data-id="${esc(r.id)}">تغيير الشعبة</button>`}</td></tr>`).join('')||'<tr><td colspan="4">لا يوجد طلاب مطابقون لهذه الاختيارات.</td></tr>';
}
$('lq').oninput=$('lc').onchange=drawList;
$('seats').onclick=async()=>{
 const need=rows.filter(r=>r.on&&!r.seat);if(!await confirmBox(`توزيع أرقام الجلوس؟ عدد الطلاب: ${need.length}`,'تُرتَّب الأرقام لكل صف: عربي ثم لغات، حسب الترتيب الأبجدي. لا يتغير الرقم خلال السنة بعد التوزيع.'))return;
 $('seats').disabled=true;const log=newLog();
 try{await runTransaction(db,async t=>{const s=(await t.get(yref(cur.label))).data(),taken={...Object.fromEntries(rows.filter(r=>r.seat).map(r=>[r.seat,r.pupilId])),...s.seats},got=assignSeats(need,taken);   // الدفتر والأرقام الموزعة فعلًا، عشان مفيش رقم يتكرر
   if(got.some(r=>taken[r.seat])||Object.values(s.seats).some(p=>need.some(r=>r.pupilId===p)))throw Error('STALE');
   t.set(yref(cur.label),{...s,seats:{...taken,...Object.fromEntries(got.map(r=>[r.seat,r.pupilId]))},...stamp()});
   t.set(log,logDoc('seats',idOf(cur.label),`توزيع أرقام الجلوس لسنة ${cur.label}، العدد: ${got.length}`));
   for(const r of got)t.update(eref(r.id),{seat:r.seat,...stamp()})});
  await start(cur.label);say('تم توزيع أرقام الجلوس.',true)}
 catch(e){fail(e,'تعذّر توزيع الأرقام.')}finally{$('seats').disabled=false}
};
// ===== تغيير الشعبة بعد القيد =====
const day=t=>t?t.toDate().toLocaleDateString('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'}):'لم يُحدَّد بعد';
function kindUI(){$('tmL').hidden=$('tk').value!=='track_change';$('te').textContent=''}
$('tk').onchange=kindUI;$('tx').onclick=()=>$('td').close();
$('lb').onclick=e=>{const id=e.target.dataset.id;if(!id)return;picked=rows.find(r=>r.id===id);const to=picked.track==='arabic'?'languages':'arabic';
 $('tw').textContent=`${picked.name}: من ${className(picked.grade,picked.track)} إلى ${className(picked.grade,to)}. آخر يوم للتحويل: ${day(cur.trackDeadline)}. تصحيح الخطأ قبل: ${day(cur.examStart)}.`;
 $('tk').value=cur.trackDeadline&&cur.trackDeadline.toDate()>=new Date()?'track_change':'correction';$('tm').value=$('tn').value='';kindUI();$('td').showModal()};
$('tf').onsubmit=async e=>{e.preventDefault();const k=$('tk').value,r=picked,to=r.track==='arabic'?'languages':'arabic',note=$('tn').value.trim(),err=t=>{$('te').textContent=t},now=new Date();
 if(k==='track_change'){if(!cur.trackDeadline||now>cur.trackDeadline.toDate())return err('انتهى موعد التحويل أو لم يُحدَّد. يكون التحويل للسنة القادمة.');if(!$('tm').value)return err('يرجى كتابة تاريخ تعديل ملف الوزارة.')}
 else{if(!cur.examStart||now>=cur.examStart.toDate())return err('التصحيح مسموح قبل بداية الامتحانات فقط.');if(note.length<5)return err('يرجى كتابة سبب التصحيح.')}
 const b=$('tf').querySelector('.btn'),log=newLog();b.disabled=true;
 try{await runTransaction(db,async t=>{const s=await t.get(eref(r.id));if(!s.exists()||s.data().track!==r.track)throw Error('STALE');
   const ck=`${r.grade}-${to}`,serial=Math.max(0,...rows.filter(x=>x.classKey===ck).map(x=>x.rosterSerial))+1;
   t.update(eref(r.id),{track:to,classKey:ck,classLabel:className(r.grade,to),rosterSerial:serial,ministryOn:k==='track_change'?$('tm').value:s.data().ministryOn||'',log:log.id,...stamp()});
   t.set(log,logDoc(k,r.id,`${k==='track_change'?'تحويل':'تصحيح تسجيل'} ${r.name} من ${TRACK[r.track]} إلى ${TRACK[to]}`,note,r.pupilId))});
  $('td').close();await openYear();say(`شعبة ${r.name} أصبحت ${TRACK[to]}. يبقى رقم الجلوس كما هو.`,true)}
 catch(x){console.error(x);err(x.code==='permission-denied'?'رُفض التغيير: انتهى الموعد أو لا يملك هذا الحساب الصلاحية.':x.message==='STALE'?'عدّل مستخدم آخر بيانات هذا الطالب. يرجى تحديث الصفحة.':'تعذّر حفظ التغيير. تحقّق من الاتصال بالإنترنت.')}
 finally{b.disabled=false}};
