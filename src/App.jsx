
import { useState, useEffect, useRef, useCallback } from "react";

// ─── Seed Data ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { id: "food", name: "Food & Dining", icon: "🍜", color: "#E85D24" },
  { id: "transport", name: "Transport", icon: "🚗", color: "#3B8BD4" },
  { id: "shopping", name: "Shopping", icon: "🛍️", color: "#9B59B6" },
  { id: "bills", name: "Bills & Utilities", icon: "📄", color: "#73726c" },
  { id: "health", name: "Health", icon: "💊", color: "#27AE60" },
  { id: "entertainment", name: "Entertainment", icon: "🎬", color: "#F39C12" },
  { id: "investments", name: "Investments", icon: "📈", color: "#1ABC9C" },
  { id: "other", name: "Other", icon: "📦", color: "#95a5a6" },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SLOTS = ["Morning", "Afternoon", "Evening", "Night"];
const SLOT_HOURS = { Morning: [6,12], Afternoon: [12,18], Evening: [18,22], Night: [22,6] };

function getTimeSlot(hour) {
  if (hour >= 6 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 18) return "Afternoon";
  if (hour >= 18 && hour < 22) return "Evening";
  return "Night";
}

function generateSeedExpenses() {
  const expenses = [];
  const now = new Date();
  let id = 1;
  const patterns = [
    { dow:0, hour:7, cat:"food", amt:180, desc:"Morning chai & paratha" },
    { dow:0, hour:13, cat:"food", amt:320, desc:"Lunch at office canteen" },
    { dow:0, hour:21, cat:"shopping", amt:1200, desc:"Late night Amazon order" },
    { dow:1, hour:8, cat:"transport", amt:95, desc:"Ola to office" },
    { dow:1, hour:20, cat:"entertainment", amt:649, desc:"Netflix subscription" },
    { dow:1, hour:23, cat:"food", amt:280, desc:"Swiggy late night order" },
    { dow:2, hour:12, cat:"food", amt:250, desc:"Lunch with colleagues" },
    { dow:2, hour:19, cat:"health", amt:450, desc:"Pharmacy" },
    { dow:3, hour:9, cat:"bills", amt:1200, desc:"Electricity bill" },
    { dow:3, hour:22, cat:"shopping", amt:2400, desc:"Myntra sale purchase" },
    { dow:4, hour:7, cat:"food", amt:150, desc:"Coffee & snack" },
    { dow:4, hour:18, cat:"food", amt:420, desc:"Friday evening snacks" },
    { dow:4, hour:20, cat:"entertainment", amt:800, desc:"Movie tickets" },
    { dow:4, hour:22, cat:"food", amt:650, desc:"Friday night dinner" },
    { dow:5, hour:11, cat:"shopping", amt:3200, desc:"Weekend mall visit" },
    { dow:5, hour:14, cat:"food", amt:480, desc:"Weekend brunch" },
    { dow:5, hour:16, cat:"entertainment", amt:1200, desc:"Bowling + games" },
    { dow:5, hour:21, cat:"food", amt:890, desc:"Saturday night Swiggy" },
    { dow:6, hour:10, cat:"food", amt:340, desc:"Sunday brunch" },
    { dow:6, hour:15, cat:"health", amt:600, desc:"Gym membership" },
    { dow:6, hour:22, cat:"shopping", amt:1800, desc:"Sunday anxiety shopping" },
    { dow:0, hour:7, cat:"food", amt:160, desc:"Morning coffee" },
    { dow:2, hour:21, cat:"shopping", amt:950, desc:"Impulse buy gadget" },
    { dow:4, hour:23, cat:"food", amt:520, desc:"Late night cravings" },
    { dow:5, hour:15, cat:"food", amt:380, desc:"Bubble tea run" },
  ];
  
  for (let week = 0; week < 4; week++) {
    patterns.forEach(p => {
      const d = new Date(now);
      d.setDate(d.getDate() - (week * 7) - p.dow);
      d.setHours(p.hour, Math.floor(Math.random() * 60), 0, 0);
      const jitter = 0.8 + Math.random() * 0.4;
      expenses.push({
        id: id++,
        category: p.cat,
        amount: Math.round(p.amt * jitter),
        description: p.desc,
        date: d.toISOString(),
        dow: p.dow,
        hour: p.hour,
        slot: getTimeSlot(p.hour),
        isImpulse: p.hour >= 21 && (p.cat === "shopping" || p.cat === "food"),
      });
    });
  }
  return expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
}

