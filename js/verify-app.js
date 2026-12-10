import {
    getPortalConfig,
    listExams,
    getStudentBySeat,
    getAllScoresForStudent,
    computeCertificateCode
} from "./db-service.js";
import { getGradeMeta, getSubjectsForStudent, getGeneralAppreciation } from "./curriculum.js";

const examSelect = document.getElementById("v-exam");
const seatInput = document.getElementById("v-seat");
const codeInput = document.getElementById("v-code");
const resultArea = document.getElementById("verify-result-area");

let config = null;
let exams = [];

async function initVerify() {
    config = await getPortalConfig();
    const allExams = await listExams();
    exams = allExams.filter((e) => e.status === "published");

    examSelect.innerHTML = [...exams]
        .reverse()
        .map((e) => `<option value="${e.id}">${e.name} (${e.academicYear})</option>`)
        .join("");

    const params = new URLSearchParams(window.location.search);
    const seat = params.get("seat");
    const exam = params.get("exam");
    const code = params.get("code");

    if (seat && exam && code) {
        seatInput.value = seat;
        if ([...examSelect.options].some((o) => o.value === exam)) {
            examSelect.value = exam;
        }
        codeInput.value = code;
        await verifyNow(seat, exam, code);
    }
}

document.getElementById("manual-verify-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await verifyNow(seatInput.value.trim(), examSelect.value, codeInput.value.trim());
});

async function verifyNow(seat, examId, providedCode) {
    resultArea.style.display = "block";
    resultArea.innerHTML = `<p>جاري مطابقة السجلات الرسمية...</p>`;

    const student = await getStudentBySeat(seat);
    const exam = exams.find((e) => e.id === examId);

    if (!student || !exam || student.isActive === false) {
        resultArea.innerHTML = `
            <div class="verify-badge-invalid">✕ شهادة غير مطابقة أو غير معتمدة</div>
            <p style="font-size:0.9rem; color:var(--ink-mid);">لم يتم العثور على سجل معتمد يطابق هذه البيانات في قاعدة بيانات المعهد.</p>
        `;
        return;
    }

    const allScores = await getAllScoresForStudent(seat);
    const examScores = allScores[examId] || {};
    const gradeMeta = getGradeMeta(student.gradeId);
    const subjects = getSubjectsForStudent(config.curriculum, student.gradeId, student.system, student.religionType);
    const core = subjects.filter((s) => s.inTotal);

    let totalObtained = 0;
    let totalMax = 0;
    core.forEach((s) => {
        const v = examScores[s.code];
        totalMax += Number(s.max);
        if (v !== undefined && v !== "غ") totalObtained += Number(v);
    });

    const expectedCode = computeCertificateCode(student.seatNumber, examId, totalObtained);

    if (expectedCode.toUpperCase() !== providedCode.toUpperCase()) {
        resultArea.innerHTML = `
            <div class="verify-badge-invalid">✕ كود التوثيق غير صحيح</div>
            <p style="font-size:0.9rem; color:var(--ink-mid);">تحذير: كود التوثيق المدخل لا يطابق البصمة الرقمية المسجلة لدرجات الطالب في المعهد.</p>
        `;
        return;
    }

    const pct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const summaryLabel = `${totalObtained} من ${totalMax} (${pct}% — ${getGeneralAppreciation(pct).label})`;

    resultArea.innerHTML = `
        <div class="verify-badge-valid">✓ شهادة رسمية صحيحة ومعتمدة</div>
        <table class="verify-details-table">
            <tr><th>الجهة المُصدِرة</th><td>${config.settings.instituteName}</td></tr>
            <tr><th>اسم الطالب</th><td><strong>${student.name}</strong></td></tr>
            <tr><th>رقم الجلوس</th><td>${student.seatNumber}</td></tr>
            <tr><th>الصف والقسم</th><td>${gradeMeta.name} — قسم ${student.system}</td></tr>
            <tr><th>الفترة الامتحانية</th><td>${exam.name} (${exam.academicYear})</td></tr>
            <tr><th>النتيجة المعتمدة</th><td><strong>${summaryLabel}</strong></td></tr>
            <tr><th>كود التوثيق الرقمي</th><td><span class="qr-code-serial">${expectedCode}</span></td></tr>
        </table>
    `;
}

initVerify();
