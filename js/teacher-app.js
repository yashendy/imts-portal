// ============================================================================
// منطق لوحة المعلم لرصد الدرجات المعزولة بالمادة - الصفوف الرابع والخامس والسادس
// يدعم تمايز الدرجة العظمى تلقائياً بين طالب العربي وطالب اللغات في نفس الكشف!
// ============================================================================

import {
    getCurrentStaffSession,
    logoutStaff,
    getConnectionMode,
    getPortalConfig,
    listExams,
    listStudents,
    getScoresForExam,
    saveIsolatedScores,
    listSubmissions,
    setSubmissionStatus
} from "./db-service.js";

import {
    GRADES_CATALOG,
    getGradeMeta,
    getSubjectsForStudent,
    getGeneralAppreciation
} from "./curriculum.js";

const session = getCurrentStaffSession();
if (!session) {
    window.location.href = "login.html";
}

document.getElementById("teacher-welcome-sub").textContent = `مرحباً، ${session?.name || ""}`;
document.getElementById("teacher-logout-btn").addEventListener("click", () => {
    logoutStaff();
    window.location.href = "login.html";
});

const examSelect = document.getElementById("t-exam-select");
const gradeSelect = document.getElementById("t-grade-select");
const subjectSelect = document.getElementById("t-subject-select");
const rosterTbody = document.getElementById("teacher-roster-tbody");
const statusBadge = document.getElementById("submission-status-badge");
const saveDraftBtn = document.getElementById("save-draft-btn");
const submitFinalBtn = document.getElementById("submit-final-btn");
const importExcelBtn = document.getElementById("import-excel-btn");
const excelInput = document.getElementById("teacher-excel-input");

let config = null;
let exams = [];
let currentStudents = [];
let currentScoresMap = {};
let submissionsMap = {};
let isLocked = false;

async function initTeacherWorkspace() {
    const mode = await getConnectionMode();
    const pill = document.getElementById("teacher-conn-pill");
    if (mode === "supabase") {
        pill.textContent = "متصل سحابياً (Supabase)";
        pill.classList.add("cloud");
    } else {
        pill.textContent = "الوضع التفاعلي المحلي";
    }

    config = await getPortalConfig();
    exams = await listExams();

    const sortedExams = [...exams].sort((a, b) => (a.status === "open" ? -1 : 1) - (b.status === "open" ? -1 : 1));
    examSelect.innerHTML = sortedExams
        .map((ex) => {
            const stateLabel = ex.status === "open" ? "مفتوح للرصد" : (ex.status === "review" ? "مغلق للمراجعة" : "معتمد ومنشور");
            return `<option value="${ex.id}">${ex.name} — [${stateLabel}]</option>`;
        })
        .join("");

    const allowedGradeIds = session.role === "admin" || session.assignedGrades.includes("*")
        ? GRADES_CATALOG.map((g) => g.id)
        : session.assignedGrades;

    const teacherGrades = GRADES_CATALOG.filter((g) => allowedGradeIds.includes(g.id));
    gradeSelect.innerHTML = teacherGrades
        .map((g) => `<option value="${g.id}">${g.name}</option>`)
        .join("");

    populateTeacherSubjectsForGrade();
    await loadRoster();
}

function populateTeacherSubjectsForGrade() {
    const gradeId = gradeSelect.value;
    const seen = new Map();

    ["عربي", "لغات"].forEach((sys) => {
        const subs = getSubjectsForStudent(config.curriculum, gradeId, sys, "مسلم");
        subs.forEach((s) => {
            const allowed = session.role === "admin" || session.assignedSubjects.includes("*") || session.assignedSubjects.includes(s.code);
            if (allowed && !seen.has(s.code)) {
                seen.set(s.code, s);
            }
        });
    });

    subjectSelect.innerHTML = [...seen.values()]
        .map((s) => `<option value="${s.code}">${s.nameAr}${s.nameLang && s.nameLang !== s.nameAr ? " / " + s.nameLang : ""}</option>`)
        .join("");
}

examSelect.addEventListener("change", loadRoster);
gradeSelect.addEventListener("change", async () => {
    populateTeacherSubjectsForGrade();
    await loadRoster();
});
subjectSelect.addEventListener("change", loadRoster);

