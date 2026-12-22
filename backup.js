// نسخة احتياطية: قراءة بس. التواريخ بتتكتب بشكل خاص عشان ترجع زي ما كانت بالظبط
import {collection,getDocs} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
const pack=v=>v===null||typeof v!=='object'?v:typeof v.toMillis==='function'?{__time:[v.seconds,v.nanoseconds]}:Array.isArray(v)?v.map(pack):Object.fromEntries(Object.entries(v).map(([k,x])=>[k,pack(x)]));
export async function makeBackup(db,names,by){
 const now=new Date(),two=n=>String(n).padStart(2,'0'),snaps=await Promise.all(names.map(n=>getDocs(collection(db,n)))),counts={},data={};
 snaps.forEach((s,i)=>{counts[names[i]]=s.size;data[names[i]]=Object.fromEntries(s.docs.map(d=>[d.id,pack(d.data())]))});
 const text=JSON.stringify({format:'imts-backup-1',project:db.app.options.projectId,createdAt:now.toISOString(),createdBy:by,counts,data});
 // نقرا اللي كتبناه ونتأكد إن العدد كامل قبل ما نقول إن النسخة تمت
 const back=JSON.parse(text);for(const n of names)if(Object.keys(back.data[n]).length!==counts[n])throw Error('COUNT');
 return{text,counts,name:`imts-backup-${now.getFullYear()}-${two(now.getMonth()+1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}.json`};
}
