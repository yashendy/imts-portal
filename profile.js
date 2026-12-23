import {getAuth,connectAuthEmulator,onAuthStateChanged,signOut,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,isUser,show} from './identity.js';
const $=id=>document.getElementById(id),auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
const ROLE={owner:'مدير رئيسي',results:'مسؤول نتائج',registrar:'موظف تسجيل',teacher:'معلم'},HOME={owner:'results-admin.html',results:'results-admin.html',registrar:'students.html',teacher:'teacher.html'};
let me=null,key='';const say=t=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className='ok';if(t)scrollTo(0,0)};
onAuthStateChanged(auth,async u=>{
 $('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;$('out').hidden=!u;if(!u){$('why').textContent='يرجى تسجيل الدخول أولًا.';$('go').hidden=false;return}
 try{key=keyOf(u);const s=await getDoc(doc(db,'imtsAdmins',key)),d=s.exists()?s.data():null;if(!d?.active||!known(u,d)){$('why').textContent='هذا الحساب غير مفعّل. يرجى التواصل مع المدير الرئيسي.';return}
  me=d;draw();$('gate').hidden=true;$('work').hidden=false}
 catch(e){console.error(e);$('why').textContent='تعذّر تحميل الصفحة. تحقّق من الاتصال بالإنترنت، أو سجّل الدخول من جديد.'}
});
function draw(){$('nm').textContent=me.name;$('ro').innerHTML='';$('ro').append(`${ROLE[me.role]}، ${isUser(key)?'اسم المستخدم':'البريد الإلكتروني'}: `,Object.assign(document.createElement('bdi'),{textContent:show(key)}));$('un').value=show(key);$('home').href=HOME[me.role];$('home').hidden=$('cs').hidden=!!me.mustChange;$('must').hidden=!me.mustChange;$('p0l').firstChild.data=me.mustChange?'كلمة المرور المؤقتة':'كلمة المرور الحالية';$('ce').value=me.contact||''}
$('pf').onsubmit=async e=>{e.preventDefault();const err=t=>{$('pe').textContent=t},a=$('p0').value,b=$('p1').value;err('');
 if(b.length<8)return err('يجب ألّا تقل كلمة المرور الجديدة عن 8 أحرف.');if(b!==$('p2').value)return err('كلمتا المرور غير متطابقتين.');if(a===b)return err('يرجى اختيار كلمة مرور مختلفة عن الحالية.');
 const x=$('pf').querySelector('.btn');x.disabled=true;
 try{const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,a));await updatePassword(u,b);const first=me.mustChange;
  if(first){await updateDoc(doc(db,'imtsAdmins',key),{mustChange:false,updatedBy:key,updatedAt:serverTimestamp()});me.mustChange=false}
  $('pf').reset();if(first){location.replace(HOME[me.role]);return}draw();say('تم تغيير كلمة المرور.')}
 catch(z){console.error(z.code||z);err({'auth/invalid-credential':'كلمة المرور الحالية غير صحيحة.','auth/wrong-password':'كلمة المرور الحالية غير صحيحة.','auth/too-many-requests':'محاولات كثيرة. يرجى الانتظار قليلًا ثم إعادة المحاولة.','auth/network-request-failed':'لا يوجد اتصال بالإنترنت.','auth/weak-password':'كلمة المرور ضعيفة. يرجى اختيار كلمة أطول.'}[z.code]||'تعذّر تغيير كلمة المرور. يرجى إعادة المحاولة.')}
 finally{x.disabled=false}};
$('cf').onsubmit=async e=>{e.preventDefault();const c=$('ce').value.trim().toLowerCase();$('cer').textContent='';if(c&&!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(c)){$('cer').textContent='يرجى التحقق من البريد الإلكتروني.';return}
 try{await updateDoc(doc(db,'imtsAdmins',key),{contact:c,updatedBy:key,updatedAt:serverTimestamp()});me.contact=c;say(c?'تم حفظ البريد الإلكتروني.':'تم حذف البريد الإلكتروني.')}catch(z){console.error(z);$('cer').textContent='تعذّر حفظ البريد الإلكتروني. تحقّق من الاتصال بالإنترنت وأعد المحاولة.'}};
$('out').onclick=async()=>{await signOut(auth);location.href='results-admin.html'};
