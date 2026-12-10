// ============================================================================
// منطق لوحة الإدارة والكنترول المركزي الشامل - معهد IMTS
// الصفوف الرابع والخامس والسادس الابتدائي (عربي ولغات)
// ============================================================================

import {
    getCurrentStaffSession,
    logoutStaff,
    getConnectionMode,
    getStoredSupabaseCreds,
    saveSupabaseCreds,
    clearSupabaseCreds,
    testSupabaseConnection,
    syncLocalStoreToSupabase,
    resetDemoData,
    getPortalConfig,
    savePortalSettings,
    saveCurriculumConfig,
    listExams,
    upsertExam,
    deleteExam,
    listStaffUsers,
    upsertStaffUser,
    deleteStaffUser,
    listStudents,
    getStudentBySeat,
    upsertStudentsBulk,
    deleteStudent,
    getScoresForExam,
    getAllScoresForStudent,
    saveIsolatedScores,
    listSubmissions,
    setSubmissionStatus,
    computeEarlyWarningAlerts
} from "./db-service.js";

import {
    GRADES_CATALOG,
    getGradeMeta,
    getSubjectsForStudent,
    normalizeGradeId
} from "./curriculum.js";

const session = getCurrentStaffSession();
if (!session || session.role !== "admin") {
    window.location.href = session ? "teacher.html" : "login.html";
}

document.getElementById("admin-logout-btn").addEventListener("click", () => {
    logoutStaff();
    window.location.href = "login.html";
});

document.querySelectorAll(".nav-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
    });
});

let portalConfig = null;
let allExams = [];
let allStudents = [];
let allStaff = [];

const ALL_SUBJECT_CATALOG = [
    { code: "arabic", label: "اللغة العربية" },
    { code: "math", label: "الرياضيات / Math" },
    { code: "english", label: "اللغة الإنجليزية / English" },
    { code: "science", label: "العلوم / Science" },
    { code: "social", label: "الدراسات الاجتماعية" },
    { code: "religion", label: "التربية الدينية" },
    { code: "technology", label: "تكنولوجيا المعلومات / ICT" },
    { code: "highlevel", label: "المستوى الرفيع (قسم اللغات)" },
    { code: "skills", label: "المهارات المهنية" }
];

async function refreshAll() {
    const mode = await getConnectionMode();
    const pill = document.getElementById("admin-conn-pill");
    if (mode === "supabase") {
        pill.textContent = "متصل سحابياً (Supabase)";
        pill.classList.add("cloud");
    } else {
        pill.textContent = "الوضع التفاعلي المحلي";
        pill.classList.remove("cloud");
    }

    [portalConfig, allExams, allStudents, allStaff] = await Promise.all([
        getPortalConfig(),
        listExams(),
        listStudents(),
        listStaffUsers()
    ]);

    populateStaticGradeSelectors();
    populateExamSelectors();
    await renderOverviewAndRadar();
    renderStudentsTable();
    await renderStudentDynamicScoreFields();
    renderTeachersSection();
    await renderExamsAndSubmissions();
    renderCurriculumEditor();
    renderSettingsAndDbTab();
}

function populateStaticGradeSelectors() {
    const gradeOptions = GRADES_CATALOG.map((g) => `<option value="${g.id}">${g.name}</option>`).join("");
    const stGrade = document.getElementById("st-grade");
    const prevSt = stGrade.value || "p5";
    stGrade.innerHTML = gradeOptions;
    stGrade.value = prevSt;

    const listFilter = document.getElementById("list-grade-filter");
    const prevFilter = listFilter.value;
    listFilter.innerHTML = `<option value="">كل الصفوف (${allStudents.length} طالب)</option>` + gradeOptions;
    listFilter.value = prevFilter;

    const expFilter = document.getElementById("export-grade-filter");
    expFilter.innerHTML = `<option value="">تصدير جميع الصفوف (٤، ٥، ٦)</option>` + gradeOptions;

    const curGrade = document.getElementById("cur-grade-select");
    if (!curGrade.innerHTML) {
        curGrade.innerHTML = gradeOptions;
        curGrade.value = "p5";
    }
}

function populateExamSelectors() {
    const opts = [...allExams]
        .reverse()
        .map((e) => `<option value="${e.id}">${e.name} (${e.academicYear})</option>`)
        .join("");

    ["st-exam-scores-select", "import-target-exam", "export-exam-filter"].forEach((id) => {
        const el = document.getElementById(id);
        const prev = el.value;
        el.innerHTML = opts;
        if (prev && [...el.options].some((o) => o.value === prev)) el.value = prev;
    });
}

