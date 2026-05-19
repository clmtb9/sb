import { useState, useEffect, useCallback, useMemo, useRef } from "react";

// ─── Design tokens ─────────────────────────────────────────────────────────
const T = {
  bg:        "#08090C",
  surface:   "#0F1117",
  card:      "#161B26",
  cardHover: "#1C2333",
  border:    "#1F2535",
  borderHi:  "#2A3349",
  text:      "#E2E8F8",
  textMid:   "#8895B3",
  textDim:   "#4A5470",
  accent:    "#5B8DEF",
  accentLo:  "rgba(91,141,239,0.10)",
  accentMid: "rgba(91,141,239,0.20)",
  green:     "#34D399",
  greenLo:   "rgba(52,211,153,0.10)",
  amber:     "#FBBF24",
  amberLo:   "rgba(251,191,36,0.10)",
  red:       "#F87171",
  redLo:     "rgba(248,113,113,0.10)",
  purple:    "#A78BFA",
  purpleLo:  "rgba(167,139,250,0.10)",
  cyan:      "#22D3EE",
  cyanLo:    "rgba(34,211,238,0.10)",
};

// ─── Types meta ────────────────────────────────────────────────────────────
const TYPE = {
  note:    { icon: "◈", label: "Note",    color: T.accent,  bg: T.accentLo },
  task:    { icon: "◻", label: "Tâche",   color: T.amber,   bg: T.amberLo  },
  idea:    { icon: "◆", label: "Idée",    color: T.purple,  bg: T.purpleLo },
  project: { icon: "◉", label: "Projet",  color: T.green,   bg: T.greenLo  },
};

const PRIORITY = {
  1: { label: "Haute",   color: T.red,   dot: "●" },
  2: { label: "Moyenne", color: T.amber, dot: "●" },
  3: { label: "Basse",   color: T.green, dot: "●" },
};

const PROJECT_STATUS = {
  active:  { label: "Actif",    color: T.green,  icon: "▶" },
  paused:  { label: "En pause", color: T.amber,  icon: "⏸" },
  done:    { label: "Terminé",  color: T.textDim, icon: "✓" },
};

const DOMAINS = ["Travail", "Perso", "Apprentissage", "Santé", "Finance", "Créativité"];

const TEMPLATES = [
  {
    id: "tpl-project",
    name: "Fiche Projet",
    icon: "◉",
    type: "project",
    title: "Nouveau projet",
    content: "## Objectif\n\n## Contexte\n\n## Critères de succès\n\n## Risques\n\n## Prochaines étapes",
    tags: ["projet"],
    priority: 2,
    domain: "Travail",
  },
  {
    id: "tpl-note",
    name: "Note structurée",
    icon: "◈",
    type: "note",
    title: "Note —",
    content: "## Résumé\n\n## Points clés\n- \n- \n- \n\n## À retenir\n\n## Sources",
    tags: [],
    priority: 3,
    domain: "",
  },
  {
    id: "tpl-todo",
    name: "To-do list",
    icon: "◻",
    type: "task",
    title: "Liste —",
    content: "Tâches à accomplir :\n\n- [ ] \n- [ ] \n- [ ] ",
    tags: ["todo"],
    priority: 2,
    domain: "",
  },
  {
    id: "tpl-idea",
    name: "Capture d'idée",
    icon: "◆",
    type: "idea",
    title: "Idée —",
    content: "## L'idée\n\n## Pourquoi c'est intéressant\n\n## Prochaine action possible",
    tags: ["idée"],
    priority: 2,
    domain: "",
  },
];

const DAYS_FR = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MONTHS_FR = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];

// ─── Utils ─────────────────────────────────────────────────────────────────
function genId() { return Math.random().toString(36).slice(2,9) + Date.now().toString(36); }
function nowMs() { return Date.now(); }

function mkItem(input) {
  return {
    id: genId(),
    type: input.type || "note",
    title: input.title || "",
    content: input.content || "",
    tags: input.tags || [],
    domain: input.domain || "",
    priority: input.priority || 2,
    duration: input.duration || 0,
    dueDate: input.dueDate || null,
    links: input.links || [],
    completed: false,
    projectStatus: input.type === "project" ? "active" : undefined,
    createdAt: nowMs(),
    updatedAt: nowMs(),
  };
}

function formatDate(ts, mode = "short") {
  if (!ts) return "";
  const d = new Date(ts);
  if (mode === "day") return d.getDate();
  if (mode === "monthYear") return `${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
  if (mode === "full") return d.toLocaleDateString("fr-FR", { day:"numeric", month:"long", year:"numeric" });
  if (mode === "time") return d.toLocaleTimeString("fr-FR", { hour:"2-digit", minute:"2-digit" });
  return d.toLocaleDateString("fr-FR", { day:"2-digit", month:"2-digit" });
}

function isToday(ts) {
  if (!ts) return false;
  const d = new Date(ts), t = new Date();
  return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear();
}
function isOverdue(ts) { return ts && ts < Date.now() && !isToday(ts); }
function sameDay(ts, d) {
  if (!ts) return false;
  const a = new Date(ts), b = new Date(d);
  return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
}

// Compute similarity score between two items (for link suggestions)
function similarity(a, b) {
  if (a.id === b.id) return 0;
  let score = 0;
  const sharedTags = a.tags.filter(t => b.tags.includes(t)).length;
  score += sharedTags * 3;
  if (a.domain && a.domain === b.domain) score += 2;
  // Simple word overlap in titles
  const wordsA = a.title.toLowerCase().split(/\W+/).filter(w => w.length > 3);
  const wordsB = b.title.toLowerCase().split(/\W+/).filter(w => w.length > 3);
  const overlap = wordsA.filter(w => wordsB.includes(w)).length;
  score += overlap * 2;
  return score;
}

// ─── Seed data ─────────────────────────────────────────────────────────────
const today = new Date(); today.setHours(10,0,0,0);
const tomorrow = new Date(today); tomorrow.setDate(today.getDate()+1);
const nextWeek = new Date(today); nextWeek.setDate(today.getDate()+7);
const yesterday = new Date(today); yesterday.setDate(today.getDate()-1);

const SEED = [
  mkItem({ type:"project", title:"Lancer Second Brain v2", content:"Phase avancée : calendrier, graphe de liens, IA intégrée.\n\n## Objectif\nFaire évoluer le MVP vers un outil de réflexion réel.\n\n## Critères de succès\n- Calendrier fonctionnel\n- Vue graphe\n- IA assistante", tags:["pkm","dev","priorité"], domain:"Travail", priority:1, dueDate:nextWeek.getTime(), projectStatus:"active" }),
  mkItem({ type:"task", title:"Configurer Firebase Auth Google", content:"Activer Google Sign-In dans la console Firebase et tester le flow.", tags:["dev","firebase"], domain:"Travail", priority:1, dueDate:today.getTime() }),
  mkItem({ type:"task", title:"Écrire les règles Firestore", content:"Sécuriser les collections /users/{uid}/items avec les règles de validation.", tags:["dev","firebase","sécurité"], domain:"Travail", priority:2, dueDate:tomorrow.getTime() }),
  mkItem({ type:"note", title:"The PARA Method — Notes", content:"Projects, Areas, Resources, Archives. L'information s'organise par actionabilité, pas par sujet.\n\n## Points clés\n- Projects : a des deadlines\n- Areas : responsabilités continues\n- Resources : références futures\n- Archives : tout le reste", tags:["pkm","organisation","lecture"], domain:"Apprentissage", priority:3 }),
  mkItem({ type:"idea", title:"Mode focus — Pomodoro intégré", content:"Intégrer un timer Pomodoro directement dans la vue tâche. Quand on ouvre une tâche, proposer de démarrer une session focus.", tags:["ux","productivité","idée"], domain:"Travail", priority:2 }),
  mkItem({ type:"task", title:"Revue hebdomadaire du système", content:"Revoir tous les items de la semaine, mettre à jour les liens et nettoyer l'inbox.", tags:["pkm","organisation"], domain:"Perso", priority:2, dueDate:yesterday.getTime() }),
  mkItem({ type:"note", title:"Principes de design de Dieter Rams", content:"10 principes du bon design :\n1. Le bon design est innovant\n2. Le bon design rend utile\n3. Le bon design est esthétique\n4. Le bon design est compréhensible\n5. Le bon design est discret", tags:["design","inspiration","lecture"], domain:"Apprentissage", priority:3 }),
  mkItem({ type:"idea", title:"Suggestions automatiques de liens par IA", content:"Utiliser les embeddings ou une LLM pour suggérer des connexions entre items basées sur la similarité sémantique.", tags:["ia","pkm","idée"], domain:"Travail", priority:1 }),
];
// Create some links
SEED[0].links = [SEED[1].id, SEED[2].id, SEED[4].id];
SEED[1].links = [SEED[0].id];
SEED[4].links = [SEED[7].id];
SEED[7].links = [SEED[0].id, SEED[4].id];

// ─── Global CSS ────────────────────────────────────────────────────────────
const STYLE = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&family=Outfit:wght@300;400;500;600&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { height:100%; width:100%; overflow:hidden; background:${T.bg}; color:${T.text}; font-family:'Outfit',sans-serif; font-size:14px; line-height:1.6; }
  ::-webkit-scrollbar { width:3px; height:3px; }
  ::-webkit-scrollbar-track { background:transparent; }
  ::-webkit-scrollbar-thumb { background:${T.border}; border-radius:2px; }
  input,textarea,select { font-family:inherit; font-size:inherit; color:${T.text}; background:${T.card}; border:1px solid ${T.border}; border-radius:8px; padding:8px 12px; outline:none; transition:border-color .15s,box-shadow .15s; width:100%; }
  input:focus,textarea:focus,select:focus { border-color:${T.accent}; box-shadow:0 0 0 3px ${T.accentLo}; }
  input::placeholder,textarea::placeholder { color:${T.textDim}; }
  select option { background:${T.card}; }
  button { font-family:inherit; font-size:inherit; cursor:pointer; border:none; outline:none; transition:all .15s; background:transparent; }
  @keyframes fadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  @keyframes fadeIn { from{opacity:0} to{opacity:1} }
  @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
  @keyframes spin { to{transform:rotate(360deg)} }
  @keyframes slideRight { from{transform:translateX(-12px);opacity:0} to{transform:translateX(0);opacity:1} }
  .fadeUp { animation:fadeUp .22s ease both; }
  .fadeIn { animation:fadeIn .18s ease both; }
  .slideRight { animation:slideRight .2s ease both; }
  .spin { animation:spin 1s linear infinite; }
`;

// ─── Primitives ─────────────────────────────────────────────────────────────

function Btn({ children, onClick, variant="ghost", size="md", style={}, disabled, title }) {
  const sizes = { sm:{padding:"4px 10px",fontSize:11}, md:{padding:"7px 14px",fontSize:13}, lg:{padding:"10px 20px",fontSize:14} };
  const variants = {
    primary: { background:T.accent, color:"#08090C", fontWeight:600 },
    ghost:   { background:"transparent", color:T.textMid, border:`1px solid ${T.border}` },
    subtle:  { background:T.card, color:T.text, border:`1px solid ${T.border}` },
    danger:  { background:T.redLo, color:T.red, border:`1px solid rgba(248,113,113,0.25)` },
    success: { background:T.greenLo, color:T.green, border:`1px solid rgba(52,211,153,0.25)` },
    accent:  { background:T.accentLo, color:T.accent, border:`1px solid ${T.accentMid}` },
    icon:    { background:"transparent", color:T.textMid, padding:"6px", borderRadius:"6px" },
  };
  return (
    <button onClick={onClick} disabled={disabled} title={title} style={{
      borderRadius:8, display:"inline-flex", alignItems:"center", gap:6,
      fontWeight:500, transition:"all .15s", userSelect:"none",
      opacity:disabled?.5:1,
      ...sizes[size], ...variants[variant], ...style,
    }}
      onMouseEnter={e => { if(!disabled && variant!=="primary") e.currentTarget.style.opacity=".8"; }}
      onMouseLeave={e => { e.currentTarget.style.opacity="1"; }}
    >{children}</button>
  );
}

function Badge({ children, color=T.accent, bg, style={} }) {
  return (
    <span style={{
      display:"inline-flex", alignItems:"center", gap:3,
      background:bg||`${color}15`, color, border:`1px solid ${color}30`,
      borderRadius:6, padding:"2px 8px", fontSize:11, fontWeight:600,
      letterSpacing:".03em", whiteSpace:"nowrap", ...style,
    }}>{children}</span>
  );
}

function TypeBadge({ type, size="sm" }) {
  const m = TYPE[type];
  return <Badge color={m.color} bg={m.bg} style={size==="xs"?{fontSize:10,padding:"1px 6px"}:{}}>{m.icon} {m.label}</Badge>;
}

function PriorityBadge({ priority }) {
  const m = PRIORITY[priority];
  return <span style={{ fontSize:11, color:m.color, fontWeight:700 }}>{m.dot}</span>;
}

function Tag({ label, onRemove, active, onClick, small }) {
  return (
    <span onClick={onClick} style={{
      display:"inline-flex", alignItems:"center", gap:3,
      background:active?T.accentMid:"rgba(255,255,255,.04)",
      border:`1px solid ${active?T.accent:T.border}`,
      color:active?T.accent:T.textMid,
      borderRadius:99, padding:small?"1px 7px":"2px 9px",
      fontSize:small?10:11, fontWeight:500,
      cursor:onClick?"pointer":"default", userSelect:"none",
    }}>
      {label}
      {onRemove && <span onClick={e=>{e.stopPropagation();onRemove();}} style={{fontSize:13,lineHeight:1,cursor:"pointer",opacity:.6}}>×</span>}
    </span>
  );
}

function Divider({ style={} }) {
  return <div style={{ height:1, background:T.border, ...style }} />;
}

function Modal({ title, children, onClose, width=560 }) {
  useEffect(() => {
    const h = e => { if(e.key==="Escape") onClose(); };
    window.addEventListener("keydown",h);
    return ()=>window.removeEventListener("keydown",h);
  },[onClose]);
  return (
    <div onClick={onClose} style={{
      position:"fixed",inset:0,zIndex:200,
      background:"rgba(0,0,0,.75)",backdropFilter:"blur(6px)",
      display:"flex",alignItems:"center",justifyContent:"center",padding:20,
    }}>
      <div className="fadeUp" onClick={e=>e.stopPropagation()} style={{
        background:T.surface, border:`1px solid ${T.border}`,
        borderRadius:16, width:"100%", maxWidth:width,
        maxHeight:"90vh", overflowY:"auto",
        padding:24, boxShadow:"0 40px 80px rgba(0,0,0,.6)",
      }}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <div style={{fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:16}}>{title}</div>
          <button onClick={onClose} style={{color:T.textMid,fontSize:22,lineHeight:1,background:"none"}}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Spinner({ size=16, color=T.accent }) {
  return <span className="spin" style={{ display:"inline-block", width:size, height:size, border:`2px solid ${color}30`, borderTopColor:color, borderRadius:"50%" }} />;
}

function ProgressBar({ value, max, color=T.accent, style={} }) {
  const pct = max>0 ? Math.min(100, (value/max)*100) : 0;
  return (
    <div style={{ background:T.border, borderRadius:99, height:4, overflow:"hidden", ...style }}>
      <div style={{ width:`${pct}%`, height:"100%", background:color, borderRadius:99, transition:"width .4s ease" }} />
    </div>
  );
}

// ─── Toast system ───────────────────────────────────────────────────────────

function useToasts() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type="success") => {
    const id = genId();
    setToasts(t => [...t.slice(-3), { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id!==id)), 3000);
  },[]);
  return { toasts, add };
}

