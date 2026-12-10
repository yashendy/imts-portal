// ============================================================================
// طبقة إدارة قاعدة البيانات المزدوجة (Supabase Cloud + Local Interactive Store)
// مخصصة للصفوف الرابع والخامس والسادس الابتدائي (عربي ولغات) - معهد IMTS
// ============================================================================

import { SUPABASE_CONFIG } from "./db-config.js";
import { GRADES_CATALOG, buildDefaultCurriculumConfig, getSubjectsForStudent, normalizeGradeId } from "./curriculum.js";

const STORAGE_KEY = "imts_portal_g456_v3";
const CONN_STORAGE_KEY = "imts_supabase_conn_v3";
const SESSION_KEY = "imts_staff_session_v3";

let supabaseClient = null;
let supabaseInitTried = false;

export function getStoredSupabaseCreds() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem(CONN_STORAGE_KEY) || "null");
    } catch (_) {
        saved = null;
    }
    const url = (saved?.url || SUPABASE_CONFIG.url || "").trim();
    const anonKey = (saved?.anonKey || SUPABASE_CONFIG.anonKey || "").trim();
    return { url, anonKey, isConfigured: Boolean(url && anonKey) };
}

export function saveSupabaseCreds(url, anonKey) {
    localStorage.setItem(CONN_STORAGE_KEY, JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }));
    supabaseClient = null;
    supabaseInitTried = false;
}

export function clearSupabaseCreds() {
    localStorage.removeItem(CONN_STORAGE_KEY);
    supabaseClient = null;
    supabaseInitTried = false;
}

async function getSupabase() {
    const { url, anonKey, isConfigured } = getStoredSupabaseCreds();
    if (!isConfigured) return null;
    if (supabaseClient) return supabaseClient;
    if (supabaseInitTried && !supabaseClient) return null;

    supabaseInitTried = true;
    try {
        const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
        supabaseClient = createClient(url, anonKey);
        return supabaseClient;
    } catch (err) {
        console.error("تعذر تحميل مكتبة Supabase:", err);
        return null;
    }
}

export async function testSupabaseConnection(testUrl, testKey) {
    try {
        const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
        const client = createClient(testUrl.trim(), testKey.trim());
        const { error } = await client.from("app_settings").select("key").limit(1);
        if (error) return { ok: false, message: error.message };
        return { ok: true, message: "تم الاتصال بقاعدة بيانات Supabase بنجاح!" };
    } catch (err) {
        return { ok: false, message: err.message || "تعذر الوصول إلى الرابط المحدد" };
    }
}

