// ============================================================================
// بوابة الطالب والشهادة العرضية بالخط اليدوي - الصفوف الرابع والخامس والسادس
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

function formatStylizedInstituteTitle(name) {
    if (!name || name.includes("معهد الدراسات الإدارية والفنية")) {
        return "معـهـد الدراســات<br>الإداريـة والفنيــة";
    }
    return name;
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
    document.getElementById("cert-inst-name").innerHTML = formatStylizedInstituteTitle(portalConfig.settings.instituteName);
    const shortRaw = portalConfig.settings.instituteShort || "I.M.T.S.";
    document.getElementById("cert-inst-short").textContent = shortRaw.endsWith(".") ? shortRaw : `${shortRaw}.`;
    document.getElementById("cert-director-title").textContent = `الإدارة / ${portalConfig.settings.directorTitle || "مديرة المعهد"}`;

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

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

// مولد تباين بشري ثابت ومحدد (يجعل كل كلمة وكل رقم بزاوية وضغطة قلم طبيعية غير متكررة آلياً)
function seededJitter(seedStr, step) {
    let h = 2166136261 ^ step;
    for (let i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 1000) / 1000; // 0.0 .. 0.999
}

function renderHandwrittenArabic(text, seedKey) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean);
    return words
        .map((w, idx) => {
            const r1 = seededJitter(seedKey, idx * 3 + 1);
            const r2 = seededJitter(seedKey, idx * 3 + 2);
            const r3 = seededJitter(seedKey, idx * 3 + 3);
            const dy = ((r1 - 0.55) * 3.4).toFixed(2);     // -1.8px .. +1.5px
            const rot = ((r2 - 0.55) * 3.8).toFixed(2);    // -2.1deg .. +1.7deg
            const op = (0.9 + r3 * 0.09).toFixed(2);       // ضغطة الحبر
            return `<span class="hand-word" style="transform: translateY(${dy}px) rotate(${rot}deg); opacity:${op};">${escapeHtml(w)}</span>`;
        })
        .join(" ");
}

