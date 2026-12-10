-- ============================================================================
-- قاعدة بيانات بوابة نتائج معهد الدراسات الإدارية والفنية (I.M.T.S)
-- متوافقة مع Supabase (PostgreSQL) - المنهج المصري (1 ابتدائي إلى 3 ثانوي)
-- انسخ هذا الملف بالكامل والصقه في (SQL Editor) داخل Supabase ثم اضغط Run
-- ============================================================================

-- 1. جدول إعدادات المعهد وهيكل المناهج الديناميكي
CREATE TABLE IF NOT EXISTS public.app_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. جدول الاختبارات والفترات الامتحانية
-- status: 'open' (مفتوح لرصد المعلمين) | 'review' (مغلق للمراجعة) | 'published' (معتمد ومنشور للطلاب)
CREATE TABLE IF NOT EXISTS public.exams (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    academic_year TEXT NOT NULL DEFAULT '2025-2026',
    term TEXT NOT NULL DEFAULT 'الفصل الدراسي الثاني',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'review', 'published')),
    weight NUMERIC DEFAULT 100,
    sort_order INT DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. جدول الكادر التعليمي (الإدارة والمعلمين وتوزيع المواد والصفوف)
CREATE TABLE IF NOT EXISTS public.staff_users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'teacher' CHECK (role IN ('admin', 'teacher')),
    assigned_grades JSONB NOT NULL DEFAULT '[]'::jsonb,
    assigned_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. جدول الطلاب (من الصف الأول الابتدائي إلى الثالث الثانوي)
CREATE TABLE IF NOT EXISTS public.students (
    seat_number TEXT PRIMARY KEY,
    secret_code TEXT NOT NULL DEFAULT '1234',
    name TEXT NOT NULL,
    gender TEXT NOT NULL DEFAULT 'ذكر',
    religion_type TEXT NOT NULL DEFAULT 'مسلم',
    grade_id TEXT NOT NULL,
    system TEXT NOT NULL DEFAULT 'عربي',
    track TEXT NOT NULL DEFAULT 'عام',
    class_name TEXT DEFAULT 'أ',
    parent_phone TEXT DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    hold_reason TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. جدول الدرجات المنفصل (كل درجة مستقلة: طالب + اختبار + مادة)
-- يمنع نهائياً مسح درجات مادة عند قيام معلم آخر برصد مادته
CREATE TABLE IF NOT EXISTS public.scores (
    id TEXT PRIMARY KEY, -- format: {exam_id}__{seat_number}__{subject_code}
    exam_id TEXT NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    seat_number TEXT NOT NULL REFERENCES public.students(seat_number) ON DELETE CASCADE,
    subject_code TEXT NOT NULL,
    score_value TEXT NOT NULL, -- رقم الدرجة أو 'غ' للغائب
    teacher_id TEXT DEFAULT '',
    teacher_name TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scores_exam_student ON public.scores(exam_id, seat_number);
CREATE INDEX IF NOT EXISTS idx_scores_exam_subject ON public.scores(exam_id, subject_code);
CREATE INDEX IF NOT EXISTS idx_students_grade ON public.students(grade_id);

-- 6. جدول اعتماد تسليمات المعلمين للمواد
CREATE TABLE IF NOT EXISTS public.subject_submissions (
    id TEXT PRIMARY KEY, -- format: {exam_id}__{grade_id}__{subject_code}
    exam_id TEXT NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    grade_id TEXT NOT NULL,
    subject_code TEXT NOT NULL,
    teacher_id TEXT,
    teacher_name TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved')),
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- تفعيل الحماية على الجداول (Row Level Security)
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_submissions ENABLE ROW LEVEL SECURITY;

-- سياسات الوصول لبوابة GitHub Pages (قابلة للتشديد مع Supabase Auth)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow public read write app_settings') THEN
        CREATE POLICY "Allow public read write app_settings" ON public.app_settings FOR ALL USING (true) WITH CHECK (true);
        CREATE POLICY "Allow public read write exams" ON public.exams FOR ALL USING (true) WITH CHECK (true);
        CREATE POLICY "Allow public read write staff_users" ON public.staff_users FOR ALL USING (true) WITH CHECK (true);
        CREATE POLICY "Allow public read write students" ON public.students FOR ALL USING (true) WITH CHECK (true);
        CREATE POLICY "Allow public read write scores" ON public.scores FOR ALL USING (true) WITH CHECK (true);
        CREATE POLICY "Allow public read write subject_submissions" ON public.subject_submissions FOR ALL USING (true) WITH CHECK (true);
    END IF;
END $$;