function Toasts({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div style={{ position:"fixed",bottom:20,right:20,zIndex:300,display:"flex",flexDirection:"column",gap:8 }}>
      {toasts.map(t => (
        <div key={t.id} className="fadeUp" style={{
          background:t.type==="error"?T.redLo:t.type==="ai"?T.purpleLo:T.greenLo,
          border:`1px solid ${t.type==="error"?T.red:t.type==="ai"?T.purple:T.green}`,
          color:t.type==="error"?T.red:t.type==="ai"?T.purple:T.green,
          borderRadius:10,padding:"10px 16px",fontSize:13,fontWeight:500,
          backdropFilter:"blur(8px)",maxWidth:320,
        }}>{t.msg}</div>
      ))}
    </div>
  );
}

// ─── Keyboard shortcuts ─────────────────────────────────────────────────────

function useShortcuts(shortcuts) {
  useEffect(() => {
    const h = e => {
      if (["INPUT","TEXTAREA","SELECT"].includes(e.target.tagName)) return;
      for (const [combo, fn] of shortcuts) {
        const parts = combo.split("+");
        const key = parts[parts.length-1];
        const ctrl = parts.includes("ctrl") || parts.includes("meta");
        const shift = parts.includes("shift");
        if (e.key.toLowerCase()===key.toLowerCase() && (!ctrl||(e.ctrlKey||e.metaKey)) && (!shift||e.shiftKey)) {
          e.preventDefault(); fn(); return;
        }
      }
    };
    window.addEventListener("keydown",h);
    return ()=>window.removeEventListener("keydown",h);
  },[shortcuts]);
}

// ─── Item Card ──────────────────────────────────────────────────────────────

function ItemCard({ item, onClick, isSelected, allItems, compact }) {
  const backlinksCount = useMemo(()=>allItems.filter(i=>i.links.includes(item.id)).length,[allItems,item.id]);
  const isLate = isOverdue(item.dueDate) && !item.completed;

  return (
    <div className="fadeUp" onClick={onClick} style={{
      background:isSelected?T.accentLo:T.card,
      border:`1px solid ${isSelected?T.accent+"50":isLate?"rgba(248,113,113,.25)":T.border}`,
      borderRadius:10, padding:compact?"10px 14px":"13px 16px",
      cursor:"pointer", transition:"all .15s", position:"relative", overflow:"hidden",
    }}
      onMouseEnter={e=>{if(!isSelected){e.currentTarget.style.borderColor=T.borderHi;e.currentTarget.style.background=T.cardHover;}}}
      onMouseLeave={e=>{if(!isSelected){e.currentTarget.style.borderColor=isLate?"rgba(248,113,113,.25)":T.border;e.currentTarget.style.background=T.card;}}}
    >
      <div style={{position:"absolute",left:0,top:8,bottom:8,width:2.5,background:TYPE[item.type].color,borderRadius:"0 2px 2px 0",opacity:.8}} />

      <div style={{paddingLeft:10}}>
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:3,flexWrap:"wrap"}}>
          <TypeBadge type={item.type} size={compact?"xs":"sm"} />
          <PriorityBadge priority={item.priority} />
          {item.domain && <span style={{fontSize:10,color:T.textDim,fontFamily:"'JetBrains Mono',monospace"}}>{item.domain}</span>}
          {item.completed && <span style={{fontSize:10,color:T.green,fontWeight:700}}>✓ FAIT</span>}
          {isLate && <span style={{fontSize:10,color:T.red,fontWeight:700}}>⚠ EN RETARD</span>}
          {isToday(item.dueDate) && !item.completed && <span style={{fontSize:10,color:T.amber,fontWeight:700}}>⏰ AUJOURD'HUI</span>}
        </div>

        <div style={{
          fontWeight:600, fontSize:compact?13:14, color:T.text,
          textDecoration:item.completed?"line-through":"none",
          opacity:item.completed?.6:1,
          overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
          marginBottom:compact?0:3,
        }}>
          {item.title || <span style={{color:T.textDim}}>Sans titre</span>}
        </div>

        {!compact && item.content && (
          <div style={{fontSize:12,color:T.textMid,lineHeight:1.5,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",marginBottom:6}}>
            {item.content.replace(/##\s/g,'').replace(/\n+/g,' ')}
          </div>
        )}

        <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginTop:4}}>
          {item.tags.slice(0,3).map(t=><Tag key={t} label={`#${t}`} small />)}
          {item.tags.length>3 && <span style={{fontSize:10,color:T.textDim}}>+{item.tags.length-3}</span>}
          <div style={{flex:1}} />
          {item.duration>0 && <span style={{fontSize:10,color:T.textDim}}>⏱{item.duration}m</span>}
          {item.dueDate && !isToday(item.dueDate) && !isOverdue(item.dueDate) && (
            <span style={{fontSize:10,color:T.textDim}}>📅{formatDate(item.dueDate)}</span>
          )}
          {item.links.length>0 && <span style={{fontSize:10,color:T.accent}}>⇝{item.links.length}</span>}
          {backlinksCount>0 && <span style={{fontSize:10,color:T.textDim}}>←{backlinksCount}</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Item Form ───────────────────────────────────────────────────────────────

const EMPTY_FORM = { type:"note",title:"",content:"",tags:[],domain:"",priority:2,duration:0,dueDate:null,links:[],projectStatus:"active" };

function ItemForm({ initial, onSave, onCancel, allItems, editId }) {
  const [f, setF] = useState({ ...EMPTY_FORM, ...initial });
  const [tagInput, setTagInput] = useState("");
  const titleRef = useRef();
  useEffect(()=>{ titleRef.current?.focus(); },[]);

  const set = (k,v) => setF(p=>({...p,[k]:v}));
  const addTag = () => {
    const t = tagInput.trim().toLowerCase().replace(/^#/,"");
    if (t && !f.tags.includes(t)) set("tags",[...f.tags,t]);
    setTagInput("");
  };

  const label = txt => (
    <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:4,letterSpacing:".08em",textTransform:"uppercase"}}>{txt}</div>
  );

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      {/* Type */}
      <div>
        {label("Type")}
        <div style={{display:"flex",gap:6}}>
          {["note","task","idea","project"].map(t=>(
            <button key={t} onClick={()=>set("type",t)} style={{
              flex:1,padding:"6px 0",borderRadius:8,fontSize:11,fontWeight:700,
              background:f.type===t?TYPE[t].bg:"transparent",
              border:`1px solid ${f.type===t?TYPE[t].color:T.border}`,
              color:f.type===t?TYPE[t].color:T.textDim,
            }}>{TYPE[t].icon} {TYPE[t].label}</button>
          ))}
        </div>
      </div>

      {/* Title */}
      <div>
        {label("Titre *")}
        <input ref={titleRef} value={f.title} onChange={e=>set("title",e.target.value)}
          placeholder="Titre de l'item..." style={{fontSize:15,fontWeight:600}}
          onKeyDown={e=>{ if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)&&f.title.trim()) onSave(f); }}
        />
      </div>

      {/* Content */}
      <div>
        {label("Contenu (Markdown)")}
        <textarea value={f.content} onChange={e=>set("content",e.target.value)}
          placeholder="Détails, contexte, markdown supporté..." rows={5}
          style={{resize:"vertical",lineHeight:1.6,fontFamily:"'JetBrains Mono',monospace",fontSize:12}}
        />
      </div>

      {/* Row: domain + priority + duration */}
      <div style={{display:"flex",gap:8}}>
        <div style={{flex:1}}>
          {label("Domaine")}
          <select value={f.domain} onChange={e=>set("domain",e.target.value)}>
            <option value="">— Aucun —</option>
            {DOMAINS.map(d=><option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div style={{flex:1}}>
          {label("Priorité")}
          <select value={f.priority} onChange={e=>set("priority",Number(e.target.value))}>
            <option value={1}>🔴 Haute</option>
            <option value={2}>🟡 Moyenne</option>
            <option value={3}>🟢 Basse</option>
          </select>
        </div>
        <div style={{width:90}}>
          {label("Durée (min)")}
          <input type="number" min={0} step={5} value={f.duration||""} onChange={e=>set("duration",Number(e.target.value))} placeholder="0" style={{textAlign:"center"}} />
        </div>
      </div>

      {/* Due date */}
      <div style={{display:"flex",gap:8}}>
        <div style={{flex:1}}>
          {label("Échéance")}
          <input type="datetime-local"
            value={f.dueDate ? new Date(f.dueDate).toISOString().slice(0,16) : ""}
            onChange={e=>set("dueDate",e.target.value?new Date(e.target.value).getTime():null)}
          />
        </div>
        {f.type==="project" && (
          <div style={{flex:1}}>
            {label("Statut projet")}
            <select value={f.projectStatus||"active"} onChange={e=>set("projectStatus",e.target.value)}>
              <option value="active">▶ Actif</option>
              <option value="paused">⏸ En pause</option>
              <option value="done">✓ Terminé</option>
            </select>
          </div>
        )}
      </div>

      {/* Tags */}
      <div>
        {label("Tags")}
        <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:6}}>
          {f.tags.map(t=><Tag key={t} label={`#${t}`} onRemove={()=>set("tags",f.tags.filter(x=>x!==t))} />)}
        </div>
        <div style={{display:"flex",gap:6}}>
          <input value={tagInput} onChange={e=>setTagInput(e.target.value)}
            onKeyDown={e=>{ if(e.key==="Enter"||e.key===","){e.preventDefault();addTag();} }}
            placeholder="Ajouter tag (Entrée)"
          />
          <Btn onClick={addTag} variant="subtle" style={{flexShrink:0}}>+</Btn>
        </div>
      </div>

      {/* Links */}
      {allItems.length>0 && (
        <div>
          {label("Liens")}
          <div style={{display:"flex",flexWrap:"wrap",gap:4,marginBottom:6}}>
            {f.links.map(id=>{
              const li=allItems.find(i=>i.id===id);
              return li?<Tag key={id} label={`⇝ ${li.title.slice(0,22)}`} onRemove={()=>set("links",f.links.filter(x=>x!==id))} />:null;
            })}
          </div>
          <select value="" onChange={e=>{ if(e.target.value&&!f.links.includes(e.target.value)) set("links",[...f.links,e.target.value]); }}>
            <option value="">— Lier un item —</option>
            {allItems.filter(i=>i.id!==editId&&!f.links.includes(i.id)).map(i=>(
              <option key={i.id} value={i.id}>{TYPE[i.type].icon} {i.title}</option>
            ))}
          </select>
        </div>
      )}

      <div style={{display:"flex",gap:8,justifyContent:"flex-end",paddingTop:4}}>
        <Btn onClick={onCancel} variant="ghost">Annuler</Btn>
        <Btn onClick={()=>{if(f.title.trim())onSave(f);}} variant="primary" disabled={!f.title.trim()}>
          {initial?.title?"Mettre à jour":"Créer l'item"}
        </Btn>
      </div>
      <div style={{fontSize:10,color:T.textDim,textAlign:"center"}}>⌘ + Entrée pour sauvegarder</div>
    </div>
  );
}

