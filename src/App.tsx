import { useState, useEffect, useMemo } from "react";
import { GraduationCap, LogOut, ChevronRight, ArrowLeft, Check, Download, Shield, CreditCard, Search, Users, Wallet, FileText, RefreshCw, Dices, Briefcase, X, TrendingUp } from "lucide-react";

declare global {
  interface Window {
    storage?: {
      get: (key: string) => Promise<{ value?: string } | undefined>;
      set: (key: string, value: string) => Promise<void>;
      delete: (key: string) => Promise<void>;
    };
  }
}

// ---- Brand colors (DIT logo) ----
const BRAND = {
  dark: "#0d3b3e",
  darker: "#082a2c",
  teal: "#12565a",
  accent: "#1fb6a6",
  node1: "#2ec4b6",
  node2: "#3a86ff",
  node3: "#ff9f1c",
  node4: "#e84393",
  light: "#f4f8f8",
};

const INSCRIPTION = 300000;

const FILIERES = [
  { id: "m1ia", label: "Master 1 IA", code: "IA", annual: 2000000, monthly: 170000 },
  { id: "m2ia", label: "Master 2 IA", code: "IA", annual: 2000000, monthly: 170000 },
  { id: "m1fd", label: "Master 1 FD", code: "FD", annual: 1650000, monthly: 135000 },
  { id: "m2fd", label: "Master 2 FD", code: "FD", annual: 1650000, monthly: 135000 },
  { id: "lbd", label: "Licence Big Data", code: "BD", annual: 1000000, monthly: 70000 },
  { id: "lia", label: "Licence IA", code: "LI", annual: 1300000, monthly: 100000 },
];
const FIL = (id) => FILIERES.find((f) => f.id === id);

// ---- Moyens de paiement ----
const METHODS = {
  orange: { label: "Orange Money", short: "OM", color: "#ff7900", cat: "mobile" },
  wave: { label: "Wave", short: "Wave", color: "#1dc4ff", cat: "mobile" },
  paypal: { label: "PayPal", short: "PayPal", color: "#003087", cat: "paypal" },
  mastercard: { label: "Mastercard", short: "MC", color: "#EB001B", cat: "card" },
  visa: { label: "Visa", short: "Visa", color: "#1a1f71", cat: "card" },
};
const methodLabel = (m) => METHODS[m]?.label || m;
const methodShort = (m) => METHODS[m]?.short || m;
const methodColor = (m) => METHODS[m]?.color || BRAND.dark;
const methodCategory = (m) => METHODS[m]?.cat || "mobile";

// ---- Comptes gestionnaires (démo) ----
const MANAGERS = [
  { id: "GEST-001", pwd: "DIT@2026", name: "Abdou Khadre Ndiaye", role: "Gestionnaire de comptes" },
  { id: "SCOL-001", pwd: "SCOL@2026", name: "Sokhna Fall", role: "Cheffe du service Scolarité" },
];

// Academic year 2025-2026 : inscription (14 Oct 25) + 10 échéances (10 Nov 25 -> 10 Aug 26)
const SCHEDULE = [
  { label: "Frais d'inscription", due: new Date(2025, 9, 14), insc: true },
  ...Array.from({ length: 10 }, (_, k) => ({
    label: `Échéance n°${k + 1}`,
    due: new Date(2025, 10 + k, 10),
    insc: false,
  })),
];

