import {getAuth,connectAuthEmulator,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,show} from './identity.js';
import {EXAM,EXAM_ID,$,esc} from './results-shared.js';
import {classTitle,subjects,STATE,norm,valid,done,wrong,list} from './sheets-logic.js';
import {hit} from './students-logic.js';
const auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
let me=null,all=[],cur=null,timer=0,edits=0,dirty=false,chain=Promise.resolve();
const say=(t,ok)=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className=ok?'ok':'';if(t)scrollTo(0,0)};
const why=(e,t)=>e.message==='STALE'?'الكشف اتغير من مكان تاني. حدّث الصفحة وراجع آخر الدرجات.':e.code==='permission-denied'?`${t} الكشف اتقفل أو الحساب اتوقف. حدّث الصفحة.`:`${t} راجع الإنترنت وجرّب تاني.`;
const subName=x=>subjects(x.classKey).find(s=>s.k===x.subject).name,free=x=>['open','returned'].includes(x.state);
onAuthStateChanged(auth,async u=>{
 for(const i of['home','sheet','end'])$(i).hidden=true;$('gate').hidden=false;$('go').hidden=true;$('out').hidden=!u;
 if(!u){$('why').textContent='محتاج تدخل بحسابك الأول.';$('go').hidden=false;return}
 try{const s=await getDoc(doc(db,'imtsAdmins',keyOf(u))),d=s.exists()?s.data():{};if(d.mustChange){location.replace('profile.html');return}if(!known(u,d)||!d.active){$('why').textContent='الحساب ده مش مفعل. كلم إدارة المعهد.';return}
  me=keyOf(u);$('who').textContent=`${d.name}، ${EXAM}`;await load();home();$('gate').hidden=true}
 catch(e){console.error(e);$('why').textContent='الكشوف ما اتحمّلتش. راجع الإنترنت وحدّث الصفحة.'}
});
const load=async()=>{all=(await getDocs(query(collection(db,'imtsTeacherSheets'),where('teacher','==',me)))).docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.examId===EXAM_ID).sort((a,b)=>a.id<b.id?-1:1)};
function home(){
 cur=null;$('sheet').hidden=$('end').hidden=true;$('home').hidden=false;const left=all.filter(free).length;
 $('hs').textContent=!all.length?'لسه مفيش مواد متحددة لك. كلم إدارة المعهد.':left?`${left} كشف محتاج تسليم.`:'سلّمت كل كشوفك. شكرًا.';
 $('hl').innerHTML=all.map((x,i)=>`<button type="button" class="sh" data-i="${i}"><span><b>${subName(x)}</b>${classTitle(x.classKey,x.section)}، ${done(x)} من ${Object.keys(x.roster).length}</span><span class="c ${{open:'off',returned:'wait',submitted:'changed',approved:''}[x.state]}">${STATE[x.state]}</span></button>`).join('');scrollTo(0,0);
}
$('hl').onclick=e=>{const b=e.target.closest('[data-i]');if(b){say('');open(all[b.dataset.i])}};
function open(x){
 cur=x;$('home').hidden=true;$('sheet').hidden=$('end').hidden=false;$('q').value='';$('t').textContent=`${subName(x)}، ${classTitle(x.classKey,x.section)}`;$('ts').textContent=`الدرجة من ${x.max}. ${free(x)?'كل درجة بتتحفظ لوحدها. الغايب دوس «غايب».':`الكشف ${STATE[x.state]}، ومقفول للتعديل.`}`;
 $('note').hidden=!(x.state==='returned'&&x.note);$('note').textContent=`ملاحظة الإدارة: ${x.note}`;$('saved').textContent='';
 const rel=x.subject==='religion',off=free(x)?'':' disabled';
 $('rows').innerHTML=list(x).map(r=>{const v=x.marks[r.seat]??'',b=(w,t)=>`<button type="button" data-w="${w}" aria-pressed="${v===w}"${off} aria-label="${t} ${esc(r.name)}">${t}</button>`;return`<div class="st${rel?' rel':''}" data-s="${r.seat}"><span>${esc(r.name)}<small>${r.seat}</small></span><input inputmode="decimal" autocomplete="off" maxlength="6" enterkeyhint="next" aria-label="درجة ${esc(r.name)}" value="${/^\d/.test(v)?v:''}"${off}>${b('غ','غايب')}${rel?b('معفى','معفى'):''}</div>`}).join('');
 status();scrollTo(0,0);
}
function status(){
 const n=Object.keys(cur.roster).length,d=done(cur),w=wrong(cur).length+document.querySelectorAll('#rows .bad').length;$('prog').textContent=`${d} من ${n}`;$('submit').hidden=!free(cur);$('submit').disabled=d<n||w>0||!n;
}
$('rows').addEventListener('input',e=>{if(e.target.tagName==='INPUT')e.target.classList.remove('bad')});
$('rows').addEventListener('change',e=>{if(e.target.tagName!=='INPUT')return;const row=e.target.closest('.st'),v=norm(e.target.value);
 if(v===''){set(row,'')}else if(!valid(v,cur)){e.target.classList.add('bad');$('saved').textContent=`«${v}» مش صحيحة، النهاية ${cur.max}`;status()}else set(row,v)});