async function loadRoster() {
    const examId = examSelect.value;
    const gradeId = gradeSelect.value;
    const subjectCode = subjectSelect.value;

    if (!examId || !gradeId || !subjectCode) {
        rosterTbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:24px;">لا توجد مواد مسندة لحسابك في هذا الصف.</td></tr>`;
        return;
    }

    const exam = exams.find((e) => e.id === examId);
    const gradeMeta = getGradeMeta(gradeId);
    const [gradeStudents, examScores, subs] = await Promise.all([
        listStudents(gradeId),
        getScoresForExam(examId),
        listSubmissions(examId)
    ]);

    currentScoresMap = examScores;
    submissionsMap = subs;

    currentStudents = gradeStudents.filter((st) => {
        const stSubs = getSubjectsForStudent(config.curriculum, st.gradeId, st.system, st.religionType);
        return stSubs.some((s) => s.code === subjectCode);
    });

    const subRecord = submissionsMap[`${examId}__${gradeId}__${subjectCode}`];
    const examClosed = exam.status !== "open";
    const alreadySubmitted = subRecord && (subRecord.status === "submitted" || subRecord.status === "approved");
    isLocked = examClosed || (alreadySubmitted && session.role !== "admin");

    if (examClosed) {
        statusBadge.className = "status-badge status-published";
        statusBadge.textContent = "الفترة الامتحانية معتمدة / مغلقة";
    } else if (alreadySubmitted) {
        statusBadge.className = "status-badge status-review";
        statusBadge.textContent = "تم إرسال الكشف للكنترول (قيد الاعتماد)";
    } else {
        statusBadge.className = "status-badge status-open";
        statusBadge.textContent = "مفتوح لرصد الدرجات";
    }

    saveDraftBtn.disabled = isLocked;
    submitFinalBtn.disabled = isLocked;
    importExcelBtn.disabled = isLocked;

    const subjectLabel = subjectSelect.options[subjectSelect.selectedIndex]?.textContent || "";
    document.getElementById("sheet-heading-title").textContent = `${gradeMeta.name} — ${subjectLabel}`;
    document.getElementById("sheet-heading-meta").textContent = `${exam.name} (${exam.academicYear}) • عدد الطلاب المستهدفين: ${currentStudents.length}`;

    renderRosterRows(subjectCode);
}

function getStudentSubjectDef(student, subjectCode) {
    const list = getSubjectsForStudent(config.curriculum, student.gradeId, student.system, student.religionType);
    return list.find((s) => s.code === subjectCode);
}

function formatInstantEval(val, max) {
    if (val === "" || val === null || val === undefined) return `<span style="color:#94a3b8;">لم يُرصد</span>`;
    if (String(val).trim() === "غ") return `<span class="status-badge status-blocked">غائب</span>`;
    const num = Number(val);
    if (Number.isNaN(num) || num < 0 || num > max) return `<span class="status-badge status-blocked">تجاوز العظمى (${max})!</span>`;
    const pct = Math.round((num / max) * 100);
    return `<span class="status-badge ${pct >= 50 ? "status-published" : "status-blocked"}">${getGeneralAppreciation(pct).label} (${pct}%)</span>`;
}

function renderRosterRows(subjectCode) {
    if (!currentStudents.length) {
        rosterTbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:26px;">لا يوجد طلاب مسجلون في هذا الصف لهذه المادة حالياً.</td></tr>`;
        updateSummaryStats();
        return;
    }

    rosterTbody.innerHTML = currentStudents
        .map((st) => {
            const subDef = getStudentSubjectDef(st, subjectCode);
            const max = subDef ? Number(subDef.max) : 20;
            const existing = currentScoresMap[st.seatNumber]?.[subjectCode];
            const valStr = existing !== undefined ? String(existing) : "";

            return `
                <tr>
                    <td><strong>${st.seatNumber}</strong></td>
                    <td>${st.name}</td>
                    <td><span class="status-badge ${st.system === "لغات" ? "status-open" : "status-review"}">قسم ${st.system}</span></td>
                    <td><strong>${max}</strong></td>
                    <td>
                        <input
                            type="text"
                            class="score-cell-input"
                            data-seat="${st.seatNumber}"
                            data-max="${max}"
                            value="${valStr}"
                            placeholder="0 - ${max}"
                            ${isLocked ? "disabled" : ""}
                        >
                    </td>
                    <td class="eval-preview-cell" id="eval-${st.seatNumber}">
                        ${formatInstantEval(valStr, max)}
                    </td>
                </tr>
            `;
        })
        .join("");

    document.querySelectorAll(".score-cell-input").forEach((inp) => {
        inp.addEventListener("input", () => {
            const raw = inp.value.trim();
            const max = Number(inp.dataset.max);
            const seat = inp.dataset.seat;
            const invalid = raw !== "" && raw !== "غ" && (Number.isNaN(Number(raw)) || Number(raw) < 0 || Number(raw) > max);
            inp.classList.toggle("invalid", invalid);
            document.getElementById(`eval-${seat}`).innerHTML = formatInstantEval(raw, max);
            updateSummaryStats();
        });
    });

    updateSummaryStats();
}

