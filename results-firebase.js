// اتصال Firebase المشترك. قيم الإعداد دي عامة بطبيعتها، والحماية في قواعد Firestore.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js';
import {getFirestore,connectFirestoreEmulator} from 'https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore-lite.js';
export const app=initializeApp({
 apiKey:'AIzaSyDDW3klwhFb-UpmMWOH7dgR3nLDG065nCs',
 authDomain:'aseel-diabetic.firebaseapp.com',
 projectId:'aseel-diabetic',
 appId:'1:750837075561:web:b8b76783ddc16ee974dcf8'
});
export const db=getFirestore(app);
// على الجهاز المحلي بنستخدم المحاكي دايمًا، عشان التجربة ما تلمسش البيانات الحقيقية
export const LOCAL=['localhost','127.0.0.1'].includes(location.hostname);
if(LOCAL)connectFirestoreEmulator(db,'127.0.0.1',8080);
