// رموز الربط وحسابات أولياء الأمور، من غير اتصال بقاعدة البيانات
import {phone,phoneOk} from './students-logic.js';
export const PHOST='@parents.imts.invalid',CODEMAX=2;
const ABC='ACDEFGHJKMNPQRTUVWXY34679';   // من غير الحروف اللي بتتلخبط زي O و0 وI و1
export const newCode=()=>{let s='';const a=new Uint32Array(1);while(s.length<8){crypto.getRandomValues(a);s+=ABC[a[0]%ABC.length]}return s};
export const cleanCode=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
export const niceCode=c=>c.length>4?c.slice(0,4)+'-'+c.slice(4):c;
// مفتاح الحساب: الرقم بمفتاح البلد من غير +. الرقم الكويتي ممكن يتكتب 8 أرقام بس
export const phoneKey=v=>{const p=phone(v);return p&&phoneOk(p)?(p[0]==='+'?p.slice(1):'965'+p):''};
export const showPhone=k=>/^965\d{8}$/.test(k)?k.slice(3,7)+' '+k.slice(7):'+'+k;
export const parentMail=(k,v)=>`p${k}+${v}${PHOST}`;
export const parentKey=u=>String(u.email).replace(/^p/,'').replace(/\+.*/,'');
export const shortName=n=>n.trim().split(/\s+/).slice(0,2).join(' ');