// ============================================================================
// بيانات أولية واقعية للصفوف الرابع والخامس والسادس الابتدائي (عربي ولغات)
// ============================================================================
function buildInitialSeedStore() {
    const curriculum = buildDefaultCurriculumConfig();

    const settings = {
        instituteName: "معهد الدراسات الإدارية والفنية",
        instituteShort: "I.M.T.S",
        academicYear: "2025-2026",
        directorTitle: "مديرة المعهد",
        requireStudentCode: true
    };

    const exams = [
        { id: "oct_2025", name: "اختبار شهر أكتوبر", academicYear: "2025-2026", term: "الفصل الدراسي الأول", status: "published", sortOrder: 1 },
        { id: "nov_2025", name: "اختبار شهر نوفمبر", academicYear: "2025-2026", term: "الفصل الدراسي الأول", status: "published", sortOrder: 2 },
        { id: "term2_2026", name: "اختبارات الفصل الدراسي الثاني", academicYear: "2025-2026", term: "الفصل الدراسي الثاني", status: "published", sortOrder: 3 },
        { id: "apr_2026", name: "اختبار المتابعة الشهري (مفتوح للرصد)", academicYear: "2025-2026", term: "الفصل الدراسي الثاني", status: "open", sortOrder: 4 }
    ];

    const staffUsers = [
        {
            id: "staff_admin",
            email: "admin@imts.edu.eg",
            passwordHash: "admin123",
            name: "إدارة معهد IMTS",
            role: "admin",
            assignedGrades: GRADES_CATALOG.map((g) => g.id),
            assignedSubjects: ["*"],
            isActive: true
        },
        {
            id: "staff_math",
            email: "math@imts.edu.eg",
            passwordHash: "123456",
            name: "أ. محمود عبد الرحمن (الرياضيات / Math & ICT)",
            role: "teacher",
            assignedGrades: ["p4", "p5", "p6"],
            assignedSubjects: ["math", "technology"],
            isActive: true
        },
        {
            id: "staff_arabic",
            email: "arabic@imts.edu.eg",
            passwordHash: "123456",
            name: "أ. سارة الشناوي (اللغة العربية والدراسات والدين)",
            role: "teacher",
            assignedGrades: ["p4", "p5", "p6"],
            assignedSubjects: ["arabic", "social", "religion", "skills"],
            isActive: true
        },
        {
            id: "staff_lang",
            email: "english@imts.edu.eg",
            passwordHash: "123456",
            name: "أ. نهى المنياوي (English & Science & المستوى الرفيع)",
            role: "teacher",
            assignedGrades: ["p4", "p5", "p6"],
            assignedSubjects: ["english", "science", "highlevel"],
            isActive: true
        }
    ];

    const students = [
        {
            seatNumber: "401",
            secretCode: "4010",
            name: "ياسين أحمد محمد الشافعي",
            gender: "ذكر",
            religionType: "مسلم",
            gradeId: "p4",
            system: "عربي",
            className: "4/أ",
            parentPhone: "201001234567",
            isActive: true,
            holdReason: ""
        },
        {
            seatNumber: "402",
            secretCode: "4020",
            name: "ليان وائل مصطفى كامل",
            gender: "أنثى",
            religionType: "مسلم",
            gradeId: "p4",
            system: "لغات",
            className: "4/L",
            parentPhone: "201099887766",
            isActive: true,
            holdReason: ""
        },
        {
            seatNumber: "501",
            secretCode: "5010",
            name: "مريم خالد إبراهيم حسن",
            gender: "أنثى",
            religionType: "مسلم",
            gradeId: "p5",
            system: "لغات",
            className: "5/L",
            parentPhone: "201009876543",
            isActive: true,
            holdReason: ""
        },
        {
            seatNumber: "502",
            secretCode: "5020",
            name: "زياد سامح عبد اللطيف",
            gender: "ذكر",
            religionType: "مسلم",
            gradeId: "p5",
            system: "عربي",
            className: "5/أ",
            parentPhone: "201112223344",
            isActive: true,
            holdReason: ""
        },
        {
            seatNumber: "601",
            secretCode: "6010",
            name: "عمر طارق عبد العزيز",
            gender: "ذكر",
            religionType: "مسلم",
            gradeId: "p6",
            system: "عربي",
            className: "6/أ",
            parentPhone: "201223344556",
            isActive: true,
            holdReason: ""
        },
        {
            seatNumber: "602",
            secretCode: "6020",
            name: "نورسين محمد فؤاد المنشاوي",
            gender: "أنثى",
            religionType: "مسيحي",
            gradeId: "p6",
            system: "لغات",
            className: "6/L",
            parentPhone: "201554433221",
            isActive: true,
            holdReason: ""
        }
    ];

    const scores = {};
    const putScores = (examId, seatNumber, map, teacherName = "كنترول المعهد") => {
        Object.entries(map).forEach(([subjectCode, val]) => {
            const id = `${examId}__${seatNumber}__${subjectCode}`;
            scores[id] = {
                id,
                examId,
                seatNumber,
                subjectCode,
                scoreValue: String(val),
                teacherId: "staff_admin",
                teacherName,
                updatedAt: new Date().toISOString()
            };
        });
    };

    // 401 - رابع ابتدائي عربي (عربي 20، رياضيات 15، إنجليزي 20، علوم 20، دراسات 20، دين 20، تكنولوجيا 15)
    putScores("oct_2025", "401", { arabic: 16, math: 12, english: 15, science: 17, social: 16, religion: 18, technology: 13, skills: 13 });
    putScores("nov_2025", "401", { arabic: 17, math: 13, english: 17, science: 18, social: 17, religion: 19, technology: 14, skills: 14 });
    putScores("term2_2026", "401", { arabic: 19, math: 15, english: 18, science: 19, social: 18, religion: 20, technology: 15, skills: 14 });

    // 402 - رابع ابتدائي لغات (عربي 20، Math 20، English 20، Science 20، دراسات 20، دين 20، ICT 20، High Level 20)
    putScores("oct_2025", "402", { arabic: 17, math: 17, english: 18, science: 17, social: 16, religion: 18, technology: 18, highlevel: 18, skills: 14 });
    putScores("nov_2025", "402", { arabic: 18, math: 18, english: 19, science: 18, social: 17, religion: 19, technology: 19, highlevel: 19, skills: 14 });
    putScores("term2_2026", "402", { arabic: 19, math: 19, english: 20, science: 20, social: 18, religion: 20, technology: 20, highlevel: 20, skills: 15 });

    // 501 - خامس ابتدائي لغات (Math 25, English 25, Science 25, الباقي 20 - تطور كبير للحصول على وسام التطور المستمر!)
    putScores("oct_2025", "501", { arabic: 15, math: 18, english: 19, science: 18, social: 15, religion: 17, technology: 16, highlevel: 16, skills: 13 });
    putScores("nov_2025", "501", { arabic: 17, math: 21, english: 22, science: 21, social: 17, religion: 18, technology: 18, highlevel: 18, skills: 14 });
    putScores("term2_2026", "501", { arabic: 19, math: 25, english: 24, science: 25, social: 19, religion: 20, technology: 20, highlevel: 20, skills: 15 });

    // 502 - خامس ابتدائي عربي (كل المواد من 20 - تراجع ليظهر في رادار الإنذار المبكر للإدارة والمعلم!)
    putScores("oct_2025", "502", { arabic: 17, math: 16, english: 15, science: 16, social: 15, religion: 18, technology: 16, skills: 13 });
    putScores("nov_2025", "502", { arabic: 14, math: 12, english: 12, science: 13, social: 13, religion: 16, technology: 14, skills: 12 });
    putScores("term2_2026", "502", { arabic: 11, math: 8, english: 9, science: 11, social: 12, religion: 15, technology: 11, skills: 11 });

    // 601 - سادس ابتدائي عربي (رياضيات 15، باقي المواد 20)
    putScores("oct_2025", "601", { arabic: 16, math: 13, english: 15, science: 18, social: 16, religion: 18, technology: 18, skills: 13 });
    putScores("nov_2025", "601", { arabic: 17, math: 14, english: 16, science: 19, social: 17, religion: 19, technology: 19, skills: 14 });
    putScores("term2_2026", "601", { arabic: 18, math: 15, english: 17, science: 20, social: 18, religion: 19, technology: 20, skills: 14 });

    // 602 - سادس ابتدائي لغات (English 25، الباقي 20 - مسيحية لا يظهر لها الدين في الشهادة تلقائياً كما في النظام الأصلي)
    putScores("oct_2025", "602", { arabic: 18, math: 17, english: 22, science: 18, social: 17, technology: 18, highlevel: 18, skills: 14 });
    putScores("nov_2025", "602", { arabic: 19, math: 18, english: 24, science: 19, social: 18, technology: 19, highlevel: 19, skills: 15 });
    putScores("term2_2026", "602", { arabic: 20, math: 19, english: 25, science: 19, social: 19, technology: 20, highlevel: 20, skills: 15 });

    return {
        settings,
        curriculum,
        exams,
        staffUsers,
        students,
        scores,
        submissions: {}
    };
}

