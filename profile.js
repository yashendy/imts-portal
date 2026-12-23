import {getAuth,connectAuthEmulator,onAuthStateChanged,signOut,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js';
import {doc,getDoc,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
import {app,db,LOCAL} from './results-firebase.js';
import {keyOf,known,isUser,show} from './identity.js';
const $=id=>document.getElementById(id),auth=getAuth(app);if(LOCAL){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});$('local').hidden=false}
const ROLE={owner:'مدير رئيسي',results:'مسؤول نتائج',registrar:'موظف تسجيل',teacher:'معلم'},HOME={owner:'results-admin.html',results:'results-admin.html',registrar:'students.html',teacher:'teacher.html'};
let me=null,key='';const say=t=>{$('msg').hidden=!t;$('msg').textContent=t||'';$('msg').className='ok';if(t)scrollTo(0,0)};
onAuthStateChanged(auth,async u=>{
 $('work').hidden=true;$('gate').hidden=false;$('go').hidden=true;$('out').hidden=!u;if(!u){$('why').textContent='محتاج تدخل بحسابك الأول.';$('go').hidden=false;return}
 try{key=keyOf(u);const s=await getDoc(doc(db,'imtsAdmins',key)),d=s.exists()?s.data():null;if(!d?.active||!known(u,d)){$('why').textContent='الحساب ده مش مفعل. كلّم المدير الرئيسي.';return}
  me=d;draw();$('gate').hidden=true;$('work').hidden=false}
 catch(e){console.error(e);$('why').textContent='الصفحة ما اتحمّلتش. راجع الإنترنت، أو ادخل بحسابك من جديد.'}
});
function draw(){$('nm').textContent=me.name;$('ro').innerHTML='';$('ro').append(`${ROLE[me.role]}، ${isUser(key)?'اسم المستخدم':'الإيميل'}: `,Object.assign(document.createElement('bdi'),{textContent:show(key)}));$('un').value=show(key);$('home').href=HOME[me.role];$('home').hidden=$('cs').hidden=!!me.mustChange;$('must').hidden=!me.mustChange;$('p0l').firstChild.data=me.mustChange?'كلمة السر المؤقتة':'كلمة السر الحالية';$('ce').value=me.contact||''}
$('pf').onsubmit=async e=>{e.preventDefault();const err=t=>{$('pe').textContent=t},a=$('p0').value,b=$('p1').value;err('');
 if(b.length<8)return err('كلمة السر الجديدة لازم تكون 8 حروف أو أكتر.');if(b!==$('p2').value)return err('الكلمتين مش زي بعض.');if(a===b)return err('اختار كلمة سر مختلفة عن القديمة.');
 const x=$('pf').querySelector('.btn');x.disabled=true;
 try{const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,a));await updatePassword(u,b);const first=me.mustChange;
  if(first){await updateDoc(doc(db,'imtsAdmins',key),{mustChange:false,updatedBy:key,updatedAt:serverTimestamp()});me.mustChange=false}
  $('pf').reset();if(first){location.replace(HOME[me.role]);return}draw();say('كلمة السر اتغيرت.')}
 catch(z){console.error(z.code||z);err({'auth/invalid-credential':'كلمة السر الحالية مش صحيحة.','auth/wrong-password':'كلمة السر الحالية مش صحيحة.','auth/too-many-requests':'محاولات كتير. استنى شوية وجرّب تاني.','auth/network-request-failed':'مفيش اتصال بالإنترنت.','auth/weak-password':'كلمة السر ضعيفة. اختار واحدة أطول.'}[z.code]||'كلمة السر ما اتغيرتش. جرّب تاني.')}
 finally{x.disabled=false}};
$('cf').onsubmit=async e=>{e.preventDefault();const c=$('ce').value.trim().toLowerCase();$('cer').textContent='';if(c&&!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(c)){$('cer').textContent='راجع الإيميل.';return}
 try{await updateDoc(doc(db,'imtsAdmins',key),{contact:c,updatedBy:key,updatedAt:serverTimestamp()});me.contact=c;say(c?'الإيميل اتحفظ.':'الإيميل اتشال.')}catch(z){console.error(z);$('cer').textContent='الإيميل ما اتحفظش. راجع الإنترنت وجرّب تاني.'}};
$('out').onclick=async()=>{await signOut(auth);location.href='results-admin.html'};
