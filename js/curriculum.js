// ============================================================================
// هيكل المنهج المصري المعتمد - المرحلة الابتدائية العليا (الرابع، الخامس، السادس)
// معهد الدراسات الإدارية والفنية (I.M.T.S) - تمايز كامل بين قسمي العربي واللغات
// ============================================================================

export const GRADES_CATALOG = [
    { id: "p4", shortName: "الرابع", name: "الصف الرابع الابتدائي", stage: "المرحلة الابتدائية", badgeColor: "#0284c7", order: 4 },
    { id: "p5", shortName: "الخامس", name: "الصف الخامس الابتدائي", stage: "المرحلة الابتدائية", badgeColor: "#0d9488", order: 5 },
    { id: "p6", shortName: "السادس", name: "الصف السادس الابتدائي", stage: "المرحلة الابتدائية", badgeColor: "#d97706", order: 6 }
];

// القوالب الافتراضية للمواد والدرجات المتمايزة (عربي / لغات) للصفوف الرابع والخامس والسادس
// قابلة للتعديل الكامل من لوحة الإدارة دون تعديل الكود
export function buildDefaultCurriculumConfig() {
    return {
        "p4__عربي": [
            { code: "arabic", nameAr: "اللغة العربية", nameLang: "اللغة العربية", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "math", nameAr: "الرياضيات", nameLang: "Math", max: 15, min: 7.5, inTotal: true, category: "scientific" },
            { code: "english", nameAr: "اللغة الإنجليزية", nameLang: "English", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "science", nameAr: "العلوم", nameLang: "Science", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "social", nameAr: "الدراسات الاجتماعية", nameLang: "الدراسات الاجتماعية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "religion", nameAr: "التربية الدينية", nameLang: "التربية الدينية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "technology", nameAr: "تكنولوجيا المعلومات", nameLang: "ICT", max: 15, min: 7.5, inTotal: true, category: "scientific" },
            { code: "skills", nameAr: "المهارات المهنية", nameLang: "المهارات المهنية", max: 15, min: 7.5, inTotal: false, category: "cultural" }
        ],
        "p4__لغات": [
            { code: "arabic", nameAr: "اللغة العربية", nameLang: "اللغة العربية", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "math", nameAr: "الرياضيات", nameLang: "Math", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "english", nameAr: "اللغة الإنجليزية", nameLang: "English", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "science", nameAr: "العلوم", nameLang: "Science", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "social", nameAr: "الدراسات الاجتماعية", nameLang: "الدراسات الاجتماعية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "religion", nameAr: "التربية الدينية", nameLang: "التربية الدينية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "technology", nameAr: "تكنولوجيا المعلومات", nameLang: "ICT", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "highlevel", nameAr: "المستوى الرفيع", nameLang: "High Level", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "skills", nameAr: "المهارات المهنية", nameLang: "Professional Skills", max: 15, min: 7.5, inTotal: false, category: "cultural" }
        ],
        "p5__عربي": [
            { code: "arabic", nameAr: "اللغة العربية", nameLang: "اللغة العربية", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "math", nameAr: "الرياضيات", nameLang: "Math", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "english", nameAr: "اللغة الإنجليزية", nameLang: "English", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "science", nameAr: "العلوم", nameLang: "Science", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "social", nameAr: "الدراسات الاجتماعية", nameLang: "الدراسات الاجتماعية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "religion", nameAr: "التربية الدينية", nameLang: "التربية الدينية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "technology", nameAr: "تكنولوجيا المعلومات", nameLang: "ICT", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "skills", nameAr: "المهارات المهنية", nameLang: "المهارات المهنية", max: 15, min: 7.5, inTotal: false, category: "cultural" }
        ],
        "p5__لغات": [
            { code: "arabic", nameAr: "اللغة العربية", nameLang: "اللغة العربية", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "math", nameAr: "الرياضيات", nameLang: "Math", max: 25, min: 12.5, inTotal: true, category: "scientific" },
            { code: "english", nameAr: "اللغة الإنجليزية", nameLang: "English", max: 25, min: 12.5, inTotal: true, category: "linguistic" },
            { code: "science", nameAr: "العلوم", nameLang: "Science", max: 25, min: 12.5, inTotal: true, category: "scientific" },
            { code: "social", nameAr: "الدراسات الاجتماعية", nameLang: "الدراسات الاجتماعية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "religion", nameAr: "التربية الدينية", nameLang: "التربية الدينية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "technology", nameAr: "تكنولوجيا المعلومات", nameLang: "ICT", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "highlevel", nameAr: "المستوى الرفيع", nameLang: "High Level", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "skills", nameAr: "المهارات المهنية", nameLang: "Professional Skills", max: 15, min: 7.5, inTotal: false, category: "cultural" }
        ],
        "p6__عربي": [
            { code: "arabic", nameAr: "اللغة العربية", nameLang: "اللغة العربية", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "math", nameAr: "الرياضيات", nameLang: "Math", max: 15, min: 7.5, inTotal: true, category: "scientific" },
            { code: "english", nameAr: "اللغة الإنجليزية", nameLang: "English", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "science", nameAr: "العلوم", nameLang: "Science", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "social", nameAr: "الدراسات الاجتماعية", nameLang: "الدراسات الاجتماعية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "religion", nameAr: "التربية الدينية", nameLang: "التربية الدينية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "technology", nameAr: "تكنولوجيا المعلومات", nameLang: "ICT", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "skills", nameAr: "المهارات المهنية", nameLang: "المهارات المهنية", max: 15, min: 7.5, inTotal: false, category: "cultural" }
        ],
        "p6__لغات": [
            { code: "arabic", nameAr: "اللغة العربية", nameLang: "اللغة العربية", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "math", nameAr: "الرياضيات", nameLang: "Math", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "english", nameAr: "اللغة الإنجليزية", nameLang: "English", max: 25, min: 12.5, inTotal: true, category: "linguistic" },
            { code: "science", nameAr: "العلوم", nameLang: "Science", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "social", nameAr: "الدراسات الاجتماعية", nameLang: "الدراسات الاجتماعية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "religion", nameAr: "التربية الدينية", nameLang: "التربية الدينية", max: 20, min: 10, inTotal: true, category: "cultural" },
            { code: "technology", nameAr: "تكنولوجيا المعلومات", nameLang: "ICT", max: 20, min: 10, inTotal: true, category: "scientific" },
            { code: "highlevel", nameAr: "المستوى الرفيع", nameLang: "High Level", max: 20, min: 10, inTotal: true, category: "linguistic" },
            { code: "skills", nameAr: "المهارات المهنية", nameLang: "Professional Skills", max: 15, min: 7.5, inTotal: false, category: "cultural" }
        ]
    };
}

export function getGradeMeta(gradeId) {
    return GRADES_CATALOG.find((g) => g.id === normalizeGradeId(gradeId)) || GRADES_CATALOG[0];
}

export function getSubjectsForStudent(curriculumConfig, gradeId, system = "عربي", religionType = "مسلم") {
    const gid = normalizeGradeId(gradeId);
    const sys = system === "لغات" ? "لغات" : "عربي";
    const key = `${gid}__${sys}`;
    const defaults = buildDefaultCurriculumConfig();
    const list = (curriculumConfig && curriculumConfig[key]) || defaults[key] || defaults["p4__عربي"];

    return list
        .filter((sub) => {
            if (sub.code === "highlevel" && sys !== "لغات") return false;
            if (sub.code === "religion" && (religionType === "مسيحي" || religionType === "معفى")) return false;
            return true;
        })
        .map((sub) => ({
            ...sub,
            displayName: sys === "لغات" && sub.nameLang ? sub.nameLang : sub.nameAr
        }));
}

export function getGeneralAppreciation(percentage) {
    if (percentage >= 85) return { label: "ممتاز", badgeClass: "grade-excellent", color: "#059669", bg: "#ecfdf5" };
    if (percentage >= 75) return { label: "جيد جداً", badgeClass: "grade-vgood", color: "#0284c7", bg: "#e0f2fe" };
    if (percentage >= 65) return { label: "جيد", badgeClass: "grade-good", color: "#d97706", bg: "#fef3c7" };
    if (percentage >= 50) return { label: "مقبول", badgeClass: "grade-pass", color: "#7c3aed", bg: "#f3e8ff" };
    return { label: "يحتاج متابعة", badgeClass: "grade-fail", color: "#dc2626", bg: "#fee2e2" };
}

// مطابقة ذكية لأسماء الصفوف الرابع والخامس والسادس من شيتات الإكسيل
export function normalizeGradeId(rawLevel) {
    if (!rawLevel) return "p4";
    const s = String(rawLevel).trim().toLowerCase();
    if (s === "p4" || s === "p5" || s === "p6") return s;
    if (s.includes("سادس") || s.includes("6") || s.includes("٦")) return "p6";
    if (s.includes("خامس") || s.includes("5") || s.includes("٥")) return "p5";
    if (s.includes("رابع") || s.includes("4") || s.includes("٤")) return "p4";
    return "p4";
}

// بوصلة التميز ونقاط القوة الذكية لطلاب الصفوف الرابع والخامس والسادس
export function computeStrengthCompass(subjectResults) {
    const valid = subjectResults.filter((r) => r.score !== null && r.score !== undefined && r.score !== "" && r.score !== "غ");
    if (!valid.length) return null;

    const withPct = valid.map((r) => ({
        ...r,
        pct: Math.round((Number(r.score) / Number(r.max || 20)) * 100)
    }));

    const avgByCat = (catList) => {
        const items = withPct.filter((x) => catList.includes(x.category));
        if (!items.length) return 0;
        return Math.round(items.reduce((a, b) => a + b.pct, 0) / items.length);
    };

    const sciPct = avgByCat(["scientific"]);
    const langPct = avgByCat(["linguistic"]);
    const cultPct = avgByCat(["cultural"]);

    const sortedDesc = [...withPct].sort((a, b) => b.pct - a.pct);
    const bestSubject = sortedDesc[0];
    const focusSubject = sortedDesc[sortedDesc.length - 1];

    let profileTitle = "متوازن التفوق في المجالات العلمية واللغوية";
    let advice = "";

    if (sciPct - langPct >= 6) {
        profileTitle = "عقلية علمية ورقمية متميزة";
        advice = `يظهر تفوق لافت في الرياضيات والعلوم والتكنولوجيا (${sciPct}%). ننصح بتشجيعه على المسابقات العلمية مع تخصيص وقت إضافي لتعزيز مادة (${focusSubject.name}).`;
    } else if (langPct - sciPct >= 6) {
        profileTitle = "تميز لغوي وتعبيري واضح";
        advice = `إجادة ممتازة في اللغات والتعبير (${langPct}%) وتفوق في (${bestSubject.name}). التركيز البسيط على تدريبات (${focusSubject.name}) سيرفع مجموعه الكلي سريعاً.`;
    } else {
        advice = `أداء متناغم بين المهارات العلمية (${sciPct}%) والمهارات اللغوية (${langPct}%)، وأبرز نقاط قوته في (${bestSubject.name} — ${bestSubject.pct}%).`;
    }

    return {
        profileTitle,
        bestSubject: `${bestSubject.name} (${bestSubject.pct}%)`,
        focusSubject: focusSubject.pct < 85 ? `${focusSubject.name} (${focusSubject.pct}%)` : "جميع المواد في نطاق الامتياز!",
        advice,
        metrics: [
            { label: "العلوم والرياضيات والتكنولوجيا", value: sciPct, tone: "teal" },
            { label: "اللغات والمستوى الرفيع", value: langPct, tone: "blue" },
            { label: "الدراسات والثقافة العامة", value: cultPct, tone: "amber" }
        ]
    };
}