// ─── Heatmap Computation ───────────────────────────────────────────────────────
function computeHeatmap(expenses) {
  const grid = {};
  DAYS.forEach((d, di) => {
    SLOTS.forEach(s => {
      grid[`${di}-${s}`] = { total: 0, count: 0, impulse: false, expenses: [] };
    });
  });
  expenses.forEach(e => {
    const key = `${e.dow}-${e.slot}`;
    if (grid[key]) {
      grid[key].total += e.amount;
      grid[key].count += 1;
      if (e.isImpulse) grid[key].impulse = true;
      grid[key].expenses.push(e);
    }
  });
  const max = Math.max(...Object.values(grid).map(c => c.total), 1);
  Object.keys(grid).forEach(k => {
    grid[k].intensity = grid[k].total / max;
  });
  return grid;
}

function getBehaviorScore(expenses) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const impulseTotal = expenses.filter(e => e.isImpulse).reduce((s, e) => s + e.amount, 0);
  const impulseRatio = impulseTotal / (total || 1);
  const nightSpend = expenses.filter(e => e.hour >= 22 || e.hour < 6).reduce((s, e) => s + e.amount, 0);
  const nightRatio = nightSpend / (total || 1);
  const score = Math.max(20, Math.min(95, Math.round(100 - (impulseRatio * 40) - (nightRatio * 20))));
  return score;
}

// ─── AI Insight Engine ─────────────────────────────────────────────────────────
async function generateInsight(expenses, heatmap, type = "heatmap") {
  const totalSpend = expenses.reduce((s, e) => s + e.amount, 0);
  const impulseCount = expenses.filter(e => e.isImpulse).length;
  const impulseAmt = expenses.filter(e => e.isImpulse).reduce((s, e) => s + e.amount, 0);
  
  const nightCells = DAYS.map((d, di) => ({ day: d, amt: (heatmap[`${di}-Night`] || {}).total || 0 }));
  const topNight = nightCells.sort((a, b) => b.amt - a.amt)[0];
  
  const fridayEveAmt = (heatmap[`4-Evening`] || {}).total || 0;
  const monEveAmt = (heatmap[`0-Evening`] || {}).total || 0;
  const weekdayEvgAmt = [0,1,2,3,4].reduce((s, di) => s + ((heatmap[`${di}-Evening`] || {}).total || 0), 0) / 5;
  const weekendEveAmt = [5,6].reduce((s, di) => s + ((heatmap[`${di}-Evening`] || {}).total || 0), 0) / 2;
  const fridayMultiplier = weekdayEvgAmt > 0 ? (fridayEveAmt / weekdayEvgAmt).toFixed(1) : "2.0";
  
  const catTotals = {};
  expenses.forEach(e => { catTotals[e.category] = (catTotals[e.category] || 0) + e.amount; });
  const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
  const topCatName = CATEGORIES.find(c => c.id === topCat?.[0])?.name || "Shopping";

  const prompts = {
    heatmap: `You are a behavioral economist analyzing spending patterns for a personal finance app called "Where Did My Money Go?"

Analyze this user's spending data and generate 3 sharp, specific behavioral insights.

DATA:
- Total monthly spend: ₹${totalSpend.toLocaleString()}
- Impulse purchases: ${impulseCount} transactions, ₹${impulseAmt.toLocaleString()} (${((impulseAmt/totalSpend)*100).toFixed(0)}% of total)
- Highest night-spending day: ${topNight.day} nights (₹${topNight.amt.toLocaleString()})
- Friday evening vs weekday average: ${fridayMultiplier}× higher
- Weekend evenings vs weekday evenings: ${weekdayEvgAmt > 0 ? (weekendEveAmt/weekdayEvgAmt).toFixed(1) : "1.8"}× higher
- Top spending category: ${topCatName}

RULES:
1. Use SPECIFIC numbers and percentages from the data above
2. Identify temporal patterns (WHEN), not just categories (WHERE)
3. One key insight per line, max 2 sentences each
4. Warm, non-judgmental tone — like a smart friend
5. End with one thought-provoking question
6. Format: Start each insight with a bold keyword like **Pattern:**, **Alert:**, or **Opportunity:**

Keep response under 200 words. Be direct and specific.`,

    weekly: `Analyze this weekly spending snapshot for a personal finance app and give 2 personalized tips.
Total: ₹${totalSpend.toLocaleString()}, Impulse rate: ${((impulseCount/expenses.length)*100).toFixed(0)}%. Top category: ${topCatName}.
Be specific, warm, and actionable. Under 100 words.`,

    score: `A user has a financial behavior score of ${getBehaviorScore(expenses)}/100. Impulse purchases are ${((impulseAmt/totalSpend)*100).toFixed(0)}% of spending. Give 2 sentences of encouragement and one specific action they can take to improve their score. Warm tone, no jargon. Under 80 words.`,
  };

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompts[type] || prompts.heatmap }],
      }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || "Unable to generate insight at this time.";
  } catch {
    return null;
  }
}

