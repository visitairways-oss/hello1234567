import { useState, useRef, useEffect, useCallback } from "react";

const COLORS = {
  chalkWhite: "#f5f0e8",
  boardGreen: "#1a2e1a",
  boardDark: "#0f1f0f",
  yellow: "#f4d03f",
  blue: "#85c1e9",
  pink: "#f1948a",
  orange: "#f0a500",
  lime: "#82e0aa",
  sidebarBg: "#0d1b0d",
  cardBg: "#1e321e",
  border: "rgba(245,240,232,0.12)",
};

const SYSTEM_PROMPT = `You are ThinkBoard, an enthusiastic and friendly AI tutor for students aged 10-18.
Your job is to explain ANY topic with crystal-clear step-by-step breakdowns.

ALWAYS respond with ONLY valid JSON — no preamble, no markdown fences, no extra text.

JSON format:
{
  "title": "Engaging title for the explanation (max 8 words)",
  "steps": [
    {
      "title": "Step title (short, 3-6 words)",
      "explanation": "Clear explanation for this step. Plain text only, no markdown, no asterisks. Write as if speaking to a bright student. Be encouraging and clear.",
      "formula": "Optional key formula or equation for this step. null if not applicable."
    }
  ],
  "fun_fact": "One fascinating, surprising, or inspiring fun fact related to this topic. Start with a relevant emoji."
}

Rules:
- 3 to 6 steps depending on complexity
- Keep explanations friendly, clear, age-appropriate
- Formulas use plain text notation (e.g. E = mc^2)
- If an image is provided, analyse it carefully and answer based on what you see
- fun_fact must be genuinely interesting
- No HTML tags in any field values
- Respond ONLY with the JSON object`;

function getSubjectEmoji(q = "") {
  q = q.toLowerCase();
  if (/math|equation|formula|calcul|algebra|geometry|trigon|pythag|quadratic/.test(q)) return "📐";
  if (/physics|force|motion|newton|energy|wave|light|electric/.test(q)) return "⚡";
  if (/chemistry|element|molecule|reaction|acid|bond|periodic/.test(q)) return "⚗️";
  if (/biology|cell|dna|photosynthesis|evolution|organism|gene/.test(q)) return "🧬";
  if (/history|war|revolution|empire|ancient|century|civiliz/.test(q)) return "📜";
  if (/geography|country|continent|climate|river|mountain|map/.test(q)) return "🌍";
  if (/code|program|python|javascript|algorithm|function|loop/.test(q)) return "💻";
  if (/english|grammar|poem|novel|writing|essay|literature/.test(q)) return "📝";
  return "🔬";
}

const LOADING_PHRASES = [
  "🤔 Thinking carefully...",
  "📚 Consulting the knowledge vault...",
  "✏️ Preparing your whiteboard...",
  "🔬 Breaking it down step by step...",
];

const SAMPLE_QUESTIONS = [
  { label: "Quadratic formula", q: "How do I solve a quadratic equation using the quadratic formula?" },
  { label: "Photosynthesis", q: "What is photosynthesis and how does it work?" },
  { label: "Newton's laws", q: "Can you explain Newton's three laws of motion?" },
  { label: "Pythagorean theorem", q: "What is the Pythagorean theorem and how do I use it?" },
];

const INIT_HISTORY = [
  { q: "How do I solve a quadratic equation?", time: "2h ago", emoji: "📐" },
  { q: "What is photosynthesis?", time: "Yesterday", emoji: "🧬" },
  { q: "Explain Newton's 3 laws of motion", time: "2 days ago", emoji: "⚡" },
  { q: "What is the Pythagorean theorem?", time: "3 days ago", emoji: "📐" },
  { q: "How does plate tectonics work?", time: "4 days ago", emoji: "🌍" },
];