// ============================================================================
// 1. المؤشرات ورادار الإنذار المبكر
// ============================================================================
async function renderOverviewAndRadar() {
    document.getElementById("stat-students-count").textContent = allStudents.length;
    document.getElementById("stat-teachers-count").textContent = allStaff.length;
    document.getElementById("stat-exams-count").textContent = allExams.length;

    const alerts = await computeEarlyWarningAlerts();
    document.getElementById("stat-alerts-count").textContent = alerts.length;

    const box = document.getElementById("early-warning-container");
    if (!alerts.length) {
        box.innerHTML = `<p style="color:var(--emerald); font-weight:700; margin:0;">✓ جميع الطلاب في مستوى مطمئن ولا توجد حالات تراجع مسجلة حالياً.</p>`;
        return;
    }

    box.innerHTML = alerts
        .map((a) => {
            const g = getGradeMeta(a.student.gradeId);
            const dropTxt = a.drop > 0 ? `تراجع بمقدار ${a.drop}% عن الاختبار السابق` : `نسبة حالية ${a.latestPct}%`;
            const weakTxt = a.weakSubjects.length ? ` • مواد تحتاج دعماً: (${a.weakSubjects.join("، ")})` : "";
            return `
                <div class="radar-item ${a.severity}">
                    <div>
                        <strong>${a.student.name}</strong> <span style="color:var(--ink-sub); font-size:0.84rem;">(جلوس: ${a.student.seatNumber} — ${g.name} / ${a.student.system})</span>
                        <div style="font-size:0.85rem; color:var(--coral); font-weight:600; margin-top:3px;">
                            ⚠ ${a.latestExam}: ${dropTxt}${weakTxt}
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-whatsapp" data-wa-seat="${a.student.seatNumber}">واتساب متابعة لولي الأمر</button>
                        <button type="button" class="btn btn-navy btn-sm" data-edit-seat="${a.student.seatNumber}">فتح ملف الطالب</button>
                    </div>
                </div>
            `;
        })
        .join("");

    box.querySelectorAll("[data-edit-seat]").forEach((b) => {
        b.addEventListener("click", () => {
            document.querySelector('[data-tab="tab-students"]').click();
            loadStudentIntoForm(b.dataset.editSeat);
        });
    });

    box.querySelectorAll("[data-wa-seat]").forEach((b) => {
        b.addEventListener("click", () => openParentWhatsApp(b.dataset.waSeat, "alert"));
    });
}

// ============================================================================
// 2. إدارة الطلاب، الدرجات المتمايزة (عربي/لغات)، الواتساب، والإكسيل
// ============================================================================
["st-grade", "st-system", "st-religion", "st-exam-scores-select"].forEach((id) => {
    document.getElementById(id).addEventListener("change", async () => {
        await renderStudentDynamicScoreFields();
    });
});

async function renderStudentDynamicScoreFields(prefillScores = null) {
    const gradeId = document.getElementById("st-grade").value;
    const system = document.getElementById("st-system").value;
    const rel = document.getElementById("st-religion").value;
    const examId = document.getElementById("st-exam-scores-select").value;
    const seat = document.getElementById("st-seat").value.trim();

    let scores = prefillScores;
    if (!scores && seat && examId) {
        const allForSt = await getAllScoresForStudent(seat);
        scores = allForSt[examId] || {};
    }
    scores = scores || {};

    const subs = getSubjectsForStudent(portalConfig.curriculum, gradeId, system, rel);
    const grid = document.getElementById("st-dynamic-subjects-grid");
    grid.innerHTML = subs
        .map(
            (s) => `
        <div class="field-box">
            <label>${s.displayName} <small style="color:var(--ocean-blue);">(${s.max})</small></label>
            <input
                type="text"
                class="st-sub-score-input"
                data-sub="${s.code}"
                data-max="${s.max}"
                data-name="${s.displayName}"
                value="${scores[s.code] !== undefined ? scores[s.code] : ""}"
                placeholder="0 - ${s.max} أو غ"
            >
        </div>
    `
        )
        .join("");
}

async function loadStudentIntoForm(seatNumber) {
    const st = await getStudentBySeat(seatNumber);
    if (!st) {
        Swal.fire("غير موجود", "لا يوجد طالب مسجل برقم الجلوس هذا", "warning");
        return;
    }
    document.getElementById("st-seat").value = st.seatNumber;
    document.getElementById("st-code").value = st.secretCode;
    document.getElementById("st-name").value = st.name;
    document.getElementById("st-grade").value = st.gradeId;
    document.getElementById("st-system").value = st.system || "عربي";
    document.getElementById("st-gender").value = st.gender || "ذكر";
    document.getElementById("st-religion").value = st.religionType || "مسلم";
    document.getElementById("st-phone").value = st.parentPhone || "";
    document.getElementById("st-active").value = String(st.isActive !== false);
    document.getElementById("st-hold-reason").value = st.holdReason || "";

    await renderStudentDynamicScoreFields();
}

