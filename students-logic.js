// حسابات ملف الطالب من غير اتصال بقاعدة البيانات
export const EMPTY={sex:'',birth:'',address:'',joinedOn:'',religionExempt:false,papers:{civilCopy:false,photos:false,passCert:false},guardianId:''};
export const NOG={name:'',relation:'',phone:'',phone2:'',phone2Who:'',pickup:''};
export const SEX={'':'','male':'ذكر','female':'أنثى'};
export const digits=v=>String(v??'').replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776);
export const flat=v=>digits(v).toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[\u064b-\u065f\u0640]/g,'').trim();
// رقم كويتي: 8 أرقام، ومفتاح 965 بيتشال لو اتكتب. رقم من بلد تانية لازم يبدأ بـ + أو 00
export const phone=v=>{const s=digits(v).replace(/[\s()\-.\u200e\u200f]/g,'').replace(/^00/,'+');return /^\+?965\d{8}$/.test(s)?s.slice(-8):s};
export const phoneOk=v=>v===''||/^[24569]\d{7}$/.test(v)||/^\+(?!965)[1-9]\d{7,14}$/.test(v);
export const PHONEERR='يجب أن يكون رقمًا كويتيًا من 8 أرقام. إذا كان من دولة أخرى فيبدأ بـ + ثم رمز الدولة';
// أسماء ممكن تكون لنفس الطالب: نفس الصف، والفرق حرف واحد على الأكتر
export function near(a,b){
 a=flat(a).replace(/ /g,'');b=flat(b).replace(/ /g,'');if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;
 let i=0;while(i<a.length&&a[i]===b[i])i++;let x=a.length-1,y=b.length-1;while(x>=i&&y>=i&&a[x]===b[y]){x--;y--}return x-i<1&&y-i<1;
}
export function twins(rows){const out=new Set();rows.forEach((r,i)=>{for(const o of rows.slice(i+1))if(r.e&&o.e&&r.e.grade===o.e.grade&&near(r.name,o.name)){out.add(r.id);out.add(o.id)}});return out}
export const missing=(f,g)=>[!g?.phone&&'الهاتف',!f?.birth&&'تاريخ الميلاد',!f?.sex&&'النوع',!(f&&Object.values(f.papers).every(Boolean))&&'الأوراق'].filter(Boolean);
export const hit=(r,q)=>flat(q).split(/\s+/).filter(Boolean).every(w=>flat(r.name).replace(/ /g,'').includes(w)||(r.seat||'').includes(w)||(r.g?.phone||'').includes(w));
const yes=v=>v?'نعم':'لا',L={name:'الاسم',sex:'النوع',birth:'تاريخ الميلاد',address:'العنوان',joinedOn:'تاريخ الالتحاق',religionExempt:'معفى من الدين',civilCopy:'صورة البطاقة المدنية',photos:'صور شخصية',passCert:'بيان النجاح'},GL={name:'اسم ولي الأمر',relation:'صلة القرابة',phone:'هاتف ولي الأمر',phone2:'هاتف الطوارئ',phone2Who:'صاحب هاتف الطوارئ',pickup:'المصرح لهم بالاستلام'};
// اللي اتغيّر بس، قبل وبعد، عشان سجل التعديلات
export function changes(a,b){
 const out=[],add=(f,x,y)=>{if(x!==y)out.push({f,from:x||'فارغ',to:y||'فارغ'})};
 add(L.name,a.name,b.name);for(const k of['birth','address','joinedOn'])add(L[k],a.file[k],b.file[k]);add(L.sex,SEX[a.file.sex],SEX[b.file.sex]);add(L.religionExempt,yes(a.file.religionExempt),yes(b.file.religionExempt));
 for(const k of['civilCopy','photos','passCert'])add(L[k],yes(a.file.papers[k]),yes(b.file.papers[k]));
 for(const k in GL)add(GL[k],a.g[k],b.g[k]);return out;
}
