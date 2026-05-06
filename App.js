Import { useState, useEffect, useCallback } from "react";

const KEY = "wt_v2";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} };

// Sri Lanka Mercantile Holidays — fixed annual (MM-DD) + specific dates (YYYY-MM-DD)
const BASE_HOLIDAYS = new Set([
  "01-01","02-04","05-01","12-25","04-13","04-14",
  "2025-01-14","2025-02-12","2025-02-26","2025-03-13","2025-04-10","2025-04-12",
  "2025-05-12","2025-05-13","2025-06-10","2025-07-10","2025-08-08","2025-09-07",
  "2025-10-06","2025-10-20","2025-11-05","2025-12-04",
  "2026-01-13","2026-02-17","2026-03-04","2026-04-02","2026-04-03",
  "2026-05-02","2026-06-01","2026-07-01","2026-07-31","2026-08-29",
  "2026-09-28","2026-10-27","2026-11-26","2026-12-26",
]);

const todayStr = () => new Date().toISOString().slice(0, 10);

function diffH(a, b) {
  if (!a || !b) return 0;
  return Math.max(0, (new Date(b) - new Date(a)) / 3_600_000);
}
function fmtH(h) {
  if (h <= 0) return "0h 0m";
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return `${hrs}h ${mins}m`;
}
function fmtTime(iso) {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString("en-LK", { hour: "2-digit", minute: "2-digit", hour12: true });
}
function daysInMonth(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}
function allDaysOfMonth(ym) {
  const count = daysInMonth(ym);
  return Array.from({ length: count }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
}

const DAY_META = {
  weekday:  { label: "Weekday",  normalHrs: 8, color: "#38bdf8" },
  saturday: { label: "Saturday", normalHrs: 5, color: "#a78bfa" },
  sunday:   { label: "Sunday",   normalHrs: 0, color: "#f472b6" },
  holiday:  { label: "Holiday",  normalHrs: 0, color: "#fb923c" },
};

// ── Mini Calendar ────────────────────────────────────────────────────────────
function Calendar({ value, onChange, records, getDT }) {
  const [display, setDisplay] = useState(() => value.slice(0, 7));
  const [y, m] = display.split("-").map(Number);
  const firstDow = new Date(y, m - 1, 1).getDay();
  const days = daysInMonth(display);
  const today = todayStr();
  const monthName = new Date(y, m - 1).toLocaleString("en", { month: "long", year: "numeric" });

  const nav = (dir) => {
    const d = new Date(y, m - 1 + dir, 1);
    setDisplay(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  return (
    <div style={{ background: "#080f1e", border: "1px solid #132240", borderRadius: 18, padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <button onClick={() => nav(-1)} style={nb}>‹</button>
        <span style={{ fontWeight: 700, fontSize: 14, color: "#e2e8f0" }}>{monthName}</span>
        <button onClick={() => nav(1)} style={nb}>›</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 1, marginBottom: 4 }}>
        {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
          <div key={d} style={{ textAlign: "center", fontSize: 10, color: "#334155", padding: "2px 0" }}>{d}</div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>
        {Array.from({ length: firstDow }).map((_, i) => <div key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1;
          const ds = `${display}-${String(day).padStart(2, "0")}`;
          const rec = records[ds] || {};
          const dt = getDT(ds);
          const meta = DAY_META[dt];
          const isToday = ds === today;
          const isSelected = ds === value;
          let dot = null;
          if (rec.status === "off") dot = "#f59e0b";
          else if (rec.status === "leave") dot = "#60a5fa";
          else if (rec.inTime) {
            const ot = Math.max(0, diffH(rec.inTime, rec.outTime) - meta.normalHrs);
            dot = ot > 0 ? "#fb923c" : "#22c55e";
          }
          return (
            <button key={ds} onClick={() => onChange(ds)} style={{
              padding: "5px 2px", borderRadius: 8,
              border: isSelected ? `1.5px solid ${meta.color}` : "1.5px solid transparent",
              background: isSelected ? `${meta.color}20` : isToday ? "#132240" : "transparent",
              cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
            }}>
              <span style={{
                fontSize: 12, fontWeight: isToday ? 700 : 400,
                color: isSelected ? meta.color : isToday ? "#f0f9ff"
                  : dt === "sunday" || dt === "holiday" ? "#f472b699"
                  : dt === "saturday" ? "#a78bfa99" : "#64748b",
              }}>{day}</span>
              {dot && <div style={{ width: 4, height: 4, borderRadius: "50%", background: dot }} />}
            </button>
          );
        })}
      </div>
      {/* Legend */}
      <div style={{ display: "flex", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
        {[["#22c55e","Work"],["#fb923c","OT"],["#f59e0b","Off"],["#60a5fa","Leave"],["#f472b6","Sun/Holiday"]].map(([c,l])=>(
          <span key={l} style={{ display:"flex", alignItems:"center", gap:4 }}>
            <div style={{ width:5, height:5, borderRadius:"50%", background:c }} />
            <span style={{ fontSize:10, color:"#334155" }}>{l}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
const nb = { background:"transparent", border:"1px solid #132240", borderRadius:8, color:"#64748b", cursor:"pointer", width:28, height:28, fontSize:18, lineHeight:"1" };

// ── Stat Card ─────────────────────────────────────────────────────────────────
function Stat({ icon, label, value, color }) {
  return (
    <div style={{ background: "#080f1e", border: "1px solid #132240", borderRadius: 14, padding: "16px 14px" }}>
      <div style={{ fontSize: 20 }}>{icon}</div>
      <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color, marginTop: 5 }}>{value}</div>
      <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{label}</div>
    </div>
  );
}

const abtn = (bg, disabled) => ({
  padding: "14px 8px", borderRadius: 12, border: "none",
  cursor: disabled ? "not-allowed" : "pointer",
  background: disabled ? "#0c1a2e" : bg,
  color: disabled ? "#1e3a5f" : "#fff",
  fontWeight: 700, fontSize: 14, fontFamily: "'DM Sans',sans-serif",
  opacity: disabled ? .6 : 1, transition: "opacity .15s",
});
const obtn = (color, active) => ({
  padding: "10px 6px", borderRadius: 11,
  border: `1px solid ${active ? color : color+"44"}`,
  background: active ? color+"18" : "transparent",
  color: active ? color : color+"88",
  fontWeight: 600, fontSize: 12, cursor: "pointer", fontFamily: "'DM Sans',sans-serif",
});

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [records, setRecords] = useState(load);
  const [view, setView] = useState("today");
  const [selDate, setSelDate] = useState(todayStr);
  const [selMonth, setSelMonth] = useState(() => todayStr().slice(0, 7));
  const [editing, setEditing] = useState(false);
  const [mIn, setMIn] = useState("");
  const [mOut, setMOut] = useState("");
  const [toast, setToast] = useState(null);
  const [now, setNow] = useState(new Date());
  const [showHol, setShowHol] = useState(false);
  const [newHol, setNewHol] = useState("");
  const [customHols, setCustomHols] = useState(() => {
    try { return JSON.parse(localStorage.getItem("wt_ch") || "[]"); } catch { return []; }
  });

  useEffect(() => { save(records); }, [records]);
  useEffect(() => { try { localStorage.setItem("wt_ch", JSON.stringify(customHols)); } catch {} }, [customHols]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);

  const isHol = useCallback((ds) => BASE_HOLIDAYS.has(ds) || BASE_HOLIDAYS.has(ds.slice(5)) || customHols.includes(ds), [customHols]);

  const getDT = useCallback((ds) => {
    const dow = new Date(ds).getDay();
    if (isHol(ds)) return "holiday";
    if (dow === 0) return "sunday";
    if (dow === 6) return "saturday";
    return "weekday";
  }, [isHol]);

  const calcOT = (rec, ds) => {
    if (!rec?.inTime || !rec?.outTime) return 0;
    return Math.max(0, diffH(rec.inTime, rec.outTime) - DAY_META[getDT(ds)].normalHrs);
  };

  const showToast = (msg, type = "ok") => { setToast({ msg, type }); setTimeout(() => setToast(null), 2600); };

  const today = todayStr();
  const isToday = selDate === today;
  const rec = records[selDate] || {};
  const dt = getDT(selDate);
  const meta = DAY_META[dt];
  const worked = diffH(rec.inTime, rec.outTime);
  const ot = calcOT(rec, selDate);

  const isLive = isToday && rec.inTime && !rec.outTime;
  const liveW = isLive ? (now - new Date(rec.inTime)) / 3_600_000 : worked;
  const liveOT = Math.max(0, liveW - meta.normalHrs);

  function punch(type) {
    if (!isToday) return showToast("Can only punch for today", "warn");
    const iso = new Date().toISOString();
    if (type === "in") {
      if (rec.inTime) return showToast("Already punched in!", "warn");
      setRecords(r => ({ ...r, [today]: { ...r[today], inTime: iso, status: "work" } }));
      showToast("Punch In recorded ✅");
    } else {
      if (!rec.inTime) return showToast("Punch in first!", "warn");
      if (rec.outTime) return showToast("Already punched out!", "warn");
      setRecords(r => ({ ...r, [today]: { ...r[today], outTime: iso } }));
      showToast("Punch Out recorded ✅");
    }
  }

  function markStatus(status) {
    setRecords(r => ({ ...r, [selDate]: { status, inTime: null, outTime: null } }));
    showToast(status === "off" ? "Day Off marked 🌿" : "Leave marked 📋");
  }

  function openEdit() {
    setMIn(rec.inTime ? new Date(rec.inTime).toTimeString().slice(0, 5) : "");
    setMOut(rec.outTime ? new Date(rec.outTime).toTimeString().slice(0, 5) : "");
    setEditing(true);
  }

  function saveEdit() {
    const inISO = mIn ? new Date(`${selDate}T${mIn}:00`).toISOString() : null;
    const outISO = mOut ? new Date(`${selDate}T${mOut}:00`).toISOString() : null;
    setRecords(r => ({ ...r, [selDate]: { ...r[selDate], inTime: inISO, outTime: outISO, status: "work" } }));
    setEditing(false);
    showToast("Record updated ✅");
  }

  function clearDay() {
    setRecords(r => { const n = { ...r }; delete n[selDate]; return n; });
    setEditing(false);
    showToast("Day cleared 🗑️");
  }

  // Month data
  const monthDays = allDaysOfMonth(selMonth);
  const mRecs = monthDays.map(ds => ({ ds, rec: records[ds] || {}, dt: getDT(ds) }));
  const totalW = mRecs.reduce((s, { ds, rec }) => s + diffH(rec.inTime, rec.outTime), 0);
  const totalOT = mRecs.reduce((s, { ds, rec }) => s + calcOT(rec, ds), 0);
  const wdOT = mRecs.filter(x => x.dt === "weekday").reduce((s, { ds, rec }) => s + calcOT(rec, ds), 0);
  const satOT = mRecs.filter(x => x.dt === "saturday").reduce((s, { ds, rec }) => s + calcOT(rec, ds), 0);
  const sunOT = mRecs.filter(x => x.dt === "sunday").reduce((s, { ds, rec }) => s + calcOT(rec, ds), 0);
  const holOT = mRecs.filter(x => x.dt === "holiday").reduce((s, { ds, rec }) => s + calcOT(rec, ds), 0);
  const wdays = mRecs.filter(x => x.rec.inTime).length;
  const offD = mRecs.filter(x => x.rec.status === "off").length;
  const leaveD = mRecs.filter(x => x.rec.status === "leave").length;

  const editW = mIn && mOut ? Math.max(0, (new Date(`${selDate}T${mOut}`) - new Date(`${selDate}T${mIn}`)) / 3_600_000) : 0;
  const editOT = Math.max(0, editW - meta.normalHrs);

  return (
    <div style={{ minHeight: "100vh", background: "#030710", color: "#e2e8f0", fontFamily: "'DM Sans',sans-serif", paddingBottom: 52 }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />

      {toast && (
        <div style={{
          position:"fixed", top:16, left:"50%", transform:"translateX(-50%)",
          background: toast.type==="warn"?"#3b0f04":"#042214",
          border:`1px solid ${toast.type==="warn"?"#f97316":"#22c55e"}`,
          color:"#fff", padding:"9px 22px", borderRadius:99, fontSize:13,
          zIndex:9999, boxShadow:"0 8px 40px #0009", whiteSpace:"nowrap",
          animation:"fUp .2s ease",
        }}>{toast.msg}</div>
      )}

      {/* Header */}
      <div style={{ background:"#050c18", borderBottom:"1px solid #0d1f38", padding:"18px 16px 0" }}>
        <div style={{ maxWidth:520, margin:"0 auto" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:38, height:38, borderRadius:11, background:"linear-gradient(135deg,#1d4ed8,#06b6d4)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:20 }}>⏱</div>
              <div>
                <div style={{ fontWeight:700, fontSize:16, color:"#f0f9ff", letterSpacing:-.4 }}>Work Tracker</div>
                <div style={{ fontSize:11, color:"#334155" }}>{new Date().toLocaleDateString("en-LK",{weekday:"short",day:"numeric",month:"short",year:"numeric"})}</div>
              </div>
            </div>
            <button onClick={()=>setShowHol(v=>!v)} title="Manage holidays" style={{ background:"#080f1e", border:"1px solid #132240", borderRadius:9, color:"#64748b", cursor:"pointer", padding:"7px 12px", fontSize:15 }}>🗓</button>
          </div>
          <div style={{ display:"flex" }}>
            {[["today","Today"],["history","History"],["ot","OT Summary"]].map(([v,l])=>(
              <button key={v} onClick={()=>setView(v)} style={{
                flex:1, padding:"9px 4px", border:"none", background:"transparent",
                fontFamily:"inherit", fontSize:13, cursor:"pointer",
                fontWeight: view===v?700:400, color: view===v?"#38bdf8":"#334155",
                borderBottom: view===v?"2px solid #38bdf8":"2px solid transparent",
              }}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth:520, margin:"0 auto", padding:"18px 14px" }}>

        {/* TODAY + HISTORY — both use calendar */}
        {(view==="today"||view==="history") && (
          <>
            <Calendar value={selDate} onChange={(ds)=>{setSelDate(ds);setEditing(false);}} records={records} getDT={getDT} />

            {/* Day label + type */}
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12, flexWrap:"wrap" }}>
              <span style={{ fontSize:13, fontWeight:600, color:"#475569" }}>
                {new Date(selDate).toLocaleDateString("en-LK",{weekday:"long",day:"numeric",month:"long"})}
              </span>
              <span style={{ fontSize:11, padding:"2px 10px", borderRadius:99, background:`${meta.color}18`, color:meta.color, border:`1px solid ${meta.color}40`, fontWeight:600 }}>
                {meta.label} · {meta.normalHrs===0?"All OT":`OT after ${meta.normalHrs}h`}
              </span>
            </div>

            {!editing ? (
              <>
                {/* Status card */}
                <div style={{ background:"#060d1a", border:"1px solid #0d1f38", borderRadius:18, padding:"20px 18px", marginBottom:10, position:"relative" }}>
                  {isLive && (
                    <div style={{ position:"absolute", top:12, right:12, display:"flex", alignItems:"center", gap:5, background:"#042214", border:"1px solid #22c55e44", borderRadius:99, padding:"3px 10px" }}>
                      <div style={{ width:6, height:6, borderRadius:"50%", background:"#22c55e", animation:"blink 1.4s infinite" }} />
                      <span style={{ fontSize:10, color:"#22c55e", fontWeight:700 }}>LIVE</span>
                    </div>
                  )}
                  {rec.status==="off"||rec.status==="leave" ? (
                    <div style={{ textAlign:"center", padding:"22px 0" }}>
                      <div style={{ fontSize:44 }}>{rec.status==="off"?"🌿":"📋"}</div>
                      <div style={{ fontSize:18, fontWeight:700, marginTop:8, color:rec.status==="off"?"#f59e0b":"#60a5fa" }}>
                        {rec.status==="off"?"Day Off":"On Leave"}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize:10, color:"#334155", textTransform:"uppercase", letterSpacing:1, marginBottom:4 }}>Worked</div>
                      <div style={{ fontSize:44, fontWeight:700, fontFamily:"'JetBrains Mono',monospace", color:"#f0f9ff", lineHeight:1 }}>
                        {fmtH(isLive?liveW:worked)}
                      </div>
                      {(isLive?liveOT:ot)>0 && (
                        <div style={{ display:"inline-flex", alignItems:"center", gap:6, background:"#160700", border:"1px solid #f9731640", borderRadius:99, padding:"4px 14px", marginTop:10 }}>
                          <span style={{ fontSize:14 }}>🔥</span>
                          <span style={{ fontSize:14, color:"#fb923c", fontWeight:700 }}>OT: {fmtH(isLive?liveOT:ot)}</span>
                        </div>
                      )}
                      <div style={{ display:"flex", gap:0, marginTop:18, paddingTop:14, borderTop:"1px solid #0d1f38" }}>
                        {[{i:"🟢",l:"In",v:fmtTime(rec.inTime)},{i:"🔴",l:"Out",v:fmtTime(rec.outTime)}].map(({i,l,v})=>(
                          <div key={l} style={{ flex:1 }}>
                            <div style={{ fontSize:11, color:"#334155" }}>{i} {l}</div>
                            <div style={{ fontSize:22, fontWeight:600, fontFamily:"'JetBrains Mono',monospace", color:"#cbd5e1", marginTop:2 }}>{v}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Punch buttons — only for today */}
                {isToday && (
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:8 }}>
                    <button onClick={()=>punch("in")} disabled={!!rec.inTime||rec.status==="off"||rec.status==="leave"} style={abtn("linear-gradient(135deg,#16a34a,#15803d)",!!rec.inTime||rec.status==="off"||rec.status==="leave")}>🟢 Punch In</button>
                    <button onClick={()=>punch("out")} disabled={!rec.inTime||!!rec.outTime} style={abtn("linear-gradient(135deg,#dc2626,#b91c1c)",!rec.inTime||!!rec.outTime)}>🔴 Punch Out</button>
                  </div>
                )}

                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:8 }}>
                  <button onClick={()=>markStatus("off")} style={obtn("#f59e0b",rec.status==="off")}>🌿 Day Off</button>
                  <button onClick={()=>markStatus("leave")} style={obtn("#60a5fa",rec.status==="leave")}>📋 Leave</button>
                  <button onClick={openEdit} style={obtn("#94a3b8",false)}>✏️ Edit</button>
                </div>
                {(rec.inTime||rec.status) && (
                  <button onClick={clearDay} style={{ width:"100%", padding:"9px", borderRadius:11, border:"1px dashed #132240", background:"transparent", color:"#334155", cursor:"pointer", fontSize:12, fontFamily:"inherit" }}>🗑️ Clear this day</button>
                )}
              </>
            ) : (
              /* Edit panel */
              <div style={{ background:"#060d1a", border:"1px solid #0d1f38", borderRadius:18, padding:20 }}>
                <div style={{ fontWeight:700, fontSize:15, marginBottom:4 }}>✏️ Edit — {selDate}</div>
                <div style={{ fontSize:11, color:`${meta.color}`, marginBottom:14 }}>{meta.label} · {meta.normalHrs===0?"All hours count as OT":`OT starts after ${meta.normalHrs}h`}</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
                  {[["🟢 Punch In",mIn,setMIn],["🔴 Punch Out",mOut,setMOut]].map(([lbl,val,set])=>(
                    <div key={lbl}>
                      <div style={{ fontSize:12, color:"#475569", marginBottom:5 }}>{lbl}</div>
                      <input type="time" value={val} onChange={e=>set(e.target.value)} style={{ width:"100%", padding:"10px 12px", borderRadius:10, border:"1px solid #132240", background:"#030710", color:"#e2e8f0", fontSize:15, fontFamily:"inherit", boxSizing:"border-box" }} />
                    </div>
                  ))}
                </div>
                {mIn&&mOut&&(
                  <div style={{ background:"#030710", border:"1px solid #0d1f38", borderRadius:10, padding:"9px 13px", marginBottom:12, fontSize:13, color:"#64748b" }}>
                    Worked: <b style={{ color:"#38bdf8" }}>{fmtH(editW)}</b>{editOT>0&&<> · OT: <b style={{ color:"#fb923c" }}>{fmtH(editOT)}</b></>}
                  </div>
                )}
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
                  <button onClick={()=>setEditing(false)} style={obtn("#64748b",false)}>Cancel</button>
                  <button onClick={saveEdit} style={abtn("linear-gradient(135deg,#2563eb,#0ea5e9)",false)}>Save ✅</button>
                </div>
              </div>
            )}
          </>
        )}

        {/* OT SUMMARY */}
        {view==="ot" && (
          <>
            <input type="month" value={selMonth} onChange={e=>setSelMonth(e.target.value)} style={{ width:"100%", padding:"11px 14px", borderRadius:12, border:"1px solid #132240", background:"#060d1a", color:"#e2e8f0", fontSize:14, fontFamily:"inherit", marginBottom:14, boxSizing:"border-box" }} />

            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:10 }}>
              <Stat icon="⏱" label="Total Worked" value={fmtH(totalW)} color="#38bdf8" />
              <Stat icon="🔥" label="Total OT" value={fmtH(totalOT)} color="#fb923c" />
              <Stat icon="💼" label="Work Days" value={wdays} color="#22c55e" />
              <Stat icon="📋" label="Off / Leave" value={`${offD} / ${leaveD}`} color="#f59e0b" />
            </div>

            {/* OT breakdown */}
            <div style={{ background:"#060d1a", border:"1px solid #0d1f38", borderRadius:16, overflow:"hidden", marginBottom:12 }}>
              <div style={{ padding:"13px 16px", borderBottom:"1px solid #0d1f38", fontSize:11, fontWeight:700, color:"#334155", textTransform:"uppercase", letterSpacing:1 }}>OT Breakdown</div>
              {[
                { label:"Weekday OT",  sub:"After 8 hours",  val:wdOT,  color:"#38bdf8", icon:"📅" },
                { label:"Saturday OT", sub:"After 5 hours",  val:satOT, color:"#a78bfa", icon:"🗓" },
                { label:"Sunday OT",   sub:"All hours",       val:sunOT, color:"#f472b6", icon:"☀️" },
                { label:"Holiday OT",  sub:"All hours (Poya/Mercantile)", val:holOT, color:"#fb923c", icon:"🎌" },
              ].map(({label,sub,val,color,icon})=>(
                <div key={label} style={{ display:"flex", alignItems:"center", padding:"13px 16px", borderBottom:"1px solid #050a14" }}>
                  <span style={{ fontSize:20, marginRight:12 }}>{icon}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, color:"#cbd5e1", fontWeight:600 }}>{label}</div>
                    <div style={{ fontSize:11, color:"#334155" }}>{sub}</div>
                  </div>
                  <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:16, fontWeight:700, color:val>0?color:"#132240" }}>{fmtH(val)}</div>
                </div>
              ))}
              <div style={{ display:"flex", alignItems:"center", padding:"14px 16px", background:"#030710" }}>
                <span style={{ fontSize:20, marginRight:12 }}>🏆</span>
                <div style={{ flex:1, fontWeight:700, fontSize:14 }}>Total OT</div>
                <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:22, fontWeight:700, color:"#fb923c" }}>{fmtH(totalOT)}</div>
              </div>
            </div>

            {/* Daily log */}
            <div style={{ background:"#060d1a", border:"1px solid #0d1f38", borderRadius:16, overflow:"hidden" }}>
              <div style={{ padding:"13px 16px", borderBottom:"1px solid #0d1f38", fontSize:11, fontWeight:700, color:"#334155", textTransform:"uppercase", letterSpacing:1 }}>Daily Log</div>
              {mRecs.filter(x=>x.rec.inTime||x.rec.status).length===0 && (
                <div style={{ padding:32, textAlign:"center", color:"#132240", fontSize:13 }}>No records this month</div>
              )}
              {mRecs.filter(x=>x.rec.inTime||x.rec.status).map(({ds,rec,dt})=>{
                const ot=calcOT(rec,ds);
                const w=diffH(rec.inTime,rec.outTime);
                const m=DAY_META[dt];
                return (
                  <div key={ds} style={{ display:"flex", alignItems:"center", padding:"9px 14px", borderBottom:"1px solid #050a14" }}>
                    <div style={{ width:46 }}>
                      <div style={{ fontSize:13, fontWeight:700, color:m.color, fontFamily:"'JetBrains Mono'" }}>{ds.slice(8)}</div>
                      <div style={{ fontSize:10, color:"#334155" }}>{new Date(ds).toLocaleString("en",{weekday:"short"})}</div>
                    </div>
                    <div style={{ flex:1, fontSize:11, color:"#475569" }}>
                      {rec.status==="off"?"🌿 Off":rec.status==="leave"?"📋 Leave":(
                        <span style={{ fontFamily:"'JetBrains Mono'", color:"#475569" }}>{fmtTime(rec.inTime)}–{fmtTime(rec.outTime)}</span>
                      )}
                    </div>
                    <div style={{ fontFamily:"'JetBrains Mono'", fontSize:12, color:"#475569", marginRight:8 }}>{rec.inTime?fmtH(w):""}</div>
                    <div style={{ width:54, textAlign:"right", fontFamily:"'JetBrains Mono'", fontSize:12, fontWeight:700, color:ot>0?"#fb923c":"#132240" }}>
                      {ot>0?`+${fmtH(ot)}`:"—"}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Holiday Manager */}
      {showHol && (
        <div style={{ position:"fixed", inset:0, background:"#000b", display:"flex", alignItems:"flex-end", justifyContent:"center", zIndex:200 }} onClick={()=>setShowHol(false)}>
          <div style={{ background:"#060d1a", border:"1px solid #132240", borderRadius:"20px 20px 0 0", padding:24, width:"100%", maxWidth:520 }} onClick={e=>e.stopPropagation()}>
            <div style={{ fontWeight:700, fontSize:16, marginBottom:3 }}>🗓 Custom Holidays</div>
            <div style={{ fontSize:12, color:"#334155", marginBottom:16 }}>Add Poya days or other holidays not in the built-in list. These will count as full OT days.</div>
            <div style={{ display:"flex", gap:8, marginBottom:12 }}>
              <input type="date" value={newHol} onChange={e=>setNewHol(e.target.value)} style={{ flex:1, padding:"10px 12px", borderRadius:10, border:"1px solid #132240", background:"#030710", color:"#e2e8f0", fontFamily:"inherit", fontSize:14 }} />
              <button onClick={()=>{
                if(!newHol)return;
                if(!customHols.includes(newHol))setCustomHols(h=>[...h,newHol].sort());
                setNewHol("");
                showToast("Holiday added 🎌");
              }} style={{ padding:"10px 16px", borderRadius:10, border:"none", background:"linear-gradient(135deg,#1d4ed8,#06b6d4)", color:"#fff", fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>Add</button>
            </div>
            <div style={{ maxHeight:200, overflowY:"auto" }}>
              {customHols.length===0&&<div style={{ fontSize:13, color:"#132240", padding:"10px 0" }}>No custom holidays yet</div>}
              {customHols.map(ds=>(
                <div key={ds} style={{ display:"flex", alignItems:"center", padding:"8px 0", borderBottom:"1px solid #0d1f38" }}>
                  <span style={{ flex:1, fontSize:13, color:"#94a3b8", fontFamily:"'JetBrains Mono'" }}>{ds}</span>
                  <span style={{ fontSize:12, color:"#334155", marginRight:10 }}>{new Date(ds).toLocaleDateString("en-LK",{weekday:"short",day:"numeric",month:"short"})}</span>
                  <button onClick={()=>setCustomHols(h=>h.filter(x=>x!==ds))} style={{ background:"#160404", border:"1px solid #7f1d1d", borderRadius:7, color:"#ef4444", cursor:"pointer", padding:"3px 10px", fontSize:12 }}>✕</button>
                </div>
              ))}
            </div>
            <button onClick={()=>setShowHol(false)} style={{ marginTop:14, width:"100%", padding:12, borderRadius:12, border:"1px solid #132240", background:"transparent", color:"#475569", cursor:"pointer", fontFamily:"inherit" }}>Close</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes blink{0%,100%{opacity:1}50%{opacity:.25}}
        @keyframes fUp{from{opacity:0;transform:translateY(-10px) translateX(-50%)}to{opacity:1;transform:translateY(0) translateX(-50%)}}
        *{-webkit-tap-highlight-color:transparent;box-sizing:border-box}
        input[type=month]::-webkit-calendar-picker-indicator,
        input[type=time]::-webkit-calendar-picker-indicator,
        input[type=date]::-webkit-calendar-picker-indicator{filter:invert(.4);cursor:pointer}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-track{background:#030710}::-webkit-scrollbar-thumb{background:#132240;border-radius:3px}
      `}</style>
    </div>
  );
}

function Stat({icon,label,value,color}){
  return(
    <div style={{background:"#060d1a",border:"1px solid #0d1f38",borderRadius:14,padding:"15px 13px"}}>
      <div style={{fontSize:20}}>{icon}</div>
      <div style={{fontSize:22,fontWeight:700,fontFamily:"'JetBrains Mono',monospace",color,marginTop:5}}>{value}</div>
      <div style={{fontSize:11,color:"#334155",marginTop:2}}>{label}</div>
    </div>
  );
}
Me coad eka app ekak karaganna oni