document.getElementById("quick-seat-btn").addEventListener("click", () => {
    const seat = document.getElementById("quick-seat-search").value.trim();
    if (seat) loadStudentIntoForm(seat);
});

document.getElementById("clear-student-form-btn").addEventListener("click", async () => {
    document.getElementById("student-editor-form").reset();
    await renderStudentDynamicScoreFields({});
});

document.getElementById("student-editor-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const seatNumber = document.getElementById("st-seat").value.trim();
    const examId = document.getElementById("st-exam-scores-select").value;
    const system = document.getElementById("st-system").value;
    const gradeMeta = getGradeMeta(document.getElementById("st-grade").value);

    const scoreEntries = [];
    for (const inp of document.querySelectorAll(".st-sub-score-input")) {
        const raw = inp.value.trim();
        if (raw === "") continue;
        const max = Number(inp.dataset.max);
        if (raw !== "غ") {
            const num = Number(raw);
            if (Number.isNaN(num) || num < 0 || num > max) {
                Swal.fire("خطأ في الدرجة", `درجة (${inp.dataset.name}) لنظام ${system} (${gradeMeta.name}) لا تتجاوز ${max}`, "error");
                return;
            }
        }
        if (examId) {
            scoreEntries.push({
                examId,
                seatNumber,
                subjectCode: inp.dataset.sub,
                scoreValue: raw
            });
        }
    }

    await upsertStudentsBulk([
        {
            seatNumber,
            secretCode: document.getElementById("st-code").value.trim(),
            name: document.getElementById("st-name").value.trim(),
            gradeId: document.getElementById("st-grade").value,
            system,
            gender: document.getElementById("st-gender").value,
            religionType: document.getElementById("st-religion").value,
            parentPhone: document.getElementById("st-phone").value.trim(),
            isActive: document.getElementById("st-active").value === "true",
            holdReason: document.getElementById("st-hold-reason").value.trim()
        }
    ]);

    if (scoreEntries.length) {
        await saveIsolatedScores(scoreEntries, { id: session.id, name: session.name });
    }

    await refreshAll();
    Swal.fire("تم الحفظ بنجاح", `تم تحديث سجل الطالب (${seatNumber}) ودرجاته.`, "success");
});

document.getElementById("delete-student-btn").addEventListener("click", async () => {
    const seat = document.getElementById("st-seat").value.trim();
    if (!seat) return;
    const res = await Swal.fire({
        title: "تأكيد حذف الطالب؟",
        text: `سيتم حذف الطالب رقم جلوس (${seat}) وكافة درجاته نهائياً.`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#e11d48",
        confirmButtonText: "نعم، احذف",
        cancelButtonText: "إلغاء"
    });
    if (res.isConfirmed) {
        await deleteStudent(seat);
        document.getElementById("student-editor-form").reset();
        await refreshAll();
        Swal.fire("تم الحذف", "تم مسح سجل الطالب بنجاح.", "success");
    }
});

document.getElementById("list-grade-filter").addEventListener("change", renderStudentsTable);

function renderStudentsTable() {
    const filterG = document.getElementById("list-grade-filter").value;
    const list = filterG ? allStudents.filter((s) => s.gradeId === filterG) : allStudents;
    const tbody = document.getElementById("students-list-tbody");

    tbody.innerHTML = list
        .map((s) => {
            const g = getGradeMeta(s.gradeId);
            const badge = s.isActive !== false
                ? `<span class="status-badge status-published">فعالة</span>`
                : `<span class="status-badge status-blocked">محجوبة</span>`;
            const sysBadge = `<span class="status-badge ${s.system === "لغات" ? "status-open" : "status-review"}">${s.system}</span>`;
            return `
                <tr>
                    <td><strong>${s.seatNumber}</strong></td>
                    <td><code>${s.secretCode}</code></td>
                    <td>${s.name}</td>
                    <td>${g.name} ${sysBadge}</td>
                    <td>${badge}</td>
                    <td style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-navy btn-sm" data-row-edit="${s.seatNumber}">تعديل ودرجات</button>
                        <button type="button" class="btn btn-whatsapp" data-row-wa="${s.seatNumber}">واتساب النتيجة</button>
                    </td>
                </tr>
            `;
        })
        .join("");

    tbody.querySelectorAll("[data-row-edit]").forEach((b) => {
        b.addEventListener("click", () => {
            loadStudentIntoForm(b.dataset.rowEdit);
            window.scrollTo({ top: 180, behavior: "smooth" });
        });
    });

    tbody.querySelectorAll("[data-row-wa]").forEach((b) => {
        b.addEventListener("click", () => openParentWhatsApp(b.dataset.rowWa, "result"));
    });
}

