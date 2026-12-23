import {getAuth,connectAuthEmulator,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,getDocs,collection,query,where,orderBy,limit} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,show} from './identity.js';
import {ROSTER_YEAR,EXAM,EXAM_ID,MAX,$,esc} from './results-shared.js';
import {TRACK,className} from './years-logic.js';
import {missing,twins} from './students-logic.js';
const auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
const all=(c,...q)=>getDocs(q.length?query(collection(db,c),...q):collection(db,c)).then(s=>s.docs.map(d=>({_id:d.id,...d.data()})));
onAuthStateChanged(auth,async u=>{
 $('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;
 if(!u){$('why').textContent='محتاج تدخل بحسابك الأول.';$('go').hidden=false;return}
 try{const s=await getDoc(doc(db,'imtsAdmins',keyOf(u))),d=s.exists()?s.data():{};if(d.mustChange){location.replace('profile.html');return}if(!known(u,d)||!d.active||!['owner','registrar'].includes(d.role)){$('why').textContent='الصفحة دي للمدير الرئيسي وموظف التسجيل بس.';return}
  const own=d.role==='owner';document.querySelectorAll('[data-own]').forEach(x=>x.hidden=!own);$('why').textContent='جاري حساب الأرقام…';await draw(own);$('gate').hidden=true;$('work').hidden=false}
 catch(e){console.error(e);$('why').textContent='الأرقام ما اتحمّلتش. راجع الإنترنت وحدّث الصفحة.'}
});
const KEYS=[4,5,6].flatMap(g=>['arabic','languages'].map(t=>[`${g}-${t}`,className(g,t)]));
async function draw(own){
 const ys=await all('imtsYears'),year=ys.filter(y=>y.rolledAt).map(y=>y.label).sort().pop()||ROSTER_YEAR,Y=ys.find(y=>y.label===year);
 const [pu,en,fi,gu,nw]=await Promise.all([all('imtsPrivatePupils'),all('imtsPupilEnrollments',where('year','==',year)),all('imtsPupilFiles'),all('imtsGuardians'),all('imtsLog',where('area','==','pupil'),where('kind','==','new_pupil'),where('year','==',year))]);
 const E=new Map(en.map(e=>[e.pupilId,e])),F=new Map(fi.map(f=>[f._id,f])),G=new Map(gu.map(g=>[g._id,g])),names=new Map(pu.map(p=>[p._id,p.name]));
 const on=pu.filter(p=>p.active!==false).map(p=>{const f=F.get(p._id);return{id:p._id,name:p.name,e:E.get(p._id),f,m:missing(f,f?.guardianId?G.get(f.guardianId):null)}}),cnt=f=>on.filter(f).length;
 $('sub').textContent=`السنة الدراسية ${year}`;
 const need=cnt(r=>r.m.length),noSeat=cnt(r=>r.e&&!r.e.seat);
 $('k').innerHTML=[['on',on.length,'طالب مفعل','students.html'],['new',nw.length,'اتسجلوا من المنصة السنة دي','students.html'],['seat',noSeat,'من غير رقم جلوس','students.html?file=seat'],['need',need,'ملف ناقص بيانات','students.html',need]].map(([k,n,t,h,hot])=>`<a href="${h}" data-k="${k}"${hot?' class="hot"':''}><b>${n}</b>${t}</a>`).join('');
 const C=KEYS.map(([k,t])=>[k,t,cnt(r=>r.e?.classKey===k)]),none=cnt(r=>!r.e),mx=Math.max(1,...C.map(c=>c[2]));
 $('cls').innerHTML=C.map(([k,t,n])=>`<a class="cl" href="students.html?cls=${k}" data-c="${k}" data-n="${n}"><span>${t}</span><span><i style="width:${n/mx*100}%"></i></span><b>${n}</b></a>`).join('');
 const T=[['التليفون','من غير تليفون ولي أمر'],['تاريخ الميلاد','ناقصهم تاريخ الميلاد'],['النوع','النوع مش متسجل'],['الأوراق','الأوراق مش كاملة']].map(([k,t])=>[cnt(r=>r.m.includes(k)),t,`students.html?file=${encodeURIComponent(k)}`]);
 T.push([twins(on).size,'أسماء متشابهة، راجع إنها مش متسجلة مرتين','students.html?file=twin'],[none,`مفعلين ومش مقيدين في ${year}`,'students.html']);
 const day=t=>t.toDate().toLocaleDateString('ar-EG-u-nu-latn',{day:'numeric',month:'long'}),left=t=>Math.ceil((t.toMillis()-Date.now())/864e5);
 const dates=own&&!Y?`<a class="td" href="years.html"><span>سنة ${year} لسه مش متسجلة بمواعيدها</span></a>`:[['examStart','يوم على بداية الامتحانات'],['trackDeadline','يوم على آخر ميعاد لتحويل الشعبة']].filter(([k])=>Y?.[k]&&left(Y[k])>0).map(([k,t])=>`<div class="td"><b style="color:#083751">${left(Y[k])}</b><span>${t} (${day(Y[k])})</span></div>`).join('');
 $('todo').innerHTML=(dates+T.filter(x=>x[0]).map(([n,t,h])=>`<a class="td" href="${h}"><b>${n}</b><span>${t}</span></a>`).join(''))||'<p>كل الملفات كاملة.</p>';
 if(!own)return;
 // النتائج: المنشور بيتعد من النتائج الظاهرة لأولياء الأمور فعلًا، مش من المسودات
 const [pb,sh,lg]=await Promise.all([all('imtsPublicResults',where('examId','==',EXAM_ID)),all('imtsMarkSheets',where('examId','==',EXAM_ID)),all('imtsLog',orderBy('at','desc'),limit(200))]);
 if(year===ROSTER_YEAR){const P=new Set(pb.map(x=>x.seat)),S=new Map(sh.flatMap(x=>Object.entries(x.rows))),n={pub:0,ready:0,gap:0,held:0,none:0};
  for(const r of on){const s=r.e?.seat,w=S.get(s);if(s&&P.has(s)){n.pub++;continue}if(w?.held){n.held++;continue}const subs=r.e?Object.keys(MAX[`p${r.e.grade}-${TRACK[r.e.track]}`]):[],v=subs.map(k=>w?.marks?.[k]??'');n[v.every(x=>x==='')?'none':v.some(x=>x==='')?'gap':'ready']++}
  const L={pub:['منشورة','#0c4a6e'],ready:['جاهزة للنشر','#5fa9c9'],gap:['ناقص درجات','#f0a51e'],held:['محجوبة','#7a5c94'],none:['لسه مفيش','#c5d0d7']};
  $('res').innerHTML=`<h2>نتائج ${EXAM}</h2><p>${n.pub} نتيجة منشورة من ${on.length}</p><div class="stk" aria-hidden="true">${Object.keys(L).filter(k=>n[k]).map(k=>`<div style="flex:${n[k]};background:${L[k][1]}"></div>`).join('')}</div><div class="key">${Object.keys(L).map(k=>`<div data-r="${k}" data-n="${n[k]}"><i style="background:${L[k][1]}"></i><span><b>${n[k]}</b><br>${L[k][0]}</span></div>`).join('')}</div><p style="margin-top:12px"><a href="results-admin.html">افتح صفحة النتائج</a></p>`}
 else $('res').innerHTML=`<h2>نتائج ${year}</h2><p>لسه مفيش امتحانات متجهزة للسنة دي.</p>`;
 // العمليات الجماعية زي الاستيراد بتظهر سطر واحد
 const Q=[];for(const x of lg){const p=Q.at(-1);if(p&&p.kind===x.kind&&p.title===x.title&&p.by===x.by&&x.area==='pupil'&&p.last-x.at.toMillis()<12e4){p.ids.add(x.pupilId);p.last=x.at.toMillis()}else Q.push({...x,ids:new Set([x.pupilId]),last:x.at.toMillis()})}
 $('log').innerHTML=Q.slice(0,7).map(x=>{const who=x.area!=='pupil'?'':x.ids.size>1?`، ${x.ids.size} طالب`:['track_change','correction'].includes(x.kind)?'':`، <a href="students.html#p-${esc(x.pupilId)}">${esc(names.get(x.pupilId)||'')}</a>`;return`<li><span>${esc(x.title)}${who}</span><span style="color:var(--mid)"><bdi>${esc(show(x.by))}</bdi>، ${x.at.toDate().toLocaleString('ar-EG-u-nu-latn',{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'})}</span></li>`}).join('')||'<li>لسه مفيش تعديلات.</li>';
}