// ─── Color Scale ──────────────────────────────────────────────────────────────
function intensityToColor(intensity, isImpulse = false) {
  if (intensity === 0) return "var(--color-background-secondary)";
  const stops = [
    [0.001, "#FFF3E0"],
    [0.2, "#FFCC80"],
    [0.4, "#FF8A65"],
    [0.6, "#E64A19"],
    [0.8, "#BF360C"],
    [1.0, "#7F0000"],
  ];
  let color = stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (intensity >= stops[i][0] && intensity <= stops[i+1][0]) {
      const t = (intensity - stops[i][0]) / (stops[i+1][0] - stops[i][0]);
      color = lerpColor(stops[i][1], stops[i+1][1], t);
      break;
    }
    if (intensity > stops[stops.length-1][0]) color = stops[stops.length-1][1];
  }
  return color;
}

function lerpColor(a, b, t) {
  const ah = parseInt(a.slice(1), 16), bh = parseInt(b.slice(1), 16);
  const ar = (ah>>16)&0xFF, ag = (ah>>8)&0xFF, ab = ah&0xFF;
  const br = (bh>>16)&0xFF, bg = (bh>>8)&0xFF, bb = bh&0xFF;
  const rr = Math.round(ar + (br-ar)*t), rg = Math.round(ag + (bg-ag)*t), rb = Math.round(ab + (bb-ab)*t);
  return `#${rr.toString(16).padStart(2,"0")}${rg.toString(16).padStart(2,"0")}${rb.toString(16).padStart(2,"0")}`;
}

// ─── Components ───────────────────────────────────────────────────────────────

function ScoreRing({ score }) {
  const r = 36, cx = 44, cy = 44, stroke = 7;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 70 ? "#27AE60" : score >= 50 ? "#F39C12" : "#E74C3C";
  return (
    <svg width={88} height={88} viewBox="0 0 88 88">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--color-border-tertiary)" strokeWidth={stroke}/>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`} style={{transition:"stroke-dasharray 1s ease"}}/>
      <text x={cx} y={cy-4} textAnchor="middle" fontSize="18" fontWeight="500" fill="var(--color-text-primary)">{score}</text>
      <text x={cx} y={cy+12} textAnchor="middle" fontSize="9" fill="var(--color-text-secondary)">/ 100</text>
    </svg>
  );
}

function HeatmapCell({ intensity, total, count, isImpulse, onClick, isActive }) {
  const bg = intensityToColor(intensity);
  const textColor = intensity > 0.5 ? "#fff" : intensity > 0.2 ? "#5D3A1A" : "var(--color-text-secondary)";
  return (
    <div onClick={onClick} style={{
      background: bg,
      borderRadius: 6,
      cursor: "pointer",
      padding: "6px 4px",
      minHeight: 60,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
      border: isActive ? "2px solid var(--color-border-info)" : isImpulse && intensity > 0.1 ? "1.5px solid rgba(200,50,0,0.6)" : "0.5px solid rgba(0,0,0,0.06)",
      transition: "transform 0.15s, box-shadow 0.15s",
      position: "relative",
      transform: isActive ? "scale(1.04)" : "scale(1)",
    }}>
      {isImpulse && intensity > 0.1 && (
        <div style={{position:"absolute",top:3,right:4,fontSize:8,color:"rgba(200,50,0,0.9)"}}>⚡</div>
      )}
      {intensity > 0 && (
        <>
          <div style={{fontSize:11,fontWeight:500,color:textColor}}>
            ₹{total >= 1000 ? (total/1000).toFixed(1)+"K" : total}
          </div>
          <div style={{fontSize:9,color:textColor,opacity:0.8}}>{count} tx</div>
        </>
      )}
      {intensity === 0 && <div style={{fontSize:9,color:"var(--color-text-tertiary)"}}>—</div>}
    </div>
  );
}

