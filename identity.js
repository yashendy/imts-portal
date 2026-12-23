// الدخول باسم مستخدم: Firebase محتاج شكل إيميل، فبنكوّن عنوان داخلي بنطاق invalid المحجوز، ومستحيل يبقى إيميل حقيقي
// الرقم بعد + بيزيد كل ما المدير يطلع كلمة سر جديدة. الحساب القديم بيتقفل، واسم صاحبه وشغله زي ما هم
export const HOST='@staff.imts.invalid';
export const userOk=n=>/^[a-z][a-z0-9._-]{2,29}$/.test(n);
export const isUser=mail=>String(mail).endsWith(HOST);
export const keyFor=name=>name+HOST;
export const loginMail=(name,v)=>`${name}+${v}${HOST}`;
export const keyOf=u=>isUser(u.email)?u.email.replace(/\+\d+@/,'@'):u.email;
export const show=key=>isUser(key)?key.slice(0,-HOST.length):key;
export const known=(u,d)=>isUser(u.email)?d?.uid===u.uid:u.emailVerified;
// كلمة سر مؤقتة سهلة القراءة. لازم تتغير في أول دخول
export function tempPass(){const r=n=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n},c='bdfgkmnprstz',v='aeiu',w=()=>c[r(12)]+v[r(4)];return w()+w()+'-'+String(1000+r(9000))+'-'+w()+w()}