function readLocalStore() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.students && parsed.exams && parsed.curriculum) {
                return parsed;
            }
        }
    } catch (e) {
        console.warn("إعادة تهيئة البيانات المحلية:", e);
    }
    const seeded = buildInitialSeedStore();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
}

function writeLocalStore(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function resetDemoData() {
    const seeded = buildInitialSeedStore();
    writeLocalStore(seeded);
    return seeded;
}

export async function getConnectionMode() {
    const sb = await getSupabase();
    return sb ? "supabase" : "local";
}

// ============================================================================
// مصادقة الكادر التعليمي (الإدارة والمعلمين)
// ============================================================================
export async function loginStaff(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "").trim();

    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb
            .from("staff_users")
            .select("*")
            .ilike("email", cleanEmail)
            .maybeSingle();

        if (error) throw new Error("خطأ في الاتصال بقاعدة البيانات: " + error.message);
        if (!data || data.password_hash !== cleanPass || !data.is_active) {
            throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة");
        }
        const sessionUser = {
            id: data.id,
            email: data.email,
            name: data.name,
            role: data.role,
            assignedGrades: data.assigned_grades || [],
            assignedSubjects: data.assigned_subjects || []
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
        return sessionUser;
    }

    const store = readLocalStore();
    const user = store.staffUsers.find(
        (u) => u.email.toLowerCase() === cleanEmail && u.passwordHash === cleanPass && u.isActive !== false
    );
    if (!user) {
        throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    }
    const sessionUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        assignedGrades: user.assignedGrades || [],
        assignedSubjects: user.assignedSubjects || []
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    return sessionUser;
}