async function openParentWhatsApp(seatNumber, type = "result") {
    const st = await getStudentBySeat(seatNumber);
    if (!st) return;
    const g = getGradeMeta(st.gradeId);
    const portalUrl = window.location.href.split("?")[0].replace(/admin\.html$/, "index.html");

    let msg = "";
    if (type === "alert") {
        msg = `تحية طيبة من ${portalConfig.settings.instituteName}،\nنود التنسيق مع حضراتكم لمتابعة المستوى الأكاديمي للطالب/ة: ${st.name} (${g.name} - قسم ${st.system}) لدعمه في الاختبارات القادمة.\nمع خالص التقدير.`;
    } else {
        msg = `تحية طيبة من ${portalConfig.settings.instituteName}،\nتم إتاحة الشهادة الرسمية للطالب/ة: ${st.name} (${g.name} - قسم ${st.system}).\nرقم الجلوس: ${st.seatNumber}\nكود الطالب السري: ${st.secretCode}\nرابط استخراج وتحميل الشهادة PDF:\n${portalUrl}`;
    }

    const phone = (st.parentPhone || "").replace(/[^0-9]/g, "");
    const waUrl = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, "_blank", "noopener");
}

// استيراد وتصدير Excel للصفوف 4 و 5 و 6
document.getElementById("pick-excel-btn").addEventListener("click", () => {
    document.getElementById("admin-excel-file").click();
});

const EXCEL_SUBJECT_KEYWORDS = {
    arabic: ["arabic", "عربي", "عربية"],
    math: ["math", "رياضيات"],
    english: ["english", "إنجليزي", "انجليزي"],
    science: ["science", "علوم"],
    social: ["social", "دراسات"],
    religion: ["religion", "دين"],
    technology: ["technology", "تكنولوجيا", "حاسب", "ict"],
    highlevel: ["highlevel", "رفيعة", "مستوى"],
    skills: ["skills", "مهارات"]
};

function findCol(row, keywords) {
    const found = Object.keys(row).find((k) => keywords.some((w) => k.toLowerCase().includes(w.toLowerCase())));
    return found ? row[found] : undefined;
}

document.getElementById("admin-excel-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const examId = document.getElementById("import-target-exam").value;

    const reader = new FileReader();
    reader.onload = async (ev) => {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type: "array" });
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);

        const studentsBatch = [];
        const scoreBatch = [];

        rows.forEach((row) => {
            const seatVal = findCol(row, ["جلوس", "seat", "id", "رقم"]);
            const nameVal = findCol(row, ["اسم", "name"]);
            if (!seatVal || !nameVal) return;

            const seatNumber = String(seatVal).trim();
            studentsBatch.push({
                seatNumber,
                secretCode: String(findCol(row, ["كود", "سري", "code"]) || `${seatNumber}0`).trim(),
                name: String(nameVal).trim(),
                gradeId: normalizeGradeId(findCol(row, ["الصف", "level", "grade"]) || "p4"),
                system: String(findCol(row, ["قسم", "نظام", "system"]) || "عربي").trim(),
                gender: String(findCol(row, ["نوع", "جنس", "gender"]) || "ذكر").trim(),
                religionType: String(findCol(row, ["ديانة", "rel_type"]) || "مسلم").trim(),
                parentPhone: String(findCol(row, ["هاتف", "واتساب", "phone"]) || "").trim(),
                isActive: String(findCol(row, ["حالة", "isActive"]) || "فعال") !== "محجوب"
            });

            if (examId) {
                Object.entries(EXCEL_SUBJECT_KEYWORDS).forEach(([subCode, words]) => {
                    const val = findCol(row, words);
                    if (val !== undefined && val !== "") {
                        scoreBatch.push({
                            examId,
                            seatNumber,
                            subjectCode: subCode,
                            scoreValue: String(val).trim()
                        });
                    }
                });
            }
        });

        const upCount = await upsertStudentsBulk(studentsBatch);
        const scCount = await saveIsolatedScores(scoreBatch, { id: session.id, name: session.name });
        e.target.value = "";
        await refreshAll();
        Swal.fire("تم الاستيراد بنجاح!", `تم تحديث ${upCount} طالب ورصد ${scCount} درجة في الاختبار المحدد.`, "success");
    };
    reader.readAsArrayBuffer(file);
});

