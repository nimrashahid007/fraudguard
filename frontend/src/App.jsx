import React, { useState, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import {
  ShieldAlert, ShieldCheck, ShieldQuestion, FileSearch, Plus, ChevronDown,
  ChevronUp, AlertTriangle, Fingerprint, Clock, MapPin, Users, Banknote
} from "lucide-react";

/* ---------------------------------------------------------------
   FraudGuard — claims investigation desk
   Design: manila case-file / evidence-desk aesthetic.
   Ink navy ground, amber "stamp" accent for risk, teal for clear.
   Mono type carries case IDs & figures like a ledger.
----------------------------------------------------------------*/

const INK = {
  bg: "#12181F",
  panel: "#1A222C",
  panelRaised: "#212B37",
  border: "#2C3742",
  borderStrong: "#3B4757",
  text: "#EDEFF3",
  textSecondary: "#97A2B0",
  textMuted: "#616E7D",
  amber: "#E0A430",
  amberDim: "#8A6320",
  teal: "#35B88A",
  tealDim: "#1F6B50",
  red: "#E15252",
  redDim: "#7A2E2E",
  blue: "#4A90D9",
};

const CLAIM_TYPES = [
  "Auto collision", "Auto theft", "Property fire", "Property water damage",
  "Slip and fall", "Workers comp injury", "Medical / health", "Travel"
];

const seedClaims = [
  { id: "CLM-88213", type: "Auto collision", amount: 18400, policyAgeMonths: 3, daysToReport: 11, priorClaims: 2, witness: false, locationMismatch: true, roundAmount: false, severity: "major", score: 78, band: "investigate", filedAt: "2 hrs ago" },
  { id: "CLM-88190", type: "Property water damage", amount: 6200, policyAgeMonths: 41, daysToReport: 1, priorClaims: 0, witness: true, locationMismatch: false, roundAmount: false, severity: "minor", score: 14, band: "clear", filedAt: "6 hrs ago" },
  { id: "CLM-88177", type: "Auto theft", amount: 25000, policyAgeMonths: 2, daysToReport: 9, priorClaims: 1, witness: false, locationMismatch: false, roundAmount: true, severity: "major", score: 65, band: "review", filedAt: "1 day ago" },
  { id: "CLM-88155", type: "Slip and fall", amount: 4300, policyAgeMonths: 78, daysToReport: 2, priorClaims: 0, witness: true, locationMismatch: false, roundAmount: false, severity: "minor", score: 9, band: "clear", filedAt: "1 day ago" },
  { id: "CLM-88140", type: "Workers comp injury", amount: 31000, policyAgeMonths: 5, daysToReport: 14, priorClaims: 3, witness: false, locationMismatch: true, roundAmount: true, severity: "major", score: 91, band: "investigate", filedAt: "2 days ago" },
  { id: "CLM-88121", type: "Property fire", amount: 52000, policyAgeMonths: 60, daysToReport: 1, priorClaims: 0, witness: true, locationMismatch: false, roundAmount: false, severity: "major", score: 22, band: "clear", filedAt: "3 days ago" },
];

/* --- client-side risk engine (mirrors the server-side ML weighting) --- */
function scoreClaim(c) {
  const amount = Number(c.amount) || 0;
  const factors = [];
  let score = 0;

  const w = (points, label, detail) => { score += points; if (points > 0) factors.push({ label, detail, points }); };

  if (c.policyAgeMonths < 6) w(22, "New policy", `Policy is only ${c.policyAgeMonths} mo old — claims filed early in a policy carry elevated risk`);
  else if (c.policyAgeMonths < 12) w(10, "Recent policy", `Policy is ${c.policyAgeMonths} mo old`);

  if (c.daysToReport > 7) w(18, "Delayed reporting", `Filed ${c.daysToReport} days after the incident`);
  else if (c.daysToReport > 3) w(8, "Slow reporting", `Filed ${c.daysToReport} days after the incident`);

  if (c.priorClaims >= 3) w(20, "Claim history", `${c.priorClaims} prior claims on file`);
  else if (c.priorClaims === 2) w(10, "Claim history", `${c.priorClaims} prior claims on file`);

  if (!c.witness) w(8, "No witness", "No corroborating witness listed");

  if (c.locationMismatch) w(20, "Location mismatch", "Reported location doesn't match incident record");

  if (c.roundAmount) w(10, "Round-number amount", "Claim amount is a suspiciously round figure");

  if (amount > 40000) w(14, "High claim value", `$${amount.toLocaleString()} is well above typical claims of this type`);
  else if (amount > 20000) w(6, "Elevated claim value", `$${amount.toLocaleString()} is above the median for this type`);

  if (c.severity === "major" && c.policyAgeMonths < 6) w(8, "Severity vs tenure", "Major loss reported on a brand-new policy");

  score = Math.max(2, Math.min(98, score + Math.round((Math.random() - 0.5) * 4)));
  const band = score >= 70 ? "investigate" : score >= 40 ? "review" : "clear";
  return { score, band, factors: factors.sort((a, b) => b.points - a.points) };
}

const bandMeta = {
  investigate: { color: INK.red, dim: INK.redDim, label: "Investigate", Icon: ShieldAlert },
  review: { color: INK.amber, dim: INK.amberDim, label: "Review", Icon: ShieldQuestion },
  clear: { color: INK.teal, dim: INK.tealDim, label: "Clear", Icon: ShieldCheck },
};

function RiskDial({ score, band }) {
  const meta = bandMeta[band];
  const angle = -90 + (score / 100) * 180;
  const r = 78, cx = 100, cy = 100;
  const toXY = (deg) => {
    const rad = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const [x1, y1] = toXY(180);
  const [x2, y2] = toXY(0);
  const [nx, ny] = toXY(angle);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <svg width="200" height="120" viewBox="0 0 200 120">
        <path d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`} stroke={INK.border} strokeWidth="14" fill="none" strokeLinecap="round" />
        <path
          d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${toXY(-90 + Math.min(score, 100) * 1.8)[0]} ${toXY(-90 + Math.min(score, 100) * 1.8)[1]}`}
          stroke={meta.color} strokeWidth="14" fill="none" strokeLinecap="round"
        />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={INK.text} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="5" fill={INK.text} />
      </svg>
      <div style={{ marginTop: -34, textAlign: "center" }}>
        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 34, fontWeight: 600, color: meta.color, lineHeight: 1 }}>{score}</div>
        <div style={{ fontSize: 11, color: INK.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", marginTop: 2 }}>risk index</div>
      </div>
    </div>
  );
}