export function getCurrentStaffSession() {
    try {
        return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    } catch (_) {
        return null;
    }
}

export function logoutStaff() {
    sessionStorage.removeItem(SESSION_KEY);
}

// ============================================================================
// الإعدادات والمناهج (Settings & Curriculum)
// ============================================================================
export async function getPortalConfig() {
    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb.from("app_settings").select("*");
        if (!error && data && data.length > 0) {
            const map = {};
            data.forEach((r) => { map[r.key] = r.value; });
            return {
                settings: map.settings || buildInitialSeedStore().settings,
                curriculum: map.curriculum || buildDefaultCurriculumConfig()
            };
        }
    }
    const store = readLocalStore();
    return { settings: store.settings, curriculum: store.curriculum };
}

export async function savePortalSettings(newSettings) {
    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("app_settings").upsert({
            key: "settings",
            value: newSettings,
            updated_at: new Date().toISOString()
        });
        if (error) throw new Error(error.message);
    }
    const store = readLocalStore();
    store.settings = { ...store.settings, ...newSettings };
    writeLocalStore(store);
    return store.settings;
}

export async function saveCurriculumConfig(newCurriculum) {
    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("app_settings").upsert({
            key: "curriculum",
            value: newCurriculum,
            updated_at: new Date().toISOString()
        });
        if (error) throw new Error(error.message);
    }
    const store = readLocalStore();
    store.curriculum = newCurriculum;
    writeLocalStore(store);
    return store.curriculum;
}

// ============================================================================
// إدارة الاختبارات (Exams)
// ============================================================================
export async function listExams() {
    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb.from("exams").select("*").order("sort_order", { ascending: true });
        if (!error && data) {
            return data.map((e) => ({
                id: e.id,
                name: e.name,
                academicYear: e.academic_year,
                term: e.term,
                status: e.status,
                sortOrder: e.sort_order
            }));
        }
    }
    const store = readLocalStore();
    return [...store.exams].sort((a, b) => (a.sortOrder || 1) - (b.sortOrder || 1));
}

export async function upsertExam(exam) {
    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("exams").upsert({
            id: exam.id,
            name: exam.name,
            academic_year: exam.academicYear || "2025-2026",
            term: exam.term || "الفصل الدراسي الثاني",
            status: exam.status || "open",
            sort_order: Number(exam.sortOrder || 1)
        });
        if (error) throw new Error(error.message);
    }
    const store = readLocalStore();
    const idx = store.exams.findIndex((x) => x.id === exam.id);
    if (idx >= 0) store.exams[idx] = { ...store.exams[idx], ...exam };
    else store.exams.push(exam);
    writeLocalStore(store);
    return exam;
}

export async function deleteExam(examId) {
    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("exams").delete().eq("id", examId);
        if (error) throw new Error(error.message);
    }
    const store = readLocalStore();
    store.exams = store.exams.filter((e) => e.id !== examId);
    Object.keys(store.scores).forEach((k) => {
        if (store.scores[k].examId === examId) delete store.scores[k];
    });
    writeLocalStore(store);
}

