// قواعد كشف المعلم من غير اتصال بقاعدة البيانات
import {MAX,NAMES,GRADES} from './results-shared.js';
const TR={arabic:'عربي',languages:'لغات'};
export const classTitle=(ck,sec='')=>{const[g,t]=ck.split('-');return`${GRADES['p'+g]} ${TR[t]}${sec?' '+sec:''}`};
export const subjects=ck=>{const[g,t]=ck.split('-');return Object.entries(MAX[`p${g}-${TR[t]}`]).map(([k,max])=>({k,max,name:NAMES[k][t==='languages'?1:0]}))};
export const sheetId=(exam,ck,sec,sub)=>`${exam}_${ck}_${sec||'all'}_${sub}`;
export const STATE={open:'قيد الرصد',submitted:'تم التسليم',approved:'معتمد',returned:'مُعاد للمعلم'};
export const norm=v=>{const s=String(v??'').replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace('٫','.').replace(',','.').trim();return/^غ|^غا/.test(s)?'غ':/^مع/.test(s)?'معفى':/^\d+(\.\d+)?$/.test(s)?String(Number(s)):s};
export const valid=(v,x)=>v==='غ'||(v==='معفى'?x.subject==='religion':/^\d+(\.\d{1,2})?$/.test(v)&&Number(v)<=x.max);
export const done=x=>Object.keys(x.roster).filter(s=>x.marks[s]!==undefined).length;
export const wrong=x=>Object.keys(x.roster).filter(s=>x.marks[s]!==undefined&&!valid(x.marks[s],x));
export const list=x=>Object.entries(x.roster).map(([seat,name])=>({seat,name})).sort((a,b)=>a.seat<b.seat?-1:1);
// الكشف بيتبع قايمة الفصل: اسم اتصحح، أو طالب اتضاف أو ساب
export function resync(x,roster){
 const same=JSON.stringify(Object.entries(x.roster).sort())===JSON.stringify(Object.entries(roster).sort());if(same)return null;
 const added=Object.keys(roster).filter(s=>!(s in x.roster)&&x.marks[s]===undefined);
 return{roster,...(added.length&&['submitted','approved'].includes(x.state)?{state:'returned',note:`أُضيف ${added.length===1?'طالب جديد':added.length+' طلاب جدد'}، يرجى استكمال الدرجات وإعادة التسليم.`}:{})};
}
// درجات المادة بتدخل كشف النتائج من غير ما تلمس باقي المواد
export function mergeRows(rows,x){
 const out={...rows};for(const seat of Object.keys(x.roster)){const r=out[seat]||{sex:'',marks:{},held:false,pub:null};out[seat]={...r,marks:{...r.marks,[x.subject]:x.marks[seat]}}}return out;
}