// ─── Detail Panel ─────────────────────────────────────────────────────────────

function DetailPanel({ item, allItems, onUpdate, onDelete, onClose, onSelectItem, addToast }) {
  const [editing, setEditing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiMode, setAiMode] = useState(null);

  const linkedItems = useMemo(()=>allItems.filter(i=>item.links.includes(i.id)),[allItems,item.links]);
  const backlinks = useMemo(()=>allItems.filter(i=>i.links.includes(item.id)),[allItems,item.id]);
  const suggestions = useMemo(()=>
    allItems
      .filter(i=>!item.links.includes(i.id)&&i.id!==item.id)
      .map(i=>({...i,score:similarity(item,i)}))
      .filter(i=>i.score>0)
      .sort((a,b)=>b.score-a.score)
      .slice(0,4)
  ,[allItems,item]);

  const runAI = async (mode) => {
    setAiLoading(true); setAiMode(mode); setAiResult(null);
    const prompts = {
      summary: `Résume cet item en 2-3 phrases claires et actionnables :\n\nTitre: ${item.title}\nContenu: ${item.content}\nTags: ${item.tags.join(", ")}`,
      tasks: `Extrait les tâches concrètes et actionnables de cette note. Réponds uniquement avec une liste de tâches numérotées, sans introduction :\n\n${item.title}\n\n${item.content}`,
      structure: `Propose une amélioration de structure pour cet item. Suggère comment mieux organiser le contenu. Réponds en JSON avec : { "title": "...", "sections": ["section1", ...], "suggestions": ["..."] }\n\nTitre: ${item.title}\nContenu: ${item.content}`,
    };
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:1000,
          messages:[{role:"user",content:prompts[mode]}]
        })
      });
      const data = await res.json();
      const text = data.content?.map(c=>c.text||"").join("");
      setAiResult(text);
      addToast("✦ Analyse IA terminée","ai");
    } catch(e) {
      setAiResult("Erreur : " + e.message);
    }
    setAiLoading(false);
  };

  if (editing) return (
    <div style={{padding:20,overflowY:"auto",height:"100%"}}>
      <ItemForm initial={item} editId={item.id} allItems={allItems}
        onSave={data=>{onUpdate(item.id,data);setEditing(false);}}
        onCancel={()=>setEditing(false)}
      />
    </div>
  );

  const isLate = isOverdue(item.dueDate) && !item.completed;
  const pct = item.type==="project" ? Math.round((allItems.filter(i=>i.links.includes(item.id)&&i.type==="task"&&i.completed).length / Math.max(1,allItems.filter(i=>i.links.includes(item.id)&&i.type==="task").length))*100) : 0;

  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}}>
      {/* Header */}
      <div style={{padding:"16px 20px",borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <TypeBadge type={item.type} />
          {item.projectStatus && <Badge color={PROJECT_STATUS[item.projectStatus].color}>{PROJECT_STATUS[item.projectStatus].icon} {PROJECT_STATUS[item.projectStatus].label}</Badge>}
          <span style={{fontSize:11,color:PRIORITY[item.priority].color,fontWeight:700}}>
            {PRIORITY[item.priority].dot} {PRIORITY[item.priority].label}
          </span>
          {item.domain && <span style={{fontSize:10,color:T.textDim,fontFamily:"'JetBrains Mono',monospace",marginLeft:"auto"}}>{item.domain}</span>}
        </div>
        <div style={{display:"flex",alignItems:"flex-start",gap:8}}>
          <h2 style={{flex:1,fontSize:17,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:"-.02em",lineHeight:1.3}}>{item.title}</h2>
          <div style={{display:"flex",gap:4,flexShrink:0}}>
            {item.type==="task" && <Btn onClick={()=>onUpdate(item.id,{completed:!item.completed})} variant={item.completed?"ghost":"success"} size="sm">{item.completed?"↩":"✓"}</Btn>}
            <Btn onClick={()=>setEditing(true)} variant="subtle" size="sm">✎</Btn>
            <button onClick={onClose} style={{color:T.textMid,fontSize:20,padding:"0 4px",lineHeight:1}}>×</button>
          </div>
        </div>

        {/* Project progress */}
        {item.type==="project" && (
          <div style={{marginTop:10}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:4,fontSize:11,color:T.textMid}}>
              <span>Progression</span><span style={{fontWeight:700,color:T.green}}>{pct}%</span>
            </div>
            <ProgressBar value={pct} max={100} color={T.green} />
          </div>
        )}

        {/* Due date */}
        {item.dueDate && (
          <div style={{marginTop:8,display:"flex",alignItems:"center",gap:6}}>
            <span style={{fontSize:11,color:isLate?T.red:isToday(item.dueDate)?T.amber:T.textMid}}>
              {isLate?"⚠ En retard —":isToday(item.dueDate)?"⏰ Aujourd'hui —":"📅"}
              {formatDate(item.dueDate,"full")}
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px"}}>
        {/* Content */}
        {item.content && (
          <div style={{fontSize:14,lineHeight:1.8,color:T.text,whiteSpace:"pre-wrap",marginBottom:16,
            fontFamily:item.content.includes("##")?"'JetBrains Mono',monospace":"inherit",fontSize:13}}>
            {item.content}
          </div>
        )}

        {/* Tags */}
        {item.tags.length>0 && (
          <div style={{marginBottom:16,display:"flex",gap:5,flexWrap:"wrap"}}>
            {item.tags.map(t=><Tag key={t} label={`#${t}`} />)}
          </div>
        )}

        {/* Duration */}
        {item.duration>0 && (
          <div style={{marginBottom:16,fontSize:12,color:T.textMid}}>⏱ Durée estimée : <strong style={{color:T.text}}>{item.duration} min</strong></div>
        )}

        <Divider style={{marginBottom:16}} />

        {/* Links */}
        {linkedItems.length>0 && (
          <div style={{marginBottom:16}}>
            <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:8,letterSpacing:".08em"}}>⇝ LIENS ({linkedItems.length})</div>
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {linkedItems.map(i=>(
                <button key={i.id} onClick={()=>onSelectItem(i)} style={{
                  background:T.card,border:`1px solid ${T.border}`,borderRadius:8,
                  padding:"8px 12px",display:"flex",alignItems:"center",gap:8,
                  textAlign:"left",cursor:"pointer",transition:"all .15s",
                }}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor=T.accent+"50";}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;}}
                >
                  <TypeBadge type={i.type} size="xs" />
                  <span style={{fontSize:13,fontWeight:500,color:T.text,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{i.title}</span>
                  <PriorityBadge priority={i.priority} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Backlinks */}
        {backlinks.length>0 && (
          <div style={{marginBottom:16}}>
            <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:8,letterSpacing:".08em"}}>← RÉTROLIENS ({backlinks.length})</div>
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {backlinks.map(i=>(
                <button key={i.id} onClick={()=>onSelectItem(i)} style={{
                  background:"transparent",border:`1px solid ${T.border}`,borderRadius:8,
                  padding:"8px 12px",display:"flex",alignItems:"center",gap:8,textAlign:"left",opacity:.8,cursor:"pointer",
                  transition:"all .15s",
                }}
                  onMouseEnter={e=>{e.currentTarget.style.opacity="1";}}
                  onMouseLeave={e=>{e.currentTarget.style.opacity=".8";}}
                >
                  <TypeBadge type={i.type} size="xs" />
                  <span style={{fontSize:12,color:T.textMid,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{i.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Suggestions */}
        {suggestions.length>0 && (
          <div style={{marginBottom:16}}>
            <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:8,letterSpacing:".08em"}}>
              ◈ SUGGESTIONS DE LIENS
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:4}}>
              {suggestions.map(i=>(
                <button key={i.id} onClick={()=>{ onUpdate(item.id,{links:[...item.links,i.id]}); addToast("Lien ajouté"); }} style={{
                  background:"transparent",border:`1px dashed ${T.border}`,borderRadius:8,
                  padding:"7px 12px",display:"flex",alignItems:"center",gap:8,textAlign:"left",cursor:"pointer",
                  transition:"all .15s",
                }}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor=T.accent;e.currentTarget.style.background=T.accentLo;}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.background="transparent";}}
                >
                  <TypeBadge type={i.type} size="xs" />
                  <span style={{fontSize:12,color:T.textMid,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{i.title}</span>
                  <span style={{fontSize:10,color:T.accent}}>+ Lier</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <Divider style={{marginBottom:16}} />

        {/* AI Assistant */}
        <div style={{marginBottom:16}}>
          <div style={{fontSize:10,color:T.purple,fontWeight:700,marginBottom:8,letterSpacing:".08em",display:"flex",alignItems:"center",gap:6}}>
            ✦ ASSISTANT IA
            {aiLoading && <Spinner size={12} color={T.purple} />}
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
            <Btn onClick={()=>runAI("summary")} variant="ghost" size="sm" disabled={aiLoading} style={{fontSize:11}}>⊙ Résumé</Btn>
            <Btn onClick={()=>runAI("tasks")} variant="ghost" size="sm" disabled={aiLoading} style={{fontSize:11}}>◻ Extraire tâches</Btn>
            <Btn onClick={()=>runAI("structure")} variant="ghost" size="sm" disabled={aiLoading} style={{fontSize:11}}>≡ Structurer</Btn>
          </div>
          {aiResult && (
            <div className="fadeIn" style={{
              background:T.purpleLo,border:`1px solid ${T.purple}30`,
              borderRadius:10,padding:14,fontSize:12,lineHeight:1.7,
              color:T.text,fontFamily:"'Outfit',sans-serif",whiteSpace:"pre-wrap",
            }}>
              <div style={{fontSize:10,color:T.purple,fontWeight:700,marginBottom:6,letterSpacing:".06em"}}>
                ✦ {aiMode==="summary"?"RÉSUMÉ":aiMode==="tasks"?"TÂCHES EXTRAITES":"SUGGESTIONS DE STRUCTURE"}
              </div>
              {aiResult}
            </div>
          )}
        </div>

        <Divider style={{marginBottom:12}} />

        {/* Meta */}
        <div style={{fontSize:10,color:T.textDim,fontFamily:"'JetBrains Mono',monospace",lineHeight:1.8}}>
          <div>id: {item.id}</div>
          <div>créé: {formatDate(item.createdAt,"full")} {formatDate(item.createdAt,"time")}</div>
          <div>modifié: {formatDate(item.updatedAt,"full")} {formatDate(item.updatedAt,"time")}</div>
        </div>
      </div>

      {/* Footer */}
      <div style={{padding:"12px 20px",borderTop:`1px solid ${T.border}`,flexShrink:0}}>
        <Btn onClick={()=>{if(window.confirm("Supprimer cet item ?")) {onDelete(item.id);onClose();}}} variant="danger" style={{width:"100%",justifyContent:"center"}}>
          🗑 Supprimer
        </Btn>
      </div>
    </div>
  );
}

// ─── TODAY VIEW ──────────────────────────────────────────────────────────────

function TodayView({ items, allItems, onSelectItem, onCreateItem }) {
  const [quickTitle, setQuickTitle] = useState("");
  const [quickType, setQuickType] = useState("task");

  const todayItems = useMemo(()=>
    items.filter(i=>isToday(i.dueDate)&&!i.completed).sort((a,b)=>a.priority-b.priority)
  ,[items]);

  const overdueItems = useMemo(()=>
    items.filter(i=>isOverdue(i.dueDate)&&!i.completed).sort((a,b)=>a.priority-b.priority)
  ,[items]);

  const availableMinutes = 8*60;
  const scheduledMinutes = todayItems.reduce((s,i)=>s+(i.duration||0),0);

  const suggestions = useMemo(()=>
    items
      .filter(i=>!i.dueDate&&!i.completed&&i.type==="task")
      .sort((a,b)=>a.priority-b.priority)
      .slice(0,4)
  ,[items]);

  const handleQuickCreate = () => {
    if (!quickTitle.trim()) return;
    onCreateItem({ type:quickType, title:quickTitle, dueDate:Date.now() });
    setQuickTitle("");
  };

  const section = (title, count, color=T.textDim) => (
    <div style={{fontSize:10,color,fontWeight:700,marginBottom:10,letterSpacing:".08em",display:"flex",alignItems:"center",gap:6}}>
      {title} <span style={{background:T.card,padding:"1px 6px",borderRadius:99,fontSize:10}}>{count}</span>
    </div>
  );

  return (
    <div style={{height:"100%",overflowY:"auto",padding:20}}>
      {/* Date header */}
      <div style={{marginBottom:20}}>
        <div style={{fontFamily:"'Syne',sans-serif",fontSize:26,fontWeight:800,letterSpacing:"-.03em",lineHeight:1.1}}>
          {new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
        </div>
        <div style={{fontSize:12,color:T.textMid,marginTop:4}}>
          {scheduledMinutes>0
            ? `${scheduledMinutes}min planifiées · ${Math.max(0,availableMinutes-scheduledMinutes)}min disponibles`
            : "Aucune tâche planifiée aujourd'hui"}
        </div>
      </div>

      {/* Time budget bar */}
      {scheduledMinutes>0 && (
        <div style={{marginBottom:20,background:T.card,borderRadius:10,padding:12}}>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:T.textMid,marginBottom:6}}>
            <span>Budget temps</span>
            <span style={{color:scheduledMinutes>availableMinutes?T.red:T.green,fontWeight:600}}>
              {scheduledMinutes}/{availableMinutes}min
            </span>
          </div>
          <ProgressBar value={scheduledMinutes} max={availableMinutes} color={scheduledMinutes>availableMinutes?T.red:T.accent} />
        </div>
      )}

      {/* Quick capture */}
      <div style={{marginBottom:20,background:T.card,border:`1px solid ${T.border}`,borderRadius:12,padding:14}}>
        <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:8,letterSpacing:".08em"}}>⚡ CAPTURE RAPIDE</div>
        <div style={{display:"flex",gap:5,marginBottom:8}}>
          {["task","note","idea"].map(t=>(
            <button key={t} onClick={()=>setQuickType(t)} style={{
              flex:1,padding:"4px 0",borderRadius:6,fontSize:11,fontWeight:600,
              background:quickType===t?TYPE[t].bg:"transparent",
              border:`1px solid ${quickType===t?TYPE[t].color:T.border}`,
              color:quickType===t?TYPE[t].color:T.textDim,
            }}>{TYPE[t].icon}</button>
          ))}
        </div>
        <div style={{display:"flex",gap:6}}>
          <input value={quickTitle} onChange={e=>setQuickTitle(e.target.value)}
            onKeyDown={e=>{if(e.key==="Enter")handleQuickCreate();}}
            placeholder={`Nouvelle ${TYPE[quickType].label.toLowerCase()} pour aujourd'hui...`}
          />
          <Btn onClick={handleQuickCreate} variant="primary" disabled={!quickTitle.trim()}>+</Btn>
        </div>
      </div>

      {/* Overdue */}
      {overdueItems.length>0 && (
        <div style={{marginBottom:20}}>
          {section("⚠ EN RETARD",overdueItems.length,T.red)}
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {overdueItems.map(i=><ItemCard key={i.id} item={i} onClick={()=>onSelectItem(i)} allItems={allItems} compact />)}
          </div>
        </div>
      )}

      {/* Today */}
      <div style={{marginBottom:20}}>
        {section("⏰ AUJOURD'HUI",todayItems.length,T.amber)}
        {todayItems.length===0
          ? <div style={{textAlign:"center",padding:"20px 0",color:T.textDim,fontSize:13}}>Rien de planifié — profitez-en !</div>
          : <div style={{display:"flex",flexDirection:"column",gap:6}}>
              {todayItems.map(i=><ItemCard key={i.id} item={i} onClick={()=>onSelectItem(i)} allItems={allItems} />)}
            </div>
        }
      </div>

      {/* AI Suggestions */}
      {suggestions.length>0 && (
        <div>
          {section("◈ SUGGESTIONS (priorité + sans date)",suggestions.length,T.accent)}
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {suggestions.map(i=><ItemCard key={i.id} item={i} onClick={()=>onSelectItem(i)} allItems={allItems} compact />)}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CALENDAR VIEW ────────────────────────────────────────────────────────────

function CalendarView({ items, allItems, onSelectItem }) {
  const [current, setCurrent] = useState(new Date());
  const [mode, setMode] = useState("month"); // month | week

  const year = current.getFullYear(), month = current.getMonth();

  const firstDay = new Date(year,month,1).getDay();
  const daysInMonth = new Date(year,month+1,0).getDate();
  const cells = [];
  for (let i=0;i<firstDay;i++) cells.push(null);
  for (let i=1;i<=daysInMonth;i++) cells.push(new Date(year,month,i));

  const getItemsForDay = useCallback(d => {
    if (!d) return [];
    return items.filter(i=>i.dueDate&&sameDay(i.dueDate,d)&&!i.completed).sort((a,b)=>a.priority-b.priority);
  },[items]);

  const today = new Date();

  const nav = dir => {
    const d = new Date(current);
    d.setMonth(d.getMonth()+dir);
    setCurrent(d);
  };

  // Week mode
  const getWeekDays = () => {
    const d = new Date(current);
    const day = d.getDay();
    d.setDate(d.getDate()-day);
    return Array.from({length:7},(_,i)=>{ const x=new Date(d); x.setDate(d.getDate()+i); return x; });
  };
  const weekDays = getWeekDays();

  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}}>
      {/* Toolbar */}
      <div style={{padding:"14px 20px",borderBottom:`1px solid ${T.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <div style={{display:"flex",gap:4}}>
          {["month","week"].map(m=>(
            <Btn key={m} onClick={()=>setMode(m)} variant={mode===m?"accent":"ghost"} size="sm">
              {m==="month"?"Mois":"Semaine"}
            </Btn>
          ))}
        </div>
        <div style={{flex:1,display:"flex",alignItems:"center",gap:10,justifyContent:"center"}}>
          <Btn onClick={()=>nav(-1)} variant="ghost" size="sm">‹</Btn>
          <span style={{fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:16,minWidth:160,textAlign:"center"}}>
            {mode==="month"?formatDate(current.getTime(),"monthYear")
              :`${formatDate(weekDays[0].getTime(),"full")} — ${formatDate(weekDays[6].getTime(),"full")}`}
          </span>
          <Btn onClick={()=>nav(1)} variant="ghost" size="sm">›</Btn>
        </div>
        <Btn onClick={()=>setCurrent(new Date())} variant="subtle" size="sm">Aujourd'hui</Btn>
      </div>

      {/* Calendar grid */}
      <div style={{flex:1,overflowY:"auto",padding:16}}>
        {/* Day headers */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4,marginBottom:4}}>
          {DAYS_FR.map(d=>(
            <div key={d} style={{textAlign:"center",fontSize:10,color:T.textDim,fontWeight:700,padding:"4px 0",letterSpacing:".06em"}}>{d}</div>
          ))}
        </div>

        {mode==="month" && (
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4}}>
            {cells.map((d,i)=>{
              const dayItems = getItemsForDay(d);
              const isTod = d && d.getDate()===today.getDate()&&d.getMonth()===today.getMonth()&&d.getFullYear()===today.getFullYear();
              return (
                <div key={i} style={{
                  background:d?T.card:"transparent",
                  border:`1px solid ${isTod?T.accent:d?T.border:"transparent"}`,
                  borderRadius:8, minHeight:90, padding:"6px 8px",
                  opacity:d?1:.3,
                }}>
                  {d && (
                    <>
                      <div style={{fontSize:12,fontWeight:isTod?800:400,color:isTod?T.accent:T.textMid,marginBottom:4,fontFamily:"'Syne',sans-serif"}}>{d.getDate()}</div>
                      <div style={{display:"flex",flexDirection:"column",gap:2}}>
                        {dayItems.slice(0,3).map(item=>(
                          <div key={item.id} onClick={()=>onSelectItem(item)} style={{
                            background:TYPE[item.type].bg,
                            border:`1px solid ${TYPE[item.type].color}30`,
                            borderRadius:4,padding:"2px 5px",fontSize:10,fontWeight:500,
                            color:TYPE[item.type].color,cursor:"pointer",
                            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",
                            borderLeft:`2px solid ${TYPE[item.type].color}`,
                          }}>{item.title}</div>
                        ))}
                        {dayItems.length>3 && <div style={{fontSize:9,color:T.textDim}}>+{dayItems.length-3} autres</div>}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {mode==="week" && (
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6}}>
            {weekDays.map((d,i)=>{
              const dayItems = getItemsForDay(d);
              const isTod = d.getDate()===today.getDate()&&d.getMonth()===today.getMonth();
              return (
                <div key={i} style={{
                  background:T.card, border:`1px solid ${isTod?T.accent:T.border}`,
                  borderRadius:10,padding:"10px 8px",minHeight:200,
                }}>
                  <div style={{textAlign:"center",marginBottom:8}}>
                    <div style={{fontSize:10,color:T.textDim,letterSpacing:".06em"}}>{DAYS_FR[d.getDay()]}</div>
                    <div style={{fontSize:20,fontFamily:"'Syne',sans-serif",fontWeight:800,color:isTod?T.accent:T.text}}>{d.getDate()}</div>
                  </div>
                  <div style={{display:"flex",flexDirection:"column",gap:4}}>
                    {dayItems.map(item=>(
                      <div key={item.id} onClick={()=>onSelectItem(item)} style={{
                        background:TYPE[item.type].bg,borderRadius:6,padding:"5px 7px",
                        fontSize:11,color:TYPE[item.type].color,cursor:"pointer",fontWeight:500,
                        borderLeft:`2px solid ${TYPE[item.type].color}`,
                      }}>
                        <div style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{item.title}</div>
                        {item.duration>0 && <div style={{fontSize:9,opacity:.7}}>⏱{item.duration}min</div>}
                      </div>
                    ))}
                    {dayItems.length===0 && <div style={{fontSize:10,color:T.textDim,textAlign:"center",paddingTop:8}}>—</div>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PROJECT VIEW ─────────────────────────────────────────────────────────────

function ProjectsView({ items, allItems, onSelectItem, onUpdate }) {
  const projects = useMemo(()=>items.filter(i=>i.type==="project").sort((a,b)=>a.priority-b.priority),[items]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const project = selectedProjectId ? allItems.find(i=>i.id===selectedProjectId) : null;

  const subItems = useMemo(()=>
    project ? allItems.filter(i=>project.links.includes(i.id)).sort((a,b)=>a.priority-b.priority) : []
  ,[allItems,project]);

  const tasks = subItems.filter(i=>i.type==="task");
  const doneTasks = tasks.filter(i=>i.completed).length;
  const pct = tasks.length>0?Math.round((doneTasks/tasks.length)*100):0;

  return (
    <div style={{display:"flex",height:"100%",overflow:"hidden"}}>
      {/* Project list */}
      <div style={{width:260,borderRight:`1px solid ${T.border}`,overflowY:"auto",padding:16,flexShrink:0}}>
        <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:12,letterSpacing:".08em"}}>
          PROJETS ({projects.length})
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:6}}>
          {projects.length===0 && (
            <div style={{textAlign:"center",padding:"30px 0",color:T.textDim,fontSize:12}}>
              <div style={{fontSize:28,marginBottom:8}}>◉</div>
              Aucun projet
            </div>
          )}
          {projects.map(p=>{
            const pts = allItems.filter(i=>p.links.includes(i.id)&&i.type==="task");
            const done = pts.filter(i=>i.completed).length;
            const pct = pts.length>0?Math.round((done/pts.length)*100):0;
            const s = PROJECT_STATUS[p.projectStatus||"active"];
            return (
              <button key={p.id} onClick={()=>setSelectedProjectId(p.id)} style={{
                background:selectedProjectId===p.id?T.accentLo:T.card,
                border:`1px solid ${selectedProjectId===p.id?T.accent+"50":T.border}`,
                borderRadius:10,padding:"12px 14px",textAlign:"left",cursor:"pointer",
                transition:"all .15s",
              }}>
                <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                  <Badge color={s.color} style={{fontSize:10,padding:"1px 6px"}}>{s.icon} {s.label}</Badge>
                  <PriorityBadge priority={p.priority} />
                </div>
                <div style={{fontSize:13,fontWeight:600,color:T.text,marginBottom:6,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.title}</div>
                {pts.length>0 && (
                  <>
                    <ProgressBar value={pct} max={100} color={T.green} style={{marginBottom:4}} />
                    <div style={{fontSize:10,color:T.textMid}}>{done}/{pts.length} tâches · {pct}%</div>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Project detail */}
      <div style={{flex:1,overflowY:"auto",padding:20}}>
        {!project ? (
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",color:T.textDim}}>
            <div style={{fontSize:40,marginBottom:12,opacity:.3}}>◉</div>
            <div style={{fontWeight:600}}>Sélectionnez un projet</div>
          </div>
        ) : (
          <div className="fadeUp">
            <div style={{display:"flex",alignItems:"flex-start",gap:12,marginBottom:20}}>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                  <Badge color={PROJECT_STATUS[project.projectStatus||"active"].color}>
                    {PROJECT_STATUS[project.projectStatus||"active"].icon} {PROJECT_STATUS[project.projectStatus||"active"].label}
                  </Badge>
                  <PriorityBadge priority={project.priority} />
                  {project.domain && <span style={{fontSize:10,color:T.textDim,fontFamily:"'JetBrains Mono',monospace"}}>{project.domain}</span>}
                </div>
                <h2 style={{fontFamily:"'Syne',sans-serif",fontSize:22,fontWeight:800,letterSpacing:"-.02em"}}>{project.title}</h2>
              </div>
              <div style={{display:"flex",gap:6}}>
                {["active","paused","done"].map(s=>(
                  <Btn key={s} onClick={()=>onUpdate(project.id,{projectStatus:s})}
                    variant={project.projectStatus===s?"accent":"ghost"} size="sm" style={{fontSize:11}}>
                    {PROJECT_STATUS[s].icon} {PROJECT_STATUS[s].label}
                  </Btn>
                ))}
                <Btn onClick={()=>onSelectItem(project)} variant="subtle" size="sm">↗ Ouvrir</Btn>
              </div>
            </div>

            {/* Progress */}
            {tasks.length>0 && (
              <div style={{background:T.card,borderRadius:12,padding:16,marginBottom:20}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:8,fontSize:12}}>
                  <span style={{color:T.textMid}}>Progression des tâches</span>
                  <span style={{fontWeight:700,color:T.green,fontFamily:"'Syne',sans-serif"}}>{pct}%</span>
                </div>
                <ProgressBar value={pct} max={100} color={pct===100?T.green:T.accent} />
                <div style={{fontSize:11,color:T.textMid,marginTop:8}}>{doneTasks} / {tasks.length} tâches terminées</div>
              </div>
            )}

            {/* Description */}
            {project.content && (
              <div style={{background:T.card,borderRadius:10,padding:14,marginBottom:20,fontSize:13,lineHeight:1.7,color:T.text,whiteSpace:"pre-wrap"}}>
                {project.content}
              </div>
            )}

            {/* Sub-items */}
            <div>
              <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:12,letterSpacing:".08em"}}>
                ÉLÉMENTS LIÉS ({subItems.length})
              </div>
              {subItems.length===0 ? (
                <div style={{color:T.textDim,fontSize:12,textAlign:"center",padding:"20px 0"}}>
                  Liez des tâches et notes à ce projet via le formulaire d'édition
                </div>
              ) : (
                <div style={{display:"flex",flexDirection:"column",gap:6}}>
                  {subItems.map(i=>(
                    <div key={i.id} style={{
                      background:T.card,border:`1px solid ${T.border}`,borderRadius:10,
                      padding:"10px 14px",display:"flex",alignItems:"center",gap:10,
                      transition:"all .15s",cursor:"pointer",
                    }}
                      onClick={()=>onSelectItem(i)}
                      onMouseEnter={e=>{e.currentTarget.style.borderColor=T.borderHi;}}
                      onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;}}
                    >
                      {i.type==="task" && (
                        <div onClick={e=>{e.stopPropagation();onUpdate(i.id,{completed:!i.completed});}} style={{cursor:"pointer",flexShrink:0}}>
                          <div style={{
                            width:16,height:16,borderRadius:4,border:`2px solid ${i.completed?T.green:T.border}`,
                            background:i.completed?T.greenLo:"transparent",
                            display:"flex",alignItems:"center",justifyContent:"center",
                            transition:"all .15s",
                          }}>
                            {i.completed && <span style={{fontSize:9,color:T.green}}>✓</span>}
                          </div>
                        </div>
                      )}
                      <TypeBadge type={i.type} size="xs" />
                      <span style={{flex:1,fontSize:13,fontWeight:500,textDecoration:i.completed?"line-through":"none",opacity:i.completed?.6:1}}>{i.title}</span>
                      <PriorityBadge priority={i.priority} />
                      {i.dueDate && <span style={{fontSize:10,color:isOverdue(i.dueDate)?T.red:T.textDim}}>📅{formatDate(i.dueDate)}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── GRAPH VIEW ──────────────────────────────────────────────────────────────

function GraphView({ items, onSelectItem }) {
  const canvasRef = useRef(null);
  const [nodes, setNodes] = useState([]);
  const [hovered, setHovered] = useState(null);
  const [filterTag, setFilterTag] = useState("");
  const [filterDomain, setFilterDomain] = useState("");
  const animRef = useRef(null);
  const nodesRef = useRef([]);
  const dragging = useRef(null);

  const allTags = useMemo(()=>[...new Set(items.flatMap(i=>i.tags))].sort(),[items]);
  const allDomains = useMemo(()=>[...new Set(items.map(i=>i.domain).filter(Boolean))].sort(),[items]);

  const filteredItems = useMemo(()=>items.filter(i=>{
    if (filterTag&&!i.tags.includes(filterTag)) return false;
    if (filterDomain&&i.domain!==filterDomain) return false;
    return true;
  }),[items,filterTag,filterDomain]);

  // Initialize node positions
  useEffect(()=>{
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W=canvas.width, H=canvas.height;
    const newNodes = filteredItems.map((item,i)=>({
      ...item,
      x: W/2 + (Math.random()-.5)*W*.7,
      y: H/2 + (Math.random()-.5)*H*.7,
      vx:0, vy:0,
    }));
    nodesRef.current = newNodes;
    setNodes(newNodes);
  },[filteredItems]);

  // Force simulation + render
  useEffect(()=>{
    const canvas = canvasRef.current;
    if (!canvas||!nodesRef.current.length) return;
    const ctx = canvas.getContext("2d");

    const tick = () => {
      const ns = nodesRef.current;
      const W=canvas.width, H=canvas.height;

      // Forces
      for (let i=0;i<ns.length;i++) {
        ns[i].vx*=.85; ns[i].vy*=.85;
        // Center gravity
        ns[i].vx += (W/2-ns[i].x)*.003;
        ns[i].vy += (H/2-ns[i].y)*.003;
        // Repulsion
        for (let j=i+1;j<ns.length;j++) {
          const dx=ns[j].x-ns[i].x, dy=ns[j].y-ns[i].y;
          const d=Math.sqrt(dx*dx+dy*dy)||1;
          const f=Math.min(2000/(d*d),3);
          ns[i].vx-=dx/d*f; ns[i].vy-=dy/d*f;
          ns[j].vx+=dx/d*f; ns[j].vy+=dy/d*f;
        }
        // Link attraction
        for (const lid of ns[i].links||[]) {
          const j=ns.findIndex(n=>n.id===lid);
          if (j<0) continue;
          const dx=ns[j].x-ns[i].x, dy=ns[j].y-ns[i].y;
          const d=Math.sqrt(dx*dx+dy*dy)||1;
          const f=(d-120)*.015;
          ns[i].vx+=dx/d*f; ns[i].vy+=dy/d*f;
          ns[j].vx-=dx/d*f; ns[j].vy-=dy/d*f;
        }
      }
      for (const n of ns) {
        n.x+=n.vx; n.y+=n.vy;
        n.x=Math.max(24,Math.min(W-24,n.x));
        n.y=Math.max(24,Math.min(H-24,n.y));
      }

      // Draw
      ctx.clearRect(0,0,W,H);
      ctx.fillStyle=T.bg;
      ctx.fillRect(0,0,W,H);

      // Edges
      for (const n of ns) {
        for (const lid of n.links||[]) {
          const t=ns.find(x=>x.id===lid);
          if (!t) continue;
          ctx.beginPath();
          ctx.moveTo(n.x,n.y);
          ctx.lineTo(t.x,t.y);
          ctx.strokeStyle=T.borderHi;
          ctx.lineWidth=1;
          ctx.stroke();
        }
      }

      // Nodes
      for (const n of ns) {
        const r=n.type==="project"?16:n.links.length>2?14:12;
        const isHov=hovered?.id===n.id;
        ctx.beginPath();
        ctx.arc(n.x,n.y,r,0,Math.PI*2);
        ctx.fillStyle=isHov?TYPE[n.type].color:`${TYPE[n.type].color}80`;
        ctx.fill();
        ctx.strokeStyle=TYPE[n.type].color;
        ctx.lineWidth=isHov?2.5:1.5;
        ctx.stroke();

        if (r>=14||isHov) {
          ctx.fillStyle=T.text;
          ctx.font=`${isHov?700:500} 10px Outfit, sans-serif`;
          ctx.textAlign="center";
          ctx.fillText(n.title.slice(0,16)+(n.title.length>16?"…":""),n.x,n.y+r+12);
        }
      }

      animRef.current=requestAnimationFrame(tick);
    };
    animRef.current=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(animRef.current);
  },[filteredItems,hovered]);

  // Resize canvas
  useEffect(()=>{
    const canvas=canvasRef.current;
    if (!canvas) return;
    const ro=new ResizeObserver(()=>{
      canvas.width=canvas.offsetWidth;
      canvas.height=canvas.offsetHeight;
    });
    ro.observe(canvas);
    return ()=>ro.disconnect();
  },[]);

  const getNodeAt = (x,y) => {
    return nodesRef.current.find(n=>{
      const dx=n.x-x,dy=n.y-y;
      return Math.sqrt(dx*dx+dy*dy)<18;
    });
  };

  const handleMouseMove = e => {
    const r=canvasRef.current.getBoundingClientRect();
    const n=getNodeAt(e.clientX-r.left,e.clientY-r.top);
    setHovered(n||null);
    canvasRef.current.style.cursor=n?"pointer":"default";
    if (dragging.current) {
      dragging.current.x=e.clientX-r.left;
      dragging.current.y=e.clientY-r.top;
      dragging.current.vx=0; dragging.current.vy=0;
    }
  };

  const handleMouseDown = e => {
    const r=canvasRef.current.getBoundingClientRect();
    const n=getNodeAt(e.clientX-r.left,e.clientY-r.top);
    if (n) dragging.current=nodesRef.current.find(x=>x.id===n.id);
  };

  const handleMouseUp = e => {
    const r=canvasRef.current.getBoundingClientRect();
    const n=getNodeAt(e.clientX-r.left,e.clientY-r.top);
    if (n&&!dragging.current?.moved) onSelectItem(n);
    dragging.current=null;
  };

  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}}>
      {/* Toolbar */}
      <div style={{padding:"12px 20px",borderBottom:`1px solid ${T.border}`,display:"flex",gap:10,alignItems:"center",flexShrink:0}}>
        <div style={{fontSize:10,color:T.textDim,fontWeight:700,letterSpacing:".08em"}}>FILTRE PAR</div>
        <select value={filterTag} onChange={e=>setFilterTag(e.target.value)} style={{width:"auto",padding:"4px 10px",fontSize:12}}>
          <option value="">Tous les tags</option>
          {allTags.map(t=><option key={t} value={t}>#{t}</option>)}
        </select>
        <select value={filterDomain} onChange={e=>setFilterDomain(e.target.value)} style={{width:"auto",padding:"4px 10px",fontSize:12}}>
          <option value="">Tous les domaines</option>
          {allDomains.map(d=><option key={d} value={d}>{d}</option>)}
        </select>
        <div style={{marginLeft:"auto",display:"flex",gap:8}}>
          {Object.entries(TYPE).map(([k,v])=>(
            <span key={k} style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:v.color}}>
              <span style={{width:8,height:8,borderRadius:"50%",background:v.color,display:"inline-block"}} />
              {v.label}
            </span>
          ))}
        </div>
        <div style={{fontSize:11,color:T.textDim}}>{filteredItems.length} items</div>
      </div>

      {/* Canvas */}
      <div style={{flex:1,position:"relative",overflow:"hidden"}}>
        <canvas
          ref={canvasRef}
          style={{width:"100%",height:"100%",display:"block"}}
          onMouseMove={handleMouseMove}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
        />
        {/* Hover tooltip */}
        {hovered && (
          <div style={{
            position:"absolute",bottom:20,left:"50%",transform:"translateX(-50%)",
            background:T.surface,border:`1px solid ${TYPE[hovered.type].color}50`,
            borderRadius:10,padding:"8px 14px",fontSize:12,pointerEvents:"none",
            display:"flex",alignItems:"center",gap:8,
          }}>
            <TypeBadge type={hovered.type} size="xs" />
            <span style={{fontWeight:600}}>{hovered.title}</span>
            {hovered.domain&&<span style={{color:T.textDim,fontSize:10}}>· {hovered.domain}</span>}
            <span style={{color:T.textDim,fontSize:10}}>· Clic pour ouvrir</span>
          </div>
        )}
        <div style={{position:"absolute",top:12,right:12,fontSize:10,color:T.textDim}}>
          Glisser pour déplacer · Clic pour ouvrir
        </div>
      </div>
    </div>
  );
}

// ─── SEARCH VIEW ──────────────────────────────────────────────────────────────

function SearchView({ items, allItems, onSelectItem }) {
  const [q, setQ] = useState("");
  const ref = useRef();
  useEffect(()=>ref.current?.focus(),[]);

  const results = useMemo(()=>{
    if (!q.trim()) return [];
    const lq=q.toLowerCase();
    return items
      .map(i=>({
        ...i,
        score:(i.title.toLowerCase().includes(lq)?5:0)
          +(i.content.toLowerCase().includes(lq)?2:0)
          +(i.tags.some(t=>t.includes(lq))?3:0)
          +(i.domain.toLowerCase().includes(lq)?2:0)
      }))
      .filter(i=>i.score>0)
      .sort((a,b)=>b.score-a.score);
  },[items,q]);

  const highlight = (text,q) => {
    if (!q||!text) return text;
    const idx=text.toLowerCase().indexOf(q.toLowerCase());
    if (idx<0) return text;
    return <>{text.slice(0,idx)}<mark style={{background:T.amberLo,color:T.amber,borderRadius:2,padding:"0 2px"}}>{text.slice(idx,idx+q.length)}</mark>{text.slice(idx+q.length)}</>;
  };

  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}}>
      <div style={{padding:"20px 20px 14px",borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
        <div style={{position:"relative"}}>
          <span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",color:T.accent,fontSize:18,pointerEvents:"none"}}>⌕</span>
          <input ref={ref} value={q} onChange={e=>setQ(e.target.value)}
            placeholder="Recherche plein texte — titres, contenu, tags, domaines..."
            style={{paddingLeft:42,fontSize:16,fontWeight:500,borderColor:T.accent}}
          />
        </div>
        {q&&<div style={{fontSize:11,color:T.textMid,marginTop:8}}>{results.length} résultat{results.length!==1?"s":""} pour « {q} »</div>}
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"12px 20px"}}>
        {!q&&(
          <div style={{textAlign:"center",padding:"60px 0",color:T.textDim}}>
            <div style={{fontSize:36,marginBottom:12,opacity:.2}}>⌕</div>
            <div style={{fontWeight:600,marginBottom:4}}>Recherche globale</div>
            <div style={{fontSize:12}}>Titre · Contenu · Tags · Domaine</div>
          </div>
        )}
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {results.map(item=>(
            <div key={item.id} className="fadeUp" onClick={()=>onSelectItem(item)} style={{
              background:T.card,border:`1px solid ${T.border}`,borderRadius:10,
              padding:"12px 16px",cursor:"pointer",transition:"all .15s",
            }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=T.borderHi;e.currentTarget.style.background=T.cardHover;}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.background=T.card;}}
            >
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                <TypeBadge type={item.type} size="xs" />
                <PriorityBadge priority={item.priority} />
                {item.domain&&<span style={{fontSize:10,color:T.textDim}}>{item.domain}</span>}
              </div>
              <div style={{fontWeight:600,fontSize:14,marginBottom:4}}>{highlight(item.title,q)}</div>
              {item.content&&<div style={{fontSize:12,color:T.textMid,lineHeight:1.5,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>
                {highlight(item.content.slice(0,200),q)}
              </div>}
              {item.tags.length>0&&<div style={{marginTop:6,display:"flex",gap:4}}>
                {item.tags.map(t=><Tag key={t} label={`#${t}`} small active={t.toLowerCase().includes(q.toLowerCase())} />)}
              </div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── LIST VIEW ────────────────────────────────────────────────────────────────

function ListView({ items, allItems, onSelectItem, typeFilter, selectedId }) {
  const [filters, setFilters] = useState({ type:typeFilter||"all", tags:[], domain:"", priority:null, search:"", completed:null });
  useEffect(()=>{ if(typeFilter) setFilters(f=>({...f,type:typeFilter})); },[typeFilter]);

  const allTags=useMemo(()=>[...new Set(items.flatMap(i=>i.tags))].sort(),[items]);
  const allDomains=useMemo(()=>[...new Set(items.map(i=>i.domain).filter(Boolean))].sort(),[items]);
  const merge = u=>setFilters(f=>({...f,...u}));

  const filtered = useMemo(()=>{
    let l=items;
    if(filters.type&&filters.type!=="all") l=l.filter(i=>i.type===filters.type);
    if(filters.domain) l=l.filter(i=>i.domain===filters.domain);
    if(filters.priority) l=l.filter(i=>i.priority===filters.priority);
    if(filters.tags?.length) l=l.filter(i=>filters.tags.some(t=>i.tags.includes(t)));
    if(filters.search){ const q=filters.search.toLowerCase(); l=l.filter(i=>i.title.toLowerCase().includes(q)||i.content.toLowerCase().includes(q)||i.tags.some(t=>t.includes(q))); }
    if(filters.completed!=null) l=l.filter(i=>Boolean(i.completed)===filters.completed);
    return l.sort((a,b)=>a.priority-b.priority||b.updatedAt-a.updatedAt);
  },[items,filters]);

  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}}>
      {/* Toolbar */}
      <div style={{padding:"12px 20px",borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
        <div style={{position:"relative",marginBottom:10}}>
          <span style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",color:T.textDim,fontSize:14,pointerEvents:"none"}}>⌕</span>
          <input value={filters.search} onChange={e=>merge({search:e.target.value})} placeholder="Filtrer..." style={{paddingLeft:32}} />
        </div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          {["all","note","task","idea","project"].map(t=>(
            <button key={t} onClick={()=>merge({type:t})} style={{
              padding:"4px 10px",borderRadius:6,fontSize:11,fontWeight:600,
              background:filters.type===t?(t==="all"?T.accentMid:TYPE[t]?.bg):"transparent",
              border:`1px solid ${filters.type===t?(t==="all"?T.accent:TYPE[t]?.color):T.border}`,
              color:filters.type===t?(t==="all"?T.accent:TYPE[t]?.color):T.textDim,
            }}>
              {t==="all"?"Tous":`${TYPE[t].icon} ${TYPE[t].label}`}
            </button>
          ))}
          <select value={filters.domain||""} onChange={e=>merge({domain:e.target.value})} style={{width:"auto",padding:"4px 10px",fontSize:11}}>
            <option value="">Domaine</option>
            {allDomains.map(d=><option key={d} value={d}>{d}</option>)}
          </select>
          <select value={filters.priority||""} onChange={e=>merge({priority:e.target.value?Number(e.target.value):null})} style={{width:"auto",padding:"4px 10px",fontSize:11}}>
            <option value="">Priorité</option>
            <option value={1}>🔴 Haute</option>
            <option value={2}>🟡 Moyenne</option>
            <option value={3}>🟢 Basse</option>
          </select>
          <button onClick={()=>merge({completed:filters.completed===false?null:false})} style={{
            padding:"4px 10px",borderRadius:6,fontSize:11,fontWeight:600,
            background:filters.completed===false?T.accentMid:"transparent",
            border:`1px solid ${filters.completed===false?T.accent:T.border}`,
            color:filters.completed===false?T.accent:T.textDim,
          }}>Actifs</button>
        </div>
      </div>
      {/* List */}
      <div style={{flex:1,overflowY:"auto",padding:"12px 20px"}}>
        <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:10,letterSpacing:".08em"}}>{filtered.length} ITEMS</div>
        <div style={{display:"flex",flexDirection:"column",gap:7}}>
          {filtered.length===0
            ?<div style={{textAlign:"center",padding:"40px 0",color:T.textDim}}><div style={{fontSize:24,marginBottom:8}}>◌</div>Aucun item</div>
            :filtered.map(i=><ItemCard key={i.id} item={i} onClick={()=>onSelectItem(i)} isSelected={selectedId===i.id} allItems={allItems} />)
          }
        </div>
      </div>
    </div>
  );
}

// ─── INBOX VIEW ───────────────────────────────────────────────────────────────

function InboxView({ items, allItems, onSelectItem, onCreateItem }) {
  const [quickTitle, setQuickTitle] = useState("");
  const [quickType, setQuickType] = useState("note");
  const recent = useMemo(()=>[...items].sort((a,b)=>b.createdAt-a.createdAt).slice(0,15),[items]);

  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%",overflow:"hidden"}}>
      <div style={{padding:20,borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
        <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:10,letterSpacing:".08em"}}>⚡ CAPTURE RAPIDE</div>
        <div style={{display:"flex",gap:5,marginBottom:8}}>
          {["note","task","idea","project"].map(t=>(
            <button key={t} onClick={()=>setQuickType(t)} style={{
              flex:1,padding:"5px 0",borderRadius:7,fontSize:11,fontWeight:700,
              background:quickType===t?TYPE[t].bg:"transparent",
              border:`1px solid ${quickType===t?TYPE[t].color:T.border}`,
              color:quickType===t?TYPE[t].color:T.textDim,
            }}>{TYPE[t].icon} {TYPE[t].label}</button>
          ))}
        </div>
        <div style={{display:"flex",gap:8}}>
          <input value={quickTitle} onChange={e=>setQuickTitle(e.target.value)}
            onKeyDown={e=>{if(e.key==="Enter"&&quickTitle.trim()){onCreateItem({type:quickType,title:quickTitle});setQuickTitle("");}}}
            placeholder={`Nouvelle ${TYPE[quickType].label.toLowerCase()}... (Entrée)`}
          />
          <Btn onClick={()=>{if(quickTitle.trim()){onCreateItem({type:quickType,title:quickTitle});setQuickTitle("");}}} variant="primary" disabled={!quickTitle.trim()}>+ Créer</Btn>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px"}}>
        <div style={{fontSize:10,color:T.textDim,fontWeight:700,marginBottom:12,letterSpacing:".08em"}}>RÉCENTS ({recent.length})</div>
        {recent.length===0
          ?<div style={{textAlign:"center",padding:"50px 0",color:T.textDim}}><div style={{fontSize:40,marginBottom:12,opacity:.2}}>🧠</div><div style={{fontWeight:600,marginBottom:4}}>Votre Second Brain vous attend</div><div style={{fontSize:12}}>Commencez par capturer votre première idée</div></div>
          :<div style={{display:"flex",flexDirection:"column",gap:7}}>{recent.map(i=><ItemCard key={i.id} item={i} onClick={()=>onSelectItem(i)} allItems={allItems} />)}</div>
        }
      </div>
    </div>
  );
}

// ─── TEMPLATES VIEW ───────────────────────────────────────────────────────────

function TemplatesModal({ onSelect, onClose }) {
  return (
    <Modal title="📋 Templates" onClose={onClose} width={600}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        {TEMPLATES.map(tpl=>(
          <button key={tpl.id} onClick={()=>onSelect(tpl)} style={{
            background:T.card,border:`1px solid ${T.border}`,borderRadius:12,
            padding:18,textAlign:"left",cursor:"pointer",transition:"all .15s",
          }}
            onMouseEnter={e=>{e.currentTarget.style.borderColor=TYPE[tpl.type].color;e.currentTarget.style.background=TYPE[tpl.type].bg;}}
            onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.background=T.card;}}
          >
            <div style={{fontSize:28,marginBottom:8}}>{tpl.icon}</div>
            <div style={{fontWeight:700,fontSize:14,marginBottom:4}}>{tpl.name}</div>
            <TypeBadge type={tpl.type} size="xs" />
            <div style={{fontSize:11,color:T.textMid,marginTop:8,lineHeight:1.5}}>
              {tpl.content.slice(0,80).replace(/##\s/g,'').replace(/\n/g,' ')}...
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}

// ─── SIDEBAR ───────────────────────────────────────────────────────────────

function Sidebar({ activeView, onView, items, onNewItem, onNewTemplate }) {
  const counts = useMemo(()=>{
    const c={};
    c.all=items.length;
    c.today=items.filter(i=>isToday(i.dueDate)&&!i.completed).length;
    c.overdue=items.filter(i=>isOverdue(i.dueDate)&&!i.completed).length;
    ["note","task","idea","project"].forEach(t=>{ c[t]=items.filter(i=>i.type===t).length; });
    c.task_open=items.filter(i=>i.type==="task"&&!i.completed).length;
    return c;
  },[items]);

  const navBtn = (id,icon,label,count,color) => {
    const active=activeView===id;
    return (
      <button onClick={()=>onView(id)} style={{
        width:"100%",textAlign:"left",padding:"7px 12px",borderRadius:8,fontSize:13,fontWeight:500,
        background:active?T.accentLo:"transparent",
        border:`1px solid ${active?T.accent+"40":"transparent"}`,
        color:active?T.accent:T.textMid,
        display:"flex",alignItems:"center",gap:9,transition:"all .15s",
      }}
        onMouseEnter={e=>{if(!active){e.currentTarget.style.color=T.text;e.currentTarget.style.background=T.card;}}}
        onMouseLeave={e=>{if(!active){e.currentTarget.style.color=T.textMid;e.currentTarget.style.background="transparent";}}}
      >
        <span style={{fontSize:14,width:16,textAlign:"center"}}>{icon}</span>
        <span style={{flex:1}}>{label}</span>
        {count!=null&&count>0&&<span style={{fontSize:10,background:active?T.accentMid:T.card,color:active?T.accent:T.textMid,borderRadius:99,padding:"1px 6px",fontWeight:700}}>{count}</span>}
        {count!=null&&count>0&&color&&<span style={{width:6,height:6,borderRadius:"50%",background:color,flexShrink:0}} />}
      </button>
    );
  };

  return (
    <div style={{width:210,flexShrink:0,height:"100%",background:T.surface,borderRight:`1px solid ${T.border}`,display:"flex",flexDirection:"column",padding:"14px 8px"}}>
      {/* Logo */}
      <div style={{padding:"4px 8px 16px",display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:30,height:30,borderRadius:9,background:`linear-gradient(135deg,${T.accent},${T.purple})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:900,color:"#08090C",fontFamily:"'Syne',sans-serif",flexShrink:0}}>SB</div>
        <div>
          <div style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:13,letterSpacing:"-.02em"}}>Second Brain</div>
          <div style={{fontSize:9,color:T.textDim,letterSpacing:".04em"}}>v2.0 · PHASE AVANCÉE</div>
        </div>
      </div>

      {/* New item */}
      <div style={{marginBottom:14,display:"flex",gap:5}}>
        <button onClick={onNewItem} style={{
          flex:1,padding:"8px 10px",borderRadius:9,
          background:`linear-gradient(135deg,${T.accent},${T.purple})`,
          color:"#08090C",fontWeight:800,fontSize:12,fontFamily:"'Syne',sans-serif",
          display:"flex",alignItems:"center",gap:6,justifyContent:"center",
          boxShadow:`0 4px 16px ${T.accent}25`,
        }}>+ Nouveau</button>
        <button onClick={onNewTemplate} title="Templates" style={{
          padding:"8px 10px",borderRadius:9,background:T.card,border:`1px solid ${T.border}`,color:T.textMid,fontSize:14,
        }}>≡</button>
      </div>

      <nav style={{display:"flex",flexDirection:"column",gap:1,flex:1,overflowY:"auto"}}>
        {navBtn("inbox","⚡","Inbox",null)}
        {navBtn("today","☀","Aujourd'hui",counts.today,counts.overdue>0?T.red:null)}
        {navBtn("calendar","📅","Calendrier",null)}
        {navBtn("list","▤","Tous",counts.all)}

        <div style={{padding:"10px 8px 4px",fontSize:9,color:T.textDim,fontWeight:700,letterSpacing:".1em"}}>TYPES</div>
        {navBtn("notes","◈","Notes",counts.note)}
        {navBtn("tasks","◻","Tâches",counts.task_open)}
        {navBtn("ideas","◆","Idées",counts.idea)}
        {navBtn("projects","◉","Projets",counts.project)}

        <div style={{padding:"10px 8px 4px",fontSize:9,color:T.textDim,fontWeight:700,letterSpacing:".1em"}}>VUES</div>
        {navBtn("search","⌕","Recherche",null)}
        {navBtn("graph","⬡","Graphe",null)}

        {counts.overdue>0&&(
          <div style={{margin:"8px 4px",background:T.redLo,border:`1px solid rgba(248,113,113,.2)`,borderRadius:8,padding:"8px 10px"}}>
            <div style={{fontSize:10,color:T.red,fontWeight:700}}>⚠ {counts.overdue} item{counts.overdue>1?"s":""} en retard</div>
          </div>
        )}
      </nav>

      {/* Footer stats */}
      <div style={{borderTop:`1px solid ${T.border}`,paddingTop:10,marginTop:8,fontSize:10,color:T.textDim,fontFamily:"'JetBrains Mono',monospace",lineHeight:1.8,padding:"10px 8px 0"}}>
        <div>{counts.all} items · {counts.task_open} tâches</div>
        <div style={{color:counts.overdue>0?T.red:T.textDim}}>{counts.overdue} en retard</div>
      </div>
    </div>
  );
}

// ─── COMMAND PALETTE ──────────────────────────────────────────────────────────

function CommandPalette({ items, onClose, onSelectItem, onNewItem, onView }) {
  const [q,setQ]=useState("");
  const ref=useRef();
  useEffect(()=>ref.current?.focus(),[]);

  const results=useMemo(()=>{
    if(!q.trim()) return [];
    const lq=q.toLowerCase();
    return items.filter(i=>i.title.toLowerCase().includes(lq)||i.tags.some(t=>t.includes(lq))).slice(0,8);
  },[items,q]);

  const commands = [
    {id:"today",icon:"☀",label:"Vue Aujourd'hui",action:()=>{onView("today");onClose();}},
    {id:"calendar",icon:"📅",label:"Vue Calendrier",action:()=>{onView("calendar");onClose();}},
    {id:"graph",icon:"⬡",label:"Vue Graphe",action:()=>{onView("graph");onClose();}},
    {id:"new",icon:"+",label:"Nouvel item",action:()=>{onNewItem();onClose();}},
  ];
  const filteredCmds=commands.filter(c=>!q||c.label.toLowerCase().includes(q.toLowerCase()));

  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,.8)",backdropFilter:"blur(8px)",display:"flex",alignItems:"flex-start",justifyContent:"center",paddingTop:80}}>
      <div className="fadeUp" onClick={e=>e.stopPropagation()} style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:14,width:"100%",maxWidth:520,boxShadow:"0 32px 80px rgba(0,0,0,.7)"}}>
        <div style={{position:"relative",borderBottom:`1px solid ${T.border}`}}>
          <span style={{position:"absolute",left:16,top:"50%",transform:"translateY(-50%)",color:T.accent,fontSize:16}}>⌕</span>
          <input ref={ref} value={q} onChange={e=>setQ(e.target.value)} placeholder="Rechercher ou exécuter une commande..." style={{border:"none",borderRadius:"14px 14px 0 0",padding:"16px 16px 16px 42px",fontSize:15,fontWeight:500,background:"transparent"}} />
          <span style={{position:"absolute",right:14,top:"50%",transform:"translateY(-50%)",fontSize:10,color:T.textDim,background:T.card,padding:"2px 6px",borderRadius:4}}>ESC</span>
        </div>
        <div style={{maxHeight:380,overflowY:"auto",padding:8}}>
          {filteredCmds.length>0&&(
            <div>
              <div style={{fontSize:9,color:T.textDim,fontWeight:700,padding:"6px 10px",letterSpacing:".1em"}}>COMMANDES</div>
              {filteredCmds.map(c=>(
                <button key={c.id} onClick={c.action} style={{width:"100%",padding:"9px 12px",borderRadius:8,display:"flex",alignItems:"center",gap:10,fontSize:13,color:T.text,transition:"all .1s",textAlign:"left"}}
                  onMouseEnter={e=>{e.currentTarget.style.background=T.card;}}
                  onMouseLeave={e=>{e.currentTarget.style.background="transparent";}}
                >
                  <span style={{fontSize:14,width:18,textAlign:"center"}}>{c.icon}</span>{c.label}
                </button>
              ))}
            </div>
          )}
          {results.length>0&&(
            <div>
              <div style={{fontSize:9,color:T.textDim,fontWeight:700,padding:"6px 10px",letterSpacing:".1em"}}>ITEMS</div>
              {results.map(i=>(
                <button key={i.id} onClick={()=>{onSelectItem(i);onClose();}} style={{width:"100%",padding:"9px 12px",borderRadius:8,display:"flex",alignItems:"center",gap:10,fontSize:13,color:T.text,transition:"all .1s",textAlign:"left"}}
                  onMouseEnter={e=>{e.currentTarget.style.background=T.card;}}
                  onMouseLeave={e=>{e.currentTarget.style.background="transparent";}}
                >
                  <TypeBadge type={i.type} size="xs" />
                  <span style={{flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{i.title}</span>
                  <PriorityBadge priority={i.priority} />
                </button>
              ))}
            </div>
          )}
          {q&&!results.length&&!filteredCmds.length&&(
            <div style={{textAlign:"center",padding:"24px 0",color:T.textDim,fontSize:13}}>Aucun résultat pour « {q} »</div>
          )}
        </div>
        <div style={{borderTop:`1px solid ${T.border}`,padding:"8px 14px",display:"flex",gap:14,fontSize:10,color:T.textDim}}>
          <span>↵ Ouvrir</span><span>⌘K Palette</span><span>N Nouvel item</span><span>ESC Fermer</span>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function App() {
  const [items, setItems] = useState(SEED);
  const [activeView, setActiveView] = useState("inbox");
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [createInitial, setCreateInitial] = useState(EMPTY_FORM);
  const { toasts, add: addToast } = useToasts();

  const handleCreate = useCallback(input => {
    const item = mkItem(input);
    setItems(p=>[item,...p]);
    addToast(`${TYPE[item.type].icon} ${TYPE[item.type].label} créé`);
    setShowCreate(false);
    setShowTemplates(false);
    setSelected(item);
    setActiveView("list");
  },[addToast]);

  const handleUpdate = useCallback((id, update) => {
    setItems(p=>p.map(i=>i.id===id?{...i,...update,updatedAt:nowMs()}:i));
  },[]);

  const handleDelete = useCallback(id => {
    setItems(p=>p.filter(i=>i.id!==id));
    if (selected?.id===id) setSelected(null);
    addToast("Item supprimé");
  },[selected,addToast]);

  const handleSelectItem = useCallback(item => setSelected(item),[]);
  const handleQuickCreate = useCallback(input => {
    const item=mkItem(input);
    setItems(p=>[item,...p]);
    addToast(`${TYPE[item.type].icon} Item capturé`);
  },[addToast]);

  const openTemplate = useCallback(tpl => {
    setCreateInitial({ ...EMPTY_FORM, ...tpl, id:undefined });
    setShowTemplates(false);
    setShowCreate(true);
  },[]);

  // Keyboard shortcuts
  useShortcuts([
    [["k","meta+k"], ()=>setShowPalette(p=>!p)],
    [["ctrl+k"], ()=>setShowPalette(p=>!p)],
    [["n"], ()=>{ setCreateInitial(EMPTY_FORM); setShowCreate(true); }],
    [["escape"], ()=>{ setSelected(null); }],
    [["1"], ()=>setActiveView("inbox")],
    [["2"], ()=>setActiveView("today")],
    [["3"], ()=>setActiveView("calendar")],
    [["4"], ()=>setActiveView("list")],
    [["g"], ()=>setActiveView("graph")],
    [["s"], ()=>setActiveView("search")],
  ]);

  // Update selected item when items change
  const currentSelected = selected ? items.find(i=>i.id===selected.id)||selected : null;
  const typeFilter = {notes:"note",tasks:"task",ideas:"idea",projects:"project"}[activeView];
  const showList = ["list","notes","tasks","ideas","projects"].includes(activeView);

  return (
    <>
      <style>{STYLE}</style>

      <div style={{display:"flex",height:"100vh",overflow:"hidden"}}>
        <Sidebar
          activeView={activeView}
          onView={setActiveView}
          items={items}
          onNewItem={()=>{ setCreateInitial(EMPTY_FORM); setShowCreate(true); }}
          onNewTemplate={()=>setShowTemplates(true)}
        />

        <div style={{flex:1,display:"flex",overflow:"hidden",background:T.bg}}>
          {/* Main panel */}
          <div style={{flex:1,overflow:"hidden",minWidth:0}}>
            {activeView==="inbox" && <InboxView items={items} allItems={items} onSelectItem={handleSelectItem} onCreateItem={handleQuickCreate} />}
            {activeView==="today" && <TodayView items={items} allItems={items} onSelectItem={handleSelectItem} onCreateItem={handleQuickCreate} />}
            {activeView==="calendar" && <CalendarView items={items} allItems={items} onSelectItem={handleSelectItem} />}
            {showList && <ListView items={items} allItems={items} onSelectItem={handleSelectItem} typeFilter={typeFilter} selectedId={selected?.id} />}
            {activeView==="search" && <SearchView items={items} allItems={items} onSelectItem={handleSelectItem} />}
            {activeView==="graph" && <GraphView items={items} onSelectItem={handleSelectItem} />}
            {activeView==="projects" && <ProjectsView items={items} allItems={items} onSelectItem={handleSelectItem} onUpdate={handleUpdate} />}
          </div>

          {/* Detail panel */}
          {currentSelected && (
            <div className="slideRight" style={{width:390,flexShrink:0,height:"100%",borderLeft:`1px solid ${T.border}`,background:T.surface,overflow:"hidden"}}>
              <DetailPanel
                item={currentSelected}
                allItems={items}
                onUpdate={handleUpdate}
                onDelete={handleDelete}
                onClose={()=>setSelected(null)}
                onSelectItem={handleSelectItem}
                addToast={addToast}
              />
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showCreate && (
        <Modal title={createInitial?.title?"✎ Modifier":"+ Nouvel Item"} onClose={()=>setShowCreate(false)}>
          <ItemForm initial={createInitial} allItems={items} onSave={handleCreate} onCancel={()=>setShowCreate(false)} />
        </Modal>
      )}

      {showTemplates && (
        <TemplatesModal onSelect={openTemplate} onClose={()=>setShowTemplates(false)} />
      )}

      {showPalette && (
        <CommandPalette
          items={items}
          onClose={()=>setShowPalette(false)}
          onSelectItem={i=>{setSelected(i);setShowPalette(false);}}
          onNewItem={()=>{ setCreateInitial(EMPTY_FORM); setShowCreate(true); }}
          onView={setActiveView}
        />
      )}

      {/* Keyboard hints */}
      <div style={{position:"fixed",bottom:12,left:220+12,fontSize:10,color:T.textDim,display:"flex",gap:10,zIndex:10,pointerEvents:"none"}}>
        {[["⌘K","Palette"],["N","Nouveau"],["G","Graphe"],["S","Recherche"],["1-4","Vues"]].map(([k,l])=>(
          <span key={k}><span style={{background:T.card,border:`1px solid ${T.border}`,borderRadius:4,padding:"1px 5px",fontFamily:"'JetBrains Mono',monospace"}}>{k}</span> {l}</span>
        ))}
      </div>

      <Toasts toasts={toasts} />
    </>
  );
}