// ============================================================================
// إدارة المعلمين والكادر التعليمي (Teachers & Admins)
// ============================================================================
export async function listStaffUsers() {
    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb.from("staff_users").select("*").order("created_at", { ascending: true });
        if (!error && data) {
            return data.map((u) => ({
                id: u.id,
                email: u.email,
                passwordHash: u.password_hash,
                name: u.name,
                role: u.role,
                assignedGrades: u.assigned_grades || [],
                assignedSubjects: u.assigned_subjects || [],
                isActive: u.is_active
            }));
        }
    }
    return readLocalStore().staffUsers;
}

export async function upsertStaffUser(user) {
    const clean = {
        id: user.id || `staff_${Date.now()}`,
        email: String(user.email).trim().toLowerCase(),
        passwordHash: String(user.passwordHash || "123456").trim(),
        name: String(user.name).trim(),
        role: user.role || "teacher",
        assignedGrades: user.assignedGrades || [],
        assignedSubjects: user.assignedSubjects || [],
        isActive: user.isActive !== false
    };

    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("staff_users").upsert({
            id: clean.id,
            email: clean.email,
            password_hash: clean.passwordHash,
            name: clean.name,
            role: clean.role,
            assigned_grades: clean.assignedGrades,
            assigned_subjects: clean.assignedSubjects,
            is_active: clean.isActive
        });
        if (error) throw new Error(error.message);
    }

    const store = readLocalStore();
    const idx = store.staffUsers.findIndex((u) => u.id === clean.id || u.email === clean.email);
    if (idx >= 0) store.staffUsers[idx] = { ...store.staffUsers[idx], ...clean };
    else store.staffUsers.push(clean);
    writeLocalStore(store);
    return clean;
}

export async function deleteStaffUser(staffId) {
    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("staff_users").delete().eq("id", staffId);
        if (error) throw new Error(error.message);
    }
    const store = readLocalStore();
    store.staffUsers = store.staffUsers.filter((u) => u.id !== staffId);
    writeLocalStore(store);
}

// ============================================================================
// إدارة الطلاب (الصفوف الرابع والخامس والسادس الابتدائي)
// ============================================================================
function mapDbStudent(s) {
    return {
        seatNumber: s.seat_number,
        secretCode: s.secret_code || "1234",
        name: s.name,
        gender: s.gender || "ذكر",
        religionType: s.religion_type || "مسلم",
        gradeId: normalizeGradeId(s.grade_id),
        system: s.system === "لغات" ? "لغات" : "عربي",
        className: s.class_name || "أ",
        parentPhone: s.parent_phone || "",
        isActive: s.is_active !== false,
        holdReason: s.hold_reason || ""
    };
}

export async function listStudents(filterGradeId = "") {
    const sb = await getSupabase();
    if (sb) {
        let q = sb.from("students").select("*").order("seat_number", { ascending: true });
        if (filterGradeId) q = q.eq("grade_id", filterGradeId);
        const { data, error } = await q;
        if (!error && data) return data.map(mapDbStudent);
    }
    const store = readLocalStore();
    const list = filterGradeId ? store.students.filter((s) => s.gradeId === filterGradeId) : store.students;
    return [...list].sort((a, b) => String(a.seatNumber).localeCompare(String(b.seatNumber), "ar", { numeric: true }));
}

export async function getStudentBySeat(seatNumber) {
    const cleanSeat = String(seatNumber || "").trim();
    if (!cleanSeat) return null;

    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb.from("students").select("*").eq("seat_number", cleanSeat).maybeSingle();
        if (!error && data) return mapDbStudent(data);
        return null;
    }
    const store = readLocalStore();
    return store.students.find((s) => String(s.seatNumber) === cleanSeat) || null;
}