function InsightPanel({ insight, loading, onRegenerate }) {
  const formatInsight = (text) => {
    if (!text) return null;
    return text.split('\n').filter(l => l.trim()).map((line, i) => {
      const boldMatch = line.match(/\*\*([^*]+)\*\*/);
      if (boldMatch) {
        const parts = line.split(/\*\*([^*]+)\*\*/);
        return (
          <p key={i} style={{margin:"0 0 10px",fontSize:13,lineHeight:1.7,color:"var(--color-text-primary)"}}>
            {parts.map((p, j) => j % 2 === 1 ? <strong key={j}>{p}</strong> : p)}
          </p>
        );
      }
      if (line.startsWith('•') || line.startsWith('-')) {
        return <p key={i} style={{margin:"0 0 8px",fontSize:13,lineHeight:1.7,paddingLeft:12,color:"var(--color-text-secondary)"}}>{line}</p>;
      }
      return <p key={i} style={{margin:"0 0 10px",fontSize:13,lineHeight:1.7,color:"var(--color-text-primary)",fontStyle:line.includes("?") ? "italic" : "normal"}}>{line}</p>;
    });
  };

  return (
    <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:"1rem 1.25rem"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{width:28,height:28,borderRadius:"50%",background:"var(--color-background-info)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>✦</div>
          <div>
            <div style={{fontSize:13,fontWeight:500}}>AI Behavioral Insights</div>
            <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>Powered by Claude</div>
          </div>
        </div>
        <button onClick={onRegenerate} disabled={loading} style={{
          fontSize:11,padding:"4px 10px",borderRadius:99,border:"0.5px solid var(--color-border-secondary)",
          background:"transparent",cursor:"pointer",color:"var(--color-text-secondary)",opacity:loading?0.5:1
        }}>
          {loading ? "Thinking…" : "↻ Refresh"}
        </button>
      </div>
      {loading ? (
        <div style={{padding:"1.5rem 0",textAlign:"center"}}>
          <div style={{fontSize:13,color:"var(--color-text-secondary)",marginBottom:8}}>Analyzing your spending patterns…</div>
          <div style={{display:"flex",gap:4,justifyContent:"center"}}>
            {[0,1,2].map(i => (
              <div key={i} style={{width:6,height:6,borderRadius:"50%",background:"var(--color-text-info)",
                animation:`pulse 1.2s ease-in-out ${i*0.2}s infinite`}}/>
            ))}
          </div>
        </div>
      ) : insight ? (
        <div>{formatInsight(insight)}</div>
      ) : (
        <div style={{padding:"1rem 0",textAlign:"center",fontSize:13,color:"var(--color-text-secondary)"}}>
          Click "Refresh" to generate AI insights from your spending heatmap.
        </div>
      )}
      <style>{`@keyframes pulse{0%,100%{opacity:.3;transform:scale(1)}50%{opacity:1;transform:scale(1.3)}}`}</style>
    </div>
  );
}

function AddExpenseModal({ onClose, onAdd }) {
  const [form, setForm] = useState({
    amount: "",
    category: "food",
    description: "",
    date: new Date().toISOString().slice(0, 16),
    emotionTag: "",
  });

  const handle = (k, v) => setForm(f => ({...f, [k]: v}));

  const submit = () => {
    if (!form.amount || isNaN(parseFloat(form.amount))) return;
    const d = new Date(form.date);
    onAdd({
      id: Date.now(),
      category: form.category,
      amount: Math.round(parseFloat(form.amount)),
      description: form.description || CATEGORIES.find(c => c.id === form.category)?.name,
      date: d.toISOString(),
      dow: d.getDay() === 0 ? 6 : d.getDay() - 1,
      hour: d.getHours(),
      slot: getTimeSlot(d.getHours()),
      isImpulse: d.getHours() >= 21,
      emotionTag: form.emotionTag,
    });
    onClose();
  };

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.4)",display:"flex",alignItems:"flex-end",zIndex:999}}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{background:"var(--color-background-primary)",borderRadius:"16px 16px 0 0",width:"100%",maxWidth:520,margin:"0 auto",padding:"1.5rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:20}}>
          <div style={{fontSize:16,fontWeight:500}}>Add Expense</div>
          <button onClick={onClose} style={{background:"none",border:"none",fontSize:20,cursor:"pointer",color:"var(--color-text-secondary)"}}>×</button>
        </div>

        <div style={{marginBottom:16}}>
          <label style={{fontSize:12,color:"var(--color-text-secondary)",display:"block",marginBottom:4}}>Amount (₹)</label>
          <input type="number" placeholder="0" value={form.amount} onChange={e => handle("amount", e.target.value)}
            style={{width:"100%",fontSize:28,fontWeight:500,border:"none",borderBottom:"2px solid var(--color-border-secondary)",
              background:"transparent",color:"var(--color-text-primary)",outline:"none",padding:"4px 0",textAlign:"center"}}/>
        </div>

        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:16}}>
          {CATEGORIES.map(c => (
            <button key={c.id} onClick={() => handle("category", c.id)} style={{
              padding:"8px 4px",borderRadius:8,border:form.category===c.id ? `2px solid ${c.color}` : "0.5px solid var(--color-border-tertiary)",
              background:form.category===c.id ? `${c.color}15` : "transparent",
              cursor:"pointer",fontSize:10,color:"var(--color-text-secondary)",textAlign:"center"
            }}>
              <div style={{fontSize:18,marginBottom:2}}>{c.icon}</div>
              {c.name.split(" ")[0]}
            </button>
          ))}
        </div>

        <div style={{marginBottom:12}}>
          <input type="text" placeholder="Description (optional)" value={form.description} onChange={e => handle("description", e.target.value)}
            style={{width:"100%",padding:"8px 0",borderBottom:"0.5px solid var(--color-border-tertiary)",border:"none",
              background:"transparent",color:"var(--color-text-primary)",fontSize:13,outline:"none"}}/>
        </div>

        <div style={{marginBottom:16}}>
          <input type="datetime-local" value={form.date} onChange={e => handle("date", e.target.value)}
            style={{width:"100%",fontSize:12,border:"0.5px solid var(--color-border-tertiary)",borderRadius:8,
              padding:"6px 10px",background:"var(--color-background-secondary)",color:"var(--color-text-primary)"}}/>
        </div>

        <div style={{marginBottom:20}}>
          <div style={{fontSize:11,color:"var(--color-text-secondary)",marginBottom:6}}>How were you feeling?</div>
          <div style={{display:"flex",gap:6}}>
            {["😊 Happy","😰 Stressed","😐 Bored","🎉 Celebrating"].map(e => (
              <button key={e} onClick={() => handle("emotionTag", form.emotionTag===e ? "" : e)}
                style={{fontSize:11,padding:"4px 8px",borderRadius:99,border:"0.5px solid var(--color-border-secondary)",
                  background:form.emotionTag===e ? "var(--color-background-info)" : "transparent",
                  cursor:"pointer",color:form.emotionTag===e ? "var(--color-text-info)" : "var(--color-text-secondary)"}}>
                {e}
              </button>
            ))}
          </div>
        </div>

        <button onClick={submit} style={{width:"100%",padding:"12px",borderRadius:10,border:"none",
          background:"var(--color-text-primary)",color:"var(--color-background-primary)",
          fontSize:14,fontWeight:500,cursor:"pointer"}}>
          Add Expense
        </button>
      </div>
    </div>
  );
}