function StampVerdict({ band }) {
  const meta = bandMeta[band];
  const { Icon } = meta;
  return (
    <div style={{
      display: "inline-flex", alignItems: "center", gap: 8,
      border: `2px solid ${meta.color}`, borderRadius: 4, padding: "6px 14px",
      transform: "rotate(-3deg)", color: meta.color,
      fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700,
      letterSpacing: "0.12em", fontSize: 13, textTransform: "uppercase",
      background: `${meta.color}14`,
    }}>
      <Icon size={16} strokeWidth={2.4} />
      {meta.label}
    </div>
  );
}

function Field({ label, children, hint }) {
  return (
    <label style={{ display: "block", marginBottom: 14 }}>
      <div style={{ fontSize: 11.5, color: INK.textSecondary, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6, fontFamily: "'Space Grotesk', sans-serif" }}>
        {label}
      </div>
      {children}
      {hint && <div style={{ fontSize: 11, color: INK.textMuted, marginTop: 4 }}>{hint}</div>}
    </label>
  );
}

const inputStyle = {
  width: "100%", background: INK.panelRaised, border: `1px solid ${INK.border}`,
  borderRadius: 6, padding: "9px 11px", color: INK.text, fontSize: 13.5,
  fontFamily: "'IBM Plex Mono', monospace", outline: "none", boxSizing: "border-box",
};

