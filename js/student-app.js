// ============================================================================
// بوابة الطالب والشهادة الذكية - الصفوف الرابع والخامس والسادس الابتدائي
// معهد الدراسات الإدارية والفنية (I.M.T.S)
// ============================================================================

import {
    getPortalConfig,
    listExams,
    getStudentBySeat,
    getAllScoresForStudent,
    computeCertificateCode,
    getConnectionMode
} from "./db-service.js";

import {
    getGradeMeta,
    getSubjectsForStudent,
    getGeneralAppreciation,
    computeStrengthCompass
} from "./curriculum.js";

let portalConfig = null;
let publishedExams = [];
let activeStudent = null;
let activeStudentAllScores = {};
let currentMaxTotal = 140;
let currentPct = 0;

const examSelect = document.getElementById("exam-select");
const inlineExamSelect = document.getElementById("switch-exam-inline");
const seatInput = document.getElementById("student-id-input");
const codeInput = document.getElementById("student-code-input");
const secretCodeField = document.getElementById("secret-code-field");
const errorBox = document.getElementById("search-error");

function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = "block";
}

function clearError() {
    errorBox.textContent = "";
    errorBox.style.display = "none";
}

async function initPortal() {
    const [cfg, allExams, mode] = await Promise.all([
        getPortalConfig(),
        listExams(),
        getConnectionMode()
    ]);

    portalConfig = cfg;
    publishedExams = allExams.filter((e) => e.status === "published");

    if (mode === "supabase") {
        document.getElementById("demo-samples-box").style.display = "none";
    }

    document.getElementById("header-institute-name").textContent = portalConfig.settings.instituteName;
    document.getElementById("cert-inst-name").textContent = portalConfig.settings.instituteName;
    document.getElementById("cert-inst-short").textContent = portalConfig.settings.instituteShort || "I.M.T.S";
    document.getElementById("cert-director-title").textContent = portalConfig.settings.directorTitle || "مديرة المعهد";

    if (portalConfig.settings.requireStudentCode === false) {
        secretCodeField.style.display = "none";
    }

    const populateSelect = (sel) => {
        sel.innerHTML = "";
        if (!publishedExams.length) {
            const opt = document.createElement("option");
            opt.value = "";
            opt.textContent = "لا توجد نتائج معتمدة منشورة حالياً";
            sel.appendChild(opt);
            return;
        }
        [...publishedExams].reverse().forEach((ex) => {
            const opt = document.createElement("option");
            opt.value = ex.id;
            opt.textContent = `${ex.name} (${ex.academicYear})`;
            sel.appendChild(opt);
        });
    };

    populateSelect(examSelect);
    populateSelect(inlineExamSelect);
}

// نماذج المعاينة السريعة
document.querySelectorAll(".demo-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
        seatInput.value = chip.dataset.seat;
        codeInput.value = chip.dataset.code;
        document.getElementById("student-search-form").requestSubmit();
    });
});

document.getElementById("student-search-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();

    const examId = examSelect.value;
    const seat = seatInput.value.trim();
    const code = codeInput.value.trim();

    if (!examId) return showError("لا توجد نتائج منشورة حالياً للاستعلام عنها.");
    if (!seat) return showError("يرجى إدخال رقم الجلوس.");

    const student = await getStudentBySeat(seat);
    if (!student) {
        return showError("لم يتم العثور على طالب مسجل برقم الجلوس هذا.");
    }

    if (portalConfig.settings.requireStudentCode !== false) {
        if (!code || code !== String(student.secretCode)) {
            return showError("كود الطالب السري غير صحيح. يرجى التأكد من الكود المسلم من إدارة المعهد.");
        }
    }

    if (student.isActive === false) {
        const reason = student.holdReason ? ` (${student.holdReason})` : "";
        return showError(`النتيجة محجوبة مؤقتاً من قِبل إدارة المعهد${reason}. يرجى مراجعة الإدارة.`);
    }

    activeStudent = student;
    activeStudentAllScores = await getAllScoresForStudent(student.seatNumber);
    inlineExamSelect.value = examId;

    renderCertificateAndInsights(examId);
});

inlineExamSelect.addEventListener("change", () => {
    if (activeStudent && inlineExamSelect.value) {
        examSelect.value = inlineExamSelect.value;
        renderCertificateAndInsights(inlineExamSelect.value);
    }
});