$('rows').addEventListener('click',e=>{const w=e.target.dataset.w;if(!w||!free(cur))return;const row=e.target.closest('.st');set(row,cur.marks[row.dataset.s]===w?'':w)});
$('rows').addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();const L=[...document.querySelectorAll('#rows .st:not([hidden]) input')],i=L.indexOf(e.target);(L[i+1]||e.target).focus();if(!L[i+1])e.target.blur()});
$('q').oninput=()=>{for(const el of $('rows').children)el.hidden=!hit({name:cur.roster[el.dataset.s],seat:el.dataset.s},$('q').value)};
function set(row,v){const s=row.dataset.s;if(v==='')delete cur.marks[s];else cur.marks[s]=v;const i=row.querySelector('input');i.classList.remove('bad');i.value=/^\d/.test(v)?v:'';row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.w===v));status();later()}
function later(){edits++;dirty=true;$('saved').textContent='جاري الحفظ…';clearTimeout(timer);const x=cur;timer=setTimeout(()=>save(x).catch(e=>{console.error(e);$('saved').textContent='لسه مش محفوظ';say(why(e,'الدرجات ما اتحفظتش.'))}),700)}
function save(x,submit){
 clearTimeout(timer);
 const job=chain.then(async()=>{const at=edits,marks=Object.fromEntries(Object.entries(x.marks).filter(([s])=>s in x.roster)),ref=doc(db,'imtsTeacherSheets',x.id),state=submit?'submitted':x.state;
  await runTransaction(db,async t=>{const s=await t.get(ref);if(!s.exists()||s.data().rev!==x.rev)throw Error('STALE');t.update(ref,{marks,state,rev:x.rev+1,updatedBy:me,updatedAt:serverTimestamp()})});
  x.rev++;x.state=state;if(at===edits){dirty=false;$('saved').textContent='كل الدرجات محفوظة'}});
 chain=job.catch(()=>{});return job;
}
addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()});
$('back').onclick=async()=>{if(dirty){try{await save(cur)}catch(e){say(why(e,'آخر درجة ما اتحفظتش، فما خرجناش من الكشف.'));return}}say('');home()};
$('submit').onclick=()=>{const v=Object.values(cur.marks),n=w=>v.filter(x=>x===w).length;$('ax').textContent=`${$('t').textContent}: ${Object.keys(cur.roster).length} طالب${n('غ')?`، منهم ${n('غ')} غايب`:''}${n('معفى')?` و${n('معفى')} معفى`:''}. بعد التسليم الكشف بيتقفل، ولو محتاج تعديل الإدارة ترجّعه لك.`;$('ask').returnValue='';$('ask').showModal()};
$('ask').onclose=async()=>{if($('ask').returnValue!=='yes')return;const x=cur;$('submit').disabled=true;try{await save(x,true);home();say(`اتسلّم كشف ${subName(x)}، ${classTitle(x.classKey,x.section)}.`,true)}catch(e){console.error(e);say(why(e,'التسليم ما تمّش.'));status()}};
$('out').onclick=async()=>{if(dirty)try{await save(cur)}catch(e){say(why(e,'آخر درجة ما اتحفظتش، فما خرجناش.'));return}await signOut(auth);location.href='results-admin.html'};