const MA = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmt = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n));
const dshort = (d) => `${d.getDate()} ${MA[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
const strip = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const ddiff = (a, b) => Math.round((strip(a).getTime() - strip(b).getTime()) / 864e5);

// ---------------- STUDENT DATABASE (380, deterministic) ----------------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PRENOMS_H = ["Mamadou","Ousmane","Ibrahima","Abdoulaye","Moussa","Cheikh","Modou","Serigne","Pape","Alioune","Babacar","Souleymane","Assane","Omar","Idrissa","Malick","Amadou","Demba","Boubacar","Thierno","Lamine","Samba","Gora","Mor","Daouda","Elhadji","Ismaïla","Youssou","Seydou","Moustapha"];
const PRENOMS_F = ["Fatou","Aminata","Awa","Khady","Mariama","Ndeye","Astou","Bineta","Coumba","Dieynaba","Aissatou","Rokhaya","Sokhna","Adja","Yacine","Maimouna","Ramatoulaye","Seynabou","Fatoumata","Oumou","Kiné","Salimata","Nafissatou","Anta","Penda","Marième","Soda","Ndella","Mame Diarra","Bousso"];
const NOMS = ["Diop","Ndiaye","Fall","Diallo","Sow","Ba","Faye","Sarr","Gueye","Sy","Cissé","Diouf","Mbaye","Niang","Kane","Thiam","Seck","Camara","Sène","Diagne","Wade","Mbodj","Lo","Samb","Dieng","Ndoye","Beye","Diaw","Touré","Badji","Mané","Sané","Gomis","Diedhiou","Bodian","Sagna"];

// Distribution: Masters <= 30 per class, total 380
const DIST: [string, number][] = [["m1ia", 30], ["m2ia", 28], ["m1fd", 30], ["m2fd", 27], ["lbd", 135], ["lia", 130]];

function genStudents() {
  const rng = mulberry32(31337);
  const used = new Set();
  const usedMatricules = new Set();
  const out = [];
  let seq = 1;
  const today0 = strip(new Date());
  for (const [fid, count] of DIST) {
    const f = FIL(fid);
    for (let j = 0; j < count; j++) {
      const gender = rng() < 0.53 ? "Homme" : "Femme";
      const pool = gender === "Homme" ? PRENOMS_H : PRENOMS_F;
      let first, last, name, t = 0;
      do {
        first = pool[(rng() * pool.length) | 0];
        last = NOMS[(rng() * NOMS.length) | 0];
        name = `${first} ${last}`;
        t++;
      } while (used.has(name) && t < 12);
      used.add(name);
      // NE = identifiant établissement, 25 = année de début de formation, reste = aléatoire
      let matricule;
      do {
        matricule = `NE25${String((rng() * 1e5) | 0).padStart(5, "0")}`;
      } while (usedMatricules.has(matricule));
      usedMatricules.add(matricule);
      const pin = String((rng() * 1e6) | 0).padStart(6, "0");
      const r = rng();
      const paid = r < 0.05 ? 11 : r < 0.15 ? 10 : r < 0.45 ? 9 : r < 0.7 ? 8 : r < 0.83 ? 7 : r < 0.91 ? 6 : r < 0.96 ? 5 : r < 0.99 ? 4 : 3;
      const pays = [];
      for (let i = 0; i < paid; i++) {
        let off = Math.round(rng() * 45) - 25;
        if (rng() < 0.07) off += 32;
        let pd = new Date(SCHEDULE[i].due.getTime() + off * 864e5);
        if (pd > today0) pd = new Date(today0.getTime() - ((rng() * 4) | 0) * 864e5);
        pays.push({
          date: pd,
          method: rng() < 0.5 ? "orange" : "wave",
          ref: `DIT-${String(seq).padStart(4, "0")}-${i}${String(1000 + ((rng() * 9000) | 0))}`,
        });
      }
      out.push({ matricule, pin, name, first, last, gender, fid, invoiceNo: `${f.code}${String(1200 + seq).padStart(6, "0")}`, pays });
      seq++;
    }
  }
  return out;
}
const STUDENTS = genStudents();

// Paiements (historique généré + versements libres saisis en direct) répartis dans l'ordre
// sur les échéances : un versement peut solder une échéance, la compléter partiellement,
// ou déborder en avance sur les échéances suivantes.
function computeItems(st, overlay) {
  const f = FIL(st.fid);
  const historyEvents = st.pays.map((p, i) => ({
    date: p.date,
    method: p.method,
    ref: p.ref,
    amount: SCHEDULE[i].insc ? INSCRIPTION : f.monthly,
  }));
  const liveEvents = (overlay[st.matricule] || []).map((e) => ({
    date: new Date(e.date),
    method: e.method,
    ref: e.ref,
    amount: e.amount,
  }));
  const events = [...historyEvents, ...liveEvents];
  const today0 = strip(new Date());

  let ei = 0;
  let evLeft = events.length ? events[0].amount : 0;

  return SCHEDULE.map((s, i) => {
    const amount = s.insc ? INSCRIPTION : f.monthly;
    let need = amount;
    let allocated = 0;
    let pay = null;
    while (need > 0 && ei < events.length) {
      const take = Math.min(need, evLeft);
      if (take > 0) {
        allocated += take;
        need -= take;
        evLeft -= take;
        pay = events[ei];
      }
      if (evLeft <= 0) {
        ei++;
        evLeft = ei < events.length ? events[ei].amount : 0;
      } else {
        break;
      }
    }
    const remaining = amount - allocated;
    const paid = remaining <= 0;
    const partial = allocated > 0 && !paid;
    const etat = paid ? "OK" : partial ? "PARTIEL" : "NON PAYE";
    const r = ddiff(s.due, today0);
    const late = !paid && r < 0;
    let delai;
    if (paid) {
      const d = ddiff(s.due, pay.date);
      delai = d >= 0 ? (d === 0 ? "Retard de 0j" : `Avance de ${d}j`) : `Retard de ${-d}j`;
    } else {
      delai = r >= 0 ? `Reste ${r}j` : `Retard de ${-r}j`;
    }
    return { ...s, i, amount, allocated, remaining, paid, partial, pay, etat, late, delai };
  });
}

function summary(st, overlay) {
  const f = FIL(st.fid);
  const items = computeItems(st, overlay);
  const paidAmt = items.reduce((sum, it) => sum + it.allocated, 0);
  const n = items.filter((it) => it.paid).length;
  const next = items.find((it) => !it.paid) || null;
  const lateDays = next && next.late ? Math.max(0, -ddiff(next.due, strip(new Date()))) : 0;
  return { n, paidAmt, rest: f.annual - paidAmt, f, next, late: lateDays > 0, lateDays, done: n >= 11 };
}

// ---------------- UI HELPERS ----------------
function NeuralMotif({ className = "" }) {
  return (
    <svg viewBox="0 0 120 40" className={className} fill="none">
      <line x1="8" y1="20" x2="40" y2="8" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
      <line x1="8" y1="20" x2="40" y2="32" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
      <line x1="40" y1="8" x2="78" y2="20" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
      <line x1="40" y1="32" x2="78" y2="20" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
      <line x1="78" y1="20" x2="112" y2="12" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
      <circle cx="8" cy="20" r="5" fill={BRAND.node1} />
      <circle cx="40" cy="8" r="5" fill={BRAND.node2} />
      <circle cx="40" cy="32" r="5" fill={BRAND.node3} />
      <circle cx="78" cy="20" r="5" fill={BRAND.node4} />
      <circle cx="112" cy="12" r="5" fill={BRAND.node1} />
    </svg>
  );
}

function Logo({ small = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex items-center justify-center rounded-xl font-black tracking-tight text-white overflow-hidden"
        style={{ background: BRAND.dark, width: small ? 44 : 60, height: small ? 44 : 60, fontSize: small ? 18 : 24 }}>
        DIT
      </div>
      <div className="leading-tight">
        <div className="font-extrabold tracking-tight" style={{ color: BRAND.dark, fontSize: small ? 13 : 16 }}>
          DAKAR INSTITUTE<br />OF TECHNOLOGY
        </div>
        <div style={{ color: BRAND.accent, fontSize: small ? 9 : 11, fontStyle: "italic", fontWeight: 600 }}>
          L'école de l'Intelligence Artificielle
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block mb-4">
      <span className="block text-sm font-semibold mb-1.5" style={{ color: BRAND.teal }}>{label}</span>
      {children}
    </label>
  );
}
function Row({ label, value, mono = false }) {
  return (
    <div className="flex items-center justify-between py-1.5 gap-3">
      <span className="text-sm text-gray-500 shrink-0">{label}</span>
      <span className={"text-sm font-semibold text-right " + (mono ? "font-mono" : "")} style={{ color: BRAND.dark }}>{value}</span>
    </div>
  );
}

// ---------------- APP ----------------
export default function App() {
  const [role, setRole] = useState(null); // null | "student" | "manager"
  const [step, setStep] = useState("login"); // login | dashboard | gateway | processing | receipt | admin
  const [me, setMe] = useState(null);
  const [manager, setManager] = useState(null);
  const [overlay, setOverlay] = useState({});
  const [txn, setTxn] = useState(null);
  const [method, setMethod] = useState("");

  // load persisted live payments
  useEffect(() => {
    (async () => {
      try {
        if (window.storage?.get) {
          const r = await window.storage.get("dit-pay-overlay");
          if (r?.value) setOverlay(JSON.parse(r.value));
        }
      } catch (e) { /* no saved data yet */ }
    })();
  }, []);

  const persist = async (o) => {
    try { if (window.storage?.set) await window.storage.set("dit-pay-overlay", JSON.stringify(o)); } catch (e) {}
  };

  const items = useMemo(() => (me ? computeItems(me, overlay) : []), [me, overlay]);
  const nextItem = items.find((it) => !it.paid);
  const sm = me ? summary(me, overlay) : null;

  const confirmPayment = (amount) => {
    setStep("processing");
    setTimeout(() => {
      const ref = "DIT-" + Date.now().toString(36).toUpperCase() + "-" + Math.floor(Math.random() * 900 + 100);
      const t = { ref, date: new Date(), item: nextItem, amount, method, student: me };
      const entry = { date: t.date.toISOString(), method, ref, amount };
      const next = { ...overlay, [me.matricule]: [...(overlay[me.matricule] || []), entry] };
      setOverlay(next);
      persist(next);
      setTxn(t);
      setStep("receipt");
    }, 2400);
  };

  const logout = () => { setMe(null); setManager(null); setRole(null); setTxn(null); setMethod(""); setStep("login"); };

  return (
    <div className="min-h-screen w-full" style={{ background: `linear-gradient(160deg, ${BRAND.light} 0%, #e8f1f0 100%)` }}>
      <header className="w-full bg-white shadow-sm border-b" style={{ borderColor: "#e2ecec" }}>
        <div className="max-w-5xl mx-auto px-5 py-3 flex items-center justify-between">
          <Logo small />
          <div className="flex items-center gap-2">
            {role === "student" && me && (
              <span className="hidden sm:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: "#eefaf8", color: BRAND.teal }}>
                <GraduationCap size={13} /> {me.matricule}
              </span>
            )}
            {role === "manager" && manager && (
              <span className="hidden sm:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full" style={{ background: "#fff4e6", color: "#b06a00" }}>
                <Briefcase size={13} /> {manager.name} · {manager.role}
              </span>
            )}
            {role && (
              <button onClick={logout} className="flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-lg transition hover:bg-gray-100" style={{ color: BRAND.teal }}>
                <LogOut size={16} /> Déconnexion
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-8">
        {step === "login" && (
          <Login
            onStudent={(s) => { setRole("student"); setMe(s); setStep("dashboard"); }}
            onManager={(m) => { setRole("manager"); setManager(m); setStep("admin"); }}
          />
        )}
        {role === "student" && step === "dashboard" && me && (
          <Dashboard me={me} items={items} sm={sm} nextItem={nextItem}
            onPay={() => { setMethod(""); setStep("gateway"); }}
            onDownload={() => openEcheancier(me, items, null)} />
        )}
        {role === "student" && step === "gateway" && me && nextItem && (
          <Gateway me={me} item={nextItem} sm={sm} method={method} setMethod={setMethod}
            confirm={confirmPayment} back={() => setStep("dashboard")} />
        )}
        {role === "student" && step === "processing" && <Processing method={method} />}
        {role === "student" && step === "receipt" && txn && (
          <Receipt txn={txn} sm={sm} onPDF={() => openEcheancier(me, items, txn)} onBack={() => setStep("dashboard")} />
        )}
        {role === "manager" && step === "admin" && manager && (
          <Admin manager={manager} overlay={overlay}
            onReset={async () => { setOverlay({}); try { if (window.storage?.delete) await window.storage.delete("dit-pay-overlay"); } catch (e) {} }} />
        )}
      </main>

      <footer className="text-center py-6 text-xs" style={{ color: BRAND.teal }}>
        © {new Date().getFullYear()} Dakar Institute of Technology — Service de Scolarité · Paiement sécurisé
      </footer>
    </div>
  );
}

// ---------------- LOGIN (2 profils) ----------------
function Login({ onStudent, onManager }) {
  const [tab, setTab] = useState("student");
  // student
  const [matricule, setMatricule] = useState("");
  const [pin, setPin] = useState("");
  // manager
  const [mid, setMid] = useState("");
  const [mpwd, setMpwd] = useState("");
  const [err, setErr] = useState("");

  const tryStudent = () => {
    const st = STUDENTS.find((s) => s.matricule.toLowerCase() === matricule.trim().toLowerCase());
    if (st && st.pin === pin.trim()) { setErr(""); onStudent(st); }
    else setErr("Matricule ou PIN incorrect. Vérifiez vos identifiants.");
  };

  const tryManager = () => {
    const m = MANAGERS.find((x) => x.id.toLowerCase() === mid.trim().toLowerCase() && x.pwd === mpwd);
    if (m) { setErr(""); onManager(m); }
    else setErr("Identifiant ou mot de passe gestionnaire incorrect.");
  };

  const demoFill = () => {
    const s = STUDENTS[(Math.random() * STUDENTS.length) | 0];
    setMatricule(s.matricule); setPin(s.pin); setErr("");
  };

  const switchTab = (t) => { setTab(t); setErr(""); };

  return (
    <div className="max-w-md mx-auto mt-4">
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="p-7 text-center relative" style={{ background: BRAND.dark }}>
          <NeuralMotif className="absolute top-3 right-3 w-20 opacity-90" />
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3" style={{ background: "rgba(255,255,255,0.12)" }}>
            {tab === "student" ? <GraduationCap size={28} color="white" /> : <Briefcase size={28} color="white" />}
          </div>
          <h1 className="text-white text-xl font-bold">{tab === "student" ? "Espace Étudiant" : "Espace Gestionnaire"}</h1>
          <p className="text-white/70 text-sm mt-1">
            {tab === "student" ? "Portail de paiement des frais d'écolage" : "Suivi financier & situation des écolages"}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex border-b" style={{ borderColor: "#e2ecec" }}>
          <button onClick={() => switchTab("student")}
            className="flex-1 py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition"
            style={tab === "student" ? { color: BRAND.dark, borderBottom: `3px solid ${BRAND.accent}`, background: "#f9fdfc" } : { color: "#9bb3b1" }}>
            <GraduationCap size={16} /> Étudiant
          </button>
          <button onClick={() => switchTab("manager")}
            className="flex-1 py-3.5 text-sm font-bold flex items-center justify-center gap-2 transition"
            style={tab === "manager" ? { color: BRAND.dark, borderBottom: `3px solid ${BRAND.node3}`, background: "#fffdf9" } : { color: "#9bb3b1" }}>
            <Briefcase size={16} /> Gestionnaire
          </button>
        </div>

        <div className="p-7 space-y-4">
          {tab === "student" ? (
            <>
              <Field label="Matricule étudiant">
                <input value={matricule} onChange={(e) => setMatricule(e.target.value)}
                  placeholder="Ex : NE2509432"
                  className="w-full px-4 py-3 rounded-xl border outline-none transition focus:border-teal-500 font-mono"
                  style={{ borderColor: "#d6e3e3" }} />
              </Field>
              <Field label="Code PIN (6 chiffres)">
                <input type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  onKeyDown={(e) => e.key === "Enter" && tryStudent()}
                  placeholder="••••••" className="w-full px-4 py-3 rounded-xl border outline-none transition focus:border-teal-500 font-mono tracking-widest"
                  style={{ borderColor: "#d6e3e3" }} />
              </Field>
              {err && <div className="text-sm font-semibold px-4 py-3 rounded-xl" style={{ background: "#fdeeee", color: "#c0392b" }}>{err}</div>}
              <button onClick={tryStudent} disabled={!matricule.trim() || pin.length < 6}
                className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition disabled:opacity-40"
                style={{ background: BRAND.dark }}>
                Se connecter <ChevronRight size={18} />
              </button>
              <button onClick={demoFill}
                className="w-full py-3 rounded-xl font-semibold flex items-center justify-center gap-2 border-2 text-sm"
                style={{ color: BRAND.teal, borderColor: "#d6e3e3" }}>
                <Dices size={16} /> Remplir avec un étudiant de démo
              </button>
            </>
          ) : (
            <>
              <Field label="Identifiant gestionnaire">
                <input value={mid} onChange={(e) => setMid(e.target.value)}
                  placeholder="Ex : GEST-001"
                  className="w-full px-4 py-3 rounded-xl border outline-none transition focus:border-teal-500 font-mono"
                  style={{ borderColor: "#d6e3e3" }} />
              </Field>
              <Field label="Mot de passe">
                <input type="password" value={mpwd} onChange={(e) => setMpwd(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && tryManager()}
                  placeholder="••••••••" className="w-full px-4 py-3 rounded-xl border outline-none transition focus:border-teal-500"
                  style={{ borderColor: "#d6e3e3" }} />
              </Field>
              {err && <div className="text-sm font-semibold px-4 py-3 rounded-xl" style={{ background: "#fdeeee", color: "#c0392b" }}>{err}</div>}
              <button onClick={tryManager} disabled={!mid.trim() || !mpwd}
                className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition disabled:opacity-40"
                style={{ background: "#b06a00" }}>
                Accéder à l'espace gestionnaire <ChevronRight size={18} />
              </button>
              <div className="rounded-xl p-3 text-xs" style={{ background: "#fffaf0", border: "1px solid #f2e2c4", color: "#8a6d3b" }}>
                <b>Identifiants de démonstration :</b><br />
                GEST-001 · DIT@2026 (Gestionnaire de comptes)<br />
                SCOL-001 · SCOL@2026 (Cheffe service Scolarité)
              </div>
            </>
          )}
          <p className="text-xs text-gray-400 flex items-center justify-center gap-1.5 pt-1">
            <Shield size={13} /> Connexion sécurisée — chaque profil accède uniquement à son espace
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------------- DASHBOARD ÉTUDIANT ----------------
function Dashboard({ me, items, sm, nextItem, onPay, onDownload }) {
  const pct = Math.min(100, Math.round((sm.paidAmt / sm.f.annual) * 100));
  const initials = (me.first[0] + (me.last[0] || "")).toUpperCase();
  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl shadow-lg p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-black" style={{ background: BRAND.teal }}>{initials}</div>
            <div>
              <div className="font-bold" style={{ color: BRAND.dark }}>{me.name}</div>
              <div className="text-xs text-gray-500">{me.gender}</div>
            </div>
          </div>
          <Row label="Matricule" value={me.matricule} mono />
          <Row label="Filière" value={sm.f.label} />
          <Row label="N° de facture" value={me.invoiceNo} mono />
          <Row label="Frais annuels" value={`${fmt(sm.f.annual)} FCFA`} />
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6">
          <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: BRAND.dark }}><Wallet size={18} color={BRAND.accent} /> Situation financière</h3>
          <div className="flex justify-between text-sm py-1"><span className="text-gray-500">Déjà payé</span><span className="font-bold" style={{ color: BRAND.accent }}>{fmt(sm.paidAmt)} FCFA</span></div>
          <div className="flex justify-between text-sm py-1"><span className="text-gray-500">Reste à payer</span><span className="font-bold" style={{ color: BRAND.node3 }}>{fmt(sm.rest)} FCFA</span></div>
          <div className="mt-3 h-3 rounded-full overflow-hidden" style={{ background: "#e4eeed" }}>
            <div className="h-full rounded-full transition-all" style={{ width: pct + "%", background: `linear-gradient(90deg, ${BRAND.accent}, ${BRAND.node2})` }} />
          </div>
          <div className="text-right text-xs font-bold mt-1" style={{ color: BRAND.teal }}>{pct}% · {sm.n}/11 échéances</div>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6 flex flex-col">
          <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: BRAND.dark }}><CreditCard size={18} color={BRAND.node3} /> Prochaine échéance</h3>
          {nextItem ? (
            <>
              <div className="rounded-xl p-3 mb-3" style={{ background: "#fff7ec", border: `1px solid ${BRAND.node3}33` }}>
                <div className="font-bold" style={{ color: BRAND.dark }}>{nextItem.label}</div>
                <div className="text-xs text-gray-500">Date limite : {dshort(nextItem.due)} · <span className={nextItem.late ? "text-red-500 font-bold" : ""}>{nextItem.delai}</span></div>
                <div className="text-xl font-black mt-1" style={{ color: BRAND.dark }}>{fmt(nextItem.amount)} <span className="text-sm">FCFA</span></div>
                {nextItem.partial && (
                  <div className="text-xs mt-1" style={{ color: BRAND.teal }}>
                    Déjà versé : <b>{fmt(nextItem.allocated)} FCFA</b> · Reste : <b>{fmt(nextItem.remaining)} FCFA</b>
                  </div>
                )}
              </div>
              <button onClick={onPay} className="w-full py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 mt-auto" style={{ background: BRAND.accent }}>
                {nextItem.partial ? "Compléter le paiement" : "Payer maintenant"} <ChevronRight size={18} />
              </button>
            </>
          ) : (
            <div className="rounded-xl p-4 text-center font-bold" style={{ background: "#eefaf8", color: BRAND.accent }}>
              ✅ Année entièrement soldée !
            </div>
          )}
          <button onClick={onDownload} className="w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 border-2 mt-3 text-sm" style={{ color: BRAND.teal, borderColor: BRAND.teal }}>
            <Download size={16} /> Télécharger l'échéancier (PDF)
          </button>
        </div>
      </div>

      <EcheancierTable items={items} />
    </div>
  );
}