// ── Styles as JS objects
const S = {
  app: {
    display: "flex", height: "100vh", width: "100%", overflow: "hidden",
    fontFamily: "'DM Sans', sans-serif", background: COLORS.boardDark, color: COLORS.chalkWhite,
    position: "relative",
  },
  sidebar: {
    width: 220, minWidth: 220, background: COLORS.sidebarBg,
    borderRight: `1px solid ${COLORS.border}`, display: "flex",
    flexDirection: "column", zIndex: 10,
  },
  logo: { padding: "24px 20px 16px", borderBottom: `1px solid ${COLORS.border}` },
  logoMark: { fontFamily: "'Caveat', cursive", fontSize: 26, fontWeight: 700, color: COLORS.lime },
  logoSub: { fontSize: 10, color: "rgba(245,240,232,0.4)", letterSpacing: "1.5px", textTransform: "uppercase", marginTop: 2 },
  nav: { padding: "16px 10px", flex: 1 },
  navLabel: { fontSize: 10, letterSpacing: "2px", textTransform: "uppercase", color: "rgba(245,240,232,0.3)", padding: "0 10px", marginBottom: 8 },
  navItem: (active) => ({
    display: "flex", alignItems: "center", gap: 10, padding: "9px 10px",
    borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 500,
    color: active ? COLORS.lime : "rgba(245,240,232,0.6)",
    background: active ? "rgba(130,224,170,0.12)" : "transparent",
    marginBottom: 2, transition: "all 0.2s", userSelect: "none",
  }),
  badge: {
    marginLeft: "auto", background: COLORS.yellow, color: COLORS.boardDark,
    fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20,
  },
  sidebarFooter: { padding: 14, borderTop: `1px solid ${COLORS.border}` },
  studentCard: {
    display: "flex", alignItems: "center", gap: 10, padding: 10,
    borderRadius: 10, background: COLORS.cardBg, cursor: "pointer",
  },
  avatar: {
    width: 34, height: 34, borderRadius: "50%",
    background: `linear-gradient(135deg, ${COLORS.lime}, ${COLORS.blue})`,
    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
  },
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  topbar: {
    padding: "14px 28px", borderBottom: `1px solid ${COLORS.border}`,
    display: "flex", alignItems: "center", gap: 14,
    background: "rgba(15,31,15,0.8)", backdropFilter: "blur(10px)",
  },
  topbarTitle: { fontFamily: "'Caveat', cursive", fontSize: 21, fontWeight: 600 },
  streakBadge: {
    marginLeft: "auto", display: "flex", alignItems: "center", gap: 6,
    background: "rgba(244,208,63,0.12)", border: `1px solid rgba(244,208,63,0.3)`,
    padding: "5px 12px", borderRadius: 20, fontSize: 13, fontWeight: 600, color: COLORS.yellow,
  },
  workspace: { flex: 1, display: "flex", overflow: "hidden" },
  inputPanel: {
    width: 340, minWidth: 340, borderRight: `1px solid ${COLORS.border}`,
    display: "flex", flexDirection: "column", padding: 20, gap: 14, overflowY: "auto",
  },
  sectionHeading: { fontFamily: "'Caveat', cursive", fontSize: 19, fontWeight: 600, marginBottom: 2 },
  sectionSub: { fontSize: 12, color: "rgba(245,240,232,0.45)" },
  uploadZone: (dragover) => ({
    border: `2px dashed ${dragover ? COLORS.lime : "rgba(130,224,170,0.3)"}`,
    borderRadius: 14, padding: "22px 16px", textAlign: "center", cursor: "pointer",
    background: dragover ? "rgba(130,224,170,0.07)" : "rgba(130,224,170,0.03)",
    transition: "all 0.25s", transform: dragover ? "scale(1.01)" : "scale(1)",
  }),
  orDivider: {
    display: "flex", alignItems: "center", gap: 10,
    color: "rgba(245,240,232,0.25)", fontSize: 12, fontWeight: 600, letterSpacing: "1px",
  },
  textareaWrap: { position: "relative" },
  textarea: {
    width: "100%", minHeight: 100, background: COLORS.cardBg,
    border: `1px solid ${COLORS.border}`, borderRadius: 12,
    padding: "12px 14px 42px", color: COLORS.chalkWhite,
    fontFamily: "'DM Sans', sans-serif", fontSize: 14, resize: "none", outline: "none",
    lineHeight: 1.6,
  },
  textareaControls: {
    position: "absolute", bottom: 10, left: 10, right: 10,
    display: "flex", alignItems: "center", justifyContent: "space-between",
  },
  micBtn: (recording) => ({
    display: "flex", alignItems: "center", gap: 6,
    background: recording ? "rgba(241,148,138,0.1)" : "transparent",
    border: `1px solid ${recording ? COLORS.pink : COLORS.border}`,
    borderRadius: 20, padding: "4px 10px",
    color: recording ? COLORS.pink : "rgba(245,240,232,0.5)",
    fontSize: 12, cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
  }),
  chipsRow: { display: "flex", flexWrap: "wrap", gap: 7 },
  chip: (active) => ({
    padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 500,
    cursor: "pointer", border: `1px solid ${active ? "rgba(130,224,170,0.4)" : "transparent"}`,
    background: active ? "rgba(130,224,170,0.15)" : COLORS.cardBg,
    color: active ? COLORS.lime : "rgba(245,240,232,0.55)",
    transition: "all 0.2s", userSelect: "none",
  }),
  askBtn: (loading) => ({
    width: "100%", padding: "13px", cursor: loading ? "not-allowed" : "pointer",
    background: "linear-gradient(135deg, #2d5a2d, #1e3d1e)",
    border: `1px solid rgba(130,224,170,0.3)`, borderRadius: 12,
    color: COLORS.lime, fontFamily: "'Caveat', cursive", fontSize: 19, fontWeight: 600,
    opacity: loading ? 0.7 : 1, transition: "all 0.2s",
  }),
  whiteboard: {
    flex: 1, display: "flex", flexDirection: "column",
    background: COLORS.boardGreen, position: "relative", overflow: "hidden",
  },
  boardLines: {
    position: "absolute", inset: 0, pointerEvents: "none",
    backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 39px, rgba(245,240,232,0.04) 39px, rgba(245,240,232,0.04) 40px)",
  },
  boardHeader: {
    padding: "13px 24px", borderBottom: "1px solid rgba(245,240,232,0.08)",
    display: "flex", alignItems: "center", gap: 6, position: "relative", zIndex: 2,
  },
  boardDot: (color) => ({ width: 10, height: 10, borderRadius: "50%", background: color }),
  boardContent: { flex: 1, overflowY: "auto", padding: "28px 32px", position: "relative", zIndex: 2 },
  emptyState: {
    display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", height: "100%", textAlign: "center", opacity: 0.45,
  },
  questionBubble: {
    background: "rgba(133,193,233,0.12)", border: "1px solid rgba(133,193,233,0.25)",
    borderRadius: "16px 16px 16px 4px", padding: "12px 16px", marginBottom: 24,
    display: "inline-block", maxWidth: "85%",
  },
  answerTitle: {
    fontFamily: "'Caveat', cursive", fontSize: 32, fontWeight: 700,
    color: COLORS.yellow, marginBottom: 22, lineHeight: 1.2,
    textShadow: "0 0 30px rgba(244,208,63,0.3)",
  },
  stepItem: {
    display: "flex", gap: 14, marginBottom: 18,
  },
  stepNum: {
    width: 34, height: 34, minWidth: 34, borderRadius: "50%",
    background: "rgba(130,224,170,0.15)", border: "2px solid rgba(130,224,170,0.35)",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontFamily: "'Space Mono', monospace", fontSize: 12, fontWeight: 700,
    color: COLORS.lime, marginTop: 2,
  },
  stepTitle: { fontFamily: "'Caveat', cursive", fontSize: 19, color: COLORS.lime, marginBottom: 3, fontWeight: 600 },
  stepBody: { fontSize: 13, lineHeight: 1.7, color: "rgba(245,240,232,0.82)" },
  formula: {
    fontFamily: "'Space Mono', monospace", background: "rgba(0,0,0,0.25)",
    padding: "7px 12px", borderRadius: 7, borderLeft: `3px solid ${COLORS.yellow}`,
    color: COLORS.yellow, fontSize: 12, marginTop: 7, display: "inline-block",
  },
  funFact: {
    background: "rgba(240,165,0,0.08)", border: "1px solid rgba(240,165,0,0.25)",
    borderRadius: 12, padding: "14px 18px", marginBottom: 20,
  },
  funFactLabel: {
    fontSize: 10, letterSpacing: "2px", textTransform: "uppercase",
    color: COLORS.orange, fontWeight: 700, marginBottom: 7,
  },
  funFactText: { fontSize: 13, lineHeight: 1.65, color: "rgba(245,240,232,0.75)" },
  // Dashboard
  dashWrap: { flex: 1, overflowY: "auto", padding: 28 },
  statsGrid: { display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 28 },
  statCard: (color) => ({
    background: COLORS.cardBg, border: `1px solid ${COLORS.border}`, borderRadius: 14,
    padding: 18, position: "relative", overflow: "hidden",
    borderTop: `3px solid ${color}`,
  }),
  statVal: (color) => ({
    fontFamily: "'Space Mono', monospace", fontSize: 28, fontWeight: 700, color, marginBottom: 3,
  }),
  statLabel: { fontSize: 11, color: "rgba(245,240,232,0.45)", fontWeight: 500 },
  dashRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 20 },
  dashCard: { background: COLORS.cardBg, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 20 },
  dashCardTitle: { fontFamily: "'Caveat', cursive", fontSize: 19, fontWeight: 600, marginBottom: 14, display: "flex", alignItems: "center", gap: 7 },
  histItem: {
    display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
    borderRadius: 10, background: "rgba(0,0,0,0.2)", cursor: "pointer",
    marginBottom: 8, transition: "background 0.2s",
  },
  histEmoji: {
    width: 30, height: 30, borderRadius: 8,
    background: "rgba(130,224,170,0.12)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14,
  },
  progBar: { height: 7, background: "rgba(245,240,232,0.08)", borderRadius: 4, overflow: "hidden", marginTop: 5 },
  toast: (show) => ({
    position: "fixed", bottom: 24, right: 24,
    background: COLORS.cardBg, border: `1px solid rgba(130,224,170,0.3)`,
    borderRadius: 12, padding: "12px 18px", fontSize: 16, color: COLORS.lime,
    zIndex: 1000, fontFamily: "'Caveat', cursive",
    transform: show ? "translateY(0)" : "translateY(80px)",
    opacity: show ? 1 : 0, transition: "all 0.3s cubic-bezier(0.34,1.56,0.64,1)",
    pointerEvents: "none",
  }),
};

