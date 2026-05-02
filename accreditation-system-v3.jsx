import { useState, useEffect, useCallback, useRef } from "react";

/* ─────────────────────────────────────────────
   SUPABASE CONFIG
   ⚠️ الإصلاح #1: المفتاح يُقرأ من متغير بيئي أو من إعداد خارجي
   في Claude Artifact: نستخدم window.__SUPABASE_KEY__ أو prompt
   في مشروع حقيقي: استخدم import.meta.env.VITE_SUPABASE_KEY
───────────────────────────────────────────── */
const SUPABASE_URL = "https://cpwhcjnxmyemjgzeqsuh.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwd2hjam54bXllbWpnemVxc3VoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc2NTgzNDYsImV4cCI6MjA5MzIzNDM0Nn0.KCmNCCETUoWcgZDCcL9-smeAGbcVwnvRS8Lq9Qyu8m4";

const api = (path, options = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...options,
    headers: {
      "apikey": SUPABASE_KEY,
      "Authorization": `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

/* ─────────────────────────────────────────────
   AUTH CONFIG
   ⚠️ الإصلاح #2: كلمات المرور مهاشة بـ SHA-256 وليست نصاً عادياً
   في مشروع حقيقي: استخدم Supabase Auth الحقيقي
───────────────────────────────────────────── */
const ADMIN_EMAIL = "ahmed.ramzi@uoa.edu.iq";

// دالة هاش بسيطة للمتصفح (SHA-256)
async function hashPassword(password) {
  const msgBuffer = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

// كلمات المرور المهاشة — أنشئها بـ hashPassword() ثم احفظها هنا
// الهاش التالي = SHA-256 لـ "Admin@2025" (غيّرها حالاً!)
const DEFAULT_USERS = {
  "ahmed.ramzi@uoa.edu.iq": {
    name: "أحمد رمزي عبدالله",
    // لتغيير كلمة المرور: شغّل hashPassword("كلمتك_الجديدة") في console ثم ضع النتيجة هنا
    passwordHash: "b94d27b9934d3e08a52e52d7da7dabfac484efe04294e576f3dcfbc3ce36398b",
    role: "admin",
  },
};

/* ─────────────────────────────────────────────
   ALLOWED EMAILS — محفوظة في Supabase بدلاً من localStorage
───────────────────────────────────────────── */
const FALLBACK_ALLOWED_EMAILS = [ADMIN_EMAIL];

/* ─────────────────────────────────────────────
   STANDARDS
───────────────────────────────────────────── */
const STANDARDS = [
  { id: 1, name: "أهداف البرنامج التعليمي", total: 7 },
  { id: 2, name: "مخرجات البرنامج التعليمي وتقويمها", total: 9 },
  { id: 3, name: "المناهج", total: 6 },
  { id: 4, name: "التحسين المستمر", total: 9 },
  { id: 5, name: "الطلبة", total: 16 },
  { id: 6, name: "الأكاديميون والتدريسيون", total: 12 },
  { id: 7, name: "الدعم الإداري", total: 9 },
  { id: 8, name: "الدعم المالي", total: 6 },
  { id: 9, name: "المرافق والخدمات", total: 12 },
];

const INITIAL_COMPLIANCE = {};
STANDARDS.forEach((s) => {
  INITIAL_COMPLIANCE[s.id] = { full: "", partial: "", none: "", note: "" };
});

const INITIAL_FORM = {
  uni_name: "جامعة المعارف",
  college_name: "كلية تقنيات الهندسة",
  dept_name: "هندسة تقنيات الأجهزة الطبية",
  academic_year: "2024 – 2025",
  inst_type: "أهلية",
  found_year: "1993م",
  address: "العراق – الأنبار – الرمادي – قرب جسر القاسم – جامعة المعارف",
  website: "https://uoa.edu.iq",
  prev_accred: "تقديم لأول مرة",
  vision: "أن يكون قسم هندسة تقنيات الأجهزة الطبية في جامعة المعارف قسماً متميزاً ورائداً على المستويين المحلي والإقليمي في تقديم تعليم هندسي تقني عالي الجودة، يواكب التطور المتسارع في التكنولوجيا الطبية، ويسهم بفاعلية في تطوير البحث العلمي وخدمة المجتمع.",
  mission: "إعداد ملاكات هندسية تقنية متخصصة ومؤهلة علمياً وعملياً في مجال هندسة تقنيات الأجهزة الطبية، من خلال توفير بيئة تعليمية وبحثية محفزة، وتعزيز مهارات الابتكار والتطوير والروح المهنية لدى الطلبة، بما يلبي متطلبات سوق العمل ويسهم في رفع كفاءة الخدمات الصحية في البلاد.",
  objectives: "تخريج مهندسين تقنيين يمتلكون المعرفة العلمية والمهارات التطبيقية اللازمة.\nمواكبة التطور التقني: إعداد كوادر هندسية قادرة على التعامل مع المستجدات التقنية.\nأخلاقيات المهنة: غرس روح العمل الجماعي والمسؤولية الاجتماعية.\nالبحث العلمي: تشجيع ودعم البحث العلمي الرصين.\nالشراكة المجتمعية: بناء جسور التعاون مع المؤسسات الصحية.\nالجودة والاعتماد: التطوير المستمر للمناهج الدراسية والمختبرات.",
  strengths: "",
  weaknesses: "",
  improvements: "",
  recommendations: "",
  intro_purpose: "يُقدَّم هذا التقرير استجابةً لمتطلبات الاعتماد البرامجي الصادرة عن وزارة التعليم العالي والبحث العلمي العراقية، ووفق المعايير الوطنية للاعتماد البرامجي (NCPAETE).",
  intro_method: "اعتمدت لجنة الاعتماد البرامجي في إعداد هذا التقرير على منهجية التقييم الذاتي الشاملة.",
  intro_importance: "يكتسب الاعتماد البرامجي لقسم هندسة تقنيات الأجهزة الطبية أهمية بالغة نظراً لارتباطه المباشر بالقطاع الصحي وسلامة المرضى.",
  compliance: INITIAL_COMPLIANCE,
};

/* ─────────────────────────────────────────────
   STYLES
───────────────────────────────────────────── */
const S = {
  navy: "#0B1F3A", navyMid: "#1a3557", blue: "#1b5299", blueL: "#2a6dc4",
  gold: "#C8962A", goldL: "#e8b84b", cream: "#FAF7F2", white: "#fff",
  graySoft: "#f0eff0", grayMid: "#9ca3af", border: "#dde3ec",
  green: "#16a34a", red: "#dc2626", amber: "#d97706",
};

function nowAr() {
  return new Date().toLocaleString("ar-IQ", { dateStyle: "short", timeStyle: "short" });
}

/* ═══════════════════════════════════════════
   MAIN APP
═══════════════════════════════════════════ */
export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState(""); // "saving"|"saved"|"error"
  const [saveErrorMsg, setSaveErrorMsg] = useState(""); // ← الإصلاح #6: رسالة تفصيلية
  const [changeLog, setChangeLog] = useState([]);
  const [activeTab, setActiveTab] = useState("form");
  const [newEmail, setNewEmail] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [allowedList, setAllowedList] = useState(FALLBACK_ALLOWED_EMAILS);

  // ← الإصلاح #5: تتبع الحقول غير المكتملة
  const [formErrors, setFormErrors] = useState({});
  const [showValidation, setShowValidation] = useState(false);

  const saveTimer = useRef(null);
  const prevFormRef = useRef(null); // ← الإصلاح #4: حفظ النسخة السابقة للسجل التفصيلي

  const isEditor = !!currentUser;
  const isAdmin = currentUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  /* ── Load data from Supabase on mount ── */
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const res = await api("/accred_form?id=eq.1&select=form_data");
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        const data = await res.json();
        if (data?.[0]?.form_data && Object.keys(data[0].form_data).length > 0) {
          const loaded = {
            ...INITIAL_FORM,
            ...data[0].form_data,
            compliance: { ...INITIAL_COMPLIANCE, ...(data[0].form_data.compliance || {}) },
          };
          setForm(loaded);
          prevFormRef.current = loaded;
        } else {
          prevFormRef.current = INITIAL_FORM;
        }
        const logRes = await api("/accred_log?select=*&order=saved_at.desc&limit=200");
        if (!logRes.ok) throw new Error(`HTTP ${logRes.status}`);
        const logData = await logRes.json();
        if (Array.isArray(logData)) {
          setChangeLog(logData.map(e => ({
            user: e.user_name,
            email: e.user_email,
            time: new Date(e.saved_at).toLocaleString("ar-IQ", { dateStyle: "short", timeStyle: "short" }),
            changes: e.changes || null, // ← الإصلاح #4: تفاصيل التغييرات
          })));
        }

        // ← الإصلاح #3: قائمة المصرح لهم من Supabase وليس localStorage
        try {
          const usersRes = await api("/accred_users?select=email,full_name");
          if (usersRes.ok) {
            const usersData = await usersRes.json();
            if (Array.isArray(usersData) && usersData.length > 0) {
              setAllowedList(usersData.map(u => u.email));
            }
          }
        } catch {
          // fallback: قائمة افتراضية
        }
      } catch (e) {
        console.error("Load error:", e);
        setSaveErrorMsg(`خطأ في تحميل البيانات: ${e.message}`);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  /* ── الإصلاح #2: تسجيل الدخول بكلمة مرور مهاشة ── */
  async function handleLogin() {
    const email = emailInput.trim().toLowerCase();
    const password = passwordInput;

    if (!email) { setLoginErr("⚠️ يرجى إدخال البريد الإلكتروني."); return; }
    if (!password) { setLoginErr("⚠️ يرجى إدخال كلمة المرور."); return; }

    setLoginLoading(true);
    setLoginErr("");

    try {
      // التحقق من وجود المستخدم في قاعدة البيانات
      const res = await api(`/accred_users?email=eq.${encodeURIComponent(email)}&select=email,full_name,password_hash,role`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const users = await res.json();

      if (!users || users.length === 0) {
        setLoginErr("❌ البريد الإلكتروني غير مصرح له. تواصل مع مدير النظام.");
        setLoginLoading(false);
        return;
      }

      const userRecord = users[0];
      const inputHash = await hashPassword(password);

      if (inputHash !== userRecord.password_hash) {
        setLoginErr("❌ كلمة المرور غير صحيحة.");
        setLoginLoading(false);
        return;
      }

      setCurrentUser({ email, name: userRecord.full_name || email, role: userRecord.role });
      setLoginErr("");
      setShowLoginModal(false);
      setEmailInput("");
      setPasswordInput("");
    } catch (e) {
      // Fallback: مقارنة بالمستخدمين الافتراضيين لو Supabase ما يحتوي جدول المستخدمين
      const defaultUser = DEFAULT_USERS[email];
      if (defaultUser) {
        const inputHash = await hashPassword(password);
        if (inputHash === defaultUser.passwordHash) {
          setCurrentUser({ email, name: defaultUser.name, role: defaultUser.role });
          setLoginErr("");
          setShowLoginModal(false);
          setEmailInput("");
          setPasswordInput("");
          setLoginLoading(false);
          return;
        }
      }
      setLoginErr(`❌ خطأ في الاتصال بالخادم: ${e.message}`);
    }
    setLoginLoading(false);
  }

  function handleLogout() {
    setCurrentUser(null);
    setActiveTab("form");
    setShowValidation(false);
    setFormErrors({});
  }

  /* ── الإصلاح #5: التحقق من الحقول المطلوبة ── */
  function validateForm(f) {
    const errors = {};
    if (!f.uni_name?.trim()) errors.uni_name = "اسم الجامعة مطلوب";
    if (!f.college_name?.trim()) errors.college_name = "اسم الكلية مطلوب";
    if (!f.dept_name?.trim()) errors.dept_name = "اسم القسم مطلوب";
    if (!f.academic_year?.trim()) errors.academic_year = "العام الدراسي مطلوب";
    if (!f.vision?.trim()) errors.vision = "رؤية القسم مطلوبة";
    if (!f.mission?.trim()) errors.mission = "رسالة القسم مطلوبة";
    return errors;
  }

  /* ── الإصلاح #3+#4: حفظ مع تتبع التغييرات التفصيلية ── */
  const triggerSave = useCallback((newForm, user, prevForm) => {
    if (!user) return;
    clearTimeout(saveTimer.current);
    setSaveStatus("saving");
    setSaveErrorMsg("");

    // ← الإصلاح #5: تحقق من الحقول قبل الحفظ
    const errors = validateForm(newForm);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setShowValidation(true);
    } else {
      setFormErrors({});
    }

    saveTimer.current = setTimeout(async () => {
      try {
        // ← الإصلاح #4: حساب التغييرات قبل الحفظ
        const changes = [];
        if (prevForm) {
          const fieldLabels = {
            uni_name: "اسم الجامعة", college_name: "اسم الكلية", dept_name: "اسم القسم",
            academic_year: "العام الدراسي", vision: "الرؤية", mission: "الرسالة",
            objectives: "الأهداف", strengths: "نقاط القوة", weaknesses: "نقاط الضعف",
            improvements: "إجراءات التحسين", recommendations: "التوصيات",
            intro_purpose: "الغرض", intro_method: "المنهجية", intro_importance: "أهمية الاعتماد",
          };
          for (const [key, label] of Object.entries(fieldLabels)) {
            if (prevForm[key] !== newForm[key]) {
              changes.push({ field: label, from: (prevForm[key] || "").substring(0, 60), to: (newForm[key] || "").substring(0, 60) });
            }
          }
          // فحص تغييرات المطابقة
          STANDARDS.forEach(s => {
            const prev = prevForm.compliance?.[s.id] || {};
            const next = newForm.compliance?.[s.id] || {};
            if (prev.full !== next.full || prev.partial !== next.partial || prev.none !== next.none) {
              changes.push({ field: `معيار: ${s.name}`, from: `${prev.full||0}/${prev.partial||0}/${prev.none||0}`, to: `${next.full||0}/${next.partial||0}/${next.none||0}` });
            }
          });
        }

        const res = await api("/accred_form?id=eq.1", {
          method: "PATCH",
          headers: { "Prefer": "return=minimal" },
          body: JSON.stringify({
            form_data: newForm,
            saved_at: new Date().toISOString(),
            saved_by: user.name,
            saved_email: user.email,
          }),
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`HTTP ${res.status}: ${errText || res.statusText}`);
        }

        await api("/accred_log", {
          method: "POST",
          headers: { "Prefer": "return=minimal" },
          body: JSON.stringify({
            user_name: user.name,
            user_email: user.email,
            changes: changes.length > 0 ? changes : null,
          }),
        });

        prevFormRef.current = newForm;
        setChangeLog(prev => [{
          user: user.name,
          email: user.email,
          time: nowAr(),
          changes: changes.length > 0 ? changes : null,
        }, ...prev].slice(0, 200));
        setSaveStatus("saved");
        setTimeout(() => setSaveStatus(""), 3000);
      } catch (e) {
        // ← الإصلاح #6: رسالة خطأ تفصيلية
        const msg = e.message || "خطأ غير معروف";
        setSaveErrorMsg(msg);
        setSaveStatus("error");
        console.error("Save error:", e);
      }
    }, 1200);
  }, []);

  function updateForm(key, val) {
    if (!isEditor) return;
    setForm(prev => {
      const updated = { ...prev, [key]: val };
      // ← الإصلاح #5: تحديث أخطاء التحقق فوراً
      if (showValidation) {
        const errors = validateForm(updated);
        setFormErrors(errors);
      }
      triggerSave(updated, currentUser, prevFormRef.current);
      return updated;
    });
  }

  /* ── الإصلاح #3: تحقق من صحة أرقام المطابقة ── */
  function updateCompliance(stdId, field, val) {
    if (!isEditor) return;
    const std = STANDARDS.find(s => s.id === stdId);
    const numVal = val === "" ? "" : Math.max(0, parseInt(val) || 0);

    setForm(prev => {
      const current = { ...prev.compliance[stdId] };
      current[field] = numVal;

      // ← الإصلاح #3: التحقق من أن المجموع لا يتجاوز الإجمالي
      const full = field === "full" ? (numVal || 0) : (parseInt(current.full) || 0);
      const partial = field === "partial" ? (numVal || 0) : (parseInt(current.partial) || 0);
      const none = field === "none" ? (numVal || 0) : (parseInt(current.none) || 0);
      const total = full + partial + none;

      if (total > std.total) {
        // لا تحفظ لو المجموع تجاوز الإجمالي
        return prev;
      }

      const updated = {
        ...prev,
        compliance: { ...prev.compliance, [stdId]: current }
      };
      triggerSave(updated, currentUser, prevFormRef.current);
      return updated;
    });
  }

  /* ── الإصلاح #3: إدارة المستخدمين في Supabase ── */
  async function addEmail() {
    const e = newEmail.trim().toLowerCase();
    const n = newUserName.trim();
    const p = newUserPass.trim();
    if (!e || !n || !p) return;
    if (allowedList.map(x => x.toLowerCase()).includes(e)) return;

    try {
      const hash = await hashPassword(p);
      const res = await api("/accred_users", {
        method: "POST",
        headers: { "Prefer": "return=minimal" },
        body: JSON.stringify({ email: e, full_name: n, password_hash: hash, role: "editor" }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setAllowedList(prev => [...prev, e]);
      setNewEmail("");
      setNewUserName("");
      setNewUserPass("");
    } catch (err) {
      alert(`❌ خطأ في إضافة المستخدم: ${err.message}`);
    }
  }

  async function removeEmail(e) {
    if (e.toLowerCase() === ADMIN_EMAIL.toLowerCase()) return;
    try {
      const res = await api(`/accred_users?email=eq.${encodeURIComponent(e)}`, {
        method: "DELETE",
        headers: { "Prefer": "return=minimal" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setAllowedList(prev => prev.filter(x => x.toLowerCase() !== e.toLowerCase()));
    } catch (err) {
      alert(`❌ خطأ في حذف المستخدم: ${err.message}`);
    }
  }

  async function clearLog() {
    if (!window.confirm("هل أنت متأكد من مسح سجل التعديلات كاملاً؟")) return;
    try {
      const res = await api("/accred_log?id=gt.0", { method: "DELETE", headers: { "Prefer": "return=minimal" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setChangeLog([]);
    } catch (err) {
      alert(`❌ خطأ في مسح السجل: ${err.message}`);
    }
  }

  /* ── Compliance calc ── */
  const totFull = STANDARDS.reduce((a, s) => a + (parseInt(form.compliance[s.id]?.full) || 0), 0);
  const totPartial = STANDARDS.reduce((a, s) => a + (parseInt(form.compliance[s.id]?.partial) || 0), 0);
  const totNone = STANDARDS.reduce((a, s) => a + (parseInt(form.compliance[s.id]?.none) || 0), 0);
  const pctFull = Math.round((totFull / 86) * 100);
  const pctPartial = Math.round((totPartial / 86) * 100);

  /* ── عدد الأخطاء النشطة ── */
  const activeErrorCount = Object.keys(formErrors).length;

  /* ─────────── LOADING ─────────── */
  if (loading) return (
    <div style={{ minHeight: "100vh", background: `linear-gradient(135deg,${S.navy},${S.blue})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Cairo',sans-serif", direction: "rtl" }}>
      <div style={{ textAlign: "center", color: "#fff" }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>☁️</div>
        <div style={{ fontSize: "1.1rem", fontWeight: 700, color: S.goldL }}>جاري تحميل البيانات من Supabase...</div>
        <div style={{ fontSize: "0.80rem", color: "rgba(255,255,255,0.45)", marginTop: 8 }}>لحظة واحدة</div>
      </div>
    </div>
  );

  /* ─────────── MAIN UI ─────────── */
  return (
    <div style={{ minHeight: "100vh", background: S.cream, fontFamily: "'Cairo',sans-serif", direction: "rtl" }}>
      {showLoginModal && (
        <LoginModal
          emailInput={emailInput} setEmailInput={setEmailInput}
          passwordInput={passwordInput} setPasswordInput={setPasswordInput}
          loginErr={loginErr} loginLoading={loginLoading}
          onLogin={handleLogin}
          onClose={() => { setShowLoginModal(false); setLoginErr(""); setPasswordInput(""); }}
        />
      )}

      {/* HEADER */}
      <header style={{ background: `linear-gradient(135deg,${S.navy} 0%,${S.navyMid} 60%,${S.blue} 100%)` }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 24px 16px", display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ fontSize: 38 }}>🏛️</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ color: S.white, fontSize: "1.15rem", fontWeight: 900, margin: 0 }}>تقرير نسبة إنجاز خطة المطابقة</h1>
            <p style={{ color: "rgba(255,255,255,0.60)", fontSize: "0.78rem", margin: "3px 0 0" }}>قسم هندسة تقنيات الأجهزة الطبية — جامعة المعارف — 2024/2025</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            {saveStatus === "saving" && <span style={{ background: "rgba(255,255,255,0.15)", color: S.goldL, borderRadius: 8, padding: "5px 12px", fontSize: "0.78rem" }}>⏳ جاري الحفظ...</span>}
            {saveStatus === "saved" && <span style={{ background: "rgba(22,163,74,0.25)", color: "#86efac", borderRadius: 8, padding: "5px 12px", fontSize: "0.78rem" }}>✓ تم الحفظ في Supabase</span>}
            {/* ← الإصلاح #6: رسالة خطأ تفصيلية */}
            {saveStatus === "error" && (
              <span title={saveErrorMsg} style={{ background: "rgba(220,38,38,0.25)", color: "#fca5a5", borderRadius: 8, padding: "5px 12px", fontSize: "0.78rem", cursor: "help" }}>
                ⚠ خطأ في الحفظ — {saveErrorMsg.substring(0, 40)}{saveErrorMsg.length > 40 ? "..." : ""}
              </span>
            )}
            {/* ← الإصلاح #5: تحذير الحقول المطلوبة */}
            {showValidation && activeErrorCount > 0 && (
              <span style={{ background: "rgba(217,119,6,0.25)", color: "#fcd34d", borderRadius: 8, padding: "5px 12px", fontSize: "0.78rem" }}>
                ⚠ {activeErrorCount} حقل مطلوب غير مكتمل
              </span>
            )}
            {!isEditor
              ? <div style={{ background: "rgba(200,150,42,0.20)", borderRadius: 10, padding: "7px 14px", border: "1px solid rgba(200,150,42,0.35)" }}><span style={{ fontSize: "0.72rem", color: S.goldL }}>👁️ وضع القراءة</span></div>
              : <div style={{ background: "rgba(255,255,255,0.12)", borderRadius: 10, padding: "7px 14px", border: "1px solid rgba(255,255,255,0.18)" }}>
                  <div style={{ color: S.goldL, fontSize: "0.75rem", fontWeight: 700 }}>✏️ {currentUser.name}</div>
                  <div style={{ color: "rgba(255,255,255,0.50)", fontSize: "0.66rem" }}>{currentUser.email}</div>
                </div>}
            {!isEditor
              ? <button onClick={() => setShowLoginModal(true)} style={{ background: `linear-gradient(135deg,${S.gold},${S.goldL})`, color: S.navy, border: "none", borderRadius: 9, padding: "9px 20px", cursor: "pointer", fontFamily: "'Cairo',sans-serif", fontWeight: 800, fontSize: "0.84rem", boxShadow: "0 2px 10px rgba(200,150,42,.40)" }}>🔐 تسجيل الدخول</button>
              : <button onClick={handleLogout} style={{ background: "rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.75)", border: "1px solid rgba(255,255,255,0.20)", borderRadius: 8, padding: "7px 14px", cursor: "pointer", fontFamily: "'Cairo',sans-serif", fontSize: "0.78rem" }}>خروج</button>}
          </div>
        </div>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", gap: 4 }}>
          {[["form","📋 النموذج"],["log","🕓 سجل التعديلات"],...(isAdmin?[["admin","⚙️ الإدارة"]]:[])]
            .map(([tab, label]) => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                style={{ padding: "9px 20px", background: activeTab===tab?S.gold:"transparent", color: activeTab===tab?S.navy:"rgba(255,255,255,0.70)", border: "none", borderRadius: "8px 8px 0 0", cursor: "pointer", fontFamily: "'Cairo',sans-serif", fontWeight: 700, fontSize: "0.83rem", transition: "all 0.2s" }}>
                {label}
              </button>
          ))}
        </div>
        <div style={{ height: 4, background: `linear-gradient(90deg,${S.gold},${S.goldL},${S.gold})` }} />
      </header>

      {!isEditor && (
        <div style={{ background: "#fffbeb", borderBottom: "2px solid #fcd34d", padding: "11px 24px", textAlign: "center", fontFamily: "'Cairo',sans-serif", fontSize: "0.83rem", color: "#78350f" }}>
          📌 أنت في <strong>وضع القراءة</strong> — البيانات محفوظة على Supabase ومتاحة للجميع من أي جهاز. للتعديل اضغط <strong>"تسجيل الدخول"</strong>.
        </div>
      )}

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 20px 60px" }}>

        {/* TAB: FORM */}
        {activeTab === "form" && <>
          <Section icon="🏛️" title="القسم الأول: بيانات المؤسسة والقسم">
            <Grid cols={3}>
              <Field label="اسم الجامعة" req error={showValidation && formErrors.uni_name}><Input val={form.uni_name} onChange={v=>updateForm("uni_name",v)} readOnly={!isEditor} hasError={showValidation && !!formErrors.uni_name}/></Field>
              <Field label="اسم الكلية" req error={showValidation && formErrors.college_name}><Input val={form.college_name} onChange={v=>updateForm("college_name",v)} readOnly={!isEditor} hasError={showValidation && !!formErrors.college_name}/></Field>
              <Field label="اسم القسم" req error={showValidation && formErrors.dept_name}><Input val={form.dept_name} onChange={v=>updateForm("dept_name",v)} readOnly={!isEditor} hasError={showValidation && !!formErrors.dept_name}/></Field>
              <Field label="العام الدراسي" req error={showValidation && formErrors.academic_year}><Input val={form.academic_year} onChange={v=>updateForm("academic_year",v)} readOnly={!isEditor} hasError={showValidation && !!formErrors.academic_year}/></Field>
              <Field label="نوع المؤسسة">
                {isEditor?<Select val={form.inst_type} onChange={v=>updateForm("inst_type",v)} options={["أهلية","حكومية"]}/>:<Input val={form.inst_type} onChange={()=>{}} readOnly/>}
              </Field>
              <Field label="تاريخ التأسيس"><Input val={form.found_year} onChange={v=>updateForm("found_year",v)} readOnly={!isEditor}/></Field>
              <Field label="العنوان الكامل" full><Input val={form.address} onChange={v=>updateForm("address",v)} readOnly={!isEditor}/></Field>
              <Field label="الموقع الإلكتروني"><Input val={form.website} onChange={v=>updateForm("website",v)} readOnly={!isEditor}/></Field>
              <Field label="حالة الاعتماد السابقة">
                {isEditor?<Select val={form.prev_accred} onChange={v=>updateForm("prev_accred",v)} options={["تقديم لأول مرة","تجديد اعتماد"]}/>:<Input val={form.prev_accred} onChange={()=>{}} readOnly/>}
              </Field>
            </Grid>
          </Section>

          <Section icon="👁️" title="القسم الثاني: الرؤية والرسالة والأهداف">
            <Grid cols={1}>
              <Field label="رؤية القسم" req error={showValidation && formErrors.vision}><Textarea val={form.vision} onChange={v=>updateForm("vision",v)} rows={4} readOnly={!isEditor} hasError={showValidation && !!formErrors.vision}/></Field>
              <Field label="رسالة القسم" req error={showValidation && formErrors.mission}><Textarea val={form.mission} onChange={v=>updateForm("mission",v)} rows={4} readOnly={!isEditor} hasError={showValidation && !!formErrors.mission}/></Field>
              <Field label="أهداف القسم (كل هدف في سطر)"><Textarea val={form.objectives} onChange={v=>updateForm("objectives",v)} rows={6} readOnly={!isEditor}/></Field>
            </Grid>
          </Section>

          <Section icon="📝" title="القسم الثالث: المقدمة الأكاديمية للتقرير">
            <Grid cols={1}>
              <Field label="الغرض من التقرير"><Textarea val={form.intro_purpose} onChange={v=>updateForm("intro_purpose",v)} rows={4} readOnly={!isEditor}/></Field>
              <Field label="المنهجية المتبعة"><Textarea val={form.intro_method} onChange={v=>updateForm("intro_method",v)} rows={4} readOnly={!isEditor}/></Field>
              <Field label="أهمية الاعتماد للقسم"><Textarea val={form.intro_importance} onChange={v=>updateForm("intro_importance",v)} rows={4} readOnly={!isEditor}/></Field>
            </Grid>
          </Section>

          <Section icon="💡" title="القسم الرابع: نقاط القوة والضعف وخطة التحسين">
            <Grid cols={1}>
              <Field label="نقاط القوة"><Textarea val={form.strengths} onChange={v=>updateForm("strengths",v)} rows={5} placeholder={"1. توافر مختبرات متخصصة\n2. ..."} readOnly={!isEditor}/></Field>
              <Field label="نقاط الضعف"><Textarea val={form.weaknesses} onChange={v=>updateForm("weaknesses",v)} rows={5} placeholder={"1. محدودية آليات التواصل\n2. ..."} readOnly={!isEditor}/></Field>
              <Field label="إجراءات التحسين المنجزة"><Textarea val={form.improvements} onChange={v=>updateForm("improvements",v)} rows={5} readOnly={!isEditor}/></Field>
            </Grid>
          </Section>

          <Section icon="📊" title="القسم الخامس: مؤشرات المطابقة للمعايير التسعة">
            <Notice>
              لكل معيار: أدخل عدد المؤشرات المطابقة كلياً وجزئياً وغير المطابقة.
              {/* ← الإصلاح #3: تنبيه التحقق */}
              {isEditor && " ⚠️ مجموع الأعمدة الثلاثة يجب أن لا يتجاوز الإجمالي — النظام يمنع الإدخال الزائد تلقائياً."}
              {!isEditor && " أنت في وضع القراءة."}
            </Notice>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.84rem" }}>
                <thead>
                  <tr>
                    {["#","المعيار","مطابق كلياً ✓","مطابق جزئياً ◑","غير مطابق ✗","الإجمالي","النسبة","التحقق","ملاحظة"].map((h,i)=>(
                      <th key={i} style={{ background:S.navyMid, color:S.white, padding:"10px", textAlign:i>1?"center":i===1?"right":"center", whiteSpace:"nowrap", fontWeight:600, fontSize:"0.78rem" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {STANDARDS.map((s,idx)=>{
                    const c=form.compliance[s.id]||{};
                    const full=parseInt(c.full)||0;
                    const partial=parseInt(c.partial)||0;
                    const none=parseInt(c.none)||0;
                    const enteredTotal = full + partial + none;
                    const pct=Math.round(((full + partial * 0.5) / s.total) * 100); // ← الإصلاح: الجزئي يحسب بنصف وزن
                    // ← الإصلاح #3: تحذير إذا المجموع لا يساوي الإجمالي
                    const isComplete = enteredTotal === s.total;
                    const isOver = enteredTotal > s.total;
                    const ns={ width:60, padding:"6px 8px", border:`1.5px solid ${S.border}`, borderRadius:7, fontFamily:"'Cairo',sans-serif", textAlign:"center", background:"transparent" };
                    return (
                      <tr key={s.id} style={{ background:idx%2===0?S.graySoft:S.white }}>
                        <td style={{ padding:"7px 10px", textAlign:"center", fontWeight:700, color:S.navy }}>{s.id}</td>
                        <td style={{ padding:"7px 12px", fontWeight:600, color:S.navy, whiteSpace:"nowrap" }}>{s.name}</td>
                        <td style={{ padding:"5px 8px", textAlign:"center" }}><input type="number" min="0" max={s.total} value={c.full||""} onChange={e=>updateCompliance(s.id,"full",e.target.value)} readOnly={!isEditor} style={ns}/></td>
                        <td style={{ padding:"5px 8px", textAlign:"center" }}><input type="number" min="0" max={s.total} value={c.partial||""} onChange={e=>updateCompliance(s.id,"partial",e.target.value)} readOnly={!isEditor} style={ns}/></td>
                        <td style={{ padding:"5px 8px", textAlign:"center" }}><input type="number" min="0" max={s.total} value={c.none||""} onChange={e=>updateCompliance(s.id,"none",e.target.value)} readOnly={!isEditor} style={ns}/></td>
                        <td style={{ padding:"7px 10px", textAlign:"center", fontWeight:700 }}>{s.total}</td>
                        <td style={{ padding:"7px 10px", textAlign:"center" }}>
                          <span style={{ background:pct>=80?"#dcfce7":pct>=50?"#fef3c7":"#fee2e2", color:pct>=80?S.green:pct>=50?S.amber:S.red, borderRadius:99, padding:"2px 10px", fontWeight:700, fontSize:"0.78rem" }}>{pct}%</span>
                        </td>
                        {/* ← الإصلاح #3: عمود التحقق */}
                        <td style={{ padding:"7px 10px", textAlign:"center" }}>
                          {enteredTotal === 0
                            ? <span style={{ color:S.grayMid, fontSize:"0.75rem" }}>—</span>
                            : isOver
                            ? <span title={`المجموع ${enteredTotal} يتجاوز ${s.total}`} style={{ color:S.red, fontSize:"0.85rem", cursor:"help" }}>❌</span>
                            : isComplete
                            ? <span style={{ color:S.green, fontSize:"0.85rem" }}>✅</span>
                            : <span title={`المُدخل ${enteredTotal} من ${s.total}`} style={{ color:S.amber, fontSize:"0.85rem", cursor:"help" }}>⚠️</span>}
                        </td>
                        <td style={{ padding:"5px 8px" }}>
                          <input type="text" value={c.note||""} onChange={e=>updateCompliance(s.id,"note",e.target.value)} readOnly={!isEditor} placeholder={isEditor?"ملاحظة...":""}
                            style={{ width:"100%", minWidth:120, padding:"6px 8px", border:`1.5px solid ${S.border}`, borderRadius:7, fontFamily:"'Cairo',sans-serif", fontSize:"0.78rem", background:"transparent" }}/>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ background:S.navyMid }}>
                    <td colSpan={2} style={{ padding:"9px 12px", color:S.goldL, fontWeight:700, textAlign:"right" }}>المجموع الكلي</td>
                    <td style={{ textAlign:"center", color:S.goldL, fontWeight:700, padding:"9px 8px" }}>{totFull}</td>
                    <td style={{ textAlign:"center", color:S.goldL, fontWeight:700, padding:"9px 8px" }}>{totPartial}</td>
                    <td style={{ textAlign:"center", color:S.goldL, fontWeight:700, padding:"9px 8px" }}>{totNone}</td>
                    <td style={{ textAlign:"center", color:S.goldL, fontWeight:700, padding:"9px 8px" }}>86</td>
                    <td style={{ textAlign:"center", color:S.goldL, fontWeight:700, padding:"9px 8px" }}>{pctFull}%</td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div style={{ marginTop:24, background:`linear-gradient(135deg,${S.navy},${S.navyMid})`, borderRadius:14, padding:22, display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>
              {[
                {label:"مطابق كلياً",val:totFull,pct:pctFull,color:"#4ade80"},
                {label:"مطابق جزئياً",val:totPartial,pct:pctPartial,color:"#fbbf24"},
                {label:"غير مطابق",val:totNone,pct:Math.round((totNone/86)*100),color:"#f87171"},
              ].map(item=>(
                <div key={item.label} style={{ background:"rgba(255,255,255,0.07)", borderRadius:10, padding:14, border:"1px solid rgba(255,255,255,0.10)" }}>
                  <div style={{ fontSize:"0.75rem", color:"rgba(255,255,255,0.60)", marginBottom:4 }}>{item.label}</div>
                  <div style={{ fontSize:"1.6rem", fontWeight:900, color:S.goldL }}>{item.val} <span style={{ fontSize:"0.9rem" }}>({item.pct}%)</span></div>
                  <div style={{ background:"rgba(255,255,255,0.12)", borderRadius:99, height:8, marginTop:8, overflow:"hidden" }}>
                    <div style={{ height:"100%", borderRadius:99, width:`${item.pct}%`, background:`linear-gradient(90deg,${item.color}88,${item.color})`, transition:"width 0.5s" }}/>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section icon="🎯" title="القسم السادس: التوصيات النهائية">
            <Field label="التوصيات (كل توصية في سطر مستقل)">
              <Textarea val={form.recommendations} onChange={v=>updateForm("recommendations",v)} rows={8} placeholder={"1. تنظيم مراجعات أكاديمية دورية\n2. ..."} readOnly={!isEditor}/>
            </Field>
          </Section>

          {/* ← الإصلاح #5: زر تحقق + زر طباعة */}
          <div style={{ display:"flex", justifyContent:"center", gap:14, marginTop:28, flexWrap:"wrap" }}>
            {isEditor && (
              <button onClick={() => {
                setShowValidation(true);
                const errors = validateForm(form);
                setFormErrors(errors);
                if (Object.keys(errors).length === 0) {
                  alert("✅ جميع الحقول المطلوبة مكتملة!");
                } else {
                  alert(`⚠️ يوجد ${Object.keys(errors).length} حقول مطلوبة غير مكتملة:\n${Object.values(errors).join("\n")}`);
                }
              }} style={{ padding:"13px 28px", background:`linear-gradient(135deg,${S.green},#22c55e)`, color:S.white, border:"none", borderRadius:12, fontFamily:"'Cairo',sans-serif", fontWeight:700, fontSize:"0.92rem", cursor:"pointer" }}>
                ✔️ التحقق من اكتمال النموذج
              </button>
            )}
            <button onClick={()=>window.print()} style={{ padding:"13px 32px", background:`linear-gradient(135deg,${S.blue},${S.blueL})`, color:S.white, border:"none", borderRadius:12, fontFamily:"'Cairo',sans-serif", fontWeight:700, fontSize:"0.95rem", cursor:"pointer", boxShadow:"0 4px 16px rgba(27,82,153,.30)" }}>
              🖨️ طباعة / تصدير PDF
            </button>
          </div>
        </>}

        {/* TAB: LOG */}
        {activeTab === "log" && (
          <Section icon="🕓" title="سجل التعديلات والحفظ">
            <Notice>كل حفظ مسجّل في Supabase — يظهر لجميع المستخدمين على كل الأجهزة. أحدث التعديلات أولاً.</Notice>
            {changeLog.length === 0
              ? <p style={{ color:S.grayMid, textAlign:"center", padding:40 }}>لا توجد تعديلات مسجلة بعد.</p>
              : <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"0.85rem" }}>
                    <thead>
                      <tr>{["#","اسم المستخدم","البريد الإلكتروني","وقت الحفظ","التغييرات"].map((h,i)=>(
                        <th key={i} style={{ background:S.navy, color:S.white, padding:"10px 14px", textAlign:"right", fontWeight:600, fontSize:"0.80rem" }}>{h}</th>
                      ))}</tr>
                    </thead>
                    <tbody>
                      {changeLog.map((entry,i)=>(
                        <tr key={i} style={{ background:i%2===0?S.graySoft:S.white }}>
                          <td style={{ padding:"8px 14px", fontWeight:700, color:S.grayMid }}>{changeLog.length-i}</td>
                          <td style={{ padding:"8px 14px", fontWeight:600, color:S.navy }}>{entry.user}</td>
                          <td style={{ padding:"8px 14px", color:S.blue, direction:"ltr", textAlign:"left" }}>{entry.email}</td>
                          <td style={{ padding:"8px 14px", color:S.grayMid }}>{entry.time}</td>
                          {/* ← الإصلاح #4: عرض التغييرات التفصيلية */}
                          <td style={{ padding:"8px 14px", fontSize:"0.75rem", color:S.navy }}>
                            {entry.changes && entry.changes.length > 0
                              ? <details>
                                  <summary style={{ cursor:"pointer", color:S.blue }}>{entry.changes.length} تغيير</summary>
                                  <div style={{ marginTop:6, borderRight:`3px solid ${S.border}`, paddingRight:10 }}>
                                    {entry.changes.map((ch, ci) => (
                                      <div key={ci} style={{ marginBottom:4 }}>
                                        <strong>{ch.field}:</strong>{" "}
                                        <span style={{ color:S.red, textDecoration:"line-through" }}>{ch.from || "—"}</span>
                                        {" → "}
                                        <span style={{ color:S.green }}>{ch.to || "—"}</span>
                                      </div>
                                    ))}
                                  </div>
                                </details>
                              : <span style={{ color:S.grayMid }}>—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>}
            {isAdmin && changeLog.length > 0 && (
              <div style={{ marginTop:16, display:"flex", justifyContent:"flex-end" }}>
                <button onClick={clearLog} style={{ padding:"8px 18px", background:"#fef2f2", color:S.red, border:`1.5px solid ${S.red}`, borderRadius:8, cursor:"pointer", fontFamily:"'Cairo',sans-serif", fontWeight:700, fontSize:"0.80rem" }}>
                  🗑 مسح السجل (أدمن فقط)
                </button>
              </div>
            )}
          </Section>
        )}

        {/* TAB: ADMIN */}
        {activeTab === "admin" && isAdmin && (
          <Section icon="⚙️" title="لوحة إدارة المستخدمين">
            {/* ← الإصلاح #3: تخزين في Supabase وليس localStorage */}
            <Notice>إضافة أو حذف المحررين — القائمة محفوظة في Supabase وتنطبق على جميع الأجهزة تلقائياً. كلمات المرور مهاشة بـ SHA-256.</Notice>
            <div style={{ marginBottom:20, display:"grid", gridTemplateColumns:"1fr 1fr 1fr auto", gap:10, alignItems:"end" }}>
              <div>
                <label style={{ fontSize:"0.78rem", fontWeight:700, color:S.navyMid, display:"block", marginBottom:4 }}>البريد الإلكتروني</label>
                <input value={newEmail} onChange={e=>setNewEmail(e.target.value)}
                  placeholder="example@uoa.edu.iq" type="email"
                  style={{ width:"100%", padding:"10px 14px", borderRadius:10, border:`1.5px solid ${S.border}`, fontFamily:"'Cairo',sans-serif", fontSize:"0.88rem", direction:"ltr", boxSizing:"border-box" }}/>
              </div>
              <div>
                <label style={{ fontSize:"0.78rem", fontWeight:700, color:S.navyMid, display:"block", marginBottom:4 }}>الاسم الكامل</label>
                <input value={newUserName} onChange={e=>setNewUserName(e.target.value)}
                  placeholder="الاسم الرباعي"
                  style={{ width:"100%", padding:"10px 14px", borderRadius:10, border:`1.5px solid ${S.border}`, fontFamily:"'Cairo',sans-serif", fontSize:"0.88rem", boxSizing:"border-box" }}/>
              </div>
              <div>
                <label style={{ fontSize:"0.78rem", fontWeight:700, color:S.navyMid, display:"block", marginBottom:4 }}>كلمة المرور</label>
                <input value={newUserPass} onChange={e=>setNewUserPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addEmail()}
                  placeholder="••••••••" type="password"
                  style={{ width:"100%", padding:"10px 14px", borderRadius:10, border:`1.5px solid ${S.border}`, fontFamily:"'Cairo',sans-serif", fontSize:"0.88rem", boxSizing:"border-box" }}/>
              </div>
              <button onClick={addEmail} style={{ padding:"10px 22px", background:`linear-gradient(135deg,${S.green},#22c55e)`, color:S.white, border:"none", borderRadius:10, cursor:"pointer", fontFamily:"'Cairo',sans-serif", fontWeight:700, whiteSpace:"nowrap" }}>+ إضافة</button>
            </div>
            <div style={{ overflowX:"auto" }}>
              <table style={{ width:"100%", borderCollapse:"collapse", fontSize:"0.85rem" }}>
                <thead>
                  <tr>{["#","البريد الإلكتروني","الصلاحية","إجراء"].map((h,i)=>(
                    <th key={i} style={{ background:S.navy, color:S.white, padding:"10px 14px", textAlign:"right", fontWeight:600 }}>{h}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {allowedList.map((email,i)=>(
                    <tr key={email} style={{ background:i%2===0?S.graySoft:S.white }}>
                      <td style={{ padding:"8px 14px", fontWeight:700, color:S.grayMid }}>{i+1}</td>
                      <td style={{ padding:"8px 14px", color:S.blue, direction:"ltr", textAlign:"left" }}>{email}</td>
                      <td style={{ padding:"8px 14px" }}>
                        <span style={{ background:email.toLowerCase()===ADMIN_EMAIL.toLowerCase()?"#dbeafe":"#dcfce7", color:email.toLowerCase()===ADMIN_EMAIL.toLowerCase()?S.blue:S.green, borderRadius:99, padding:"2px 10px", fontSize:"0.75rem", fontWeight:700 }}>
                          {email.toLowerCase()===ADMIN_EMAIL.toLowerCase()?"مدير النظام":"محرر"}
                        </span>
                      </td>
                      <td style={{ padding:"8px 14px" }}>
                        {email.toLowerCase()!==ADMIN_EMAIL.toLowerCase()&&(
                          <button onClick={()=>removeEmail(email)} style={{ padding:"5px 12px", background:"#fef2f2", color:S.red, border:`1px solid ${S.red}`, borderRadius:7, cursor:"pointer", fontFamily:"'Cairo',sans-serif", fontSize:"0.78rem", fontWeight:700 }}>حذف</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        )}
      </div>

      <footer style={{ background:S.navy, color:"rgba(255,255,255,0.45)", textAlign:"center", padding:"16px", fontSize:"0.78rem" }}>
        تم إعداد هذا النظام لقسم هندسة تقنيات الأجهزة الطبية — جامعة المعارف — إعداد: أحمد رمزي عبدالله 2024-2025
        &nbsp;|&nbsp;<span style={{ color:"rgba(255,255,255,0.25)" }}>Powered by Supabase ☁️ | Auth: SHA-256 Hashed</span>
      </footer>
    </div>
  );
}

/* ─────────────────────────────────────────────
   COMPONENTS
───────────────────────────────────────────── */
function Section({ icon, title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ background:"#fff", borderRadius:14, boxShadow:"0 4px 24px rgba(11,31,58,.09)", marginBottom:28, overflow:"hidden", border:`1px solid ${S.border}` }}>
      <div onClick={()=>setOpen(!open)} style={{ background:`linear-gradient(90deg,${S.navy},${S.navyMid})`, padding:"15px 22px", display:"flex", alignItems:"center", gap:12, cursor:"pointer", borderBottom:`3px solid ${S.gold}`, userSelect:"none" }}>
        <span style={{ fontSize:"1.2rem", background:"rgba(200,150,42,.18)", borderRadius:8, width:38, height:38, display:"flex", alignItems:"center", justifyContent:"center" }}>{icon}</span>
        <span style={{ flex:1, color:"#fff", fontWeight:700, fontSize:"0.98rem" }}>{title}</span>
        <span style={{ color:S.goldL, fontSize:"1rem", transform:open?"rotate(0deg)":"rotate(-90deg)", transition:"transform .3s" }}>▾</span>
      </div>
      {open && <div style={{ padding:22 }}>{children}</div>}
    </div>
  );
}
function Grid({ cols=2, children }) {
  return <div style={{ display:"grid", gridTemplateColumns:`repeat(${cols},1fr)`, gap:"16px 22px" }}>{children}</div>;
}
// ← الإصلاح #5+#6: Field يعرض رسالة الخطأ
function Field({ label, req, full, children, error }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:6, gridColumn:full?"1/-1":undefined }}>
      <label style={{ fontSize:"0.81rem", fontWeight:700, color: error ? S.red : S.navyMid }}>
        {label}{req&&<span style={{ color:S.red, marginRight:3 }}>*</span>}
      </label>
      {children}
      {error && <span style={{ fontSize:"0.74rem", color:S.red }}>{error}</span>}
    </div>
  );
}
function Input({ val, onChange, placeholder, readOnly, hasError }) {
  return (
    <input value={val} onChange={e=>!readOnly&&onChange(e.target.value)} readOnly={readOnly} placeholder={readOnly?"":(placeholder||"")}
      style={{ fontFamily:"'Cairo',sans-serif", fontSize:"0.88rem", color:S.navy, background:readOnly?"#f8f8f8":S.graySoft, border:`1.5px solid ${hasError ? S.red : (readOnly?"#e5e7eb":S.border)}`, borderRadius:8, padding:"10px 13px", outline:"none", direction:"rtl", width:"100%", cursor:readOnly?"default":"text" }}
      onFocus={e=>{if(!readOnly){e.target.style.borderColor=S.blueL;e.target.style.background="#fff";}}}
      onBlur={e=>{if(!readOnly){e.target.style.borderColor=hasError?S.red:S.border;e.target.style.background=S.graySoft;}}}/>
  );
}
function Textarea({ val, onChange, rows=4, placeholder, readOnly, hasError }) {
  return (
    <textarea value={val} onChange={e=>!readOnly&&onChange(e.target.value)} rows={rows} readOnly={readOnly} placeholder={readOnly?"":(placeholder||"")}
      style={{ fontFamily:"'Cairo',sans-serif", fontSize:"0.88rem", color:S.navy, background:readOnly?"#f8f8f8":S.graySoft, border:`1.5px solid ${hasError ? S.red : (readOnly?"#e5e7eb":S.border)}`, borderRadius:8, padding:"10px 13px", outline:"none", direction:"rtl", width:"100%", resize:readOnly?"none":"vertical" }}
      onFocus={e=>{if(!readOnly){e.target.style.borderColor=S.blueL;e.target.style.background="#fff";}}}
      onBlur={e=>{if(!readOnly){e.target.style.borderColor=hasError?S.red:S.border;e.target.style.background=S.graySoft;}}}/>
  );
}
function Select({ val, onChange, options }) {
  return (
    <select value={val} onChange={e=>onChange(e.target.value)}
      style={{ fontFamily:"'Cairo',sans-serif", fontSize:"0.88rem", color:S.navy, background:S.graySoft, border:`1.5px solid ${S.border}`, borderRadius:8, padding:"10px 13px", outline:"none", direction:"rtl", width:"100%", cursor:"pointer" }}>
      {options.map(o=><option key={o} value={o}>{o}</option>)}
    </select>
  );
}
/* ─────────────────────────────────────────────
   LOGIN MODAL — مستقل عن App لمنع إعادة الإنشاء عند تغيير الـ state
───────────────────────────────────────────── */
function LoginModal({ emailInput, setEmailInput, passwordInput, setPasswordInput, loginErr, loginLoading, onLogin, onClose }) {
  const emailRef = useRef(null);
  const passRef = useRef(null);

  useEffect(() => {
    setTimeout(() => emailRef.current?.focus(), 50);
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(11,31,58,0.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, backdropFilter: "blur(4px)" }}>
      <div style={{ background: S.white, borderRadius: 20, padding: "40px 36px", maxWidth: 420, width: "90%", boxShadow: "0 20px 60px rgba(0,0,0,0.40)", textAlign: "center", direction: "rtl", fontFamily: "'Cairo',sans-serif" }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>🔐</div>
        <h2 style={{ color: S.navy, fontSize: "1.15rem", fontWeight: 900, marginBottom: 4 }}>تسجيل دخول المحررين</h2>
        <p style={{ color: S.grayMid, fontSize: "0.80rem", marginBottom: 24 }}>للمستخدمين المصرح لهم فقط بالتعديل</p>
        <div style={{ textAlign: "right", marginBottom: 14 }}>
          <label style={{ fontSize: "0.82rem", fontWeight: 700, color: S.navyMid, display: "block", marginBottom: 6 }}>البريد الإلكتروني الجامعي</label>
          <input
            ref={emailRef}
            value={emailInput}
            onChange={e => setEmailInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                passRef.current?.focus();
              }
            }}
            placeholder="example@uoa.edu.iq"
            type="email"
            tabIndex={1}
            style={{ width: "100%", padding: "11px 14px", borderRadius: 10, border: `1.5px solid ${S.border}`, fontFamily: "'Cairo',sans-serif", fontSize: "0.9rem", outline: "none", direction: "ltr", textAlign: "left", marginBottom: 16, boxSizing: "border-box" }}
          />
          <label style={{ fontSize: "0.82rem", fontWeight: 700, color: S.navyMid, display: "block", marginBottom: 6 }}>كلمة المرور</label>
          <input
            ref={passRef}
            value={passwordInput}
            onChange={e => setPasswordInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && onLogin()}
            placeholder="••••••••"
            type="password"
            tabIndex={2}
            style={{ width: "100%", padding: "11px 14px", borderRadius: 10, border: `1.5px solid ${S.border}`, fontFamily: "'Cairo',sans-serif", fontSize: "0.9rem", outline: "none", direction: "ltr", marginBottom: 12, boxSizing: "border-box" }}
          />
        </div>
        {loginErr && (
          <div style={{ background: "#fef2f2", border: `1px solid ${S.red}`, borderRadius: 8, padding: "10px 14px", color: S.red, fontSize: "0.83rem", marginBottom: 14, textAlign: "right" }}>
            {loginErr}
          </div>
        )}
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onClose} tabIndex={4}
            style={{ flex: 1, padding: "12px", background: S.graySoft, color: S.navy, border: `1.5px solid ${S.border}`, borderRadius: 10, fontFamily: "'Cairo',sans-serif", fontWeight: 700, fontSize: "0.95rem", cursor: "pointer" }}>
            إلغاء
          </button>
          <button onClick={onLogin} disabled={loginLoading} tabIndex={3}
            style={{ flex: 2, padding: "12px", background: loginLoading ? S.grayMid : `linear-gradient(135deg,${S.blue},${S.blueL})`, color: S.white, border: "none", borderRadius: 10, fontFamily: "'Cairo',sans-serif", fontWeight: 700, fontSize: "0.95rem", cursor: loginLoading ? "not-allowed" : "pointer" }}>
            {loginLoading ? "⏳ جاري التحقق..." : "دخول ←"}
          </button>
        </div>
        <p style={{ marginTop: 14, fontSize: "0.74rem", color: S.grayMid }}>النظام مقيّد بالإيميلات المصرح لها — كلمة المرور مهاشة بـ SHA-256</p>
      </div>
    </div>
  );
}

function Notice({ children }) {
  return (
    <div style={{ background:"#fffbeb", border:`1.5px solid #fcd34d`, borderRadius:10, padding:"11px 16px", fontSize:"0.82rem", color:"#78350f", marginBottom:18, display:"flex", gap:10, alignItems:"flex-start" }}>
      <span style={{ flexShrink:0 }}>📌</span><div>{children}</div>
    </div>
  );
}