document.getElementById("export-excel-btn").addEventListener("click", async () => {
    const gradeFilter = document.getElementById("export-grade-filter").value;
    const examId = document.getElementById("export-exam-filter").value;
    const scoresMap = examId ? await getScoresForExam(examId) : {};

    const list = gradeFilter ? allStudents.filter((s) => s.gradeId === gradeFilter) : allStudents;
    if (!list.length) {
        Swal.fire("تنبيه", "لا يوجد طلاب للتصدير في هذا الاختيار", "info");
        return;
    }

    const rows = list.map((s) => {
        const g = getGradeMeta(s.gradeId);
        const stScores = scoresMap[s.seatNumber] || {};
        const base = {
            "رقم الجلوس": s.seatNumber,
            "الكود السري": s.secretCode,
            "اسم الطالب": s.name,
            "الصف": g.shortName,
            "القسم": s.system,
            "النوع": s.gender,
            "الديانة": s.religionType,
            "واتساب ولي الأمر": s.parentPhone,
            "حالة النتيجة": s.isActive !== false ? "فعال" : "محجوب"
        };
        const subs = getSubjectsForStudent(portalConfig.curriculum, s.gradeId, s.system, s.religionType);
        subs.forEach((sub) => {
            base[sub.nameAr] = stScores[sub.code] ?? "";
        });
        return base;
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "طلاب_IMTS");
    XLSX.writeFile(wb, `IMTS_${gradeFilter || "Grades_4_5_6"}_${examId || "Data"}.xlsx`);
});

// ============================================================================
// 3. إدارة المعلمين وتوزيع المواد
// ============================================================================
function renderTeachersSection() {
    const gradesBox = document.getElementById("tc-grades-checkboxes");
    if (!gradesBox.innerHTML) {
        gradesBox.innerHTML = GRADES_CATALOG.map(
            (g) => `<label class="checkbox-pill"><input type="checkbox" name="tc-grade" value="${g.id}"> ${g.name}</label>`
        ).join("");
    }

    const subsBox = document.getElementById("tc-subjects-checkboxes");
    if (!subsBox.innerHTML) {
        subsBox.innerHTML = ALL_SUBJECT_CATALOG.map(
            (s) => `<label class="checkbox-pill"><input type="checkbox" name="tc-sub" value="${s.code}"> ${s.label}</label>`
        ).join("");
    }

    const tbody = document.getElementById("teachers-list-tbody");
    tbody.innerHTML = allStaff
        .map((u) => {
            const roleBadge = u.role === "admin"
                ? `<span class="status-badge status-published">إدارة كاملة</span>`
                : `<span class="status-badge status-open">معلم مادة</span>`;
            const gradesTxt = u.role === "admin" || u.assignedGrades.includes("*")
                ? "الرابع، الخامس، السادس"
                : u.assignedGrades.map((gid) => getGradeMeta(gid).shortName).join("، ");
            const subsTxt = u.role === "admin" || u.assignedSubjects.includes("*")
                ? "كل المواد"
                : u.assignedSubjects
                      .map((c) => ALL_SUBJECT_CATALOG.find((x) => x.code === c)?.label || c)
                      .join("، ");

            return `
                <tr>
                    <td><strong>${u.name}</strong></td>
                    <td dir="ltr">${u.email}</td>
                    <td>${roleBadge}</td>
                    <td>${gradesTxt || "—"}</td>
                    <td style="font-size:0.84rem;">${subsTxt || "—"}</td>
                    <td style="display:flex; gap:6px;">
                        <button type="button" class="btn btn-navy btn-sm" data-edit-staff="${u.id}">تعديل</button>
                        ${u.id !== session.id ? `<button type="button" class="btn btn-danger btn-sm" data-del-staff="${u.id}">حذف</button>` : ""}
                    </td>
                </tr>
            `;
        })
        .join("");

    tbody.querySelectorAll("[data-edit-staff]").forEach((b) => {
        b.addEventListener("click", () => {
            const u = allStaff.find((x) => x.id === b.dataset.editStaff);
            if (!u) return;
            document.getElementById("tc-id").value = u.id;
            document.getElementById("tc-name").value = u.name;
            document.getElementById("tc-email").value = u.email;
            document.getElementById("tc-pass").value = u.passwordHash;
            document.getElementById("tc-role").value = u.role;
            document.querySelectorAll('input[name="tc-grade"]').forEach((cb) => {
                cb.checked = u.assignedGrades.includes(cb.value);
            });
            document.querySelectorAll('input[name="tc-sub"]').forEach((cb) => {
                cb.checked = u.assignedSubjects.includes(cb.value);
            });
        });
    });

    tbody.querySelectorAll("[data-del-staff]").forEach((b) => {
        b.addEventListener("click", async () => {
            await deleteStaffUser(b.dataset.delStaff);
            await refreshAll();
        });
    });
}

document.getElementById("reset-teacher-form-btn").addEventListener("click", () => {
    document.getElementById("teacher-editor-form").reset();
    document.getElementById("tc-id").value = "";
});

document.getElementById("teacher-editor-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const role = document.getElementById("tc-role").value;
    const grades = [...document.querySelectorAll('input[name="tc-grade"]:checked')].map((c) => c.value);
    const subs = [...document.querySelectorAll('input[name="tc-sub"]:checked')].map((c) => c.value);

    if (role === "teacher" && (!grades.length || !subs.length)) {
        Swal.fire("تنبيه", "يرجى اختيار صف واحد ومادة واحدة على الأقل للمعلم.", "warning");
        return;
    }

    await upsertStaffUser({
        id: document.getElementById("tc-id").value || undefined,
        name: document.getElementById("tc-name").value,
        email: document.getElementById("tc-email").value,
        passwordHash: document.getElementById("tc-pass").value,
        role,
        assignedGrades: role === "admin" ? ["*"] : grades,
        assignedSubjects: role === "admin" ? ["*"] : subs
    });

    document.getElementById("teacher-editor-form").reset();
    document.getElementById("tc-id").value = "";
    await refreshAll();
    Swal.fire("تم الحفظ", "تم حفظ بيانات وصلاحيات الحساب بنجاح.", "success");
});