export async function upsertStudentsBulk(studentsArray) {
    const normalized = studentsArray
        .map((s) => ({
            seatNumber: String(s.seatNumber).trim(),
            secretCode: String(s.secretCode || `${s.seatNumber}0`).trim(),
            name: String(s.name || "").trim(),
            gender: s.gender === "أنثى" ? "أنثى" : "ذكر",
            religionType: s.religionType || "مسلم",
            gradeId: normalizeGradeId(s.gradeId),
            system: String(s.system || "").includes("لغات") ? "لغات" : "عربي",
            className: s.className || "أ",
            parentPhone: String(s.parentPhone || "").trim(),
            isActive: s.isActive !== false,
            holdReason: s.holdReason || ""
        }))
        .filter((s) => s.seatNumber && s.name);

    const sb = await getSupabase();
    if (sb && normalized.length) {
        const rows = normalized.map((s) => ({
            seat_number: s.seatNumber,
            secret_code: s.secretCode,
            name: s.name,
            gender: s.gender,
            religion_type: s.religionType,
            grade_id: s.gradeId,
            system: s.system,
            track: "عام",
            class_name: s.className,
            parent_phone: s.parentPhone,
            is_active: s.isActive,
            hold_reason: s.holdReason,
            updated_at: new Date().toISOString()
        }));
        const { error } = await sb.from("students").upsert(rows);
        if (error) throw new Error(error.message);
    }

    const store = readLocalStore();
    normalized.forEach((st) => {
        const idx = store.students.findIndex((x) => x.seatNumber === st.seatNumber);
        if (idx >= 0) store.students[idx] = { ...store.students[idx], ...st };
        else store.students.push(st);
    });
    writeLocalStore(store);
    return normalized.length;
}

export async function deleteStudent(seatNumber) {
    const cleanSeat = String(seatNumber || "").trim();
    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("students").delete().eq("seat_number", cleanSeat);
        if (error) throw new Error(error.message);
    }
    const store = readLocalStore();
    store.students = store.students.filter((s) => s.seatNumber !== cleanSeat);
    Object.keys(store.scores).forEach((k) => {
        if (store.scores[k].seatNumber === cleanSeat) delete store.scores[k];
    });
    writeLocalStore(store);
}

// ============================================================================
// إدارة الدرجات المعزولة بالمادة والاختبار (Subject-Isolated Scores)
// ============================================================================
export async function getScoresForExam(examId) {
    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb.from("scores").select("*").eq("exam_id", examId);
        if (!error && data) {
            const map = {};
            data.forEach((r) => {
                if (!map[r.seat_number]) map[r.seat_number] = {};
                map[r.seat_number][r.subject_code] = r.score_value === "غ" ? "غ" : Number(r.score_value);
            });
            return map;
        }
    }
    const store = readLocalStore();
    const map = {};
    Object.values(store.scores).forEach((r) => {
        if (r.examId === examId) {
            if (!map[r.seatNumber]) map[r.seatNumber] = {};
            map[r.seatNumber][r.subjectCode] = r.scoreValue === "غ" ? "غ" : Number(r.scoreValue);
        }
    });
    return map;
}

export async function getAllScoresForStudent(seatNumber) {
    const cleanSeat = String(seatNumber || "").trim();
    const sb = await getSupabase();
    if (sb) {
        const { data, error } = await sb.from("scores").select("*").eq("seat_number", cleanSeat);
        if (!error && data) {
            const byExam = {};
            data.forEach((r) => {
                if (!byExam[r.exam_id]) byExam[r.exam_id] = {};
                byExam[r.exam_id][r.subject_code] = r.score_value === "غ" ? "غ" : Number(r.score_value);
            });
            return byExam;
        }
    }
    const store = readLocalStore();
    const byExam = {};
    Object.values(store.scores).forEach((r) => {
        if (r.seatNumber === cleanSeat) {
            if (!byExam[r.examId]) byExam[r.examId] = {};
            byExam[r.examId][r.subjectCode] = r.scoreValue === "غ" ? "غ" : Number(r.scoreValue);
        }
    });
    return byExam;
}

export async function saveIsolatedScores(entries, teacherInfo = { id: "admin", name: "الإدارة" }) {
    const cleanEntries = entries
        .filter((e) => e.examId && e.seatNumber && e.subjectCode && e.scoreValue !== "" && e.scoreValue !== null && e.scoreValue !== undefined)
        .map((e) => {
            const raw = String(e.scoreValue).trim();
            const val = raw === "غ" ? "غ" : String(Number(raw));
            return {
                id: `${e.examId}__${e.seatNumber}__${e.subjectCode}`,
                examId: e.examId,
                seatNumber: String(e.seatNumber).trim(),
                subjectCode: e.subjectCode,
                scoreValue: val,
                teacherId: teacherInfo.id || "",
                teacherName: teacherInfo.name || "",
                updatedAt: new Date().toISOString()
            };
        });

    if (!cleanEntries.length) return 0;

    const sb = await getSupabase();
    if (sb) {
        const rows = cleanEntries.map((r) => ({
            id: r.id,
            exam_id: r.examId,
            seat_number: r.seatNumber,
            subject_code: r.subjectCode,
            score_value: r.scoreValue,
            teacher_id: r.teacherId,
            teacher_name: r.teacherName,
            updated_at: r.updatedAt
        }));
        const { error } = await sb.from("scores").upsert(rows);
        if (error) throw new Error(error.message);
    }

    const store = readLocalStore();
    cleanEntries.forEach((r) => {
        store.scores[r.id] = r;
    });
    writeLocalStore(store);
    return cleanEntries.length;
}