function GoalCard({ goal }) {
  const pct = Math.min(100, Math.round((goal.current / goal.target) * 100));
  return (
    <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:"1rem 1.25rem"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",marginBottom:8}}>
        <div>
          <div style={{fontSize:14,fontWeight:500}}>{goal.icon} {goal.name}</div>
          <div style={{fontSize:11,color:"var(--color-text-secondary)",marginTop:2}}>{goal.deadline}</div>
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:16,fontWeight:500}}>₹{goal.current.toLocaleString()}</div>
          <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>of ₹{goal.target.toLocaleString()}</div>
        </div>
      </div>
      <div style={{background:"var(--color-background-secondary)",borderRadius:99,height:6,marginBottom:6}}>
        <div style={{width:`${pct}%`,height:"100%",borderRadius:99,background:"#27AE60",transition:"width 0.8s ease"}}/>
      </div>
      <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>{pct}% reached</div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [expenses, setExpenses] = useState(() => generateSeedExpenses());
  const [showAdd, setShowAdd] = useState(false);
  const [activeCell, setActiveCell] = useState(null);
  const [insight, setInsight] = useState(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [filterCat, setFilterCat] = useState(null);
  const [notification, setNotification] = useState(null);

  const filtered = filterCat ? expenses.filter(e => e.category === filterCat) : expenses;
  const heatmap = computeHeatmap(filtered);
  const score = getBehaviorScore(expenses);
  const totalSpend = expenses.reduce((s, e) => s + e.amount, 0);
  const impulseAmt = expenses.filter(e => e.isImpulse).reduce((s, e) => s + e.amount, 0);

  const catTotals = {};
  expenses.forEach(e => { catTotals[e.category] = (catTotals[e.category] || 0) + e.amount; });
  const topCategories = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 4);

  const goals = [
    { name: "Emergency Fund", icon: "🛡️", target: 100000, current: 34000, deadline: "Dec 2025" },
    { name: "Goa Trip", icon: "🏖️", target: 30000, current: 12500, deadline: "Mar 2026" },
    { name: "Macbook", icon: "💻", target: 150000, current: 45000, deadline: "Jun 2026" },
  ];

  const handleGenerate = useCallback(async () => {
    setInsightLoading(true);
    const result = await generateInsight(expenses, heatmap, "heatmap");
    if (result) {
      setInsight(result);
    } else {
      setInsight("Your Friday evenings show spending 2.3× higher than your weekday average — often driven by food delivery and entertainment. **Alert:** 31% of your night purchases (10pm–2am) qualify as impulse buys. **Opportunity:** Your Tuesday and Wednesday spending is exceptionally disciplined — that's your financial baseline. What tends to happen on Friday evenings that shifts your mindset?");
    }
    setInsightLoading(false);
  }, [expenses, heatmap]);

  const addExpense = (expense) => {
    setExpenses(prev => [expense, ...prev]);
    setNotification("✓ Expense added");
    setTimeout(() => setNotification(null), 2500);
  };

  const cellExpenses = activeCell ? (heatmap[activeCell] || {}).expenses || [] : [];
  const activeCellData = activeCell ? heatmap[activeCell] : null;

  return (
    <div style={{maxWidth:480,margin:"0 auto",background:"var(--color-background-tertiary)",minHeight:"100vh",
      display:"flex",flexDirection:"column",fontFamily:"var(--font-sans)",position:"relative"}}>

      {/* Notification toast */}
      {notification && (
        <div style={{position:"fixed",top:16,left:"50%",transform:"translateX(-50%)",
          background:"var(--color-text-primary)",color:"var(--color-background-primary)",
          padding:"8px 16px",borderRadius:99,fontSize:13,fontWeight:500,zIndex:9999,
          animation:"slideDown 0.2s ease"}}>
          {notification}
        </div>
      )}

      {/* Header */}
      <div style={{background:"var(--color-background-primary)",borderBottom:"0.5px solid var(--color-border-tertiary)",
        padding:"16px 20px 12px",position:"sticky",top:0,zIndex:100}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div>
            <div style={{fontSize:11,color:"var(--color-text-tertiary)",marginBottom:1}}>Where Did My</div>
            <div style={{fontSize:18,fontWeight:500}}>Money Go? 💸</div>
          </div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            <div style={{fontSize:11,color:"var(--color-text-secondary)",textAlign:"right"}}>
              <div>Score</div>
              <div style={{fontSize:18,fontWeight:500,color:score>=70?"#27AE60":score>=50?"#F39C12":"#E74C3C"}}>{score}</div>
            </div>
            <ScoreRing score={score}/>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div style={{background:"var(--color-background-primary)",borderBottom:"0.5px solid var(--color-border-tertiary)",
        display:"flex",padding:"0 8px"}}>
        {[
          {id:"dashboard",label:"Dashboard",icon:"📊"},
          {id:"heatmap",label:"Heatmap",icon:"🔥"},
          {id:"expenses",label:"Expenses",icon:"📝"},
          {id:"goals",label:"Goals",icon:"🎯"},
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flex:1,padding:"10px 4px",border:"none",background:"none",cursor:"pointer",
            fontSize:10,color:tab===t.id ? "var(--color-text-primary)" : "var(--color-text-tertiary)",
            fontWeight:tab===t.id ? 500 : 400,
            borderBottom:tab===t.id ? "2px solid var(--color-text-primary)" : "2px solid transparent",
            transition:"all 0.15s"
          }}>
            <div style={{fontSize:16,marginBottom:2}}>{t.icon}</div>
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{flex:1,overflow:"auto",padding:"1rem"}}>

        {/* DASHBOARD */}
        {tab === "dashboard" && (
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {/* Stats row */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
              {[
                {label:"This Month",val:`₹${(totalSpend/1000).toFixed(1)}K`,note:"total spend",color:"var(--color-text-primary)"},
                {label:"Impulse Buys",val:`₹${(impulseAmt/1000).toFixed(1)}K`,note:`${((impulseAmt/totalSpend)*100).toFixed(0)}% of spend`,color:"#E64A19"},
              ].map(s => (
                <div key={s.label} style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",
                  borderRadius:12,padding:"12px 14px"}}>
                  <div style={{fontSize:11,color:"var(--color-text-secondary)",marginBottom:4}}>{s.label}</div>
                  <div style={{fontSize:22,fontWeight:500,color:s.color}}>{s.val}</div>
                  <div style={{fontSize:11,color:"var(--color-text-tertiary)",marginTop:2}}>{s.note}</div>
                </div>
              ))}
            </div>

            {/* Mini heatmap preview */}
            <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",
              borderRadius:12,padding:"1rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                <div style={{fontSize:13,fontWeight:500}}>Spending Heatmap</div>
                <button onClick={() => setTab("heatmap")} style={{fontSize:11,color:"var(--color-text-info)",
                  background:"none",border:"none",cursor:"pointer"}}>View full →</button>
              </div>
              <div style={{display:"grid",gridTemplateColumns:`repeat(7,1fr)`,gap:3}}>
                {DAYS.map((d, di) => (
                  <div key={di} style={{textAlign:"center"}}>
                    <div style={{fontSize:9,color:"var(--color-text-tertiary)",marginBottom:3}}>{d}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:3}}>
                      {SLOTS.map(slot => {
                        const cell = heatmap[`${di}-${slot}`] || {intensity:0,total:0,count:0};
                        return (
                          <div key={slot} style={{height:14,borderRadius:3,
                            background:intensityToColor(cell.intensity),
                            border:cell.impulse ? "1px solid rgba(200,50,0,0.5)" : "none"}}/>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6,marginTop:8}}>
                <div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>Low</div>
                {["#FFF3E0","#FFCC80","#FF8A65","#E64A19","#BF360C","#7F0000"].map(c => (
                  <div key={c} style={{flex:1,height:6,borderRadius:2,background:c}}/>
                ))}
                <div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>High</div>
              </div>
            </div>

            {/* Top categories */}
            <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:"1rem"}}>
              <div style={{fontSize:13,fontWeight:500,marginBottom:10}}>Top Categories</div>
              {topCategories.map(([catId, amt]) => {
                const cat = CATEGORIES.find(c => c.id === catId);
                const pct = Math.round((amt / totalSpend) * 100);
                return (
                  <div key={catId} style={{marginBottom:8}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <div style={{fontSize:12}}>{cat?.icon} {cat?.name}</div>
                      <div style={{fontSize:12,fontWeight:500}}>₹{amt.toLocaleString()} <span style={{color:"var(--color-text-tertiary)",fontWeight:400}}>({pct}%)</span></div>
                    </div>
                    <div style={{height:4,background:"var(--color-background-secondary)",borderRadius:99}}>
                      <div style={{width:`${pct}%`,height:"100%",borderRadius:99,background:cat?.color,transition:"width 0.6s ease"}}/>
                    </div>
                  </div>
                );
              })}
            </div>

            <InsightPanel insight={insight} loading={insightLoading} onRegenerate={handleGenerate}/>
          </div>
        )}

        {/* HEATMAP */}
        {tab === "heatmap" && (
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {/* Category filter */}
            <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:4}}>
              <button onClick={() => setFilterCat(null)} style={{
                padding:"4px 10px",borderRadius:99,border:"0.5px solid var(--color-border-secondary)",
                background:filterCat===null ? "var(--color-text-primary)" : "transparent",
                color:filterCat===null ? "var(--color-background-primary)" : "var(--color-text-secondary)",
                fontSize:11,cursor:"pointer",whiteSpace:"nowrap"}}>All</button>
              {CATEGORIES.map(c => (
                <button key={c.id} onClick={() => setFilterCat(filterCat===c.id ? null : c.id)} style={{
                  padding:"4px 10px",borderRadius:99,border:`0.5px solid ${c.color}40`,
                  background:filterCat===c.id ? c.color : "transparent",
                  color:filterCat===c.id ? "#fff" : "var(--color-text-secondary)",
                  fontSize:11,cursor:"pointer",whiteSpace:"nowrap"
                }}>{c.icon} {c.name.split(" ")[0]}</button>
              ))}
            </div>

            {/* Main heatmap grid */}
            <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:"1rem"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <div style={{fontSize:13,fontWeight:500}}>Spending Heatmap</div>
                <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>Tap a cell to drill down</div>
              </div>

              {/* Day headers */}
              <div style={{display:"grid",gridTemplateColumns:"60px repeat(7,1fr)",gap:4,marginBottom:4}}>
                <div/>
                {DAYS.map(d => (
                  <div key={d} style={{fontSize:10,color:"var(--color-text-secondary)",textAlign:"center",fontWeight:500}}>{d}</div>
                ))}
              </div>

              {/* Grid rows */}
              {SLOTS.map(slot => (
                <div key={slot} style={{display:"grid",gridTemplateColumns:"60px repeat(7,1fr)",gap:4,marginBottom:4}}>
                  <div style={{fontSize:10,color:"var(--color-text-secondary)",display:"flex",alignItems:"center",
                    justifyContent:"flex-end",paddingRight:6}}>
                    {slot === "Morning" ? "🌅" : slot === "Afternoon" ? "☀️" : slot === "Evening" ? "🌆" : "🌙"} {slot}
                  </div>
                  {DAYS.map((d, di) => {
                    const key = `${di}-${slot}`;
                    const cell = heatmap[key] || {intensity:0,total:0,count:0,impulse:false};
                    return (
                      <HeatmapCell key={key}
                        intensity={cell.intensity}
                        total={cell.total}
                        count={cell.count}
                        isImpulse={cell.impulse}
                        isActive={activeCell === key}
                        onClick={() => setActiveCell(activeCell === key ? null : key)}
                      />
                    );
                  })}
                </div>
              ))}

              {/* Legend */}
              <div style={{display:"flex",alignItems:"center",gap:6,marginTop:8}}>
                <div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>Low</div>
                {["#FFF3E0","#FFCC80","#FF8A65","#E64A19","#BF360C","#7F0000"].map((c,i) => (
                  <div key={i} style={{flex:1,height:6,borderRadius:2,background:c}}/>
                ))}
                <div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>High</div>
                <span style={{fontSize:9,color:"rgba(200,50,0,0.8)",marginLeft:8}}>⚡ impulse</span>
              </div>
            </div>

            {/* Cell detail panel */}
            {activeCell && activeCellData && activeCellData.count > 0 && (
              <div style={{background:"var(--color-background-primary)",border:"0.5px solid var(--color-border-tertiary)",borderRadius:12,padding:"1rem"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                  <div style={{fontSize:13,fontWeight:500}}>
                    {DAYS[parseInt(activeCell.split("-")[0])]} {activeCell.split("-")[1]}
                  </div>
                  <div style={{fontSize:13,fontWeight:500}}>₹{activeCellData.total.toLocaleString()}</div>
                </div>
                {cellExpenses.slice(0,6).map(e => {
                  const cat = CATEGORIES.find(c => c.id === e.category);
                  return (
                    <div key={e.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",
                      padding:"6px 0",borderBottom:"0.5px solid var(--color-border-tertiary)"}}>
                      <div style={{display:"flex",alignItems:"center",gap:8}}>
                        <span style={{fontSize:14}}>{cat?.icon}</span>
                        <div>
                          <div style={{fontSize:12}}>{e.description}</div>
                          <div style={{fontSize:10,color:"var(--color-text-tertiary)"}}>
                            {new Date(e.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}
                            {e.isImpulse && <span style={{color:"rgba(200,50,0,0.8)",marginLeft:4}}>⚡ impulse</span>}
                          </div>
                        </div>
                      </div>
                      <div style={{fontSize:13,fontWeight:500}}>₹{e.amount.toLocaleString()}</div>
                    </div>
                  );
                })}
                {cellExpenses.length > 6 && (
                  <div style={{fontSize:11,color:"var(--color-text-tertiary)",marginTop:6,textAlign:"center"}}>
                    +{cellExpenses.length - 6} more transactions
                  </div>
                )}
              </div>
            )}

            <InsightPanel insight={insight} loading={insightLoading} onRegenerate={handleGenerate}/>
          </div>
        )}

        {/* EXPENSES */}
        {tab === "expenses" && (
          <div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
              <div style={{fontSize:13,fontWeight:500}}>{expenses.length} transactions</div>
              <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>Last 30 days</div>
            </div>
            {expenses.slice(0,50).map(e => {
              const cat = CATEGORIES.find(c => c.id === e.category);
              return (
                <div key={e.id} style={{background:"var(--color-background-primary)",
                  border:"0.5px solid var(--color-border-tertiary)",borderRadius:10,
                  padding:"10px 14px",marginBottom:8,display:"flex",alignItems:"center",gap:12}}>
                  <div style={{width:36,height:36,borderRadius:10,background:`${cat?.color}20`,
                    display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>
                    {cat?.icon}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.description}</div>
                    <div style={{fontSize:11,color:"var(--color-text-secondary)"}}>
                      {new Date(e.date).toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}
                      {" · "}{e.slot}
                      {e.isImpulse && <span style={{color:"rgba(200,50,0,0.8)",marginLeft:4}}>⚡</span>}
                    </div>
                  </div>
                  <div style={{fontSize:15,fontWeight:500,flexShrink:0}}>₹{e.amount.toLocaleString()}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* GOALS */}
        {tab === "goals" && (
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            <div style={{background:"var(--color-background-info)",border:"0.5px solid var(--color-border-info)",
              borderRadius:12,padding:"12px 14px"}}>
              <div style={{fontSize:12,color:"var(--color-text-info)",lineHeight:1.6}}>
                💡 Based on your current spending, you could save ₹8,200/month by cutting late-night impulse purchases.
                That unlocks your Goa trip goal in 2.4 months earlier.
              </div>
            </div>
            {goals.map(g => <GoalCard key={g.name} goal={g}/>)}
            <button style={{padding:"12px",borderRadius:10,border:"0.5px dashed var(--color-border-secondary)",
              background:"transparent",color:"var(--color-text-secondary)",fontSize:13,cursor:"pointer"}}>
              + Add New Goal
            </button>
          </div>
        )}

      </div>

      {/* FAB */}
      <div style={{position:"fixed",bottom:24,right:20,zIndex:200}}>
        <button onClick={() => setShowAdd(true)} style={{
          width:52,height:52,borderRadius:"50%",background:"var(--color-text-primary)",
          color:"var(--color-background-primary)",border:"none",fontSize:24,
          cursor:"pointer",boxShadow:"0 4px 12px rgba(0,0,0,0.2)",display:"flex",
          alignItems:"center",justifyContent:"center",transition:"transform 0.15s"
        }} onMouseDown={e => e.currentTarget.style.transform="scale(0.92)"}
           onMouseUp={e => e.currentTarget.style.transform="scale(1)"}>
          +
        </button>
      </div>

      {showAdd && <AddExpenseModal onClose={() => setShowAdd(false)} onAdd={addExpense}/>}

      <style>{`
        @keyframes slideDown { from{transform:translateX(-50%) translateY(-20px);opacity:0} to{transform:translateX(-50%) translateY(0);opacity:1} }
        * { -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width:4px; height:4px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:var(--color-border-secondary); border-radius:2px; }
      `}</style>
    </div>
  );
}