function renderCertificateAndInsights(examId) {
    const exam = publishedExams.find((x) => x.id === examId) || publishedExams[0];
    const gradeMeta = getGradeMeta(activeStudent.gradeId);
    const subjects = getSubjectsForStudent(
        portalConfig.curriculum,
        activeStudent.gradeId,
        activeStudent.system,
        activeStudent.religionType
    );
    const examScores = activeStudentAllScores[exam.id] || {};

    document.getElementById("search-section").style.display = "none";
    document.getElementById("result-workspace").style.display = "block";

    document.getElementById("cert-exam-title").textContent = `شهادة درجات ${exam.name} — العام الدراسي ${exam.academicYear}`;
    document.getElementById("cert-stage-label").textContent = `المرحلة الابتدائية — المنهج المصري (${activeStudent.system === "لغات" ? "قسم اللغات" : "القسم العربي"})`;

    const isFemale = activeStudent.gender === "أنثى";
    document.getElementById("cert-name-label").textContent = isFemale ? "اسم الطالبة:" : "اسم الطالب:";
    document.getElementById("cert-student-name").textContent = activeStudent.name;
    document.getElementById("cert-seat-number").textContent = activeStudent.seatNumber;
    document.getElementById("cert-grade-name").textContent = gradeMeta.name;
    document.getElementById("cert-system-track").textContent = activeStudent.system === "لغات" ? "قسم اللغات (Languages)" : "القسم العربي";

    const container = document.getElementById("cert-tables-container");
    const coreSubjects = subjects.filter((s) => s.inTotal);
    const extraSubjects = subjects.filter((s) => !s.inTotal);

    let totalObtained = 0;
    let totalMax = 0;
    let failedCount = 0;
    const fullMarkSubjects = [];
    const subjectResultsForCompass = [];

    let coreRows = "";
    coreSubjects.forEach((sub) => {
        const rawVal = examScores[sub.code];
        const isAbsent = rawVal === "غ";
        const hasScore = rawVal !== undefined && rawVal !== null && rawVal !== "";
        const numScore = (!hasScore || isAbsent) ? 0 : Number(rawVal);

        totalMax += Number(sub.max);
        if (hasScore && !isAbsent) totalObtained += numScore;

        const isFail = hasScore && (isAbsent || numScore < Number(sub.min));
        if (isFail) failedCount++;
        if (hasScore && !isAbsent && numScore >= Number(sub.max)) fullMarkSubjects.push(sub.displayName);

        subjectResultsForCompass.push({
            code: sub.code,
            name: sub.displayName,
            score: hasScore ? rawVal : null,
            max: sub.max,
            category: sub.category
        });

        const pctSub = hasScore && !isAbsent ? Math.round((numScore / Number(sub.max)) * 100) : 0;
        const app = !hasScore ? "لم يُرصد" : (isAbsent ? "غائب" : getGeneralAppreciation(pctSub).label);
        const cellClass = isFail ? "score-fail" : (numScore >= Number(sub.max) ? "score-full" : "");

        coreRows += `
            <tr>
                <td class="subject-name-cell">${sub.displayName}</td>
                <td>${sub.max}</td>
                <td>${sub.min}</td>
                <td class="${cellClass}">${!hasScore ? "—" : (isAbsent ? "غ" : numScore)}</td>
                <td>${app}</td>
            </tr>
        `;
    });

    const overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const overallApp = getGeneralAppreciation(overallPct);

    let html = `
        <div class="cert-section-heading">أولاً: المواد الأساسية المضافة للمجموع الكلي</div>
        <div class="table-scroll-wrap">
            <table class="official-grades-table">
                <thead>
                    <tr>
                        <th style="text-align:right; padding-right:14px;">المادة الدراسية</th>
                        <th>الدرجة الكبرى</th>
                        <th>درجة النجاح</th>
                        <th>درجة ${isFemale ? "الطالبة" : "الطالب"}</th>
                        <th>التقدير</th>
                    </tr>
                </thead>
                <tbody>
                    ${coreRows}
                    <tr class="total-summary-row">
                        <td class="subject-name-cell">المجموع الكلي والنسبة المئوية</td>
                        <td>${totalMax}</td>
                        <td>${totalMax / 2}</td>
                        <td>${totalObtained} (${overallPct}%)</td>
                        <td>${overallApp.label}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    if (extraSubjects.length > 0) {
        let extraRows = "";
        extraSubjects.forEach((sub) => {
            const rawVal = examScores[sub.code];
            const isAbsent = rawVal === "غ";
            const hasScore = rawVal !== undefined && rawVal !== null && rawVal !== "";
            const numScore = (!hasScore || isAbsent) ? 0 : Number(rawVal);
            const passed = hasScore && !isAbsent && numScore >= Number(sub.min);

            extraRows += `
                <tr>
                    <td class="subject-name-cell">${sub.displayName}</td>
                    <td>${sub.max}</td>
                    <td>${sub.min}</td>
                    <td>${!hasScore ? "—" : (isAbsent ? "غ" : numScore)}</td>
                    <td>${!hasScore ? "لم يُرصد" : (isAbsent ? "غائب" : (passed ? "اجتاز بنجاح" : "يحتاج متابعة"))}</td>
                </tr>
            `;
        });

        html += `
            <div class="cert-section-heading">ثانياً: أنشطة ومهارات غير مضافة للمجموع</div>
            <div class="table-scroll-wrap">
                <table class="official-grades-table">
                    <thead>
                        <tr>
                            <th style="text-align:right; padding-right:14px;">المادة / النشاط</th>
                            <th>الدرجة الكبرى</th>
                            <th>درجة النجاح</th>
                            <th>الدرجة</th>
                            <th>الحالة</th>
                        </tr>
                    </thead>
                    <tbody>${extraRows}</tbody>
                </table>
            </div>
        `;
    }

    container.innerHTML = html;

    // صياغة البيان الرسمي الختامي حسب النوع
    currentMaxTotal = totalMax || 140;
    currentPct = overallPct;

    const noun = isFemale ? "الطالبة" : "الطالب";
    const verbPass = isFemale ? "اجتازت" : "اجتاز";
    const verbGot = isFemale ? "وحصلت" : "وحصل";
    const statementEl = document.getElementById("cert-final-statement");

    if (failedCount === 0 && overallPct >= 50) {
        statementEl.textContent = `${noun}/ ${activeStudent.name} ${verbPass} ${exam.name} بنجاح ${verbGot} على تقدير عام: (${overallApp.label}) بنسبة ${overallPct}%`;
    } else {
        statementEl.textContent = `${noun}/ ${activeStudent.name} — النسبة الحالية ${overallPct}% (يوصى بمتابعة المواد الداعمة مع معلمي المعهد)`;
    }

    renderSmartHonors(exam.id, overallPct, fullMarkSubjects, coreSubjects);
    renderVerificationQR(activeStudent.seatNumber, exam.id, totalObtained);
    renderProgressHistory(coreSubjects);
    renderStrengthCompass(subjectResultsForCompass);
    updateTargetSimulator();
}

function renderSmartHonors(currentExamId, currentExamPct, fullMarkSubjects, coreSubjects) {
    const strip = document.getElementById("cert-honors-strip");
    strip.innerHTML = "";
    const badges = [];

    const idx = publishedExams.findIndex((e) => e.id === currentExamId);
    if (idx > 0) {
        const prevExam = publishedExams[idx - 1];
        const prevScores = activeStudentAllScores[prevExam.id];
        if (prevScores && coreSubjects.length) {
            let pObt = 0;
            let pMax = 0;
            coreSubjects.forEach((s) => {
                if (prevScores[s.code] !== undefined) {
                    pObt += prevScores[s.code] === "غ" ? 0 : Number(prevScores[s.code]);
                    pMax += Number(s.max);
                }
            });
            if (pMax > 0) {
                const prevPct = Math.round((pObt / pMax) * 1000) / 10;
                const diff = Math.round((currentExamPct - prevPct) * 10) / 10;
                if (diff >= 3) {
                    badges.push(`وسام التطور المستمر (+${diff}% عن ${prevExam.name})`);
                }
            }
        }
    }

    if (currentExamPct >= 90) {
        badges.push("وسام لوحة الشرف والتفوق العام");
    }

    fullMarkSubjects.slice(0, 3).forEach((subName) => {
        badges.push(`نجم الدرجة النهائية في ${subName}`);
    });

    badges.forEach((b) => {
        const span = document.createElement("span");
        span.className = "honor-seal-chip";
        span.textContent = `★ ${b}`;
        strip.appendChild(span);
    });
}

function renderVerificationQR(seatNumber, examId, totalObtained) {
    const qrBox = document.getElementById("cert-qr-box");
    qrBox.innerHTML = "";
    const code = computeCertificateCode(seatNumber, examId, totalObtained);
    document.getElementById("cert-verify-code").textContent = code;

    const baseUrl = window.location.href.split("?")[0].replace(/index\.html$/, "");
    const verifyUrl = `${baseUrl}${baseUrl.endsWith("/") ? "" : "/"}verify.html?seat=${encodeURIComponent(seatNumber)}&exam=${encodeURIComponent(examId)}&code=${encodeURIComponent(code)}`;

    if (typeof QRCode !== "undefined") {
        new QRCode(qrBox, {
            text: verifyUrl,
            width: 74,
            height: 74,
            colorDark: "#0c4a6e",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.M
        });
    }
}

function renderProgressHistory(coreSubjects) {
    const container = document.getElementById("exam-history-bars");
    container.innerHTML = "";

    let hasAny = false;
    publishedExams.forEach((ex) => {
        const sc = activeStudentAllScores[ex.id];
        if (!sc) return;
        let obt = 0;
        let max = 0;
        coreSubjects.forEach((s) => {
            if (sc[s.code] !== undefined) {
                obt += sc[s.code] === "غ" ? 0 : Number(sc[s.code]);
                max += Number(s.max);
            }
        });
        if (max > 0) {
            hasAny = true;
            const pct = Math.round((obt / max) * 1000) / 10;
            const colorClass = pct >= 85 ? "emerald" : (pct < 65 ? "amber" : "");
            container.innerHTML += `
                <div>
                    <div class="progress-row-label">
                        <span>${ex.name}</span>
                        <span>${pct}% (${obt}/${max})</span>
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill ${colorClass}" style="width: ${Math.min(100, pct)}%;"></div>
                    </div>
                </div>
            `;
        }
    });

    if (!hasAny) {
        container.innerHTML = `<p style="font-size:0.86rem; color:var(--ink-muted);">سيظهر منحنى التطور فور رصد أكثر من اختبار للطالب.</p>`;
    }
}

function renderStrengthCompass(subjectResults) {
    const card = document.getElementById("strength-compass-card");
    const compass = computeStrengthCompass(subjectResults);
    if (!compass) {
        card.style.display = "none";
        return;
    }

    card.style.display = "block";
    document.getElementById("compass-profile-title").textContent = compass.profileTitle;
    document.getElementById("compass-advice-text").textContent = compass.advice;
    document.getElementById("compass-best-sub").textContent = compass.bestSubject;
    document.getElementById("compass-focus-sub").textContent = compass.focusSubject;

    document.getElementById("compass-metrics-bars").innerHTML = compass.metrics
        .map(
            (m) => `
        <div>
            <div class="progress-row-label">
                <span>${m.label}</span>
                <span>${m.value}%</span>
            </div>
            <div class="progress-track">
                <div class="progress-fill ${m.tone}" style="width: ${Math.min(100, m.value)}%;"></div>
            </div>
        </div>
    `
        )
        .join("");
}

const targetSlider = document.getElementById("target-pct-slider");
targetSlider.addEventListener("input", updateTargetSimulator);

function updateTargetSimulator() {
    const target = Number(targetSlider.value);
    document.getElementById("target-pct-display").textContent = `${target}%`;
    const out = document.getElementById("simulator-output");

    const requiredNextPct = Math.round((target * 2 - currentPct) * 10) / 10;
    const requiredMarks = Math.round((Math.min(100, Math.max(0, requiredNextPct)) / 100) * currentMaxTotal);

    if (requiredNextPct <= currentPct && currentPct >= target) {
        out.innerHTML = `أحسنت! نسبته الحالية <strong>${currentPct}%</strong> تتجاوز الهدف المحدد بالفعل. للحفاظ على هذا التفوق يكفي تحقيق <strong>${requiredMarks}</strong> من <strong>${currentMaxTotal}</strong> في الاختبار القادم.`;
    } else if (requiredNextPct > 100) {
        const maxPossibleAvg = Math.round(((currentPct + 100) / 2) * 10) / 10;
        out.innerHTML = `أعلى متوسط تراكمي يمكن الوصول إليه في الاختبار القادم مباشرة هو <strong>${maxPossibleAvg}%</strong> عند الحصول على الدرجة النهائية (<strong>${currentMaxTotal}/${currentMaxTotal}</strong>).`;
    } else {
        out.innerHTML = `للوصول إلى متوسط <strong>${target}%</strong>، يحتاج في الاختبار القادم إلى تحقيق نسبة <strong>${requiredNextPct}%</strong> على الأقل (أي حوالي <strong>${requiredMarks} درجة</strong> من أصل <strong>${currentMaxTotal}</strong>).`;
    }
}

document.getElementById("print-cert-btn").addEventListener("click", () => {
    window.print();
});

document.getElementById("download-pdf-btn").addEventListener("click", async () => {
    const btn = document.getElementById("download-pdf-btn");
    const el = document.getElementById("official-certificate-paper");
    if (typeof html2pdf === "undefined") {
        window.print();
        return;
    }

    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "جاري تجهيز ملف PDF...";

    try {
        const opt = {
            margin: [6, 6, 6, 6],
            filename: `IMTS_Certificate_${activeStudent?.seatNumber || "student"}.pdf`,
            image: { type: "jpeg", quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
        };
        await html2pdf().set(opt).from(el).save();
    } finally {
        btn.disabled = false;
        btn.textContent = prevText;
    }
});

document.getElementById("close-cert-btn").addEventListener("click", () => {
    document.getElementById("result-workspace").style.display = "none";
    document.getElementById("search-section").style.display = "block";
});

initPortal();