function EcheancierTable({ items }) {
  return (
    <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
      <div className="px-6 py-4 flex items-center justify-between" style={{ background: BRAND.dark }}>
        <h3 className="text-white font-bold flex items-center gap-2"><FileText size={18} /> État des échéances</h3>
        <span className="text-white/70 text-xs">au {new Date().toLocaleDateString("fr-FR")}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr style={{ background: "#f0f7f6", color: BRAND.teal }}>
              {["ÉCHÉANCE", "DATE LIMITE", "DATE PAIEMENT", "MODE", "DÉJÀ PAYÉ", "RESTE À PAYER", "ÉTAT", "DÉLAI"].map((h) => (
                <th key={h} className="px-3 py-2.5 font-bold text-left whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.i} className="border-t" style={{ borderColor: "#eef4f3", background: it.paid ? "white" : "#fbfdfd" }}>
                <td className="px-3 py-2.5 font-semibold whitespace-nowrap" style={{ color: BRAND.dark }}>{it.label}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{dshort(it.due)}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{it.pay ? dshort(strip(it.pay.date)) : ""}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{it.pay ? methodShort(it.pay.method) : ""}</td>
                <td className="px-3 py-2.5 font-semibold whitespace-nowrap">{fmt(it.allocated)}</td>
                <td className="px-3 py-2.5 whitespace-nowrap">{fmt(it.remaining)}</td>
                <td className="px-3 py-2.5">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap"
                    style={it.paid ? { background: "#e3f8f4", color: "#0e8f7e" } : it.partial ? { background: "#fff4e0", color: "#b06a00" } : { background: "#f0f0f0", color: "#8a8a8a" }}>
                    {it.etat === "OK" ? "OK" : it.etat === "PARTIEL" ? "PARTIEL" : "NON PAYÉ"}
                  </span>
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap font-medium" style={{ color: !it.paid && it.late ? "#c0392b" : it.paid && it.delai.startsWith("Avance") ? "#0e8f7e" : "#5a7a78" }}>
                  {it.delai}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- GATEWAY ----------------
function VisaBadge() {
  return (
    <svg viewBox="0 0 48 48" className="w-12 h-12 rounded-xl" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="48" rx="9" fill="#142788" />
      <text x="24" y="30" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontStyle="italic" fontWeight="900" fontSize="16" fill="#ffffff" letterSpacing="-0.5">VISA</text>
    </svg>
  );
}

function MastercardBadge() {
  return (
    <svg viewBox="0 0 48 48" className="w-12 h-12 rounded-xl" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="48" rx="9" fill="#ffffff" />
      <circle cx="19" cy="24" r="12" fill="#EB001B" />
      <circle cx="29" cy="24" r="12" fill="#F79E1B" />
      <path d="M24 14.8a12 12 0 0 1 0 18.4 12 12 0 0 1 0-18.4z" fill="#FF5F00" />
    </svg>
  );
}

function MethodButton({ id, sub, active, onClick }) {
  const m = METHODS[id];
  return (
    <button onClick={onClick} type="button"
      className="rounded-2xl border-2 p-3 flex flex-col items-center gap-2 transition"
      style={active ? { borderColor: m.color, background: m.color + "14" } : { borderColor: "#e4eeed" }}>
      {id === "visa" ? (
        <VisaBadge />
      ) : id === "mastercard" ? (
        <MastercardBadge />
      ) : (
        <div className="w-12 h-12 rounded-xl flex items-center justify-center font-black text-white text-[11px] text-center leading-tight px-1" style={{ background: m.color }}>
          {sub}
        </div>
      )}
      <span className="text-xs font-bold text-center" style={{ color: BRAND.dark }}>{m.label}</span>
    </button>
  );
}

function formatCardNumber(v) {
  return v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
}
function formatExpiry(v) {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

function Gateway({ me, item, sm, method, setMethod, confirm, back }) {
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [amount, setAmount] = useState(item.remaining);
  const [amountErr, setAmountErr] = useState("");

  const cat = methodCategory(method);
  const inputValid =
    cat === "mobile" ? phone.length >= 9 :
    cat === "paypal" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) :
    cat === "card" ? cardNumber.replace(/\s/g, "").length === 16 && /^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry) && cardCvv.length === 3 && cardName.trim().length > 1 :
    false;

  const setAmountSafe = (v) => {
    const n = Math.max(0, Math.round(Number(v) || 0));
    setAmount(n);
    setAmountErr("");
  };

  const handleConfirm = () => {
    if (!amount || amount <= 0) { setAmountErr("Le montant doit être supérieur à 0."); return; }
    if (amount > sm.rest) { setAmountErr(`Le montant ne peut pas dépasser le solde restant (${fmt(sm.rest)} FCFA).`); return; }
    confirm(amount);
  };

  return (
    <div className="max-w-lg mx-auto">
      <button onClick={back} className="flex items-center gap-1.5 text-sm font-semibold mb-4" style={{ color: BRAND.teal }}>
        <ArrowLeft size={16} /> Retour à mon espace
      </button>
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="px-7 py-5" style={{ background: BRAND.dark }}>
          <h2 className="text-white text-lg font-bold flex items-center gap-2"><CreditCard size={20} /> Mode de paiement</h2>
          <p className="text-white/70 text-sm mt-1">{me.name} · {FIL(me.fid).label} · {item.label}</p>
        </div>
        <div className="p-7">
          <div className="text-center mb-5">
            <div className="text-sm text-gray-500">{item.label} — échéance du {dshort(item.due)}</div>
            {item.partial && (
              <div className="text-xs mt-1" style={{ color: BRAND.teal }}>
                Déjà versé sur cette échéance : <b>{fmt(item.allocated)} FCFA</b> · Reste : <b>{fmt(item.remaining)} FCFA</b>
              </div>
            )}
          </div>

          <Field label="Montant à payer (FCFA)">
            <input type="number" min={1} max={sm.rest} value={amount || ""}
              onChange={(e) => setAmountSafe(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border outline-none font-mono text-lg font-bold"
              style={{ borderColor: "#d6e3e3", color: BRAND.dark }} />
          </Field>
          <div className="flex gap-2 mb-2">
            <button onClick={() => setAmountSafe(item.remaining)}
              className="flex-1 py-2 rounded-lg text-xs font-bold border-2 transition"
              style={{ color: BRAND.teal, borderColor: "#d6e3e3" }}>
              Échéance en cours ({fmt(item.remaining)} F)
            </button>
            <button onClick={() => setAmountSafe(sm.rest)}
              className="flex-1 py-2 rounded-lg text-xs font-bold border-2 transition"
              style={{ color: BRAND.teal, borderColor: "#d6e3e3" }}>
              Solde total ({fmt(sm.rest)} F)
            </button>
          </div>
          <p className="text-xs text-gray-400 mb-5">
            Vous pouvez aussi saisir librement un autre montant : une partie de la mensualité, ou une avance couvrant plusieurs échéances.
          </p>
          {amountErr && (
            <div className="text-sm font-semibold px-4 py-3 rounded-xl mb-5" style={{ background: "#fdeeee", color: "#c0392b" }}>{amountErr}</div>
          )}

          <div className="grid grid-cols-3 gap-2.5 mb-5">
            <MethodButton id="orange" sub={<>Orange<br />Money</>} active={method === "orange"} onClick={() => setMethod("orange")} />
            <MethodButton id="wave" sub="Wave" active={method === "wave"} onClick={() => setMethod("wave")} />
            <MethodButton id="paypal" sub="PayPal" active={method === "paypal"} onClick={() => setMethod("paypal")} />
            <MethodButton id="mastercard" sub="MC" active={method === "mastercard"} onClick={() => setMethod("mastercard")} />
            <MethodButton id="visa" sub="VISA" active={method === "visa"} onClick={() => setMethod("visa")} />
          </div>

          {method && (
            <div className="space-y-4">
              {cat === "mobile" && (
                <Field label={`Numéro ${methodLabel(method)}`}>
                  <div className="flex items-center rounded-xl border overflow-hidden" style={{ borderColor: "#d6e3e3" }}>
                    <span className="px-3 py-3 text-sm font-semibold bg-gray-50" style={{ color: BRAND.teal }}>+221</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
                      placeholder="77 123 45 67" className="flex-1 px-3 py-3 outline-none" />
                  </div>
                </Field>
              )}

              {cat === "paypal" && (
                <Field label="Adresse e-mail PayPal">
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@exemple.com"
                    className="w-full px-4 py-3 rounded-xl border outline-none focus:border-teal-500"
                    style={{ borderColor: "#d6e3e3" }} />
                </Field>
              )}

              {cat === "card" && (
                <>
                  <Field label="Nom sur la carte">
                    <input value={cardName} onChange={(e) => setCardName(e.target.value)}
                      placeholder="Ex : Fatou Diop"
                      className="w-full px-4 py-3 rounded-xl border outline-none focus:border-teal-500"
                      style={{ borderColor: "#d6e3e3" }} />
                  </Field>
                  <Field label="Numéro de carte">
                    <input value={cardNumber} onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                      placeholder="1234 5678 9012 3456" inputMode="numeric"
                      className="w-full px-4 py-3 rounded-xl border outline-none font-mono focus:border-teal-500"
                      style={{ borderColor: "#d6e3e3" }} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Expiration (MM/AA)">
                      <input value={cardExpiry} onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                        placeholder="12/28" inputMode="numeric"
                        className="w-full px-4 py-3 rounded-xl border outline-none font-mono focus:border-teal-500"
                        style={{ borderColor: "#d6e3e3" }} />
                    </Field>
                    <Field label="CVV">
                      <input value={cardCvv} onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 3))}
                        placeholder="123" inputMode="numeric" type="password"
                        className="w-full px-4 py-3 rounded-xl border outline-none font-mono focus:border-teal-500"
                        style={{ borderColor: "#d6e3e3" }} />
                    </Field>
                  </div>
                </>
              )}

              <div className="rounded-xl p-3 text-xs text-gray-500 flex items-start gap-2" style={{ background: "#f4f8f8" }}>
                <Shield size={14} className="mt-0.5 shrink-0" style={{ color: BRAND.accent }} />
                {cat === "mobile" && `Vous recevrez une notification ${methodLabel(method)} pour valider la transaction sur votre téléphone.`}
                {cat === "paypal" && "Vous serez redirigé vers PayPal pour valider le paiement en toute sécurité."}
                {cat === "card" && "Paiement sécurisé — vos coordonnées bancaires ne sont jamais stockées."}
              </div>
              <button onClick={handleConfirm} disabled={!inputValid || !amount || amount <= 0}
                className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2 transition disabled:opacity-40"
                style={{ background: methodColor(method) }}>
                Payer {fmt(amount || 0)} FCFA <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- PROCESSING ----------------
function Processing({ method }) {
  return (
    <div className="max-w-md mx-auto mt-12 text-center">
      <div className="bg-white rounded-2xl shadow-lg p-10">
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full border-4 animate-spin" style={{ borderColor: `${BRAND.accent}33`, borderTopColor: BRAND.accent }} />
          <div className="absolute inset-0 flex items-center justify-center"><CreditCard size={28} color={BRAND.accent} /></div>
        </div>
        <h2 className="text-lg font-bold" style={{ color: BRAND.dark }}>Traitement du paiement…</h2>
        <p className="text-sm text-gray-500 mt-2">Validation en cours via {methodLabel(method)}.<br />Veuillez patienter.</p>
      </div>
    </div>
  );
}

// ---------------- RECEIPT ----------------
function Receipt({ txn, sm, onPDF, onBack }) {
  return (
    <div className="max-w-lg mx-auto">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-3" style={{ background: BRAND.accent }}>
          <Check size={32} color="white" strokeWidth={3} />
        </div>
        <h2 className="text-xl font-bold" style={{ color: BRAND.dark }}>Paiement confirmé !</h2>
        <p className="text-sm text-gray-500">Votre reçu avec l'échéancier complet est prêt.</p>
      </div>
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="px-7 py-5 flex items-center justify-between" style={{ background: BRAND.dark }}>
          <Logo small />
          <span className="text-white/80 text-xs font-semibold uppercase tracking-wide">Reçu</span>
        </div>
        <div className="p-7 space-y-1">
          <Row label="Référence" value={txn.ref} mono />
          <Row label="Date de paiement" value={txn.date.toLocaleString("fr-FR")} />
          <div className="border-t my-3" style={{ borderColor: "#eef4f3" }} />
          <Row label="Étudiant" value={txn.student.name} />
          <Row label="Matricule" value={txn.student.matricule} mono />
          <Row label="Filière" value={FIL(txn.student.fid).label} />
          <Row label="Concerne" value={`${txn.item.label} (limite : ${dshort(txn.item.due)})`} />
          <Row label="Mode de paiement" value={methodLabel(txn.method)} />
          <div className="border-t my-3" style={{ borderColor: "#eef4f3" }} />
          <div className="flex items-center justify-between py-2">
            <span className="font-semibold" style={{ color: BRAND.dark }}>Montant payé</span>
            <span className="text-xl font-black" style={{ color: BRAND.accent }}>{fmt(txn.amount)} FCFA</span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-sm text-gray-500">Solde restant après ce paiement</span>
            <span className="text-sm font-bold" style={{ color: sm.rest > 0 ? BRAND.node3 : BRAND.accent }}>
              {sm.rest > 0 ? `${fmt(sm.rest)} FCFA` : "Soldé ✅"}
            </span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 mt-5">
        <button onClick={onPDF} className="py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2" style={{ background: BRAND.dark }}>
          <Download size={18} /> Reçu + échéancier PDF
        </button>
        <button onClick={onBack} className="py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 border-2" style={{ color: BRAND.teal, borderColor: BRAND.teal }}>
          Mon espace
        </button>
      </div>
    </div>
  );
}

// ---------------- ESPACE GESTIONNAIRE ----------------
function Admin({ manager, overlay, onReset }) {
  const [q, setQ] = useState("");
  const [fil, setFil] = useState("all");
  const [stat, setStat] = useState("all");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);
  const PER = 20;

  const enriched = useMemo(() => STUDENTS.map((st) => ({ st, s: summary(st, overlay) })), [overlay]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return enriched.filter(({ st, s }) => {
      if (fil !== "all" && st.fid !== fil) return false;
      if (stat === "late" && !s.late) return false;
      if (stat === "done" && !s.done) return false;
      if (stat === "ok" && (s.late || s.done)) return false;
      if (term && !st.name.toLowerCase().includes(term) && !st.matricule.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [enriched, q, fil, stat]);

  const pages = Math.max(1, Math.ceil(list.length / PER));
  const view = list.slice(page * PER, page * PER + PER);
  useEffect(() => setPage(0), [q, fil, stat]);

  const totals = useMemo(() => {
    let collected = 0, expected = 0, late = 0;
    for (const { s } of enriched) { collected += s.paidAmt; expected += s.f.annual; if (s.late) late++; }
    return { collected, expected, late };
  }, [enriched]);

  const byFil = useMemo(() => {
    const map = {};
    for (const f of FILIERES) map[f.id] = { f, count: 0, expected: 0, collected: 0, late: 0 };
    for (const { st, s } of enriched) {
      const m = map[st.fid];
      m.count++; m.expected += s.f.annual; m.collected += s.paidAmt;
      if (s.late) m.late++;
    }
    return Object.values(map);
  }, [enriched]);

  const exportCSV = () => {
    const rows = ["Matricule;PIN;Nom;Genre;Filiere;Echeances payees;Montant paye (FCFA);Reste (FCFA);Statut"];
    for (const { st, s } of enriched) {
      const statut = s.done ? "Solde" : s.late ? `En retard (${s.lateDays}j)` : "A jour";
      rows.push(`${st.matricule};${st.pin};${st.name};${st.gender};${s.f.label};${s.n}/11;${s.paidAmt};${s.rest};${statut}`);
    }
    const url = URL.createObjectURL(new Blob(["\ufeff" + rows.join("\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "DIT_situation_financiere_2025-2026.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header manager */}
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: BRAND.dark }}>
              <Briefcase size={20} color="#b06a00" /> Espace Gestionnaire — Situation financière
            </h2>
            <p className="text-xs text-gray-500 mt-1">Connecté : <b style={{ color: BRAND.teal }}>{manager.name}</b> · {manager.role} · Année académique 2025-2026</p>
          </div>
          <div className="flex gap-2">
            <button onClick={exportCSV} className="text-xs font-bold px-3 py-2 rounded-lg border-2 flex items-center gap-1.5" style={{ color: BRAND.teal, borderColor: BRAND.teal }}>
              <Download size={14} /> Exporter CSV
            </button>
            <button onClick={onReset} className="text-xs font-bold px-3 py-2 rounded-lg border-2 flex items-center gap-1.5" style={{ color: "#c0392b", borderColor: "#e8b4b4" }}>
              <RefreshCw size={14} /> Réinitialiser démo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
          <StatBox label="Étudiants inscrits" value="380" />
          <StatBox label="Frais attendus" value={`${fmt(totals.expected)} F`} />
          <StatBox label="Déjà encaissé" value={`${fmt(totals.collected)} F`} accent />
          <StatBox label="Taux de recouvrement" value={`${Math.round((totals.collected / totals.expected) * 100)}%`} />
          <StatBox label="Étudiants en retard" value={String(totals.late)} warn />
        </div>
      </div>

      {/* Situation par filière */}
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="px-6 py-4" style={{ background: BRAND.dark }}>
          <h3 className="text-white font-bold flex items-center gap-2"><TrendingUp size={18} /> Situation financière par filière</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr style={{ background: "#f0f7f6", color: BRAND.teal }}>
                {["Filière", "Effectif", "En retard", "Attendu (FCFA)", "Encaissé (FCFA)", "Reste (FCFA)", "Taux"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-bold text-left whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {byFil.map(({ f, count, expected, collected, late }) => {
                const rate = Math.round((collected / expected) * 100);
                return (
                  <tr key={f.id} className="border-t" style={{ borderColor: "#eef4f3" }}>
                    <td className="px-4 py-2.5 font-semibold whitespace-nowrap" style={{ color: BRAND.dark }}>{f.label}</td>
                    <td className="px-4 py-2.5">{count}</td>
                    <td className="px-4 py-2.5 font-semibold" style={{ color: late > 0 ? "#c0392b" : "#0e8f7e" }}>{late}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{fmt(expected)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-semibold" style={{ color: "#0e8f7e" }}>{fmt(collected)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap" style={{ color: "#c0392b" }}>{fmt(expected - collected)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 rounded-full overflow-hidden" style={{ background: "#e4eeed" }}>
                          <div className="h-full" style={{ width: rate + "%", background: rate >= 75 ? BRAND.accent : rate >= 50 ? BRAND.node3 : "#c0392b" }} />
                        </div>
                        <span className="font-bold" style={{ color: BRAND.teal }}>{rate}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t-2 font-black" style={{ borderColor: BRAND.dark, background: "#f9fdfc", color: BRAND.dark }}>
                <td className="px-4 py-2.5">TOTAL</td>
                <td className="px-4 py-2.5">380</td>
                <td className="px-4 py-2.5" style={{ color: "#c0392b" }}>{totals.late}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">{fmt(totals.expected)}</td>
                <td className="px-4 py-2.5 whitespace-nowrap" style={{ color: "#0e8f7e" }}>{fmt(totals.collected)}</td>
                <td className="px-4 py-2.5 whitespace-nowrap" style={{ color: "#c0392b" }}>{fmt(totals.expected - totals.collected)}</td>
                <td className="px-4 py-2.5">{Math.round((totals.collected / totals.expected) * 100)}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Liste étudiants */}
      <div className="bg-white rounded-2xl shadow-lg p-6">
        <h3 className="font-bold mb-4 flex items-center gap-2" style={{ color: BRAND.dark }}>
          <Users size={18} color={BRAND.accent} /> Base étudiants — suivi individuel
          <span className="text-xs font-normal text-gray-400">(cliquez sur un étudiant pour sa fiche)</span>
        </h3>

        <div className="flex flex-wrap gap-2 mb-3">
          <button onClick={() => setFil("all")} className="px-3 py-1.5 rounded-full text-xs font-bold border"
            style={fil === "all" ? { background: BRAND.dark, color: "white", borderColor: BRAND.dark } : { color: BRAND.teal, borderColor: "#d6e3e3" }}>
            Toutes filières (380)
          </button>
          {DIST.map(([id, count]) => (
            <button key={id} onClick={() => setFil(id)} className="px-3 py-1.5 rounded-full text-xs font-bold border"
              style={fil === id ? { background: BRAND.teal, color: "white", borderColor: BRAND.teal } : { color: BRAND.teal, borderColor: "#d6e3e3" }}>
              {FIL(id).label} ({count})
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mb-4">
          {[["all", "Tous statuts"], ["late", "🔴 En retard"], ["ok", "🟢 À jour"], ["done", "✅ Soldé"]].map(([k, lbl]) => (
            <button key={k} onClick={() => setStat(k)} className="px-3 py-1.5 rounded-full text-xs font-bold border"
              style={stat === k ? { background: "#b06a00", color: "white", borderColor: "#b06a00" } : { color: "#8a6d3b", borderColor: "#e8d9be" }}>
              {lbl}
            </button>
          ))}
        </div>

        <div className="relative mb-4">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher par nom ou matricule…"
            className="w-full pl-10 pr-4 py-3 rounded-xl border outline-none focus:border-teal-500" style={{ borderColor: "#d6e3e3" }} />
        </div>

        <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "#eef4f3" }}>
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr style={{ background: "#f0f7f6", color: BRAND.teal }}>
                {["Matricule", "PIN", "Nom & Prénom", "Filière", "Progression", "Payé (FCFA)", "Reste (FCFA)", "Statut"].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-bold text-left whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.map(({ st, s }) => (
                <tr key={st.matricule} onClick={() => setSelected(st)}
                  className="border-t cursor-pointer transition hover:bg-teal-50" style={{ borderColor: "#eef4f3" }}>
                  <td className="px-3 py-2.5 font-mono font-semibold whitespace-nowrap" style={{ color: BRAND.dark }}>{st.matricule}</td>
                  <td className="px-3 py-2.5 font-mono whitespace-nowrap">{st.pin}</td>
                  <td className="px-3 py-2.5 font-semibold whitespace-nowrap" style={{ color: BRAND.dark }}>{st.name} <span className="font-normal text-gray-400">({st.gender === "Homme" ? "H" : "F"})</span></td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{s.f.label}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-2 rounded-full overflow-hidden" style={{ background: "#e4eeed" }}>
                        <div className="h-full" style={{ width: `${(s.n / 11) * 100}%`, background: s.n >= 9 ? BRAND.accent : s.n >= 6 ? BRAND.node3 : "#c0392b" }} />
                      </div>
                      <span className="font-bold" style={{ color: BRAND.teal }}>{s.n}/11</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap font-semibold" style={{ color: "#0e8f7e" }}>{fmt(s.paidAmt)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap" style={{ color: s.rest > 0 ? "#c0392b" : "#0e8f7e" }}>{fmt(s.rest)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={s.done ? { background: "#e3f8f4", color: "#0e8f7e" } : s.late ? { background: "#fdeeee", color: "#c0392b" } : { background: "#eefaf8", color: BRAND.teal }}>
                      {s.done ? "SOLDÉ" : s.late ? `RETARD ${s.lateDays}j` : "À JOUR"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-gray-500">{list.length} étudiant(s) · page {page + 1}/{pages}</span>
          <div className="flex gap-2">
            <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border disabled:opacity-30" style={{ color: BRAND.teal, borderColor: "#d6e3e3" }}>← Précédent</button>
            <button disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border disabled:opacity-30" style={{ color: BRAND.teal, borderColor: "#d6e3e3" }}>Suivant →</button>
          </div>
        </div>
      </div>

      {selected && <StudentModal st={selected} overlay={overlay} onClose={() => setSelected(null)} />}
    </div>
  );
}

// ---------------- FICHE ÉTUDIANT (modal gestionnaire) ----------------
function StudentModal({ st, overlay, onClose }) {
  const items = computeItems(st, overlay);
  const s = summary(st, overlay);
  const initials = (st.first[0] + (st.last[0] || "")).toUpperCase();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(8,42,44,0.55)" }} onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="px-6 py-4 flex items-center justify-between sticky top-0" style={{ background: BRAND.dark }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-sm" style={{ background: BRAND.accent }}>{initials}</div>
            <div>
              <div className="text-white font-bold leading-tight">{st.name}</div>
              <div className="text-white/70 text-xs">{st.matricule} · {s.f.label} · {st.gender} · Facture {st.invoiceNo}</div>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10"><X size={20} color="white" /></button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <StatBox label="Déjà payé" value={`${fmt(s.paidAmt)} F`} accent />
            <StatBox label="Reste à payer" value={`${fmt(s.rest)} F`} warn={s.rest > 0} />
            <StatBox label="Progression" value={`${s.n}/11`} />
          </div>

          <div className="rounded-xl border overflow-hidden" style={{ borderColor: "#eef4f3" }}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr style={{ background: "#f0f7f6", color: BRAND.teal }}>
                    {["ÉCHÉANCE", "DATE LIMITE", "DATE PAIEMENT", "MODE", "DÉJÀ PAYÉ", "RESTE", "ÉTAT", "DÉLAI"].map((h) => (
                      <th key={h} className="px-3 py-2 font-bold text-left whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.i} className="border-t" style={{ borderColor: "#eef4f3" }}>
                      <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: BRAND.dark }}>{it.label}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{dshort(it.due)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{it.pay ? dshort(strip(it.pay.date)) : ""}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{it.pay ? methodShort(it.pay.method) : ""}</td>
                      <td className="px-3 py-2 whitespace-nowrap font-semibold">{fmt(it.allocated)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{fmt(it.remaining)}</td>
                      <td className="px-3 py-2 whitespace-nowrap font-bold" style={{ color: it.paid ? "#0e8f7e" : it.partial ? "#b06a00" : "#8a8a8a" }}>{it.etat === "OK" ? "OK" : it.etat === "PARTIEL" ? "PARTIEL" : "NON PAYÉ"}</td>
                      <td className="px-3 py-2 whitespace-nowrap" style={{ color: !it.paid && it.late ? "#c0392b" : "#5a7a78" }}>{it.delai}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => openEcheancier(st, items, null)}
              className="flex-1 py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2" style={{ background: BRAND.dark }}>
              <Download size={16} /> Échéancier PDF de l'étudiant
            </button>
            <button onClick={onClose} className="px-6 py-3 rounded-xl font-bold border-2" style={{ color: BRAND.teal, borderColor: BRAND.teal }}>
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value, accent = false, warn = false }) {
  return (
    <div className="rounded-xl p-3" style={{ background: accent ? "#eefaf8" : warn ? "#fdf3f3" : "#f4f8f8" }}>
      <div className="text-[11px] font-semibold" style={{ color: warn ? "#c0392b" : BRAND.teal }}>{label}</div>
      <div className="text-base sm:text-lg font-black" style={{ color: accent ? BRAND.accent : warn ? "#c0392b" : BRAND.dark }}>{value}</div>
    </div>
  );
}

// ---------------- PDF : ECHEANCIER (format facture officielle) ----------------
function openEcheancier(st, items, payment) {
  const f = FIL(st.fid);
  const today = new Date();
  const dateLong = today.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const dateCap = dateLong.replace(/ ([a-zû]+) /, (m, mo) => ` ${mo[0].toUpperCase()}${mo.slice(1)} `);
  const totalPaid = items.reduce((s, i) => s + i.allocated, 0);
  const rest = f.annual - totalPaid;

  const rows = items.map((it) => `
    <tr>
      <td class="lft">${it.label}</td>
      <td>${dshort(it.due)}</td>
      <td>${it.pay ? dshort(strip(it.pay.date)) : ""}</td>
      <td>${it.pay ? methodShort(it.pay.method) : ""}</td>
      <td>${fmt(it.allocated)}</td>
      <td>${fmt(it.remaining)}</td>
      <td class="${it.paid ? "" : "np"}">${it.etat === "OK" ? "OK" : it.etat === "PARTIEL" ? "PARTIEL" : "NON PAYE"}</td>
      <td>${it.delai}</td>
    </tr>`).join("");

  const payBlock = payment ? `
    <div class="paybox">
      <div class="pb-title">✓ REÇU DE PAIEMENT — ${payment.item.label}</div>
      <div class="pb-grid">
        <span>Date : <b>${payment.date.toLocaleString("fr-FR")}</b></span>
        <span>Mode : <b>${methodLabel(payment.method)}</b></span>
        <span>Référence : <b style="font-family:monospace">${payment.ref}</b></span>
        <span>Montant payé : <b>${fmt(payment.amount)} FCFA</b></span>
      </div>
    </div>` : "";

  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Échéancier ${st.invoiceNo} — ${st.name}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif}
    body{padding:32px;color:#111;font-size:12px}
    .page{max-width:720px;margin:auto}
    .top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px}
    .lwrap{width:250px}
    .lbox{background:${BRAND.dark};color:#fff;padding:12px 14px;display:flex;align-items:center;gap:10px;position:relative}
    .dit{font-size:34px;font-weight:900;letter-spacing:-1px}
    .lt{font-size:11px;font-weight:800;line-height:1.25}
    .net{position:absolute;top:8px;right:10px;width:58px}
    .banner{background:${BRAND.darker};color:${BRAND.node1};font-style:italic;font-weight:700;font-size:10px;text-align:center;padding:4px}
    .titlebox{border:2px solid #000;padding:10px 34px;font-weight:900;font-size:17px;letter-spacing:2px;margin-top:6px}
    .info{display:flex;justify-content:space-between;margin-bottom:16px}
    .addr{font-size:11px;line-height:1.6}
    .addr .n{font-weight:700}
    .meta{text-align:right;font-size:11px;line-height:1.6}
    .meta .k{font-weight:800}
    .meta .v{margin-bottom:8px}
    .student{border:1px solid #444;background:#f6faf9;padding:8px 12px;font-size:11.5px;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:6px 22px}
    .student b{color:${BRAND.dark}}
    .paybox{border:2px solid ${BRAND.accent};background:#eefaf8;padding:10px 14px;margin-bottom:14px;border-radius:4px}
    .pb-title{font-weight:900;color:${BRAND.teal};margin-bottom:6px;font-size:12px}
    .pb-grid{display:flex;flex-wrap:wrap;gap:4px 24px;font-size:11px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #444;padding:6px 6px;text-align:center;font-size:10.5px}
    th{font-weight:800}
    td.lft{text-align:left;padding-left:8px}
    td.np{font-weight:700}
    .totals{display:flex;justify-content:flex-end;margin-top:12px}
    .totals table{width:auto}
    .totals td{padding:6px 14px;font-size:11px}
    .totals .tk{font-weight:800;background:#f6faf9}
    .totals .paid{color:#0e8f7e;font-weight:900}
    .totals .rest{color:#c0392b;font-weight:900}
    .foot{text-align:center;font-size:9.5px;color:#333;margin-top:34px;padding-top:12px;border-top:1px solid #999;line-height:1.6}
    .foot .fn{font-weight:700}
    @media print{body{padding:12px}}
  </style></head><body>
  <div class="page">
    <div class="top">
      <div class="lwrap">
        <div class="lbox">
          <div class="dit">DIT</div>
          <div class="lt">DAKAR<br>INSTITUTE OF<br>TECHNOLOGY</div>
          <svg class="net" viewBox="0 0 120 40" fill="none">
            <line x1="8" y1="20" x2="40" y2="8" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
            <line x1="8" y1="20" x2="40" y2="32" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
            <line x1="40" y1="8" x2="78" y2="20" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
            <line x1="40" y1="32" x2="78" y2="20" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
            <line x1="78" y1="20" x2="112" y2="12" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>
            <circle cx="8" cy="20" r="6" fill="${BRAND.node1}"/><circle cx="40" cy="8" r="6" fill="${BRAND.node2}"/>
            <circle cx="40" cy="32" r="6" fill="${BRAND.node3}"/><circle cx="78" cy="20" r="6" fill="${BRAND.node4}"/>
            <circle cx="112" cy="12" r="6" fill="${BRAND.node1}"/>
          </svg>
        </div>
        <div class="banner">L'école de l'Intelligence Artificielle</div>
      </div>
      <div class="titlebox">ECHEANCIER</div>
    </div>

    <div class="info">
      <div class="addr">
        <div class="n">Dakar Institute of Technology</div>
        Cité Keur Gorgui<br>DAKAR - Sénégal<br>Tel. +221 77 308 92 92<br>info@dit.sn - www.dit.sn
      </div>
      <div class="meta">
        <div class="k">N° de FACTURE</div>
        <div class="v">${st.invoiceNo}</div>
        <div class="k">ETAT DES ECHEANCES AU</div>
        <div class="v">${dateCap}</div>
      </div>
    </div>

    <div class="student">
      <span>Étudiant : <b>${st.name}</b></span>
      <span>Matricule : <b>${st.matricule}</b></span>
      <span>Filière : <b>${f.label}</b></span>
      <span>Genre : <b>${st.gender}</b></span>
    </div>

    ${payBlock}

    <table>
      <thead>
        <tr>
          <th>ECHEANCE</th><th>DATE LIMITE</th><th>DATE PAIEMENT</th><th>MODE</th>
          <th>DEJA PAYE</th><th>RESTE A PAYER</th><th>ETAT</th><th>DELAI</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <table>
        <tr><td class="tk">TOTAL ANNUEL</td><td>${fmt(f.annual)} FCFA</td></tr>
        <tr><td class="tk">TOTAL PAYÉ</td><td class="paid">${fmt(totalPaid)} FCFA</td></tr>
        <tr><td class="tk">RESTE À PAYER</td><td class="rest">${fmt(rest)} FCFA</td></tr>
      </table>
    </div>

    <div class="foot">
      <span class="fn">Dakar Institute of Technology</span><br>
      Université privée reconnue par le ministère de l'enseignement supérieur<br>
      de la recherche et de l'innovation<br>
      RCS SN.DKR.2019.B.7457 - www.dit.sn - +221 77 308 92 92
    </div>
  </div>
  <script>window.onload=()=>{window.print()}</script>
  </body></html>`;

  const win = window.open("", "_blank");
  win.document.write(html);
  win.document.close();
}
