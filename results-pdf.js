// يحوّل الشهادة الظاهرة في الصفحة إلى ملف PDF من صفحة A4 عرضية واحدة
const LIB='https://cdn.jsdelivr.net/npm/html2canvas-pro@2.6.9/dist/html2canvas-pro.min.js',SRI='sha384-35NJVMBprtcAuKmtLzOeJbAfJmp1qJQOnJycyahqzeOjBkxuJq8yQOP001mQfY4W';
const lib=()=>window.html2canvas?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.integrity=SRI;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{s.remove();no(Error('LIB'))};document.head.append(s)});
const MM=72/25.4;
export async function certPdf(cert,title){
 const text=cert.textContent;
 // لازم الخطوط والصور تكون وصلت قبل التصوير، وإلا الشهادة تطلع بخط تاني
 await Promise.all([lib(),...['400 20px "Aref Ruqaa"','400 20px Cairo','700 20px Cairo','700 20px "Reem Kufi"'].map(f=>document.fonts.load(f,text).catch(()=>{})),...[...cert.querySelectorAll('img')].map(i=>i.decode())]);
 const cv=await window.html2canvas(cert,{scale:2.5,backgroundColor:'#ffffff',logging:false,windowWidth:1200,windowHeight:900,scrollX:0,scrollY:0,
  onclone:(d,el)=>{el.style.transform='none';const f=el.parentElement;f.style.cssText='overflow:visible;border:0;width:287mm;height:198mm';for(let p=f.parentElement;p&&p!==d.body;p=p.parentElement){p.style.maxWidth='none';p.style.padding='0'}}});
 const jpg=new Uint8Array(await(await new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(Error('CANVAS')),'image/jpeg',.93))).arrayBuffer());
 const w=297*MM,h=210*MM,iw=287*MM,ih=iw*cv.height/cv.width,n=x=>x.toFixed(2);
 const draw=`q ${n(iw)} 0 0 ${n(ih)} ${n((w-iw)/2)} ${n((h-ih)/2)} cm /I Do Q`;
 const hex='FEFF'+[...Array(title.length).keys()].map(i=>title.charCodeAt(i).toString(16).padStart(4,'0')).join('');
 const enc=new TextEncoder(),out=[],at=[];let len=0;const put=x=>{const b=typeof x==='string'?enc.encode(x):x;out.push(b);len+=b.length};
 const obj=(i,...x)=>{at[i]=len;put(`${i} 0 obj\n`);x.forEach(put);put('\nendobj\n')};
 put('%PDF-1.4\n');put(new Uint8Array([37,226,227,207,211,10]));
 obj(1,'<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</DisplayDocTitle true>>>>');
 obj(2,'<</Type/Pages/Kids[3 0 R]/Count 1>>');
 obj(3,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(w)} ${n(h)}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
 obj(4,`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`,jpg,'\nendstream');
 obj(5,`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
 obj(6,`<</Title<${hex}>>>`);
 const x=len;put(`xref\n0 7\n0000000000 65535 f \n${[1,2,3,4,5,6].map(i=>String(at[i]).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size 7/Root 1 0 R/Info 6 0 R>>\nstartxref\n${x}\n%%EOF`);
 return new File(out,title+'.pdf',{type:'application/pdf'});
}