function ToggleChip({ active, onClick, children, icon: Icon }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        background: active ? `${INK.blue}22` : INK.panelRaised,
        border: `1px solid ${active ? INK.blue : INK.border}`,
        color: active ? "#8FC3F0" : INK.textSecondary,
        borderRadius: 20, padding: "6px 12px", fontSize: 12.5, cursor: "pointer",
        fontFamily: "'Inter', sans-serif", transition: "all .12s",
      }}
    >
      {Icon && <Icon size={13} />}
      {children}
    </button>
  );
}

export default function FraudGuardDashboard() {
  const [claims, setClaims] = useState(seedClaims);
  const [expanded, setExpanded] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    type: CLAIM_TYPES[0], amount: 12000, policyAgeMonths: 18, daysToReport: 2,
    priorClaims: 0, witness: true, locationMismatch: false, roundAmount: false, severity: "minor",
  });
  const [lastResult, setLastResult] = useState(null);

  const stats = useMemo(() => {
    const total = claims.length;
    const investigate = claims.filter(c => c.band === "investigate").length;
    const review = claims.filter(c => c.band === "review").length;
    const totalExposure = claims.filter(c => c.band !== "clear").reduce((s, c) => s + c.amount, 0);
    return { total, investigate, review, totalExposure };
  }, [claims]);

  const pieData = [
    { name: "Clear", value: claims.filter(c => c.band === "clear").length, color: INK.teal },
    { name: "Review", value: claims.filter(c => c.band === "review").length, color: INK.amber },
    { name: "Investigate", value: claims.filter(c => c.band === "investigate").length, color: INK.red },
  ];

  const barData = [...claims]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(c => ({ id: c.id.replace("CLM-", ""), score: c.score, band: c.band }));

  const submitClaim = () => {
    const result = scoreClaim(form);
    const newClaim = {
      id: `CLM-${Math.floor(80000 + Math.random() * 9000)}`,
      type: form.type, amount: Number(form.amount), policyAgeMonths: Number(form.policyAgeMonths),
      daysToReport: Number(form.daysToReport), priorClaims: Number(form.priorClaims),
      witness: form.witness, locationMismatch: form.locationMismatch, roundAmount: form.roundAmount,
      severity: form.severity, score: result.score, band: result.band, filedAt: "just now",
    };
    setClaims(prev => [newClaim, ...prev]);
    setLastResult({ ...result, id: newClaim.id });
    setExpanded(newClaim.id);
  };

  return (
    <div style={{
      background: INK.bg, color: INK.text, minHeight: "100vh",
      fontFamily: "'Inter', sans-serif", padding: "28px 24px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        input[type=range] { accent-color: ${INK.amber}; }
        input:focus, select:focus { border-color: ${INK.amber} !important; }
        select { appearance: none; }
        .row-hover:hover { background: ${INK.panelRaised} !important; }
        ::-webkit-scrollbar { height: 6px; width: 6px; }
        ::-webkit-scrollbar-thumb { background: ${INK.border}; border-radius: 4px; }
      `}</style>

      {/* header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 22, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Fingerprint size={22} color={INK.amber} />
            <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, letterSpacing: "-0.01em" }}>FraudGuard</span>
          </div>
          <div style={{ color: INK.textMuted, fontSize: 13, marginTop: 4 }}>Claims investigation desk — anomaly scoring for incoming claims</div>
        </div>
        <button
          onClick={() => setShowForm(s => !s)}
          style={{
            display: "flex", alignItems: "center", gap: 8, background: INK.amber, color: "#241A05",
            border: "none", borderRadius: 6, padding: "10px 16px", fontWeight: 600, fontSize: 13.5,
            cursor: "pointer", fontFamily: "'Space Grotesk', sans-serif",
          }}
        >
          <Plus size={16} strokeWidth={2.6} /> Submit claim
        </button>
      </div>

      {/* stat row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 22 }}>
        {[
          { label: "Open claims", value: stats.total, icon: FileSearch, color: INK.blue },
          { label: "Flagged for review", value: stats.review, icon: ShieldQuestion, color: INK.amber },
          { label: "Flagged to investigate", value: stats.investigate, icon: ShieldAlert, color: INK.red },
          { label: "Exposure at risk", value: `$${(stats.totalExposure / 1000).toFixed(0)}k`, icon: Banknote, color: INK.teal },
        ].map((s, i) => (
          <div key={i} style={{ background: INK.panel, border: `1px solid ${INK.border}`, borderRadius: 10, padding: "14px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: INK.textMuted, fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              <s.icon size={14} color={s.color} /> {s.label}
            </div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 26, fontWeight: 600, marginTop: 6, color: INK.text }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* intake form */}
      {showForm && (
        <div style={{ background: INK.panel, border: `1px solid ${INK.border}`, borderRadius: 12, padding: 20, marginBottom: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 15 }}>New claim intake</div>
            <div style={{ fontSize: 11, color: INK.textMuted }}>Scored instantly by the risk engine on submit</div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 20px" }}>
            <Field label="Claim type">
              <select style={inputStyle} value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                {CLAIM_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Claim amount (USD)">
              <input type="number" style={inputStyle} value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label="Policy age (months)">
              <input type="number" style={inputStyle} value={form.policyAgeMonths} onChange={e => setForm({ ...form, policyAgeMonths: e.target.value })} />
            </Field>
            <Field label="Days from incident to report">
              <input type="number" style={inputStyle} value={form.daysToReport} onChange={e => setForm({ ...form, daysToReport: e.target.value })} />
            </Field>
            <Field label="Prior claims on file">
              <input type="number" style={inputStyle} value={form.priorClaims} onChange={e => setForm({ ...form, priorClaims: e.target.value })} />
            </Field>
            <Field label="Severity">
              <select style={inputStyle} value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })}>
                <option value="minor">Minor</option>
                <option value="major">Major</option>
              </select>
            </Field>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "6px 0 18px" }}>
            <ToggleChip icon={Users} active={form.witness} onClick={() => setForm({ ...form, witness: !form.witness })}>Witness on file</ToggleChip>
            <ToggleChip icon={MapPin} active={form.locationMismatch} onClick={() => setForm({ ...form, locationMismatch: !form.locationMismatch })}>Location mismatch</ToggleChip>
            <ToggleChip icon={Banknote} active={form.roundAmount} onClick={() => setForm({ ...form, roundAmount: !form.roundAmount })}>Round-number amount</ToggleChip>
          </div>

          <button
            onClick={submitClaim}
            style={{
              background: INK.text, color: INK.bg, border: "none", borderRadius: 6,
              padding: "10px 18px", fontWeight: 600, fontSize: 13.5, cursor: "pointer",
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            Run risk assessment
          </button>

          {lastResult && (
            <div style={{ marginTop: 20, borderTop: `1px solid ${INK.border}`, paddingTop: 18, display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
              <RiskDial score={lastResult.score} band={lastResult.band} />
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, color: INK.textSecondary }}>{lastResult.id}</span>
                  <StampVerdict band={lastResult.band} />
                </div>
                {lastResult.factors.length === 0 ? (
                  <div style={{ fontSize: 13, color: INK.textMuted }}>No elevated risk factors detected for this claim.</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {lastResult.factors.slice(0, 5).map((f, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5 }}>
                        <AlertTriangle size={13} color={INK.amber} style={{ marginTop: 2, flexShrink: 0 }} />
                        <div>
                          <span style={{ color: INK.text, fontWeight: 500 }}>{f.label}</span>
                          <span style={{ color: INK.textMuted }}> — {f.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* charts */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)", gap: 14, marginBottom: 22 }}>
        <div style={{ background: INK.panel, border: `1px solid ${INK.border}`, borderRadius: 12, padding: "16px 18px" }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 13.5, marginBottom: 12, color: INK.textSecondary, textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Highest risk claims
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={barData} layout="vertical" margin={{ left: 6, right: 16 }}>
              <CartesianGrid stroke={INK.border} horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={{ fill: INK.textMuted, fontSize: 11 }} axisLine={{ stroke: INK.border }} tickLine={false} />
              <YAxis type="category" dataKey="id" tick={{ fill: INK.textSecondary, fontSize: 11.5, fontFamily: "IBM Plex Mono" }} axisLine={{ stroke: INK.border }} tickLine={false} width={64} />
              <Tooltip contentStyle={{ background: INK.panelRaised, border: `1px solid ${INK.border}`, borderRadius: 8, fontSize: 12 }} labelStyle={{ color: INK.text }} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
              <Bar dataKey="score" radius={[0, 4, 4, 0]} barSize={16}>
                {barData.map((d, i) => <Cell key={i} fill={bandMeta[d.band].color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ background: INK.panel, border: `1px solid ${INK.border}`, borderRadius: 12, padding: "16px 18px" }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 13.5, marginBottom: 4, color: INK.textSecondary, textTransform: "uppercase", letterSpacing: "0.04em" }}>
            Queue breakdown
          </div>
          <ResponsiveContainer width="100%" height={190}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={3}>
                {pieData.map((d, i) => <Cell key={i} fill={d.color} stroke={INK.panel} strokeWidth={2} />)}
              </Pie>
              <Tooltip contentStyle={{ background: INK.panelRaised, border: `1px solid ${INK.border}`, borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", justifyContent: "center", gap: 14, fontSize: 12, marginTop: -6 }}>
            {pieData.map((d, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 5, color: INK.textSecondary }}>
                <span style={{ width: 9, height: 9, borderRadius: 2, background: d.color }} />{d.name} {d.value}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* claims queue */}
      <div style={{ background: INK.panel, border: `1px solid ${INK.border}`, borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: "14px 18px", borderBottom: `1px solid ${INK.border}`, fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 13.5, color: INK.textSecondary, textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Claims queue
        </div>
        <div>
          {claims.map(c => {
            const meta = bandMeta[c.band];
            const isOpen = expanded === c.id;
            const result = isOpen ? scoreClaim(c) : null;
            return (
              <div key={c.id} className="row-hover" style={{ borderBottom: `1px solid ${INK.border}` }}>
                <div
                  onClick={() => setExpanded(isOpen ? null : c.id)}
                  style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", cursor: "pointer" }}
                >
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12.5, color: INK.textSecondary, width: 92 }}>{c.id}</span>
                  <span style={{ flex: 1, fontSize: 13.5 }}>{c.type}</span>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12.5, color: INK.textMuted, width: 90, textAlign: "right" }}>${c.amount.toLocaleString()}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 5, width: 100, color: INK.textMuted, fontSize: 12 }}>
                    <Clock size={12} /> {c.filedAt}
                  </span>
                  <span style={{
                    display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600,
                    color: meta.color, background: `${meta.color}18`, border: `1px solid ${meta.color}55`,
                    borderRadius: 20, padding: "3px 10px", width: 118, justifyContent: "center",
                  }}>
                    <meta.Icon size={12} /> {meta.label}
                  </span>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: meta.color, width: 32, textAlign: "right" }}>{c.score}</span>
                  {isOpen ? <ChevronUp size={16} color={INK.textMuted} /> : <ChevronDown size={16} color={INK.textMuted} />}
                </div>
                {isOpen && result && (
                  <div style={{ padding: "4px 18px 18px 124px", display: "flex", flexDirection: "column", gap: 6 }}>
                    {result.factors.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: INK.textMuted }}>No elevated risk factors — consistent with typical claims of this type.</div>
                    ) : result.factors.map((f, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5 }}>
                        <AlertTriangle size={13} color={INK.amber} style={{ marginTop: 2, flexShrink: 0 }} />
                        <div><span style={{ color: INK.text, fontWeight: 500 }}>{f.label}</span><span style={{ color: INK.textMuted }}> — {f.detail}</span></div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ marginTop: 16, fontSize: 11.5, color: INK.textMuted, textAlign: "center" }}>
        Scoring shown here runs client-side to demonstrate the model's logic. The production system trains a gradient-boosted classifier on historical claims in the FastAPI backend.
      </div>
    </div>
  );
}
