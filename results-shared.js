// عند بداية ترم جديد غيّري السطور الثلاثة دي فقط
export const EXAM='الفصل الدراسي الأول', YEAR='2026\u200f - \u200f2027'  /* علامات الاتجاه بتخلّي 2026 على اليمين */;
export const EXAM_ID='2026-2027_t1';          // جزء من رقم سجل النتيجة، بحروف إنجليزية
export const ROSTER_YEAR='2026/2027';         // السنة كما هي مكتوبة في كشوف الأسماء
export const SITE='https://yashendy.github.io/imts-portal/results.html';           // الرابط داخل رمز QR
export const GRADES={p4:'الرابع',p5:'الخامس',p6:'السادس'};
export const NAMES={arabic:['اللغة العربية','اللغة العربية'],math:['الرياضيات','Math'],english:['اللغة الإنجليزية','English'],science:['العلوم','Science'],social:['الدراسات الاجتماعية','الدراسات الاجتماعية'],religion:['التربية الدينية','التربية الدينية'],technology:['تكنولوجيا المعلومات','ICT'],highlevel:['المستوى الرفيع','High Level']};
// الدرجات الكبرى: من كشف درجات الفصل الدراسي الأول 2026-2027. الصغرى نص الكبرى.
export const MAX=Object.fromEntries(['p4','p5','p6'].flatMap(g=>{
 const base={arabic:50,math:30,social:30,science:30,english:20,religion:20,technology:20};
 return[[g+'-عربي',base],[g+'-لغات',{...base,highlevel:20}]];
}));
export const $=id=>document.getElementById(id);
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const digits=s=>s.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/\D/g,'');
const label=p=>p>=85?'ممتاز':p>=75?'جيد جدًا':p>=65?'جيد':p>=50?'مقبول':'يحتاج متابعة';
export function compute(r){
 const lang=r.s==='لغات';
 const rows=Object.entries(MAX[r.g+'-'+r.s]).filter(([k])=>!(k==='religion'&&r.exempt)).map(([k,max])=>{
  const v=r.m[k],abs=v==='غ',miss=v===undefined||v===null||v==='',n=abs||miss?0:Number(v);
  return{name:NAMES[k][lang?1:0],max,min:max/2,abs,miss,n,show:abs?'غ':miss?'—':n,low:!miss&&(abs||n<max/2),full:!abs&&!miss&&n===max};});
 const got=rows.reduce((a,x)=>a+x.n,0),max=rows.reduce((a,x)=>a+x.max,0),pct=Math.round(got/max*1000)/10;
 const low=rows.filter(x=>x.low),absent=rows.every(x=>x.abs);   // غايب في كل المواد: لم يؤد الامتحان
 return{rows,got,max,min:max/2,pct,label:label(pct),absent,verdict:absent?'لم يؤد الامتحان':low.length?'يحتاج متابعة':label(pct),low,missing:rows.filter(x=>x.miss)};
}
// يرسم كشف الشاشة والشهادة داخل العنصرين المطلوبين
export function render(r,slip,cert){
 const c=compute(r),st=r.f?'الطالبة':'الطالب',done=!c.missing.length;
 const say=!done?'النتيجة غير مكتملة':c.absent?`${r.f?'لم تؤد':'لم يؤد'} ${st} الامتحان`:c.low.length?`${st} ${r.f?'تحتاج':'يحتاج'} متابعة في: ${c.low.map(x=>x.name).join('، ')}`:`${r.f?'اجتازت':'اجتاز'} ${st} الاختبارات بنجاح بتقدير عام: ${c.label}`;
 slip.innerHTML=`<div class="who"><h2>${esc(r.name)}</h2><p>الصف ${GRADES[r.g]} الابتدائي، ${r.s==='لغات'?'لغات':'عربي'}، رقم الجلوس ${r.seat}</p></div>
 <div class="sum"><div class="n">${c.got} <small>/ ${c.max}</small></div><div class="g"><b>${!done?'غير مكتملة':c.verdict}</b><span>${c.absent?'':c.pct+'%'}</span></div></div>
 <table class="marks"><tbody>${c.rows.map(x=>`<tr class="${x.low?'low':x.full?'full':''}"><th scope="row">${x.name}${x.abs?'<small>غائب</small>':x.low?`<small>أقل من ${x.min}</small>`:''}</th><td class="bar"><div class="track"><i style="width:${x.n/x.max*100}%"></i></div></td><td class="v"><b>${x.show}</b> <span>/ ${x.max}</span></td></tr>`).join('')}</tbody></table>
 <p class="note">${say}</p>`;
 const q=qrcode(0,'M');q.addData(SITE+'?pdf='+r.seat);q.make();
 const row=(cls,h,f,t)=>`<tr class="${cls}"><th class="h">${h}</th>${c.rows.map(f).join('')}<td class="tot">${t}</td></tr>`;
 cert.innerHTML=`<div class="kids r"></div><div class="kids l"></div>
 <div class="top"><div class="w">I.M.T.S.</div><div class="t"><b>معهد الدراسات الإدارية والفنية</b><span>شهادة درجات ${EXAM} <bdi dir="rtl">${YEAR}</bdi></span></div><img src="logo.png" alt=""></div>
 <div class="info${r.name.length>28?' long':''}"><div>اسم ${st}: <i>${esc(r.name)}</i></div><div>الصف: <i>${GRADES[r.g]}</i></div><div>الشعبة: <i>${r.s}</i></div><div>رقم الجلوس: <i>${r.seat}</i></div></div>
 <table><thead><tr><th class="h">المادة</th>${c.rows.map(x=>`<th>${x.name}</th>`).join('')}<th class="tot">المجموع</th></tr></thead><tbody>
 ${row('','الدرجة الكبرى',x=>`<td>${x.max}</td>`,c.max)}${row('','الدرجة الصغرى',x=>`<td>${x.min}</td>`,c.min)}${row('got','درجة '+st,x=>`<td class="${x.low?'lo':''}">${x.show}</td>`,c.got)}</tbody></table>
 <div class="say">${say}${done&&!c.absent?` (<bdi dir="ltr">${c.pct}%</bdi>)`:''}</div>
 <div class="foot"><div class="qr">${q.createSvgTag({cellSize:4,margin:0,scalable:true})}<div><b>الشهادة PDF</b><br>صوّر الرمز للطباعة أو التأكد</div></div><div class="slot">مكان ختم المعهد</div><div class="sign"><b>مديرة المعهد</b><img src="signature.png" alt="توقيع مديرة المعهد"></div></div>`;
 return done;
}
export function fitCert(c,f){if(!f.clientWidth)return;const k=f.clientWidth/c.offsetWidth;c.style.transform=`scale(${k})`;f.style.height=c.offsetHeight*k+'px';}