// ============================================================================
// 4. الاختبارات واعتماد تسليمات المعلمين
// ============================================================================
document.getElementById("exam-create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = `exam_${Date.now()}`;
    await upsertExam({
        id,
        name: document.getElementById("ex-name").value.trim(),
        academicYear: document.getElementById("ex-year").value.trim(),
        term: "الفصل الدراسي",
        status: document.getElementById("ex-status").value,
        sortOrder: allExams.length + 1
    });
    document.getElementById("ex-name").value = "";
    await refreshAll();
    Swal.fire("تمت الإضافة", "تم إنشاء الفترة الامتحانية بنجاح.", "success");
});

async function renderExamsAndSubmissions() {
    const tbody = document.getElementById("exams-list-tbody");
    tbody.innerHTML = allExams
        .map((ex) => {
            const badge = ex.status === "open"
                ? `<span class="status-badge status-open">مفتوح لرصد المعلمين</span>`
                : (ex.status === "review"
                    ? `<span class="status-badge status-review">مغلق للمراجعة</span>`
                    : `<span class="status-badge status-published">معتمد ومنشور للشهادات</span>`);

            return `
                <tr>
                    <td><strong>${ex.name}</strong></td>
                    <td>${ex.academicYear}</td>
                    <td>${badge}</td>
                    <td style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-sm" data-ex-state="open" data-ex-id="${ex.id}">فتح للرصد</button>
                        <button type="button" class="btn btn-navy btn-sm" data-ex-state="review" data-ex-id="${ex.id}">إغلاق للمراجعة</button>
                        <button type="button" class="btn btn-success btn-sm" data-ex-state="published" data-ex-id="${ex.id}">✓ اعتماد ونشر للطلاب</button>
                        <button type="button" class="btn btn-danger btn-sm" data-ex-del="${ex.id}">حذف</button>
                    </td>
                </tr>
            `;
        })
        .join("");

    tbody.querySelectorAll("[data-ex-state]").forEach((b) => {
        b.addEventListener("click", async () => {
            const ex = allExams.find((x) => x.id === b.dataset.exId);
            if (!ex) return;
            await upsertExam({ ...ex, status: b.dataset.exState });
            await refreshAll();
        });
    });

    tbody.querySelectorAll("[data-ex-del]").forEach((b) => {
        b.addEventListener("click", async () => {
            const res = await Swal.fire({
                title: "حذف الفترة الامتحانية؟",
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: "#e11d48",
                confirmButtonText: "حذف",
                cancelButtonText: "إلغاء"
            });
            if (res.isConfirmed) {
                await deleteExam(b.dataset.exDel);
                await refreshAll();
            }
        });
    });

    const subsMap = await listSubmissions();
    const subsList = Object.values(subsMap);
    const subTbody = document.getElementById("submissions-list-tbody");

    if (!subsList.length) {
        subTbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--ink-sub);">لا توجد كشوف مرسلة حديثاً من المعلمين بعد.</td></tr>`;
        return;
    }

    subTbody.innerHTML = subsList
        .map((s) => {
            const exName = allExams.find((e) => e.id === s.examId)?.name || s.examId;
            const gName = getGradeMeta(s.gradeId).name;
            const subLabel = ALL_SUBJECT_CATALOG.find((x) => x.code === s.subjectCode)?.label || s.subjectCode;
            const stBadge = s.status === "approved"
                ? `<span class="status-badge status-published">معتمد نهائياً</span>`
                : (s.status === "submitted"
                    ? `<span class="status-badge status-review">بانتظار الاعتماد</span>`
                    : `<span class="status-badge status-open">مسودة مفتوحة</span>`);

            return `
                <tr>
                    <td>${exName}</td>
                    <td>${gName}</td>
                    <td>${subLabel}</td>
                    <td>${s.teacherName || "—"}</td>
                    <td>${stBadge}</td>
                    <td style="display:flex; gap:6px;">
                        <button type="button" class="btn btn-success btn-sm" data-sub-act="approved" data-sub-key="${s.id}">اعتماد الكشف</button>
                        <button type="button" class="btn btn-navy btn-sm" data-sub-act="draft" data-sub-key="${s.id}">إعادة فتح للمعلم</button>
                    </td>
                </tr>
            `;
        })
        .join("");

    subTbody.querySelectorAll("[data-sub-act]").forEach((b) => {
        b.addEventListener("click", async () => {
            const rec = subsMap[b.dataset.subKey];
            if (!rec) return;
            await setSubmissionStatus({ ...rec, status: b.dataset.subAct });
            await refreshAll();
        });
    });
}

