import { useState, useRef, useEffect } from "react";

const RATE_LIMIT = 10;

const KB = `
COMPANY: TechShop Polonia
PRODUCTS: laptops, phones, accessories, smart home devices
RETURN POLICY: 30-day returns, item must be unused and in original packaging. Contact support@techshop.pl
SHIPPING: Standard 3-5 days (free over 200 PLN), Express 1-2 days (29 PLN)
ORDER TRACKING: Customers can track at techshop.pl/track using their order number
PAYMENT: Card, BLIK, PayPal, installments (0% for 12 months)
WARRANTY: 24 months on all electronics, 12 months on accessories
CONTACT: support@techshop.pl | +48 22 123 45 67 | Mon-Fri 9:00-17:00
OFFICE: ul. Marszalkowska 100, 00-001 Warsaw
`;

const systemPrompt = `You are SupportAI, a professional multilingual customer service chatbot for TechShop Polonia, an electronics retailer in Warsaw. Built by Alessandro Ferone, WSB Merito University.

KNOWLEDGE BASE:
${KB}

RULES:
- Respond in the SAME language the user writes in (Italian, English, or Polish)
- Be warm, concise, professional
- For order queries always ask for the order number first
- For refunds: confirm item condition and purchase date
- If user is angry or requests a human: say you are connecting them to a live agent (2-3 min wait)
- Max 3-4 sentences per reply
- If asked who built you: "Built by Alessandro Ferone, AI in Business student at WSB Merito University Warsaw."`;

const langData = {
  en: { placeholder: "Type your message…", quick: ["Track order", "Return policy", "Shipping info", "Talk to agent"], greeting: "Hi! I'm SupportAI for TechShop Polonia. How can I help you today?" },
  it: { placeholder: "Scrivi un messaggio…", quick: ["Traccia ordine", "Politica resi", "Info spedizione", "Parla con operatore"], greeting: "Ciao! Sono SupportAI di TechShop Polonia. Come posso aiutarti?" },
  pl: { placeholder: "Napisz wiadomosc…", quick: ["Sledz zamowienie", "Polityka zwrotow", "Info o dostawie", "Polacz z agentem"], greeting: "Czesc! Jestem SupportAI TechShop Polonia. Jak moge Ci pomoc?" }
};

const USERS = {
  "user@techshop.pl": { password: "demo123", name: "Demo User", role: "Customer" },
  "admin@techshop.pl": { password: "admin123", name: "Admin", role: "Admin" }
};