function updateSummaryStats() {
    const inputs = [...document.querySelectorAll(".score-cell-input")];
    const filled = inputs.filter((i) => i.value.trim() !== "").length;
    document.getElementById("teacher-summary-line").textContent = `تم رصد ${filled} من إجمالي ${inputs.length} طالب في هذا الكشف (يراعى تمايز الدرجة الكبرى بين العربي واللغات تلقائياً)`;
}

async function collectAndSaveScores(newStatus) {
    const examId = examSelect.value;
    const gradeId = gradeSelect.value;
    const subjectCode = subjectSelect.value;
    const inputs = [...document.querySelectorAll(".score-cell-input")];

    const entries = [];
    for (const inp of inputs) {
        const raw = inp.value.trim();
        if (raw === "") continue;
        const max = Number(inp.dataset.max);
        if (raw !== "غ") {
            const num = Number(raw);
            if (Number.isNaN(num) || num < 0 || num > max) {
                Swal.fire("خطأ في الدرجة", `درجة الطالب رقم جلوس (${inp.dataset.seat}) لا تتجاوز (${max}) أو حرف "غ".`, "error");
                inp.focus();
                return;
            }
        }
        entries.push({
            examId,
            seatNumber: inp.dataset.seat,
            subjectCode,
            scoreValue: raw
        });
    }

    if (!entries.length) {
        Swal.fire("تنبيه", "لم يتم إدخال أي درجات للحفظ.", "warning");
        return;
    }

    await saveIsolatedScores(entries, { id: session.id, name: session.name });
    await setSubmissionStatus({
        examId,
        gradeId,
        subjectCode,
        teacherId: session.id,
        teacherName: session.name,
        status: newStatus
    });

    await loadRoster();

    Swal.fire({
        title: newStatus === "submitted" ? "تم الإرسال للكنترول!" : "تم حفظ المسودة",
        text: newStatus === "submitted"
            ? `تم حفظ وإرسال درجات (${entries.length}) طالب لاعتماد الإدارة دون المساس بأي مادة أخرى.`
            : `تم حفظ درجات (${entries.length}) طالب بنجاح ويمكنك استكمال التعديل لاحقاً.`,
        icon: "success",
        confirmButtonColor: "#0284c7"
    });
}

saveDraftBtn.addEventListener("click", () => collectAndSaveScores("draft"));

submitFinalBtn.addEventListener("click", async () => {
    const res = await Swal.fire({
        title: "تأكيد إرسال الكشف للاعتماد؟",
        text: "بعد الإرسال للكنترول يُغلق تعديل هذه المادة لحين مراجعة الإدارة.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "نعم، اعتمد وأرسل",
        cancelButtonText: "مراجعة أولاً",
        confirmButtonColor: "#059669"
    });
    if (res.isConfirmed) {
        await collectAndSaveScores("submitted");
    }
});

document.getElementById("download-template-btn").addEventListener("click", () => {
    const subjectCode = subjectSelect.value;
    const gradeMeta = getGradeMeta(gradeSelect.value);
    if (!currentStudents.length) return;

    const rows = currentStudents.map((st) => {
        const subDef = getStudentSubjectDef(st, subjectCode);
        return {
            "رقم الجلوس": st.seatNumber,
            "اسم الطالب": st.name,
            "القسم": st.system,
            "النهاية العظمى": subDef ? subDef.max : 20,
            "الدرجة": currentScoresMap[st.seatNumber]?.[subjectCode] ?? ""
        };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "كشف_الرصد");
    XLSX.writeFile(wb, `IMTS_${gradeMeta.shortName}_${subjectCode}.xlsx`);
});

importExcelBtn.addEventListener("click", () => excelInput.click());

excelInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
        const workbook = XLSX.read(new Uint8Array(ev.target.result), { type: "array" });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]]);
        let matched = 0;

        rows.forEach((r) => {
            const seatKey = Object.keys(r).find((k) => k.includes("جلوس") || k.toLowerCase().includes("id") || k.toLowerCase().includes("seat"));
            const scoreKey = Object.keys(r).find((k) => k.includes("درجة") || k.includes("الدرجة") || k.toLowerCase().includes("score"));
            if (!seatKey || !scoreKey) return;

            const seat = String(r[seatKey]).trim();
            const val = String(r[scoreKey] ?? "").trim();
            const inp = document.querySelector(`.score-cell-input[data-seat="${seat}"]`);
            if (inp && val !== "") {
                inp.value = val;
                inp.dispatchEvent(new Event("input"));
                matched++;
            }
        });

        excelInput.value = "";
        Swal.fire("تم استيراد الكشف", `تم تعبئة درجات ${matched} طالب في الجدول. راجعها ثم اضغط حفظ.`, "info");
    };
    reader.readAsArrayBuffer(file);
});

initTeacherWorkspace();