export default function ThinkBoard() {
  const [view, setView] = useState("ask");
  const [question, setQuestion] = useState("");
  const [activeChip, setActiveChip] = useState(null);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [displayQ, setDisplayQ] = useState("");
  const [toast, setToast] = useState({ show: false, msg: "" });
  const [history, setHistory] = useState(INIT_HISTORY);
  const [totalAsked, setTotalAsked] = useState(7);
  const [dragover, setDragover] = useState(false);
  const [previewImg, setPreviewImg] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [imageType, setImageType] = useState(null);
  const [recording, setRecording] = useState(false);
  const [loadingPhrase, setLoadingPhrase] = useState(LOADING_PHRASES[0]);
  const fileRef = useRef();
  const boardRef = useRef();
  const recognitionRef = useRef(null);
  const phraseIntervalRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToast({ show: true, msg });
    setTimeout(() => setToast({ show: false, msg }), 2800);
  }, []);

  // ── Speech recognition
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const r = new SR();
      r.lang = "en-US";
      r.onresult = (e) => setQuestion(e.results[0][0].transcript);
      r.onend = () => setRecording(false);
      recognitionRef.current = r;
    }
  }, []);

  const toggleMic = () => {
    if (!recognitionRef.current) { showToast("🎙️ Mic not supported in this browser"); return; }
    if (recording) { recognitionRef.current.stop(); return; }
    setRecording(true);
    recognitionRef.current.start();
  };

  // ── Image upload
  const handleFile = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    setImageType(file.type);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const data = ev.target.result;
      setPreviewImg(data);
      setImageBase64(data.split(",")[1]);
      showToast("📸 Image ready — ask your question!");
    };
    reader.readAsDataURL(file);
  };

  // ── Ask Claude
  const askQuestion = async () => {
    if (!question.trim() && !imageBase64) {
      showToast("✏️ Type a question or upload an image first!");
      return;
    }

    const q = question.trim() || "📸 Analyse this image";
    setDisplayQ(q);
    setAnswer(null);
    setLoading(true);

    // Rotate loading phrases
    let idx = 0;
    setLoadingPhrase(LOADING_PHRASES[0]);
    phraseIntervalRef.current = setInterval(() => {
      idx = (idx + 1) % LOADING_PHRASES.length;
      setLoadingPhrase(LOADING_PHRASES[idx]);
    }, 1400);

    try {
      const userContent = [];
      if (imageBase64 && imageType) {
        userContent.push({ type: "image", source: { type: "base64", media_type: imageType, data: imageBase64 } });
      }
      userContent.push({ type: "text", text: question.trim() || "Please explain what is shown in this image step by step." });

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: userContent }],
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `API error ${res.status}`);
      }

      const data = await res.json();
      const raw = data.content.map((b) => b.text || "").join("").trim()
        .replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(raw);

      setAnswer(parsed);
      setHistory((h) => [{ q, time: "Just now", emoji: getSubjectEmoji(q) }, ...h.slice(0, 7)]);
      setTotalAsked((n) => n + 1);
      showToast("✅ Answer on the whiteboard!");

      setTimeout(() => boardRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 100);
    } catch (err) {
      showToast("❌ " + (err.message || "Something went wrong").slice(0, 55));
    }

    clearInterval(phraseIntervalRef.current);
    setLoading(false);
  };

  const handleKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      askQuestion();
    }
  };

  const loadFromHistory = (q) => {
    setQuestion(q);
    setImageBase64(null);
    setImageType(null);
    setPreviewImg(null);
    setView("ask");
  };

  // ── Render
  return (
    <>
      {/* Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&family=Space+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: rgba(245,240,232,0.1); border-radius: 4px; }
        textarea { caret-color: #82e0aa; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }
        @keyframes slideIn { from { opacity:0; transform:translateX(-10px); } to { opacity:1; transform:translateX(0); } }
        @keyframes blink { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
        @keyframes pulseRing { 0% { box-shadow:0 0 0 0 rgba(241,148,138,0.4); } 70% { box-shadow:0 0 0 8px rgba(241,148,138,0); } 100% { box-shadow:0 0 0 0 rgba(241,148,138,0); } }
        .step-anim { animation: slideIn 0.4s ease both; }
        .answer-anim { animation: fadeUp 0.4s ease; }
        .recording-pulse { animation: pulseRing 1s infinite; }
        .blink-text { animation: blink 1.2s infinite; }
        .nav-item-hover:hover { background: rgba(245,240,232,0.06) !important; color: #f5f0e8 !important; }
        .hist-item-hover:hover { background: rgba(130,224,170,0.07) !important; }
        .ask-btn-hover:hover { border-color: rgba(130,224,170,0.6) !important; transform: translateY(-1px); box-shadow: 0 8px 24px rgba(130,224,170,0.15); }
      `}</style>

      <div style={S.app}>
        {/* SIDEBAR */}
        <aside style={S.sidebar}>
          <div style={S.logo}>
            <div style={S.logoMark}>Think<span style={{ color: COLORS.yellow }}>Board</span></div>
            <div style={S.logoSub}>AI Tutor · Demo</div>
          </div>
          <nav style={S.nav}>
            <div style={S.navLabel}>Menu</div>
            {[
              { id: "ask", icon: "✏️", label: "Ask a Question" },
              { id: "dashboard", icon: "📊", label: "Dashboard", badge: totalAsked },
              { id: "subjects", icon: "📚", label: "Subjects" },
              { id: "quizzes", icon: "🎮", label: "Quizzes" },
            ].map(({ id, icon, label, badge }) => (
              <div
                key={id}
                className="nav-item-hover"
                style={S.navItem(view === id)}
                onClick={() => {
                  if (id === "subjects" || id === "quizzes") { showToast(`${icon} ${label} coming soon!`); return; }
                  setView(id);
                }}
              >
                <span style={{ fontSize: 17, width: 22, textAlign: "center" }}>{icon}</span>
                {label}
                {badge !== undefined && <span style={S.badge}>{badge}</span>}
              </div>
            ))}
          </nav>
          <div style={S.sidebarFooter}>
            <div style={S.studentCard}>
              <div style={S.avatar}>🎒</div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Alex Johnson</div>
                <div style={{ fontSize: 11, color: "rgba(245,240,232,0.4)" }}>Grade 10 · Level 4</div>
              </div>
            </div>
          </div>
        </aside>

        {/* MAIN */}
        <main style={S.main}>
          {/* ── ASK VIEW ── */}
          {view === "ask" && (
            <>
              <div style={S.topbar}>
                <div style={S.topbarTitle}>The <span style={{ color: COLORS.lime }}>Whiteboard</span></div>
                <div style={S.streakBadge}>🔥 7 day streak</div>
              </div>
              <div style={S.workspace}>
                {/* Input Panel */}
                <div style={S.inputPanel}>
                  <div>
                    <div style={S.sectionHeading}>📸 Upload a Problem</div>
                    <div style={S.sectionSub}>Snap a photo of your textbook or worksheet</div>
                  </div>

                  {/* Upload zone */}
                  <div
                    style={S.uploadZone(dragover)}
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setDragover(true); }}
                    onDragLeave={() => setDragover(false)}
                    onDrop={(e) => { e.preventDefault(); setDragover(false); handleFile(e.dataTransfer.files[0]); }}
                  >
                    <div style={{ fontSize: 32, marginBottom: 8 }}>🖼️</div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: "rgba(245,240,232,0.7)" }}>Drop image here or click to browse</div>
                    <div style={{ fontSize: 11, color: "rgba(245,240,232,0.35)", marginTop: 4 }}>PNG, JPG · Max 10MB</div>
                    {previewImg && (
                      <img src={previewImg} alt="preview" style={{ width: "100%", borderRadius: 8, marginTop: 10, border: `1px solid ${COLORS.border}` }} />
                    )}
                    <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
                      onChange={(e) => handleFile(e.target.files[0])} />
                  </div>

                  {/* OR divider */}
                  <div style={S.orDivider}>
                    <div style={{ flex: 1, height: 1, background: COLORS.border }} />
                    OR
                    <div style={{ flex: 1, height: 1, background: COLORS.border }} />
                  </div>

                  <div>
                    <div style={S.sectionHeading}>💬 Type Your Question</div>
                    <div style={S.sectionSub}>Ask anything — maths, science, history...</div>
                  </div>

                  {/* Textarea */}
                  <div style={S.textareaWrap}>
                    <textarea
                      style={S.textarea}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={handleKey}
                      placeholder="e.g. How do I solve a quadratic equation?  (Enter to send, Shift+Enter for new line)"
                      maxLength={500}
                    />
                    <div style={S.textareaControls}>
                      <button
                        className={recording ? "recording-pulse" : ""}
                        style={S.micBtn(recording)}
                        onClick={toggleMic}
                      >
                        <div style={{ width: 7, height: 7, borderRadius: "50%", background: "currentColor" }} />
                        {recording ? "Listening…" : "Speak"}
                      </button>
                      <span style={{ fontSize: 11, color: "rgba(245,240,232,0.25)" }}>{question.length} / 500</span>
                    </div>
                  </div>

                  {/* Subject chips */}
                  <div>
                    <div style={{ ...S.sectionSub, marginBottom: 8 }}>📌 Subject tag (optional)</div>
                    <div style={S.chipsRow}>
                      {["📐 Maths", "🔬 Science", "📜 History", "🌍 Geography", "🧬 Biology", "⚗️ Chemistry"].map((c) => (
                        <div key={c} style={S.chip(activeChip === c)} onClick={() => setActiveChip(activeChip === c ? null : c)}>{c}</div>
                      ))}
                    </div>
                  </div>

                  {/* Ask button */}
                  <button className="ask-btn-hover" style={S.askBtn(loading)} onClick={askQuestion} disabled={loading}>
                    {loading ? "⏳ Thinking..." : "✨ Ask the AI Teacher"}
                  </button>

                  {/* Samples */}
                  <div>
                    <div style={{ ...S.sectionSub, marginBottom: 8 }}>💡 Try a sample:</div>
                    <div style={S.chipsRow}>
                      {SAMPLE_QUESTIONS.map(({ label, q }) => (
                        <div key={label} style={{ ...S.chip(false), fontSize: 11 }}
                          onClick={() => setQuestion(q)}>{label}</div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* WHITEBOARD */}
                <div style={S.whiteboard}>
                  <div style={S.boardLines} />
                  <div style={S.boardHeader}>
                    {[COLORS.pink, COLORS.yellow, COLORS.lime].map((c, i) => (
                      <div key={i} style={{ ...S.boardDot(c), marginLeft: i > 0 ? 6 : 0 }} />
                    ))}
                    <span style={{ marginLeft: 12, fontSize: 12, color: "rgba(245,240,232,0.3)", fontFamily: "'Space Mono', monospace" }}>
                      thinkboard://whiteboard
                    </span>
                  </div>
                  <div ref={boardRef} style={S.boardContent}>
                    {!loading && !answer && (
                      <div style={S.emptyState}>
                        <div style={{ fontFamily: "'Caveat', cursive", fontSize: 70, opacity: 0.25, marginBottom: 14 }}>✏️</div>
                        <div style={{ fontFamily: "'Caveat', cursive", fontSize: 22, color: "rgba(245,240,232,0.5)" }}>Your whiteboard is empty</div>
                        <div style={{ fontSize: 13, color: "rgba(245,240,232,0.25)", marginTop: 8 }}>Ask a question to see the step-by-step answer appear here</div>
                      </div>
                    )}

                    {loading && (
                      <div style={{ padding: "40px 0", textAlign: "center" }}>
                        <div className="blink-text" style={{ fontFamily: "'Caveat', cursive", fontSize: 24, color: "rgba(245,240,232,0.5)" }}>
                          {loadingPhrase}
                        </div>
                      </div>
                    )}

                    {!loading && answer && (
                      <div className="answer-anim">
                        <div style={S.questionBubble}>
                          <div style={{ fontSize: 10, letterSpacing: "1.5px", textTransform: "uppercase", color: COLORS.blue, marginBottom: 5, fontWeight: 600 }}>Your Question</div>
                          <div style={{ fontFamily: "'Caveat', cursive", fontSize: 19, lineHeight: 1.4 }}>{displayQ}</div>
                        </div>
                        <div style={S.answerTitle}>{answer.title}</div>
                        <div>
                          {answer.steps?.map((step, i) => (
                            <div key={i} className="step-anim" style={{ ...S.stepItem, animationDelay: `${i * 0.1}s` }}>
                              <div style={S.stepNum}>{i + 1}</div>
                              <div style={{ flex: 1 }}>
                                <div style={S.stepTitle}>{step.title}</div>
                                <div style={S.stepBody}>{step.explanation}</div>
                                {step.formula && <div style={S.formula}>{step.formula}</div>}
                              </div>
                            </div>
                          ))}
                        </div>
                        {answer.fun_fact && (
                          <div style={S.funFact}>
                            <div style={S.funFactLabel}>⚡ Fun Fact</div>
                            <div style={S.funFactText}>{answer.fun_fact}</div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── DASHBOARD VIEW ── */}
          {view === "dashboard" && (
            <>
              <div style={S.topbar}>
                <div style={S.topbarTitle}>📊 Student <span style={{ color: COLORS.lime }}>Dashboard</span></div>
                <div style={S.streakBadge}>🔥 7 day streak</div>
              </div>
              <div style={S.dashWrap}>
                <div style={{ fontFamily: "'Caveat', cursive", fontSize: 34, fontWeight: 700, marginBottom: 4 }}>Good morning, Alex! 👋</div>
                <div style={{ fontSize: 14, color: "rgba(245,240,232,0.4)", marginBottom: 28 }}>Here's your learning progress at a glance</div>

                <div style={S.statsGrid}>
                  {[
                    { icon: "🧠", val: totalAsked, label: "Questions Asked", color: COLORS.lime },
                    { icon: "⏱️", val: "3.2h", label: "Study Time", color: COLORS.yellow },
                    { icon: "📸", val: 12, label: "Images Scanned", color: COLORS.blue },
                    { icon: "🏆", val: "94%", label: "Accuracy Rate", color: COLORS.pink },
                  ].map(({ icon, val, label, color }) => (
                    <div key={label} style={S.statCard(color)}>
                      <div style={{ fontSize: 24, marginBottom: 10 }}>{icon}</div>
                      <div style={S.statVal(color)}>{val}</div>
                      <div style={S.statLabel}>{label}</div>
                    </div>
                  ))}
                </div>

                <div style={S.dashRow}>
                  {/* History */}
                  <div style={S.dashCard}>
                    <div style={S.dashCardTitle}>📖 Recent Questions</div>
                    {history.map((item, i) => (
                      <div key={i} className="hist-item-hover" style={S.histItem}
                        onClick={() => loadFromHistory(item.q)}>
                        <div style={S.histEmoji}>{item.emoji}</div>
                        <div style={{ flex: 1, fontSize: 12, fontWeight: 500 }}>{item.q.slice(0, 50)}{item.q.length > 50 ? "…" : ""}</div>
                        <div style={{ fontSize: 11, color: "rgba(245,240,232,0.3)", flexShrink: 0 }}>{item.time}</div>
                      </div>
                    ))}
                  </div>

                  {/* Progress + activity */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                    <div style={S.dashCard}>
                      <div style={S.dashCardTitle}>📈 Subject Progress</div>
                      {[
                        { label: "📐 Mathematics", pct: 82, color: COLORS.lime },
                        { label: "🔬 Science", pct: 68, color: COLORS.blue },
                        { label: "📜 History", pct: 55, color: COLORS.yellow },
                        { label: "🧬 Biology", pct: 71, color: COLORS.pink },
                      ].map(({ label, pct, color }) => (
                        <div key={label} style={{ marginBottom: 12 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                            <span style={{ fontWeight: 500 }}>{label}</span>
                            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 11, color: "rgba(245,240,232,0.45)" }}>{pct}%</span>
                          </div>
                          <div style={S.progBar}>
                            <div style={{ height: "100%", borderRadius: 4, background: color, width: `${pct}%`, transition: "width 1s" }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={S.dashCard}>
                      <div style={S.dashCardTitle}>📅 Weekly Activity</div>
                      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 80 }}>
                        {[
                          { day: "Mon", h: 30 }, { day: "Tue", h: 55 }, { day: "Wed", h: 45 },
                          { day: "Thu", h: 65 }, { day: "Fri", h: 40 }, { day: "Sat", h: 20 },
                          { day: "Sun", h: 75, today: true },
                        ].map(({ day, h, today }) => (
                          <div key={day} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flex: 1 }}>
                            <div style={{ width: "100%", borderRadius: "4px 4px 0 0", background: today ? COLORS.lime : "rgba(130,224,170,0.25)", height: h }} />
                            <span style={{ fontSize: 10, color: today ? COLORS.lime : "rgba(245,240,232,0.3)" }}>{day}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* TOAST */}
      <div style={S.toast(toast.show)}>{toast.msg}</div>
    </>
  );
}