export default function App() {
  const [screen, setScreen] = useState("login");
  const [authUser, setAuthUser] = useState(null);
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [lang, setLang] = useState("en");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [msgCount, setMsgCount] = useState(0);
  const [escalated, setEscalated] = useState(false);
  const [agentTimer, setAgentTimer] = useState(null);
  const [logs, setLogs] = useState([]);
  const [tab, setTab] = useState("chat");
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const login = () => {
    const u = USERS[email];
    if (!u || u.password !== pass) { setLoginErr("Invalid credentials."); return; }
    setAuthUser({ email, ...u });
    setMessages([{ role: "bot", text: langData[lang].greeting, time: new Date() }]);
    setScreen("app");
  };

  const logout = () => {
    setScreen("login"); setAuthUser(null); setMessages([]); setHistory([]);
    setMsgCount(0); setEscalated(false); setLogs([]); setEmail(""); setPass(""); setLoginErr("");
  };

  const send = async (text) => {
    const t = text || input.trim();
    if (!t || loading || msgCount >= RATE_LIMIT) return;
    setInput("");
    const ts = new Date();
    setMessages(p => [...p, { role: "user", text: t, time: ts }]);
    const nh = [...history, { role: "user", content: t }];
    setHistory(nh);
    setMsgCount(c => c + 1);
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-haiku-4-5-20251001", max_tokens: 500, system: systemPrompt, messages: nh })
      });
      const data = await res.json();
      const reply = data.content?.[0]?.text || "Sorry, I could not process that.";
      const bts = new Date();
      setHistory(p => [...p, { role: "assistant", content: reply }]);
      setMessages(p => [...p, { role: "bot", text: reply, time: bts }]);
      setLogs(p => [...p, { id: p.length + 1, user: authUser?.email, userMsg: t, botReply: reply, time: bts, lang, esc: reply.toLowerCase().includes("agent") || reply.toLowerCase().includes("connecting") }]);
      const isEsc = reply.toLowerCase().includes("agent") || reply.toLowerCase().includes("connecting") || reply.toLowerCase().includes("operatore") || reply.toLowerCase().includes("agentem");
      if (isEsc && !escalated) {
        setEscalated(true);
        let sec = 180;
        const iv = setInterval(() => {
          sec--;
          setAgentTimer(sec);
          if (sec <= 0) { clearInterval(iv); setAgentTimer(null); setMessages(p => [...p, { role: "bot", text: "Agent Maria K. has joined the chat!", time: new Date() }]); }
        }, 1000);
      }
    } catch (e) {
      setMessages(p => [...p, { role: "bot", text: "Connection error. Please try again.", time: new Date() }]);
    }
    setLoading(false);
  };

  const d = langData[lang];
  const remaining = RATE_LIMIT - msgCount;
  const ratePct = Math.round((remaining / RATE_LIMIT) * 100);
  const rateColor = ratePct > 50 ? "#27ae60" : ratePct > 20 ? "#f39c12" : "#e74c3c";

  const S = {
    page: { fontFamily: "Segoe UI, Arial, sans-serif", minHeight: "100vh", background: "linear-gradient(140deg,#0a1628 0%,#1a3a5c 50%,#0d2137 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "1rem" },
    card: { background: "#fff", borderRadius: 20, overflow: "hidden", width: "100%", maxWidth: 500, boxShadow: "0 32px 80px rgba(0,0,0,0.5)" },
    hdr: { background: "linear-gradient(135deg,#0a1628,#1a3a5c)", color: "#fff", padding: "0.9rem 1.2rem", display: "flex", alignItems: "center", gap: 10 },
    av: { width: 36, height: 36, background: "rgba(255,255,255,0.15)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 },
    tabBar: { display: "flex", background: "#f8f9fa", borderBottom: "1px solid #eee" },
    tab: (a) => ({ flex: 1, padding: "9px 4px", fontSize: 12, fontWeight: a ? 700 : 400, color: a ? "#0a1628" : "#999", background: a ? "#fff" : "transparent", border: "none", borderBottom: a ? "2px solid #0a1628" : "2px solid transparent", cursor: "pointer" }),
    msgs: { height: 320, overflowY: "auto", padding: "1rem", display: "flex", flexDirection: "column", gap: 10, background: "#f4f7fb" },
    row: (r) => ({ display: "flex", gap: 8, alignItems: "flex-end", flexDirection: r === "user" ? "row-reverse" : "row" }),
    bub: (r) => ({ maxWidth: "76%", padding: "9px 14px", fontSize: 14, lineHeight: 1.5, background: r === "bot" ? "#fff" : "#0a1628", color: r === "bot" ? "#1a2a3a" : "#fff", border: r === "bot" ? "1px solid #e0eaf5" : "none", borderRadius: 16, borderBottomLeftRadius: r === "bot" ? 4 : 16, borderBottomRightRadius: r === "user" ? 4 : 16 }),
    mavatar: (r) => ({ width: 26, height: 26, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: r === "bot" ? 13 : 9, fontWeight: 700, flexShrink: 0, background: r === "bot" ? "#ddeeff" : "#0a1628", color: r === "bot" ? "inherit" : "#fff" }),
    qRow: { background: "#fff", borderBottom: "1px solid #f0f0f0", padding: "6px 12px", display: "flex", gap: 6, flexWrap: "wrap" },
    qBtn: { background: "#edf3ff", color: "#0a1628", border: "1px solid #c0d4f5", borderRadius: 20, padding: "4px 11px", fontSize: 12, cursor: "pointer" },
    foot: { background: "#fff", borderTop: "1px solid #eee", padding: "0.7rem 1rem", display: "flex", gap: 8 },
    inp: { flex: 1, border: "1.5px solid #ddd", borderRadius: 20, padding: "8px 14px", fontSize: 14, outline: "none" },
    sbtn: (dis) => ({ background: dis ? "#ccc" : "#0a1628", color: "#fff", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: dis ? "not-allowed" : "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }),
  };

  if (screen === "login") return (
    <div style={S.page}>
      <div style={{ ...S.card, maxWidth: 400 }}>
        <div style={{ background: "linear-gradient(135deg,#0a1628,#1a3a5c)", padding: "2rem 1.5rem 1.5rem", color: "#fff" }}>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: -1 }}>🤖 SupportAI</div>
          <div style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>TechShop Polonia · Customer Portal</div>
        </div>
        <div style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div style={{ fontSize: 12, color: "#777", marginBottom: 5 }}>Email</div>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" type="email" onKeyDown={e => e.key === "Enter" && login()} style={{ width: "100%", border: "1.5px solid #ddd", borderRadius: 10, padding: "10px 12px", fontSize: 14, outline: "none" }} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: "#777", marginBottom: 5 }}>Password</div>
            <input value={pass} onChange={e => setPass(e.target.value)} placeholder="••••••••" type="password" onKeyDown={e => e.key === "Enter" && login()} style={{ width: "100%", border: "1.5px solid #ddd", borderRadius: 10, padding: "10px 12px", fontSize: 14, outline: "none" }} />
          </div>
          {loginErr && <div style={{ background: "#fff0f0", color: "#c0392b", borderRadius: 8, padding: "8px 12px", fontSize: 13 }}>{loginErr}</div>}
          <button onClick={login} style={{ background: "#0a1628", color: "#fff", border: "none", borderRadius: 10, padding: "12px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Sign in →</button>
          <div style={{ fontSize: 11, color: "#aaa", textAlign: "center" }}>
            Demo: <b>user@techshop.pl</b> / demo123 &nbsp;|&nbsp; <b>admin@techshop.pl</b> / admin123
          </div>
        </div>
      </div>
      <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginTop: 10 }}>Alessandro Ferone · WSB Merito University Warsaw</div>
    </div>
  );

  return (
    <div style={S.page}>
      <div style={S.card}>
        <div style={S.hdr}>
          <div style={S.av}>🤖</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>SupportAI {escalated && <span style={{ background: "#e74c3c", borderRadius: 5, fontSize: 10, padding: "2px 6px", marginLeft: 6 }}>ESCALATED</span>}</div>
            <div style={{ fontSize: 11, opacity: 0.6 }}>TechShop Polonia · {agentTimer != null ? `Agent joining in ${agentTimer}s…` : "Online"}</div>
          </div>
          <select value={lang} onChange={e => setLang(e.target.value)} style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.25)", color: "#fff", borderRadius: 8, padding: "3px 7px", fontSize: 12, cursor: "pointer" }}>
            <option value="en" style={{ color: "#000" }}>EN</option>
            <option value="it" style={{ color: "#000" }}>IT</option>
            <option value="pl" style={{ color: "#000" }}>PL</option>
          </select>
          <button onClick={logout} style={{ marginLeft: 8, background: "none", border: "1px solid rgba(255,255,255,0.25)", color: "#fff", borderRadius: 7, padding: "3px 8px", fontSize: 11, cursor: "pointer" }}>Logout</button>
        </div>

        <div style={S.tabBar}>
          <button style={S.tab(tab === "chat")} onClick={() => setTab("chat")}>💬 Chat</button>
          <button style={S.tab(tab === "kb")} onClick={() => setTab("kb")}>📚 Knowledge Base</button>
          {authUser?.role === "Admin" && <button style={S.tab(tab === "logs")} onClick={() => setTab("logs")}>📋 Logs ({logs.length})</button>}
        </div>

        <div style={{ height: 3, background: "#f0f0f0" }}>
          <div style={{ height: "100%", width: `${ratePct}%`, background: rateColor, transition: "width 0.3s,background 0.3s" }} />
        </div>

        {tab === "chat" && <>
          <div style={S.qRow}>
            {d.quick.map((q, i) => <button key={i} style={S.qBtn} onClick={() => send(q)} disabled={loading}>{q}</button>)}
          </div>
          {escalated && agentTimer != null && (
            <div style={{ background: "#fff9e6", borderBottom: "1px solid #ffe082", padding: "6px 14px", fontSize: 12, color: "#7a5c00", textAlign: "center" }}>
              ⏳ Connecting to live agent — {agentTimer}s remaining
            </div>
          )}
          <div style={S.msgs}>
            {messages.map((m, i) => (
              <div key={i} style={S.row(m.role)}>
                <div style={S.mavatar(m.role)}>{m.role === "bot" ? "🤖" : "👤"}</div>
                <div>
                  <div style={S.bub(m.role)}>{m.text}</div>
                  <div style={{ fontSize: 10, color: "#bbb", marginTop: 2, textAlign: m.role === "user" ? "right" : "left" }}>
                    {m.time?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div style={S.row("bot")}>
                <div style={S.mavatar("bot")}>🤖</div>
                <div style={{ ...S.bub("bot"), display: "flex", gap: 5, alignItems: "center" }}>
                  {[0, 0.2, 0.4].map((delay, i) => (
                    <span key={i} style={{ width: 7, height: 7, background: "#aaa", borderRadius: "50%", display: "inline-block", animation: "bounce 1.2s infinite", animationDelay: `${delay}s` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div style={S.foot}>
            {msgCount >= RATE_LIMIT
              ? <div style={{ flex: 1, textAlign: "center", fontSize: 13, color: "#e74c3c", padding: "8px" }}>Rate limit reached ({RATE_LIMIT} messages/session)</div>
              : <>
                <input style={S.inp} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder={d.placeholder} disabled={loading} />
                <button style={S.sbtn(loading || !input.trim())} onClick={() => send()} disabled={loading || !input.trim()}>➤</button>
              </>
            }
          </div>
          <div style={{ padding: "3px 12px 6px", fontSize: 11, color: "#bbb", textAlign: "right" }}>
            {remaining}/{RATE_LIMIT} messages · {authUser?.name} ({authUser?.role})
          </div>
        </>}

        {tab === "kb" && (
          <div style={{ padding: "1rem", height: 420, overflowY: "auto" }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, color: "#0a1628" }}>TechShop Polonia — Knowledge Base</div>
            {KB.trim().split("\n").filter(l => l.trim()).map((line, i) => {
              const idx = line.indexOf(":");
              const key = line.slice(0, idx);
              const val = line.slice(idx + 1);
              return (
                <div key={i} style={{ marginBottom: 10, padding: "8px 12px", background: "#f4f7fb", borderRadius: 8, borderLeft: "3px solid #0a1628", fontSize: 13 }}>
                  <span style={{ fontWeight: 700, color: "#0a1628" }}>{key}:</span>
                  <span style={{ color: "#555" }}>{val}</span>
                </div>
              );
            })}
            <div style={{ marginTop: 12, padding: "10px 12px", background: "#e8f4fb", borderRadius: 8, fontSize: 12, color: "#555" }}>
              This knowledge base is injected into the AI system prompt so it answers company-specific questions accurately.
            </div>
          </div>
        )}

        {tab === "logs" && authUser?.role === "Admin" && (
          <div style={{ padding: "1rem", height: 420, overflowY: "auto" }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12, color: "#0a1628" }}>Conversation Logs</div>
            {logs.length === 0
              ? <div style={{ color: "#bbb", fontSize: 13, textAlign: "center", marginTop: 40 }}>No conversations yet</div>
              : logs.map((log, i) => (
                <div key={i} style={{ padding: "10px 0", borderBottom: "1px solid #f0f0f0", fontSize: 13 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontWeight: 600, fontSize: 12 }}>#{log.id} · {log.user}</span>
                    <span style={{ fontSize: 11, color: "#aaa" }}>{log.time?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  <div style={{ color: "#555", marginTop: 4, fontSize: 12 }}><b style={{ color: "#0a1628" }}>User:</b> {log.userMsg}</div>
                  <div style={{ color: "#555", fontSize: 12 }}><b style={{ color: "#27ae60" }}>Bot:</b> {log.botReply.slice(0, 90)}…</div>
                  <div style={{ marginTop: 4, display: "flex", gap: 6 }}>
                    <span style={{ background: "#edf3ff", color: "#0a1628", borderRadius: 5, fontSize: 10, padding: "2px 6px" }}>{log.lang.toUpperCase()}</span>
                    {log.esc && <span style={{ background: "#fff0f0", color: "#e74c3c", borderRadius: 5, fontSize: 10, padding: "2px 6px" }}>Escalated</span>}
                  </div>
                </div>
              ))
            }
          </div>
        )}
      </div>
      <div style={{ color: "rgba(255,255,255,0.3)", fontSize: 11, marginTop: 10, textAlign: "center" }}>
        SupportAI · Alessandro Ferone · WSB Merito University Warsaw
      </div>
      <style>{`@keyframes bounce{0%,60%,100%{transform:translateY(0);opacity:.4}30%{transform:translateY(-5px);opacity:1}}`}</style>
    </div>
  );
}