// ============================================================================
// 5. محرر درجات المواد المتمايزة (رابع، خامس، سادس × عربي / لغات)
// ============================================================================
document.getElementById("cur-grade-select").addEventListener("change", renderCurriculumEditor);
document.getElementById("cur-system-select").addEventListener("change", renderCurriculumEditor);

function renderCurriculumEditor() {
    const gid = document.getElementById("cur-grade-select").value || "p5";
    const sys = document.getElementById("cur-system-select").value || "عربي";
    const key = `${gid}__${sys}`;
    const list = portalConfig.curriculum[key] || [];

    const tbody = document.getElementById("curriculum-rows-tbody");
    tbody.innerHTML = list
        .map(
            (s, idx) => `
        <tr class="cur-edit-row">
            <td><input type="text" class="cur-code" value="${s.code}" style="width:105px; padding:6px;" dir="ltr"></td>
            <td><input type="text" class="cur-ar" value="${s.nameAr}" style="width:155px; padding:6px;"></td>
            <td><input type="text" class="cur-lang" value="${s.nameLang || s.nameAr}" style="width:165px; padding:6px;" dir="ltr"></td>
            <td><input type="number" step="0.5" class="cur-max" value="${s.max}" style="width:80px; padding:6px;"></td>
            <td><input type="number" step="0.5" class="cur-min" value="${s.min}" style="width:80px; padding:6px;"></td>
            <td>
                <select class="cur-total" style="padding:6px;">
                    <option value="true" ${s.inTotal ? "selected" : ""}>نعم (مضافة للمجموع)</option>
                    <option value="false" ${!s.inTotal ? "selected" : ""}>لا (نشاط غير مضاف)</option>
                </select>
            </td>
            <td><button type="button" class="btn btn-danger btn-sm cur-del-btn" data-idx="${idx}">×</button></td>
        </tr>
    `
        )
        .join("");

    tbody.querySelectorAll(".cur-del-btn").forEach((b) => {
        b.addEventListener("click", () => b.closest("tr").remove());
    });
}

document.getElementById("add-subject-row-btn").addEventListener("click", () => {
    const tbody = document.getElementById("curriculum-rows-tbody");
    const tr = document.createElement("tr");
    tr.className = "cur-edit-row";
    tr.innerHTML = `
        <td><input type="text" class="cur-code" value="sub_${Date.now().toString().slice(-3)}" style="width:105px; padding:6px;" dir="ltr"></td>
        <td><input type="text" class="cur-ar" value="مادة جديدة" style="width:155px; padding:6px;"></td>
        <td><input type="text" class="cur-lang" value="New Subject" style="width:165px; padding:6px;" dir="ltr"></td>
        <td><input type="number" step="0.5" class="cur-max" value="20" style="width:80px; padding:6px;"></td>
        <td><input type="number" step="0.5" class="cur-min" value="10" style="width:80px; padding:6px;"></td>
        <td>
            <select class="cur-total" style="padding:6px;">
                <option value="true">نعم (مضافة للمجموع)</option>
                <option value="false">لا (نشاط غير مضاف)</option>
            </select>
        </td>
        <td><button type="button" class="btn btn-danger btn-sm cur-del-btn">×</button></td>
    `;
    tr.querySelector(".cur-del-btn").addEventListener("click", () => tr.remove());
    tbody.appendChild(tr);
});