// ============================================================================
// تسليمات واعتماد مواد المعلمين (Subject Submissions Workflow)
// ============================================================================
export async function listSubmissions(examId = "") {
    const sb = await getSupabase();
    if (sb) {
        let q = sb.from("subject_submissions").select("*");
        if (examId) q = q.eq("exam_id", examId);
        const { data, error } = await q;
        if (!error && data) {
            const map = {};
            data.forEach((s) => {
                map[s.id] = {
                    id: s.id,
                    examId: s.exam_id,
                    gradeId: s.grade_id,
                    subjectCode: s.subject_code,
                    teacherId: s.teacher_id,
                    teacherName: s.teacher_name,
                    status: s.status,
                    submittedAt: s.submitted_at
                };
            });
            return map;
        }
    }
    const store = readLocalStore();
    const all = store.submissions || {};
    if (!examId) return all;
    const filtered = {};
    Object.values(all).forEach((s) => {
        if (s.examId === examId) filtered[s.id] = s;
    });
    return filtered;
}

export async function setSubmissionStatus({ examId, gradeId, subjectCode, teacherId, teacherName, status }) {
    const id = `${examId}__${gradeId}__${subjectCode}`;
    const record = {
        id,
        examId,
        gradeId,
        subjectCode,
        teacherId: teacherId || "",
        teacherName: teacherName || "",
        status,
        submittedAt: new Date().toISOString()
    };

    const sb = await getSupabase();
    if (sb) {
        const { error } = await sb.from("subject_submissions").upsert({
            id: record.id,
            exam_id: record.examId,
            grade_id: record.gradeId,
            subject_code: record.subjectCode,
            teacher_id: record.teacherId,
            teacher_name: record.teacherName,
            status: record.status,
            submitted_at: record.submittedAt
        });
        if (error) throw new Error(error.message);
    }

    const store = readLocalStore();
    if (!store.submissions) store.submissions = {};
    store.submissions[id] = record;
    writeLocalStore(store);
    return record;
}

// ============================================================================
// مزامنة كاملة من الوضع المحلي إلى Supabase بضغطة زر واحدة
// ============================================================================
export async function syncLocalStoreToSupabase() {
    const sb = await getSupabase();
    if (!sb) throw new Error("يرجى حفظ رابط ومفتاح Supabase أولاً");

    const store = readLocalStore();

    const { error: e1 } = await sb.from("app_settings").upsert([
        { key: "settings", value: store.settings, updated_at: new Date().toISOString() },
        { key: "curriculum", value: store.curriculum, updated_at: new Date().toISOString() }
    ]);
    if (e1) throw new Error("جدول الإعدادات: " + e1.message);

    if (store.exams.length) {
        const { error: e2 } = await sb.from("exams").upsert(
            store.exams.map((x) => ({
                id: x.id,
                name: x.name,
                academic_year: x.academicYear,
                term: x.term,
                status: x.status,
                sort_order: x.sortOrder || 1
            }))
        );
        if (e2) throw new Error("جدول الاختبارات: " + e2.message);
    }

    if (store.staffUsers.length) {
        const { error: e3 } = await sb.from("staff_users").upsert(
            store.staffUsers.map((u) => ({
                id: u.id,
                email: u.email,
                password_hash: u.passwordHash,
                name: u.name,
                role: u.role,
                assigned_grades: u.assignedGrades,
                assigned_subjects: u.assignedSubjects,
                is_active: u.isActive !== false
            }))
        );
        if (e3) throw new Error("جدول المعلمين: " + e3.message);
    }

    if (store.students.length) {
        const { error: e4 } = await sb.from("students").upsert(
            store.students.map((s) => ({
                seat_number: s.seatNumber,
                secret_code: s.secretCode,
                name: s.name,
                gender: s.gender,
                religion_type: s.religionType,
                grade_id: s.gradeId,
                system: s.system,
                track: "عام",
                class_name: s.className || "أ",
                parent_phone: s.parentPhone,
                is_active: s.isActive !== false,
                hold_reason: s.holdReason || ""
            }))
        );
        if (e4) throw new Error("جدول الطلاب: " + e4.message);
    }

    const scoreValues = Object.values(store.scores);
    if (scoreValues.length) {
        const { error: e5 } = await sb.from("scores").upsert(
            scoreValues.map((r) => ({
                id: r.id,
                exam_id: r.examId,
                seat_number: r.seatNumber,
                subject_code: r.subjectCode,
                score_value: String(r.scoreValue),
                teacher_id: r.teacherId || "",
                teacher_name: r.teacherName || ""
            }))
        );
        if (e5) throw new Error("جدول الدرجات: " + e5.message);
    }

    return {
        students: store.students.length,
        teachers: store.staffUsers.length,
        exams: store.exams.length,
        scores: scoreValues.length
    };
}