function renderHandwrittenScore(val, cellIdx, seedKey, penClass = "", isTotal = false) {
    const str = String(val ?? "");
    const c1 = seededJitter(seedKey, cellIdx * 11 + 1);
    const c2 = seededJitter(seedKey, cellIdx * 11 + 2);
    const c3 = seededJitter(seedKey, cellIdx * 11 + 3);

    const cellDx = ((c1 - 0.5) * 6).toFixed(1);       // إزاحة أفقية طبيعية داخل الخانة
    const cellDy = ((c2 - 0.5) * 3).toFixed(1);       // إزاحة رأسية طبيعية
    const cellRot = ((c3 - 0.52) * 6.4).toFixed(2);   // ميل طبيعي مختلف لكل خانة

    if (str === "غ" || str === "—") {
        return `<span class="hand-score-pen ${penClass}" style="transform: translate(${cellDx}px, ${cellDy}px) rotate(${cellRot}deg);">${escapeHtml(str)}</span>`;
    }

    const digitsHtml = [...str]
        .map((ch, dIdx) => {
            const d1 = seededJitter(seedKey, cellIdx * 31 + dIdx * 7 + 1);
            const d2 = seededJitter(seedKey, cellIdx * 31 + dIdx * 7 + 2);
            const d3 = seededJitter(seedKey, cellIdx * 31 + dIdx * 7 + 3);
            const dy = ((d1 - 0.5) * 3.2).toFixed(2);
            const rot = ((d2 - 0.5) * 7.5).toFixed(2);
            const sc = (0.94 + d3 * 0.13).toFixed(2);
            const mx = ((d1 - 0.45) * 1.4).toFixed(2);
            return `<span class="hand-digit" style="transform: translateY(${dy}px) rotate(${rot}deg) scale(${sc}); margin: 0 ${mx}px;">${escapeHtml(ch)}</span>`;
        })
        .join("");

    const underlineSvg = isTotal
        ? `<svg class="total-pen-underline" viewBox="0 0 80 10" preserveAspectRatio="none" aria-hidden="true">
               <path d="M3 4 Q 40 1.5, 77 3.5" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" opacity="0.82"/>
               <path d="M7 8.2 Q 42 6.2, 73 7.8" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.72"/>
           </svg>`
        : "";

    const totalCls = isTotal ? "total-pen" : "";
    return `<span class="hand-score-pen ${penClass} ${totalCls}" style="transform: translate(${cellDx}px, ${cellDy}px) rotate(${cellRot}deg);">${digitsHtml}${underlineSvg}</span>`;
}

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
    const seedBase = `${activeStudent.seatNumber}_${exam.id}`;

    document.getElementById("search-section").style.display = "none";
    document.getElementById("result-workspace").style.display = "block";

    // عناوين الشهادة المطابقة للصورة
    document.getElementById("cert-exam-title").textContent = `شهادة درجات ${exam.name} ${exam.academicYear}`;

    const isFemale = activeStudent.gender === "أنثى";
    document.getElementById("cert-name-label").textContent = isFemale ? "اسم الطالبة /" : "اسم الطالب /";
    document.getElementById("cert-student-name").innerHTML = renderHandwrittenArabic(activeStudent.name, `${seedBase}_name`);
    document.getElementById("cert-grade-name").innerHTML = renderHandwrittenArabic(gradeMeta.shortName, `${seedBase}_grade`);
    document.getElementById("cert-system-track").innerHTML = renderHandwrittenArabic(activeStudent.system, `${seedBase}_sys`);

    // بناء الجدول الأفقي المطابق لشهادة المعهد (من اليمين لليسار: المادة/الدرجات -> المواد -> المجموع في إطار مزدوج)
    const container = document.getElementById("cert-tables-container");
    const coreSubjects = subjects.filter((s) => s.inTotal);

    let totalObtained = 0;
    let totalMax = 0;
    let totalMin = 0;
    let failedCount = 0;
    const subjectResultsForCompass = [];

    let subHeadersHtml = "";
    let maxCellsHtml = "";
    let minCellsHtml = "";
    let studentHandCellsHtml = "";

    coreSubjects.forEach((sub, idx) => {
        const rawVal = examScores[sub.code];
        const isAbsent = rawVal === "غ";
        const hasScore = rawVal !== undefined && rawVal !== null && rawVal !== "";
        const numScore = (!hasScore || isAbsent) ? 0 : Number(rawVal);

        totalMax += Number(sub.max);
        totalMin += Number(sub.min);
        if (hasScore && !isAbsent) totalObtained += numScore;

        const isFail = hasScore && (isAbsent || numScore < Number(sub.min));
        if (isFail) failedCount++;
        const isFull = hasScore && !isAbsent && numScore >= Number(sub.max);

        subjectResultsForCompass.push({
            code: sub.code,
            name: sub.displayName,
            score: hasScore ? rawVal : null,
            max: sub.max,
            category: sub.category
        });

        const penClass = isFail ? "fail-mark" : (isFull ? "full-mark" : "");
        const displayScore = !hasScore ? "—" : (isAbsent ? "غ" : numScore);

        subHeadersHtml += `<th class="sub-col-head">${sub.displayName}</th>`;
        maxCellsHtml += `<td>${sub.max}</td>`;
        minCellsHtml += `<td>${sub.min}</td>`;
        studentHandCellsHtml += `<td>${renderHandwrittenScore(displayScore, idx + 1, seedBase, penClass, false)}</td>`;
    });

    // إضافة عمود "المجموع" في أقصى اليسار بالإطار المزدوج المميز وشرطة القلم اليدوية
    subHeadersHtml += `<th class="total-double-head">المجموع</th>`;
    maxCellsHtml += `<td class="total-col-printed">${totalMax}</td>`;
    minCellsHtml += `<td class="total-col-printed">${totalMin}</td>`;
    studentHandCellsHtml += `<td>${renderHandwrittenScore(totalObtained, 99, seedBase, "", true)}</td>`;

    const spanCols = coreSubjects.length + 1;

    container.innerHTML = `
        <table class="imts-horiz-table">
            <thead>
                <tr>
                    <th rowspan="2" class="side-label-col">المادة / الدرجات</th>
                    <th colspan="${spanCols}" class="subjects-top-banner">المواد</th>
                </tr>
                <tr>
                    ${subHeadersHtml}
                </tr>
            </thead>
            <tbody>
                <tr class="printed-max-row">
                    <td class="side-label-col">الدرجة الكبرى</td>
                    ${maxCellsHtml}
                </tr>
                <tr class="printed-min-row">
                    <td class="side-label-col">الدرجة الصغرى</td>
                    ${minCellsHtml}
                </tr>
                <tr class="student-hand-row">
                    <td class="side-label-col">درجة ${isFemale ? "الطالبة" : "الطالب"}</td>
                    ${studentHandCellsHtml}
                </tr>
            </tbody>
        </table>
    `;

    // التقدير العام بخط اليد العربي (رقعة)
    const overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    const overallApp = getGeneralAppreciation(overallPct);
    currentMaxTotal = totalMax || 140;
    currentPct = overallPct;

    const noun = isFemale ? "الطالبة" : "الطالب";
    const verbPass = isFemale ? "اجتازت" : "اجتاز";
    const verbGot = isFemale ? "وحصلت" : "وحصل";
    const statementEl = document.getElementById("cert-final-statement");

    if (failedCount === 0 && overallPct >= 50) {
        statementEl.textContent = `${noun} / ${activeStudent.name} — ${verbPass} الاختبارات بنجاح ${verbGot} على تقدير عام : (${overallApp.label} — ${overallPct}%)`;
    } else {
        statementEl.textContent = `${noun} / ${activeStudent.name} — النسبة الحالية (${overallPct}%) • يوصى بمتابعة المواد الداعمة`;
    }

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
            width: 66,
            height: 66,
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
            margin: [5, 5, 5, 5],
            filename: `IMTS_Certificate_${activeStudent?.seatNumber || "student"}.pdf`,
            image: { type: "jpeg", quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true, windowWidth: 1120 },
            jsPDF: { unit: "mm", format: "a4", orientation: "landscape" }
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