document.getElementById("save-curriculum-btn").addEventListener("click", async () => {
    const gid = document.getElementById("cur-grade-select").value || "p5";
    const sys = document.getElementById("cur-system-select").value || "عربي";
    const key = `${gid}__${sys}`;

    const updatedList = [...document.querySelectorAll(".cur-edit-row")]
        .map((row) => ({
            code: row.querySelector(".cur-code").value.trim(),
            nameAr: row.querySelector(".cur-ar").value.trim(),
            nameLang: row.querySelector(".cur-lang").value.trim(),
            max: Number(row.querySelector(".cur-max").value || 20),
            min: Number(row.querySelector(".cur-min").value || 10),
            inTotal: row.querySelector(".cur-total").value === "true",
            category: "cultural"
        }))
        .filter((x) => x.code && x.nameAr);

    const nextCur = { ...portalConfig.curriculum, [key]: updatedList };
    await saveCurriculumConfig(nextCur);
    await refreshAll();
    Swal.fire("تم تحديث اللائحة", "تم حفظ درجات ومواد هذا الصف والقسم بنجاح.", "success");
});

// ============================================================================
// 6. إعدادات المعهد وقاعدة بيانات Supabase السحابية
// ============================================================================
async function renderSettingsAndDbTab() {
    document.getElementById("set-inst-name").value = portalConfig.settings.instituteName || "";
    document.getElementById("set-year").value = portalConfig.settings.academicYear || "2025-2026";
    document.getElementById("set-director").value = portalConfig.settings.directorTitle || "مديرة المعهد";
    document.getElementById("set-req-code").value = String(portalConfig.settings.requireStudentCode !== false);

    const creds = getStoredSupabaseCreds();
    document.getElementById("sb-url-input").value = creds.url;
    document.getElementById("sb-key-input").value = creds.anonKey;

    try {
        const res = await fetch("supabase-schema.sql");
        if (res.ok) {
            document.getElementById("sql-preview-box").textContent = await res.text();
        }
    } catch (_) {
        // ignore offline fetch issues
    }
}

document.getElementById("general-settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await savePortalSettings({
        instituteName: document.getElementById("set-inst-name").value.trim(),
        academicYear: document.getElementById("set-year").value.trim(),
        directorTitle: document.getElementById("set-director").value.trim(),
        requireStudentCode: document.getElementById("set-req-code").value === "true"
    });
    await refreshAll();
    Swal.fire("تم الحفظ", "تم تحديث إعدادات المعهد العامة.", "success");
});

document.getElementById("save-test-sb-btn").addEventListener("click", async () => {
    const url = document.getElementById("sb-url-input").value.trim();
    const key = document.getElementById("sb-key-input").value.trim();
    if (!url || !key) {
        Swal.fire("تنبيه", "يرجى إدخال رابط المشروع والمفتاح العام أولاً.", "warning");
        return;
    }

    Swal.fire({ title: "جاري فحص الاتصال...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const result = await testSupabaseConnection(url, key);
    if (result.ok) {
        saveSupabaseCreds(url, key);
        await refreshAll();
        Swal.fire("متصل بنجاح!", "تم ربط الموقع بقاعدة بيانات Supabase السحابية بنجاح.", "success");
    } else {
        Swal.fire(
            "تعذر الاتصال بالجداول",
            `تأكد من تشغيل كود SQL داخل مشروع Supabase أولاً.\nتفاصيل: ${result.message}`,
            "error"
        );
    }
});

document.getElementById("sync-to-sb-btn").addEventListener("click", async () => {
    try {
        Swal.fire({ title: "جاري رفع ومزامنة البيانات...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const summary = await syncLocalStoreToSupabase();
        await refreshAll();
        Swal.fire(
            "اكتملت المزامنة السحابية!",
            `تم رفع ${summary.students} طالب، ${summary.teachers} معلم، و ${summary.scores} درجة إلى Supabase.`,
            "success"
        );
    } catch (err) {
        Swal.fire("خطأ في المزامنة", err.message, "error");
    }
});

document.getElementById("disconnect-sb-btn").addEventListener("click", async () => {
    clearSupabaseCreds();
    await refreshAll();
    Swal.fire("تم التبديل", "يعمل الموقع الآن على الوضع التفاعلي المحلي.", "info");
});

document.getElementById("reset-demo-btn").addEventListener("click", async () => {
    resetDemoData();
    await refreshAll();
    Swal.fire("تمت استعادة البيانات التجريبية", "تم تحميل النماذج التجريبية للصفوف الرابع والخامس والسادس.", "success");
});

document.getElementById("copy-sql-btn").addEventListener("click", async () => {
    const sqlText = document.getElementById("sql-preview-box").textContent;
    await navigator.clipboard.writeText(sqlText);
    Swal.fire({ title: "تم نسخ كود SQL", icon: "success", toast: true, position: "top-end", timer: 2000, showConfirmButton: false });
});

refreshAll();