// توليد بصمة تحقق رسمية للشهادة (QR Verification Signature)
export function computeCertificateCode(seatNumber, examId, totalObtained) {
    const raw = `IMTS456|${seatNumber}|${examId}|${totalObtained}|2026`;
    let hash = 2166136261;
    for (let i = 0; i < raw.length; i++) {
        hash ^= raw.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, "0").slice(0, 6);
    return `IMTS-${seatNumber}-${hex}`;
}

// حساب رادار الإنذار المبكر للإدارة والمعلم (Early Warning Radar)
export async function computeEarlyWarningAlerts() {
    const [config, exams, students] = await Promise.all([
        getPortalConfig(),
        listExams(),
        listStudents()
    ]);

    const publishedExams = exams.filter((e) => e.status === "published" || e.status === "review");
    if (publishedExams.length === 0) return [];

    const examScoreMaps = {};
    for (const ex of publishedExams) {
        examScoreMaps[ex.id] = await getScoresForExam(ex.id);
    }

    const alerts = [];

    students.forEach((st) => {
        const subjects = getSubjectsForStudent(config.curriculum, st.gradeId, st.system, st.religionType);
        const coreSubs = subjects.filter((s) => s.inTotal);
        if (!coreSubs.length) return;

        const history = [];
        publishedExams.forEach((ex) => {
            const stScores = examScoreMaps[ex.id]?.[st.seatNumber];
            if (!stScores) return;
            let obt = 0;
            let max = 0;
            const weakSubjects = [];
            coreSubs.forEach((sub) => {
                const v = stScores[sub.code];
                if (v !== undefined) {
                    const num = v === "غ" ? 0 : Number(v);
                    obt += num;
                    max += Number(sub.max);
                    if (v === "غ" || num < Number(sub.min)) {
                        weakSubjects.push(sub.displayName);
                    }
                }
            });
            if (max > 0) {
                history.push({
                    examId: ex.id,
                    examName: ex.name,
                    pct: Math.round((obt / max) * 100),
                    weakSubjects
                });
            }
        });

        if (!history.length) return;
        const latest = history[history.length - 1];
        const prev = history.length >= 2 ? history[history.length - 2] : null;
        const drop = prev ? prev.pct - latest.pct : 0;

        if (drop >= 7 || latest.weakSubjects.length > 0 || latest.pct < 55) {
            alerts.push({
                student: st,
                latestExam: latest.examName,
                latestPct: latest.pct,
                prevPct: prev ? prev.pct : null,
                drop,
                weakSubjects: latest.weakSubjects,
                severity: latest.pct < 55 || latest.weakSubjects.length >= 2 ? "high" : "medium"
            });
        }
    });

    return alerts.sort((a, b) => (b.severity === "high") - (a.severity === "high") || b.drop - a.drop);
}
