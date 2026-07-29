/* =============================================================================
   UPDATE CALC — base de cálculos clínicos (datos, sin UI)
   Cada cálculo: { id, cat, name, desc, ref:{t,url}, in:[campos], calc(v) }
   calc(v) devuelve { v, u, d, txt, lvl, extra:[[label,valor]] }
   lvl: ok | warn | crit | info
   ============================================================================= */

/* --- atajos para declarar campos --- */
const num = (k, l, u, min, max, o = {}) => ({ k, l, u, min, max, type: "num", ...o });
const chk = (k, l, pts = 1, o = {}) => ({ k, l, pts, type: "chk", ...o });
const sel = (k, l, opts, o = {}) => ({ k, l, type: "sel", o: opts.map(([l2, v]) => ({ l: l2, v })), ...o });
// suma todos los valores numéricos (para escalas de puntaje puras)
const S = (v) => Object.values(v).reduce((a, b) => a + (Number(b) || 0), 0);
// unidades intercambiables: factor multiplica el valor mostrado -> canónico
const MGDL_CR = [{ l: "mg/dL", f: 1 }, { l: "µmol/L", f: 1 / 88.4 }];
const MGDL_GLU = [{ l: "mg/dL", f: 1 }, { l: "mmol/L", f: 18 }];
const MGDL_BILI = [{ l: "mg/dL", f: 1 }, { l: "µmol/L", f: 1 / 17.1 }];
const MGDL_UREA = [{ l: "BUN mg/dL", f: 1 }, { l: "urea mmol/L", f: 2.8 }];

const CATS = [
  "Reanimación y urgencias",
  "Cardiología",
  "Respiratorio y TEV",
  "Nefrología y medio interno",
  "Digestivo y hepatología",
  "Neurología",
  "Infectología y hematología",
  "Pediatría y obstetricia",
  "Fármacos y dosis",
  "General",
];

const CALCS = [

/* ========================= RESUCITACIÓN Y URGENCIAS ======================== */
{
  id: "gcs", cat: "Reanimación y urgencias", name: "Glasgow (GCS)",
  desc: "Nivel de conciencia. Registrar siempre desglosado (O+V+M) y el mejor puntaje obtenido.",
  ref: { t: "Teasdale & Jennett, Lancet 1974", url: "https://pubmed.ncbi.nlm.nih.gov/4136544/" },
  in: [
    sel("o", "Apertura ocular", [["Espontánea (4)", 4], ["Al hablarle (3)", 3], ["Al dolor (2)", 2], ["Ninguna (1)", 1]], { def: 4 }),
    sel("vb", "Respuesta verbal", [["Orientada (5)", 5], ["Confusa (4)", 4], ["Palabras inapropiadas (3)", 3], ["Sonidos incomprensibles (2)", 2], ["Ninguna (1)", 1]], { def: 5 }),
    sel("m", "Respuesta motora", [["Obedece órdenes (6)", 6], ["Localiza el dolor (5)", 5], ["Retirada al dolor (4)", 4], ["Flexión anormal (3)", 3], ["Extensión anormal (2)", 2], ["Ninguna (1)", 1]], { def: 6 }),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/15", d: 0,
      txt: t <= 8 ? "TEC grave — considerar vía aérea definitiva" : t <= 12 ? "TEC moderado" : "TEC leve",
      lvl: t <= 8 ? "crit" : t <= 12 ? "warn" : "ok",
      extra: [["Desglose", `O${v.o} V${v.vb} M${v.m}`]],
    };
  },
},
{
  id: "qsofa", cat: "Reanimación y urgencias", name: "qSOFA",
  desc: "Tamizaje rápido de sepsis fuera de UCI. No sustituye al SOFA ni retrasa el tratamiento.",
  ref: { t: "Sepsis-3, JAMA 2016", url: "https://pubmed.ncbi.nlm.nih.gov/26903338/" },
  in: [
    chk("fr", "Frecuencia respiratoria ≥ 22/min"),
    chk("con", "Alteración del estado mental (GCS < 15)"),
    chk("pas", "Presión arterial sistólica ≤ 100 mmHg"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/3", d: 0,
      txt: t >= 2 ? "Alto riesgo de mortalidad — evaluar disfunción orgánica y activar manejo de sepsis" : "Bajo riesgo por qSOFA (no descarta sepsis)",
      lvl: t >= 2 ? "crit" : "ok",
    };
  },
},
{
  id: "news2", cat: "Reanimación y urgencias", name: "NEWS2",
  desc: "Deterioro clínico en adultos hospitalizados. Escala SpO₂ 1 (usar escala 2 sólo en riesgo de hipercapnia).",
  ref: { t: "Royal College of Physicians, NEWS2 2017", url: "https://www.rcp.ac.uk/improving-care/resources/national-early-warning-score-news-2/" },
  in: [
    num("fr", "Frecuencia respiratoria", "/min", 4, 60),
    num("spo2", "SpO₂", "%", 50, 100),
    chk("o2", "Recibe oxígeno suplementario", 2),
    num("pas", "PA sistólica", "mmHg", 40, 260),
    num("fc", "Frecuencia cardíaca", "/min", 20, 240),
    num("temp", "Temperatura", "°C", 30, 43, { step: 0.1 }),
    chk("avpu", "No alerta (confusión / voz / dolor / no responde)", 3),
  ],
  calc(v) {
    const p = [];
    p.push(v.fr <= 8 ? 3 : v.fr <= 11 ? 1 : v.fr <= 20 ? 0 : v.fr <= 24 ? 2 : 3);
    p.push(v.spo2 <= 91 ? 3 : v.spo2 <= 93 ? 2 : v.spo2 <= 95 ? 1 : 0);
    p.push(v.o2 ? 2 : 0);
    p.push(v.pas <= 90 ? 3 : v.pas <= 100 ? 2 : v.pas <= 110 ? 1 : v.pas <= 219 ? 0 : 3);
    p.push(v.fc <= 40 ? 3 : v.fc <= 50 ? 1 : v.fc <= 90 ? 0 : v.fc <= 110 ? 1 : v.fc <= 130 ? 2 : 3);
    p.push(v.temp <= 35 ? 3 : v.temp <= 36 ? 1 : v.temp <= 38 ? 0 : v.temp <= 39 ? 1 : 2);
    p.push(v.avpu ? 3 : 0);
    const t = p.reduce((a, b) => a + b, 0);
    const rojo = p.some((x) => x === 3);
    const txt = t >= 7 ? "Riesgo alto — respuesta de emergencia, evaluación por equipo de cuidados críticos"
      : t >= 5 ? "Riesgo medio — evaluación urgente por médico, monitorización horaria"
      : rojo ? "Riesgo bajo-medio (parámetro individual en 3) — evaluación urgente"
      : t >= 1 ? "Riesgo bajo — controles cada 4-6 h" : "Riesgo bajo — controles cada 12 h";
    return { v: t, u: "/20", d: 0, txt, lvl: t >= 7 ? "crit" : t >= 5 || rojo ? "warn" : "ok" };
  },
},
{
  id: "sofa", cat: "Reanimación y urgencias", name: "SOFA",
  desc: "Disfunción orgánica en el paciente crítico. Un aumento ≥ 2 puntos define sepsis ante infección.",
  ref: { t: "Vincent et al., Intensive Care Med 1996", url: "https://pubmed.ncbi.nlm.nih.gov/8844239/" },
  in: [
    sel("resp", "Respiratorio (PaO₂/FiO₂)", [["≥ 400 (0)", 0], ["< 400 (1)", 1], ["< 300 (2)", 2], ["< 200 con soporte ventilatorio (3)", 3], ["< 100 con soporte ventilatorio (4)", 4]]),
    sel("coag", "Plaquetas (×10³/µL)", [["≥ 150 (0)", 0], ["< 150 (1)", 1], ["< 100 (2)", 2], ["< 50 (3)", 3], ["< 20 (4)", 4]]),
    sel("hep", "Bilirrubina (mg/dL)", [["< 1,2 (0)", 0], ["1,2–1,9 (1)", 1], ["2,0–5,9 (2)", 2], ["6,0–11,9 (3)", 3], ["> 12 (4)", 4]]),
    sel("cv", "Cardiovascular", [["PAM ≥ 70 mmHg (0)", 0], ["PAM < 70 mmHg (1)", 1], ["Dopamina ≤ 5 o dobutamina (2)", 2], ["Dopamina > 5, adrenalina o NA ≤ 0,1 (3)", 3], ["Dopamina > 15, adrenalina o NA > 0,1 (4)", 4]]),
    sel("snc", "SNC (Glasgow)", [["15 (0)", 0], ["13–14 (1)", 1], ["10–12 (2)", 2], ["6–9 (3)", 3], ["< 6 (4)", 4]]),
    sel("ren", "Renal (creatinina / diuresis)", [["< 1,2 mg/dL (0)", 0], ["1,2–1,9 (1)", 1], ["2,0–3,4 (2)", 2], ["3,5–4,9 o < 500 mL/día (3)", 3], ["> 5,0 o < 200 mL/día (4)", 4]]),
  ],
  calc(v) {
    const t = S(v);
    const mort = t <= 6 ? "< 10 %" : t <= 9 ? "15–20 %" : t <= 12 ? "40–50 %" : t <= 14 ? "50–60 %" : "> 80 %";
    return { v: t, u: "/24", d: 0, txt: `Mortalidad hospitalaria estimada ${mort}`, lvl: t >= 10 ? "crit" : t >= 7 ? "warn" : "ok" };
  },
},
{
  id: "shock-index", cat: "Reanimación y urgencias", name: "Índice de shock",
  desc: "FC / PAS. Detecta hipoperfusión antes de que caiga la presión arterial.",
  ref: { t: "Allgöwer & Burri, 1967 · uso actual en trauma", url: "https://pubmed.ncbi.nlm.nih.gov/29017479/" },
  in: [
    num("fc", "Frecuencia cardíaca", "/min", 20, 240),
    num("pas", "PA sistólica", "mmHg", 40, 260),
    num("edad", "Edad", "años", 0, 120, { opt: true, hint: "Opcional: calcula el índice de shock ajustado por edad" }),
  ],
  calc(v) {
    const si = v.fc / v.pas;
    const extra = [];
    if (v.edad) extra.push(["Índice ajustado por edad (edad × IS)", (v.edad * si).toFixed(1) + (v.edad * si >= 50 ? " — anormal (≥ 50)" : "")]);
    return {
      v: si, u: "", d: 2,
      txt: si >= 1.4 ? "Muy elevado — sospecha de shock, activar protocolo de transfusión masiva si trauma"
        : si >= 0.9 ? "Elevado — hipoperfusión probable, reevaluar" : "Normal (0,5–0,9)",
      lvl: si >= 1.4 ? "crit" : si >= 0.9 ? "warn" : "ok", extra,
    };
  },
},
{
  id: "pam", cat: "Reanimación y urgencias", name: "Presión arterial media",
  desc: "PAM = (PAS + 2 × PAD) / 3. Objetivo habitual en shock: ≥ 65 mmHg.",
  ref: { t: "Surviving Sepsis Campaign 2021", url: "https://pubmed.ncbi.nlm.nih.gov/34599691/" },
  in: [
    num("pas", "PA sistólica", "mmHg", 40, 260),
    num("pad", "PA diastólica", "mmHg", 10, 200),
  ],
  calc(v) {
    const pam = (v.pas + 2 * v.pad) / 3;
    return {
      v: pam, u: "mmHg", d: 0,
      txt: pam < 65 ? "Por debajo del objetivo de perfusión (≥ 65 mmHg)" : "Dentro del objetivo de perfusión",
      lvl: pam < 65 ? "crit" : "ok",
      extra: [["Presión de pulso", (v.pas - v.pad).toFixed(0) + " mmHg"]],
    };
  },
},
{
  id: "parkland", cat: "Reanimación y urgencias", name: "Reanimación en quemados",
  desc: "Volumen de cristaloide en las primeras 24 h. Titular por diuresis (0,5 mL/kg/h adulto).",
  ref: { t: "ABA Practice Guidelines 2023", url: "https://pubmed.ncbi.nlm.nih.gov/37678858/" },
  in: [
    num("peso", "Peso", "kg", 1, 300),
    num("scq", "Superficie quemada (2º y 3er grado)", "%", 1, 100),
  ],
  calc(v) {
    const p = 4 * v.peso * v.scq, a = 2 * v.peso * v.scq;
    return {
      v: a, u: "mL / 24 h", d: 0,
      txt: "Fórmula ABA 2 mL/kg/%SCQ. La mitad en las primeras 8 h desde la quemadura (no desde el ingreso).",
      lvl: "info",
      extra: [
        ["Ritmo primeras 8 h (ABA)", (a / 2 / 8).toFixed(0) + " mL/h"],
        ["Parkland clásico 4 mL/kg/%", p.toFixed(0) + " mL / 24 h  (" + (p / 2 / 8).toFixed(0) + " mL/h las primeras 8 h)"],
        ["Diuresis objetivo", (0.5 * v.peso).toFixed(0) + "–" + (1 * v.peso).toFixed(0) + " mL/h"],
      ],
    };
  },
},
{
  id: "scq", cat: "Reanimación y urgencias", name: "Superficie quemada (regla de los nueve)",
  desc: "Adulto. Contar sólo quemaduras de 2º y 3er grado. La palma del paciente ≈ 1 %.",
  ref: { t: "Wallace, Lancet 1951 · ATLS", url: "https://pubmed.ncbi.nlm.nih.gov/14874481/" },
  in: [
    num("cab", "Cabeza y cuello (máx 9 %)", "%", 0, 9, { def: 0 }),
    num("ta", "Tronco anterior (máx 18 %)", "%", 0, 18, { def: 0 }),
    num("tp", "Tronco posterior (máx 18 %)", "%", 0, 18, { def: 0 }),
    num("bd", "Brazo derecho (máx 9 %)", "%", 0, 9, { def: 0 }),
    num("bi", "Brazo izquierdo (máx 9 %)", "%", 0, 9, { def: 0 }),
    num("pd", "Pierna derecha (máx 18 %)", "%", 0, 18, { def: 0 }),
    num("pi", "Pierna izquierda (máx 18 %)", "%", 0, 18, { def: 0 }),
    num("gen", "Genitales / periné (máx 1 %)", "%", 0, 1, { def: 0 }),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "% SCQ", d: 1,
      // ponytail: sólo proporciones de adulto; en < 15 años usar Lund-Browder
      txt: t >= 20 ? "Quemadura mayor — reanimación con fluidos y derivación a centro de quemados"
        : t >= 10 ? "Considerar derivación a centro de quemados" : "Quemadura menor por extensión (evaluar profundidad y localización)",
      lvl: t >= 20 ? "crit" : t >= 10 ? "warn" : "ok",
    };
  },
},
{
  id: "infusion", cat: "Reanimación y urgencias", name: "Infusión µg/kg/min ⇄ mL/h",
  desc: "Convierte una dosis ponderada a ritmo de bomba y viceversa.",
  ref: { t: "Cálculo estándar de bomba de infusión", url: "" },
  in: [
    num("peso", "Peso", "kg", 0.5, 300),
    num("mg", "Fármaco en el matraz", "mg", 0.1, 10000),
    num("vol", "Volumen total del matraz", "mL", 1, 1000),
    num("dosis", "Dosis deseada", "µg/kg/min", 0.001, 100, { step: 0.01 }),
  ],
  calc(v) {
    const conc = (v.mg * 1000) / v.vol;            // µg/mL
    const mlh = (v.dosis * v.peso * 60) / conc;
    return {
      v: mlh, u: "mL/h", d: 1, txt: "Ritmo de infusión para la dosis indicada.", lvl: "info",
      extra: [
        ["Concentración", conc.toFixed(0) + " µg/mL (" + (conc / 1000).toFixed(3) + " mg/mL)"],
        ["Dosis total", (v.dosis * v.peso).toFixed(1) + " µg/min"],
        ["Equivalencia inversa", "1 mL/h = " + (conc / (v.peso * 60)).toFixed(3) + " µg/kg/min"],
      ],
    };
  },
},
{
  id: "bicarbonato", cat: "Reanimación y urgencias", name: "Déficit de bicarbonato",
  desc: "Estimación del HCO₃⁻ a reponer. Corregir la causa antes que el número.",
  ref: { t: "Adrogué & Madias, NEJM 1998", url: "https://pubmed.ncbi.nlm.nih.gov/9435331/" },
  in: [
    num("peso", "Peso", "kg", 1, 300),
    num("act", "HCO₃⁻ actual", "mEq/L", 1, 40, { step: 0.1 }),
    num("obj", "HCO₃⁻ objetivo", "mEq/L", 5, 30, { def: 15 }),
  ],
  calc(v) {
    const d = 0.5 * v.peso * (v.obj - v.act);
    return {
      v: d, u: "mEq", d: 0,
      txt: "Reponer ~ la mitad del déficit y recontrolar gases. Bicarbonato de sodio 8,4 % = 1 mEq/mL.",
      lvl: "info",
      extra: [["Volumen NaHCO₃ 8,4 %", (d / 2).toFixed(0) + " mL para la mitad del déficit"]],
    };
  },
},

/* ================================ CARDIOLOGÍA ============================== */
{
  id: "cha2ds2vasc", cat: "Cardiología", name: "CHA₂DS₂-VASc",
  desc: "Riesgo tromboembólico en fibrilación auricular no valvular.",
  ref: { t: "ESC Guidelines AF 2024", url: "https://pubmed.ncbi.nlm.nih.gov/39210723/" },
  in: [
    num("edad", "Edad", "años", 18, 120),
    sel("sexo", "Sexo", [["Masculino", 0], ["Femenino", 1]]),
    chk("icc", "Insuficiencia cardíaca / disfunción del VI"),
    chk("hta", "Hipertensión arterial"),
    chk("dm", "Diabetes mellitus"),
    chk("acv", "ACV / AIT / tromboembolismo previo", 2),
    chk("vasc", "Enfermedad vascular (IAM, placa aórtica, arteriopatía periférica)"),
  ],
  calc(v) {
    const edadP = v.edad >= 75 ? 2 : v.edad >= 65 ? 1 : 0;
    const t = edadP + S({ ...v, edad: 0 });
    const muj = v.sexo === 1;
    const riesgo = [0.2, 0.6, 2.2, 3.2, 4.8, 7.2, 9.7, 11.2, 10.8, 12.2][Math.min(t, 9)];
    return {
      v: t, u: "puntos", d: 0,
      txt: (!muj && t >= 2) || (muj && t >= 3) ? "Anticoagulación oral recomendada (ACOD de preferencia)"
        : (!muj && t === 1) || (muj && t === 2) ? "Considerar anticoagulación según preferencias y riesgo hemorrágico"
        : "Sin indicación de anticoagulación por este puntaje",
      lvl: (!muj && t >= 2) || (muj && t >= 3) ? "crit" : t >= 1 ? "warn" : "ok",
      extra: [["ACV/año sin anticoagular (aprox.)", riesgo + " %"]],
    };
  },
},
{
  id: "hasbled", cat: "Cardiología", name: "HAS-BLED",
  desc: "Riesgo de sangrado mayor con anticoagulación. Un puntaje alto no contraindica anticoagular: obliga a corregir factores modificables.",
  ref: { t: "Pisters et al., Chest 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20299623/" },
  in: [
    chk("hta", "Hipertensión no controlada (PAS > 160 mmHg)"),
    chk("ren", "Función renal alterada (diálisis, trasplante o Cr > 2,26 mg/dL)"),
    chk("hep", "Función hepática alterada (cirrosis o bilirrubina > 2× con transaminasas > 3×)"),
    chk("acv", "ACV previo"),
    chk("sang", "Sangrado previo o predisposición"),
    chk("inr", "INR lábil (TRT < 60 %)"),
    chk("edad", "Edad > 65 años"),
    chk("farm", "Fármacos que aumentan el sangrado (AINE, antiagregantes)"),
    chk("alc", "Consumo de alcohol ≥ 8 unidades/semana"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/9", d: 0,
      txt: t >= 3 ? "Riesgo alto — corregir factores modificables y control clínico estrecho" : "Riesgo bajo-moderado de sangrado",
      lvl: t >= 3 ? "warn" : "ok",
    };
  },
},
{
  id: "heart", cat: "Cardiología", name: "HEART score",
  desc: "Estratificación del dolor torácico en urgencias.",
  ref: { t: "Six, Backus & Kelder, Neth Heart J 2008", url: "https://pubmed.ncbi.nlm.nih.gov/18665203/" },
  in: [
    sel("h", "Historia", [["Levemente sospechosa (0)", 0], ["Moderadamente sospechosa (1)", 1], ["Altamente sospechosa (2)", 2]]),
    sel("e", "ECG", [["Normal (0)", 0], ["Alteración inespecífica de la repolarización (1)", 1], ["Desviación significativa del ST (2)", 2]]),
    sel("a", "Edad", [["< 45 años (0)", 0], ["45–64 años (1)", 1], ["≥ 65 años (2)", 2]]),
    sel("r", "Factores de riesgo", [["Ninguno (0)", 0], ["1–2 factores (1)", 1], ["≥ 3 factores o ateroesclerosis conocida (2)", 2]]),
    sel("t", "Troponina", [["≤ límite normal (0)", 0], ["1–3× el límite (1)", 1], ["> 3× el límite (2)", 2]]),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/10", d: 0,
      txt: t <= 3 ? "Riesgo bajo — MACE a 6 semanas ~1,7 %; alta precoz razonable"
        : t <= 6 ? "Riesgo moderado — MACE ~16,6 %; observación e ingreso" : "Riesgo alto — MACE ~50 %; manejo invasivo precoz",
      lvl: t <= 3 ? "ok" : t <= 6 ? "warn" : "crit",
    };
  },
},
{
  id: "timi", cat: "Cardiología", name: "TIMI (SCA sin elevación del ST)",
  desc: "Riesgo de muerte, IAM o revascularización urgente a 14 días.",
  ref: { t: "Antman et al., JAMA 2000", url: "https://pubmed.ncbi.nlm.nih.gov/10938172/" },
  in: [
    chk("edad", "Edad ≥ 65 años"),
    chk("fr", "≥ 3 factores de riesgo coronario"),
    chk("est", "Estenosis coronaria conocida ≥ 50 %"),
    chk("st", "Desviación del ST en el ECG de ingreso"),
    chk("ang", "≥ 2 episodios de angina en las últimas 24 h"),
    chk("aas", "Uso de aspirina en los últimos 7 días"),
    chk("marc", "Marcadores cardíacos elevados"),
  ],
  calc(v) {
    const t = S(v);
    const r = [4.7, 4.7, 8.3, 13.2, 19.9, 26.2, 40.9, 40.9][t];
    return {
      v: t, u: "/7", d: 0,
      txt: `Evento cardiovascular mayor a 14 días: ${r} %`,
      lvl: t >= 5 ? "crit" : t >= 3 ? "warn" : "ok",
    };
  },
},
{
  id: "qtc", cat: "Cardiología", name: "QT corregido",
  desc: "Bazett sobrecorrige con taquicardia; Fridericia es preferible con FC extremas.",
  ref: { t: "Vandenberk et al., JAHA 2016", url: "https://pubmed.ncbi.nlm.nih.gov/27317349/" },
  in: [
    num("qt", "Intervalo QT", "ms", 200, 700),
    num("fc", "Frecuencia cardíaca", "/min", 20, 240),
    sel("sexo", "Sexo", [["Masculino", 450], ["Femenino", 470]]),
  ],
  calc(v) {
    const rr = 60 / v.fc;
    const bz = v.qt / Math.sqrt(rr);
    const fr = v.qt / Math.cbrt(rr);
    const fm = v.qt + 154 * (1 - rr);
    return {
      v: fr, u: "ms (Fridericia)", d: 0,
      txt: fr >= 500 ? "QTc ≥ 500 ms — riesgo alto de torsión de puntas; revisar fármacos y electrolitos"
        : fr > v.sexo ? "QTc prolongado para el sexo del paciente" : "QTc dentro de rango",
      lvl: fr >= 500 ? "crit" : fr > v.sexo ? "warn" : "ok",
      extra: [["Bazett", bz.toFixed(0) + " ms"], ["Framingham", fm.toFixed(0) + " ms"], ["Umbral usado", "> " + v.sexo + " ms"]],
    };
  },
},

/* ============================ RESPIRATORIO Y TEV =========================== */
{
  id: "wells-tep", cat: "Respiratorio y TEV", name: "Wells (TEP)",
  desc: "Probabilidad clínica de tromboembolismo pulmonar.",
  ref: { t: "ESC Guidelines Pulmonary Embolism 2019", url: "https://pubmed.ncbi.nlm.nih.gov/31504429/" },
  in: [
    chk("tvp", "Signos clínicos de TVP", 3),
    chk("alt", "TEP es el diagnóstico más probable", 3),
    chk("fc", "Frecuencia cardíaca > 100/min", 1.5),
    chk("inm", "Inmovilización ≥ 3 días o cirugía en 4 semanas", 1.5),
    chk("prev", "TVP o TEP previos", 1.5),
    chk("hemo", "Hemoptisis", 1),
    chk("ca", "Cáncer activo", 1),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "puntos", d: 1,
      txt: t > 4 ? "TEP probable — angioTC de tórax (no basta el dímero D)" : "TEP improbable — dímero D ajustado por edad; si es negativo, se descarta",
      lvl: t > 4 ? "crit" : "ok",
      extra: [["Escala de tres niveles", t < 2 ? "Baja probabilidad" : t <= 6 ? "Probabilidad moderada" : "Probabilidad alta"]],
    };
  },
},
{
  id: "perc", cat: "Respiratorio y TEV", name: "PERC",
  desc: "Sólo aplicable si la probabilidad clínica de TEP ya es baja (< 15 %). Marcar los criterios PRESENTES.",
  ref: { t: "Kline et al., J Thromb Haemost 2008", url: "https://pubmed.ncbi.nlm.nih.gov/18318689/" },
  in: [
    chk("edad", "Edad ≥ 50 años"),
    chk("fc", "Frecuencia cardíaca ≥ 100/min"),
    chk("sat", "SpO₂ < 95 % en aire ambiente"),
    chk("edema", "Edema unilateral de extremidad"),
    chk("hemo", "Hemoptisis"),
    chk("cir", "Cirugía o trauma con hospitalización en 4 semanas"),
    chk("prev", "TVP o TEP previos"),
    chk("horm", "Uso de estrógenos exógenos"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "criterios positivos", d: 0,
      txt: t === 0 ? "PERC negativo — TEP descartado sin necesidad de dímero D" : "PERC positivo — no se descarta; solicitar dímero D o imagen según probabilidad",
      lvl: t === 0 ? "ok" : "warn",
    };
  },
},
{
  id: "wells-tvp", cat: "Respiratorio y TEV", name: "Wells (TVP)",
  desc: "Probabilidad clínica de trombosis venosa profunda de extremidad inferior.",
  ref: { t: "Wells et al., NEJM 2003", url: "https://pubmed.ncbi.nlm.nih.gov/14507948/" },
  in: [
    chk("ca", "Cáncer activo"),
    chk("par", "Parálisis, paresia o inmovilización reciente de la extremidad"),
    chk("cam", "Encamado > 3 días o cirugía mayor en 12 semanas"),
    chk("dol", "Dolor localizado en el trayecto venoso profundo"),
    chk("edema", "Edema de toda la extremidad"),
    chk("pant", "Pantorrilla > 3 cm mayor que la contralateral"),
    chk("fov", "Edema con fóvea limitado a la pierna sintomática"),
    chk("col", "Venas colaterales superficiales no varicosas"),
    chk("prev", "TVP previa documentada"),
    chk("alt", "Diagnóstico alternativo al menos tan probable", -2),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "puntos", d: 0,
      txt: t >= 2 ? "TVP probable — ecografía doppler de extremidad" : "TVP improbable — dímero D; si es negativo, se descarta",
      lvl: t >= 2 ? "warn" : "ok",
    };
  },
},
{
  id: "spesi", cat: "Respiratorio y TEV", name: "sPESI",
  desc: "Riesgo de mortalidad a 30 días en TEP confirmado. Puntaje 0 permite considerar manejo ambulatorio.",
  ref: { t: "Jiménez et al., Arch Intern Med 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20696966/" },
  in: [
    chk("edad", "Edad > 80 años"),
    chk("ca", "Cáncer"),
    chk("card", "Insuficiencia cardíaca o enfermedad pulmonar crónica"),
    chk("fc", "Frecuencia cardíaca ≥ 110/min"),
    chk("pas", "PA sistólica < 100 mmHg"),
    chk("sat", "SpO₂ < 90 %"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/6", d: 0,
      txt: t === 0 ? "Riesgo bajo — mortalidad a 30 días ~1 %; evaluar alta precoz con anticoagulación"
        : "Riesgo alto — mortalidad a 30 días ~10 %; hospitalizar y monitorizar",
      lvl: t === 0 ? "ok" : "crit",
    };
  },
},
{
  id: "curb65", cat: "Respiratorio y TEV", name: "CURB-65",
  desc: "Gravedad de la neumonía adquirida en la comunidad y decisión de hospitalizar.",
  ref: { t: "Lim et al., Thorax 2003", url: "https://pubmed.ncbi.nlm.nih.gov/12728155/" },
  in: [
    chk("c", "Confusión de reciente aparición"),
    chk("u", "BUN > 19 mg/dL (urea > 7 mmol/L)"),
    chk("r", "Frecuencia respiratoria ≥ 30/min"),
    chk("b", "PAS < 90 o PAD ≤ 60 mmHg"),
    chk("e", "Edad ≥ 65 años"),
  ],
  calc(v) {
    const t = S(v);
    const m = [0.6, 2.7, 6.8, 14, 27.8, 27.8][t];
    return {
      v: t, u: "/5", d: 0,
      txt: t <= 1 ? `Mortalidad ${m} % — manejo ambulatorio` : t === 2 ? `Mortalidad ${m} % — hospitalización en sala` : `Mortalidad ${m} % — evaluar ingreso a UCI`,
      lvl: t <= 1 ? "ok" : t === 2 ? "warn" : "crit",
    };
  },
},
{
  id: "pafi", cat: "Respiratorio y TEV", name: "PaO₂/FiO₂ y SpO₂/FiO₂",
  desc: "Oxigenación y clasificación de SDRA. La definición global 2023 admite SpO₂/FiO₂ ≤ 315 cuando no hay gases arteriales.",
  ref: { t: "Global Definition of ARDS, AJRCCM 2024", url: "https://pubmed.ncbi.nlm.nih.gov/37487152/" },
  in: [
    num("pao2", "PaO₂", "mmHg", 20, 600),
    num("fio2", "FiO₂", "%", 21, 100),
    num("spo2", "SpO₂", "%", 50, 100, { opt: true, hint: "Opcional — válido sólo si SpO₂ ≤ 97 %" }),
  ],
  calc(v) {
    const f = v.fio2 / 100;
    const pf = v.pao2 / f;
    const extra = [];
    if (v.spo2) {
      const sf = v.spo2 / f;
      extra.push(["SpO₂/FiO₂", sf.toFixed(0) + (v.spo2 > 97 ? " — no válido con SpO₂ > 97 %" : sf <= 315 ? " — compatible con SDRA" : "")]);
    }
    return {
      v: pf, u: "mmHg", d: 0,
      txt: pf < 100 ? "SDRA grave (con PEEP/CPAP ≥ 5 cmH₂O)" : pf < 200 ? "SDRA moderado" : pf <= 300 ? "SDRA leve" : "Oxigenación conservada",
      lvl: pf < 100 ? "crit" : pf <= 300 ? "warn" : "ok", extra,
    };
  },
},
{
  id: "aa", cat: "Respiratorio y TEV", name: "Gradiente alvéolo-arterial",
  desc: "Diferencia A-a de O₂ y su valor esperado por edad.",
  ref: { t: "Fisiología respiratoria clásica · Hantzidiamantis, StatPearls", url: "https://www.ncbi.nlm.nih.gov/books/NBK545153/" },
  in: [
    num("pao2", "PaO₂", "mmHg", 20, 600),
    num("paco2", "PaCO₂", "mmHg", 10, 120),
    num("fio2", "FiO₂", "%", 21, 100, { def: 21 }),
    num("edad", "Edad", "años", 1, 120),
    num("patm", "Presión barométrica", "mmHg", 400, 800, { def: 760, hint: "760 a nivel del mar" }),
  ],
  calc(v) {
    const pA = (v.fio2 / 100) * (v.patm - 47) - v.paco2 / 0.8;
    const g = pA - v.pao2;
    const esp = v.edad / 4 + 4;
    return {
      v: g, u: "mmHg", d: 1,
      txt: g > esp ? "Aumentado — sugiere shunt, alteración V/Q o trastorno de difusión"
        : "Normal para la edad — hipoxemia por hipoventilación o baja FiO₂ inspirada",
      lvl: g > esp ? "warn" : "ok",
      extra: [["Esperado para la edad", esp.toFixed(1) + " mmHg"], ["PAO₂ alveolar", pA.toFixed(1) + " mmHg"]],
    };
  },
},
{
  id: "stopbang", cat: "Respiratorio y TEV", name: "STOP-BANG",
  desc: "Tamizaje de apnea obstructiva del sueño, útil en evaluación preoperatoria.",
  ref: { t: "Chung et al., Anesthesiology 2008", url: "https://pubmed.ncbi.nlm.nih.gov/18431116/" },
  in: [
    chk("s", "Ronquido fuerte"),
    chk("t", "Cansancio o somnolencia diurna"),
    chk("o", "Apneas observadas"),
    chk("p", "Hipertensión arterial"),
    chk("b", "IMC > 35 kg/m²"),
    chk("a", "Edad > 50 años"),
    chk("n", "Circunferencia del cuello > 40 cm"),
    chk("g", "Sexo masculino"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/8", d: 0,
      txt: t >= 5 ? "Riesgo alto de AOS moderada-grave — estudio de sueño y precauciones perioperatorias"
        : t >= 3 ? "Riesgo intermedio" : "Riesgo bajo",
      lvl: t >= 5 ? "crit" : t >= 3 ? "warn" : "ok",
    };
  },
},

/* ==================== NEFROLOGÍA Y MEDIO INTERNO =========================== */
{
  id: "ckdepi", cat: "Nefrología y medio interno", name: "VFG · CKD-EPI 2021 (sin raza)",
  desc: "Ecuación vigente para estimar la filtración glomerular. La versión 2021 eliminó el coeficiente racial.",
  ref: { t: "Inker et al., NEJM 2021", url: "https://pubmed.ncbi.nlm.nih.gov/34554658/" },
  in: [
    num("cr", "Creatinina sérica", "mg/dL", 0.1, 20, { step: 0.01, conv: MGDL_CR }),
    num("edad", "Edad", "años", 18, 120),
    sel("sexo", "Sexo", [["Masculino", 0], ["Femenino", 1]]),
  ],
  calc(v) {
    const muj = v.sexo === 1;
    const k = muj ? 0.7 : 0.9, a = muj ? -0.241 : -0.302;
    const g = 142 * Math.pow(Math.min(v.cr / k, 1), a) * Math.pow(Math.max(v.cr / k, 1), -1.2)
      * Math.pow(0.9938, v.edad) * (muj ? 1.012 : 1);
    const et = g >= 90 ? "G1 — normal o alta" : g >= 60 ? "G2 — levemente disminuida"
      : g >= 45 ? "G3a — leve a moderadamente disminuida" : g >= 30 ? "G3b — moderada a gravemente disminuida"
      : g >= 15 ? "G4 — gravemente disminuida" : "G5 — falla renal";
    return {
      v: g, u: "mL/min/1,73 m²", d: 0, txt: et,
      lvl: g >= 60 ? "ok" : g >= 30 ? "warn" : "crit",
      extra: [["Nota", "Requiere creatinina estable; no válida en fracaso renal agudo."]],
    };
  },
},
{
  id: "cockcroft", cat: "Nefrología y medio interno", name: "Cockcroft-Gault",
  desc: "Clearance de creatinina estimado. Sigue siendo el estándar en muchas fichas técnicas para ajuste de dosis.",
  ref: { t: "Cockcroft & Gault, Nephron 1976", url: "https://pubmed.ncbi.nlm.nih.gov/1244564/" },
  in: [
    num("edad", "Edad", "años", 18, 120),
    num("peso", "Peso", "kg", 20, 300),
    num("cr", "Creatinina sérica", "mg/dL", 0.1, 20, { step: 0.01, conv: MGDL_CR }),
    sel("sexo", "Sexo", [["Masculino", 1], ["Femenino", 0.85]]),
  ],
  calc(v) {
    const cl = ((140 - v.edad) * v.peso) / (72 * v.cr) * v.sexo;
    return {
      v: cl, u: "mL/min", d: 0,
      txt: cl < 30 ? "Ajuste de dosis obligatorio en la mayoría de los fármacos de eliminación renal"
        : cl < 60 ? "Revisar ajuste de dosis" : "Sin ajuste habitual por función renal",
      lvl: cl < 30 ? "crit" : cl < 60 ? "warn" : "ok",
      extra: [["Nota", "Usar peso ajustado si el IMC > 30."]],
    };
  },
},
{
  id: "fena", cat: "Nefrología y medio interno", name: "Excreción fraccional de sodio (FeNa)",
  desc: "Distingue fracaso renal prerrenal de necrosis tubular aguda. No interpretable con diuréticos recientes.",
  ref: { t: "Espinel, JAMA 1976", url: "https://pubmed.ncbi.nlm.nih.gov/947239/" },
  in: [
    num("una", "Sodio urinario", "mEq/L", 1, 300),
    num("pna", "Sodio plasmático", "mEq/L", 100, 180),
    num("ucr", "Creatinina urinaria", "mg/dL", 1, 500),
    num("pcr", "Creatinina plasmática", "mg/dL", 0.1, 20, { step: 0.01 }),
  ],
  calc(v) {
    const f = ((v.una * v.pcr) / (v.pna * v.ucr)) * 100;
    return {
      v: f, u: "%", d: 2,
      txt: f < 1 ? "< 1 % — patrón prerrenal (o glomerulonefritis, contraste, síndrome hepatorrenal)"
        : f > 2 ? "> 2 % — patrón de necrosis tubular aguda" : "1–2 % — zona indeterminada",
      lvl: f < 1 ? "warn" : f > 2 ? "crit" : "info",
    };
  },
},
{
  id: "feurea", cat: "Nefrología y medio interno", name: "Excreción fraccional de urea (FeUrea)",
  desc: "Alternativa a la FeNa cuando el paciente recibe diuréticos.",
  ref: { t: "Carvounis et al., Kidney Int 2002", url: "https://pubmed.ncbi.nlm.nih.gov/12234331/" },
  in: [
    num("uu", "Urea urinaria", "mg/dL", 1, 5000),
    num("pu", "Urea plasmática (BUN)", "mg/dL", 1, 300),
    num("ucr", "Creatinina urinaria", "mg/dL", 1, 500),
    num("pcr", "Creatinina plasmática", "mg/dL", 0.1, 20, { step: 0.01 }),
  ],
  calc(v) {
    const f = ((v.uu * v.pcr) / (v.pu * v.ucr)) * 100;
    return {
      v: f, u: "%", d: 1,
      txt: f < 35 ? "< 35 % — patrón prerrenal" : f > 50 ? "> 50 % — patrón de necrosis tubular aguda" : "35–50 % — zona indeterminada",
      lvl: f < 35 ? "warn" : f > 50 ? "crit" : "info",
    };
  },
},
{
  id: "anion", cat: "Nefrología y medio interno", name: "Anion gap y delta-delta",
  desc: "Anion gap = Na − (Cl + HCO₃). Corregir siempre por albúmina.",
  ref: { t: "Kraut & Madias, CJASN 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17699401/" },
  in: [
    num("na", "Sodio", "mEq/L", 100, 180),
    num("cl", "Cloro", "mEq/L", 60, 140),
    num("hco3", "Bicarbonato", "mEq/L", 1, 45, { step: 0.1 }),
    num("alb", "Albúmina", "g/dL", 0.5, 6, { step: 0.1, def: 4 }),
  ],
  calc(v) {
    const ag = v.na - (v.cl + v.hco3);
    const agc = ag + 2.5 * (4 - v.alb);
    const dd = (agc - 12) / (24 - v.hco3);
    const extra = [["Anion gap sin corregir", ag.toFixed(1) + " mEq/L"]];
    if (v.hco3 < 24) {
      extra.push(["Delta-delta", dd.toFixed(2) + " — " + (dd < 0.4 ? "acidosis hiperclorémica asociada" : dd < 1 ? "acidosis mixta (AG alto + hiperclorémica)" : dd <= 2 ? "acidosis con AG alto pura" : "alcalosis metabólica o acidosis respiratoria crónica concomitante")]);
    }
    return {
      v: agc, u: "mEq/L (corregido)", d: 1,
      txt: agc > 12 ? "Anion gap elevado — buscar cetoacidosis, lactato, urémica o tóxicos" : "Anion gap normal (8–12 mEq/L)",
      lvl: agc > 20 ? "crit" : agc > 12 ? "warn" : "ok", extra,
    };
  },
},
{
  id: "osmgap", cat: "Nefrología y medio interno", name: "Gap osmolar",
  desc: "Diferencia entre osmolalidad medida y calculada. Un gap alto sugiere alcoholes tóxicos.",
  ref: { t: "Kraut & Xing, AJKD 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21715071/" },
  in: [
    num("na", "Sodio", "mEq/L", 100, 180),
    num("glu", "Glucosa", "mg/dL", 20, 1200, { conv: MGDL_GLU }),
    num("bun", "BUN", "mg/dL", 1, 200),
    num("med", "Osmolalidad medida", "mOsm/kg", 200, 400),
    num("etoh", "Etanol", "mg/dL", 0, 600, { opt: true, def: 0 }),
  ],
  calc(v) {
    const calc = 2 * v.na + v.glu / 18 + v.bun / 2.8 + (v.etoh || 0) / 3.7;
    const gap = v.med - calc;
    return {
      v: gap, u: "mOsm/kg", d: 1,
      txt: gap > 10 ? "Elevado — considerar metanol, etilenglicol, isopropanol o propilenglicol" : "Dentro de rango (< 10 mOsm/kg)",
      lvl: gap > 20 ? "crit" : gap > 10 ? "warn" : "ok",
      extra: [["Osmolalidad calculada", calc.toFixed(1) + " mOsm/kg"]],
    };
  },
},
{
  id: "na-corr", cat: "Nefrología y medio interno", name: "Sodio corregido por glucosa",
  desc: "En hiperglucemia el sodio medido subestima el real.",
  ref: { t: "Hillier et al., Am J Med 1999", url: "https://pubmed.ncbi.nlm.nih.gov/10225248/" },
  in: [
    num("na", "Sodio medido", "mEq/L", 90, 180),
    num("glu", "Glucosa", "mg/dL", 80, 1500, { conv: MGDL_GLU }),
  ],
  calc(v) {
    const katz = v.na + 1.6 * (v.glu - 100) / 100;
    const hill = v.na + 2.4 * (v.glu - 100) / 100;
    return {
      v: hill, u: "mEq/L", d: 1,
      txt: hill < 135 ? "Hiponatremia verdadera aun corrigiendo" : hill > 145 ? "Hipernatremia corregida" : "Sodio corregido normal",
      lvl: hill < 130 || hill > 150 ? "crit" : hill < 135 || hill > 145 ? "warn" : "ok",
      extra: [["Corrección de Katz (factor 1,6)", katz.toFixed(1) + " mEq/L"], ["Mostrado", "Hillier (factor 2,4)"]],
    };
  },
},
{
  id: "adrogue", cat: "Nefrología y medio interno", name: "Adrogué-Madias (corrección de sodio)",
  desc: "Cambio de natremia esperado por litro de solución infundida. Recontrolar cada 4-6 h; la fórmula subestima si hay diuresis activa.",
  ref: { t: "Adrogué & Madias, NEJM 2000", url: "https://pubmed.ncbi.nlm.nih.gov/10824078/" },
  in: [
    num("na", "Sodio sérico actual", "mEq/L", 100, 180),
    num("peso", "Peso", "kg", 20, 300),
    sel("act", "Agua corporal total", [["Hombre adulto (0,6)", 0.6], ["Mujer adulta (0,5)", 0.5], ["Hombre mayor (0,5)", 0.5], ["Mujer mayor (0,45)", 0.45]]),
    sel("sol", "Solución a infundir", [["NaCl 0,9 % (154 mEq/L)", 154], ["NaCl 3 % (513 mEq/L)", 513], ["Ringer lactato (130 mEq/L)", 130], ["NaCl 0,45 % (77 mEq/L)", 77], ["Glucosa 5 % (0 mEq/L)", 0]]),
  ],
  calc(v) {
    const acl = v.act * v.peso;
    const d = (v.sol - v.na) / (acl + 1);
    const litros = d !== 0 ? 8 / Math.abs(d) : 0;
    return {
      v: d, u: "mEq/L por litro infundido", d: 2,
      txt: "Límite de corrección: 8 mEq/L en 24 h (máx. 10-12 si el riesgo de edema cerebral es alto). Superarlo expone a mielinólisis pontina.",
      lvl: "info",
      extra: [
        ["Agua corporal total", acl.toFixed(1) + " L"],
        ["Volumen para 8 mEq/L", d ? litros.toFixed(2) + " L en 24 h (" + (litros * 1000 / 24).toFixed(0) + " mL/h)" : "—"],
      ],
    };
  },
},
{
  id: "agua-libre", cat: "Nefrología y medio interno", name: "Déficit de agua libre",
  desc: "Agua a reponer en hipernatremia, además de las pérdidas en curso.",
  ref: { t: "Adrogué & Madias, NEJM 2000", url: "https://pubmed.ncbi.nlm.nih.gov/10824079/" },
  in: [
    num("na", "Sodio sérico actual", "mEq/L", 140, 200),
    num("peso", "Peso", "kg", 20, 300),
    sel("act", "Agua corporal total", [["Hombre adulto (0,6)", 0.6], ["Mujer adulta (0,5)", 0.5], ["Hombre mayor (0,5)", 0.5], ["Mujer mayor (0,45)", 0.45]]),
  ],
  calc(v) {
    const d = v.act * v.peso * (v.na / 140 - 1);
    return {
      v: d, u: "L", d: 2,
      txt: "Corregir a ≤ 10 mEq/L en 24 h (≤ 0,5 mEq/L/h) para evitar edema cerebral.",
      lvl: v.na >= 160 ? "crit" : "warn",
      extra: [["Reposición en 24 h + basales", (d * 1000 / 24).toFixed(0) + " mL/h (sólo el déficit)"]],
    };
  },
},
{
  id: "ca-corr", cat: "Nefrología y medio interno", name: "Calcio corregido por albúmina",
  desc: "Ante hipoalbuminemia el calcio total subestima el calcio real. El calcio iónico es preferible si está disponible.",
  ref: { t: "Payne et al., BMJ 1973", url: "https://pubmed.ncbi.nlm.nih.gov/4758544/" },
  in: [
    num("ca", "Calcio total", "mg/dL", 4, 20, { step: 0.1 }),
    num("alb", "Albúmina", "g/dL", 0.5, 6, { step: 0.1 }),
  ],
  calc(v) {
    const c = v.ca + 0.8 * (4 - v.alb);
    return {
      v: c, u: "mg/dL", d: 2,
      txt: c < 8.5 ? "Hipocalcemia" : c > 10.5 ? "Hipercalcemia" : "Calcio corregido normal (8,5–10,5 mg/dL)",
      lvl: c < 7 || c > 12 ? "crit" : c < 8.5 || c > 10.5 ? "warn" : "ok",
    };
  },
},
{
  id: "winter", cat: "Nefrología y medio interno", name: "Fórmula de Winter",
  desc: "PaCO₂ esperada en acidosis metabólica. Si difiere, hay un trastorno respiratorio agregado.",
  ref: { t: "Albert, Dell & Winters, Ann Intern Med 1967", url: "https://pubmed.ncbi.nlm.nih.gov/6016545/" },
  in: [
    num("hco3", "Bicarbonato", "mEq/L", 1, 30, { step: 0.1 }),
    num("paco2", "PaCO₂ medida", "mmHg", 10, 100, { step: 0.1 }),
  ],
  calc(v) {
    const e = 1.5 * v.hco3 + 8;
    const dif = v.paco2 - e;
    return {
      v: e, u: "mmHg esperada", d: 1,
      txt: dif > 2 ? "PaCO₂ mayor que la esperada — acidosis respiratoria agregada"
        : dif < -2 ? "PaCO₂ menor que la esperada — alcalosis respiratoria agregada"
        : "Compensación respiratoria adecuada",
      lvl: Math.abs(dif) > 2 ? "warn" : "ok",
      extra: [["Rango esperado", (e - 2).toFixed(1) + " – " + (e + 2).toFixed(1) + " mmHg"]],
    };
  },
},

/* ======================= DIGESTIVO Y HEPATOLOGÍA =========================== */
{
  id: "meld3", cat: "Digestivo y hepatología", name: "MELD 3.0",
  desc: "Versión vigente para priorización en lista de trasplante hepático (incorpora sexo y albúmina).",
  ref: { t: "Kim et al., Gastroenterology 2021 · UNOS 2023", url: "https://pubmed.ncbi.nlm.nih.gov/34481845/" },
  in: [
    sel("sexo", "Sexo", [["Masculino", 0], ["Femenino", 1]]),
    num("bili", "Bilirrubina total", "mg/dL", 0.1, 60, { step: 0.1, conv: MGDL_BILI }),
    num("inr", "INR", "", 0.5, 15, { step: 0.1 }),
    num("cr", "Creatinina", "mg/dL", 0.1, 15, { step: 0.01, conv: MGDL_CR }),
    num("na", "Sodio", "mEq/L", 110, 160),
    num("alb", "Albúmina", "g/dL", 0.5, 6, { step: 0.1 }),
    chk("dial", "Diálisis ≥ 2 veces en la última semana", 1),
  ],
  calc(v) {
    const b = Math.max(v.bili, 1);
    const i = Math.max(v.inr, 1);
    let c = v.dial ? 3 : Math.min(Math.max(v.cr, 1), 3);
    const na = Math.min(Math.max(v.na, 125), 137);
    const alb = Math.min(Math.max(v.alb, 1.5), 3.5);
    let m = 1.33 * v.sexo + 4.56 * Math.log(b) + 0.82 * (137 - na) - 0.24 * (137 - na) * Math.log(b)
      + 9.09 * Math.log(i) + 11.14 * Math.log(c) + 1.85 * (3.5 - alb) - 1.83 * (3.5 - alb) * Math.log(c) + 6;
    m = Math.min(Math.max(Math.round(m), 6), 40);
    return {
      v: m, u: "puntos (6–40)", d: 0,
      txt: m >= 30 ? "Mortalidad a 90 días muy alta — prioridad de trasplante"
        : m >= 20 ? "Mortalidad a 90 días alta — evaluación por equipo de trasplante"
        : m >= 15 ? "Beneficio de trasplante habitualmente superior al riesgo" : "Riesgo a corto plazo bajo",
      lvl: m >= 30 ? "crit" : m >= 15 ? "warn" : "ok",
    };
  },
},
{
  id: "child-pugh", cat: "Digestivo y hepatología", name: "Child-Pugh",
  desc: "Gravedad de la cirrosis y riesgo quirúrgico.",
  ref: { t: "Pugh et al., Br J Surg 1973", url: "https://pubmed.ncbi.nlm.nih.gov/4541913/" },
  in: [
    sel("bili", "Bilirrubina total", [["< 2 mg/dL (1)", 1], ["2–3 mg/dL (2)", 2], ["> 3 mg/dL (3)", 3]]),
    sel("alb", "Albúmina", [["> 3,5 g/dL (1)", 1], ["2,8–3,5 g/dL (2)", 2], ["< 2,8 g/dL (3)", 3]]),
    sel("inr", "INR", [["< 1,7 (1)", 1], ["1,7–2,3 (2)", 2], ["> 2,3 (3)", 3]]),
    sel("asc", "Ascitis", [["Ausente (1)", 1], ["Leve o controlada con diuréticos (2)", 2], ["Moderada-grave o refractaria (3)", 3]]),
    sel("enc", "Encefalopatía", [["Ausente (1)", 1], ["Grado I-II (2)", 2], ["Grado III-IV (3)", 3]]),
  ],
  calc(v) {
    const t = S(v);
    const cl = t <= 6 ? "A" : t <= 9 ? "B" : "C";
    const s = { A: "Sobrevida a 1 año ~100 %, a 2 años ~85 %", B: "Sobrevida a 1 año ~80 %, a 2 años ~60 %", C: "Sobrevida a 1 año ~45 %, a 2 años ~35 %" }[cl];
    return { v: t, u: "puntos — Clase " + cl, d: 0, txt: s, lvl: cl === "A" ? "ok" : cl === "B" ? "warn" : "crit" };
  },
},
{
  id: "blatchford", cat: "Digestivo y hepatología", name: "Glasgow-Blatchford",
  desc: "Hemorragia digestiva alta. Puntaje 0 identifica pacientes de muy bajo riesgo para manejo ambulatorio.",
  ref: { t: "Blatchford et al., Lancet 2000 · NICE CG141", url: "https://pubmed.ncbi.nlm.nih.gov/11072960/" },
  in: [
    num("bun", "BUN", "mg/dL", 2, 250),
    num("hb", "Hemoglobina", "g/dL", 3, 20, { step: 0.1 }),
    sel("sexo", "Sexo", [["Masculino", 1], ["Femenino", 0]]),
    num("pas", "PA sistólica", "mmHg", 40, 260),
    chk("fc", "Frecuencia cardíaca ≥ 100/min"),
    chk("mel", "Melena"),
    chk("sinc", "Síncope", 2),
    chk("hep", "Hepatopatía", 2),
    chk("icc", "Insuficiencia cardíaca", 2),
  ],
  calc(v) {
    let t = 0;
    t += v.bun >= 70 ? 6 : v.bun >= 28 ? 4 : v.bun >= 22.4 ? 3 : v.bun >= 18.2 ? 2 : 0;
    if (v.sexo === 1) t += v.hb < 10 ? 6 : v.hb < 12 ? 3 : v.hb < 13 ? 1 : 0;
    else t += v.hb < 10 ? 6 : v.hb < 12 ? 1 : 0;
    t += v.pas < 90 ? 3 : v.pas < 100 ? 2 : v.pas < 110 ? 1 : 0;
    t += (v.fc || 0) + (v.mel || 0) + (v.sinc || 0) + (v.hep || 0) + (v.icc || 0);
    return {
      v: t, u: "/23", d: 0,
      txt: t === 0 ? "Muy bajo riesgo — endoscopia ambulatoria, alta segura"
        : t <= 3 ? "Bajo riesgo — considerar manejo precoz" : "Riesgo alto — hospitalizar, endoscopia dentro de 24 h",
      lvl: t === 0 ? "ok" : t <= 3 ? "warn" : "crit",
    };
  },
},
{
  id: "alvarado", cat: "Digestivo y hepatología", name: "Alvarado (apendicitis)",
  desc: "Probabilidad de apendicitis aguda. Menor rendimiento en mujeres en edad fértil y niños.",
  ref: { t: "Alvarado, Ann Emerg Med 1986", url: "https://pubmed.ncbi.nlm.nih.gov/3963537/" },
  in: [
    chk("mig", "Migración del dolor a fosa ilíaca derecha"),
    chk("ano", "Anorexia"),
    chk("nau", "Náuseas o vómitos"),
    chk("fid", "Dolor a la palpación en fosa ilíaca derecha", 2),
    chk("reb", "Dolor de rebote"),
    chk("temp", "Temperatura ≥ 37,3 °C"),
    chk("leu", "Leucocitosis > 10 000/µL", 2),
    chk("des", "Desviación izquierda (> 75 % neutrófilos)"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/10", d: 0,
      txt: t >= 7 ? "Apendicitis probable — evaluación quirúrgica" : t >= 5 ? "Posible — imagen (ecografía o TC)" : "Improbable — considerar diagnósticos alternativos",
      lvl: t >= 7 ? "crit" : t >= 5 ? "warn" : "ok",
    };
  },
},

/* ================================ NEUROLOGÍA =============================== */
{
  id: "nihss", cat: "Neurología", name: "NIHSS",
  desc: "Gravedad del ictus isquémico. Requiere examen estandarizado completo.",
  ref: { t: "Brott et al., Stroke 1989 · NINDS", url: "https://pubmed.ncbi.nlm.nih.gov/2749846/" },
  in: [
    sel("a1", "1a. Nivel de conciencia", [["Alerta (0)", 0], ["Somnoliento (1)", 1], ["Estuporoso (2)", 2], ["Coma (3)", 3]]),
    sel("a2", "1b. Preguntas (mes y edad)", [["Ambas correctas (0)", 0], ["Una correcta (1)", 1], ["Ninguna correcta (2)", 2]]),
    sel("a3", "1c. Órdenes (abrir/cerrar ojos y mano)", [["Ambas correctas (0)", 0], ["Una correcta (1)", 1], ["Ninguna correcta (2)", 2]]),
    sel("b", "2. Mirada conjugada", [["Normal (0)", 0], ["Paresia parcial (1)", 1], ["Desviación forzada (2)", 2]]),
    sel("c", "3. Campos visuales", [["Sin déficit (0)", 0], ["Hemianopsia parcial (1)", 1], ["Hemianopsia completa (2)", 2], ["Ceguera bilateral (3)", 3]]),
    sel("d", "4. Parálisis facial", [["Normal (0)", 0], ["Menor (1)", 1], ["Parcial (2)", 2], ["Completa (3)", 3]]),
    sel("e1", "5a. Motor brazo izquierdo", [["Sin caída (0)", 0], ["Caída antes de 10 s (1)", 1], ["Esfuerzo contra gravedad (2)", 2], ["Sin esfuerzo contra gravedad (3)", 3], ["Ningún movimiento (4)", 4]]),
    sel("e2", "5b. Motor brazo derecho", [["Sin caída (0)", 0], ["Caída antes de 10 s (1)", 1], ["Esfuerzo contra gravedad (2)", 2], ["Sin esfuerzo contra gravedad (3)", 3], ["Ningún movimiento (4)", 4]]),
    sel("f1", "6a. Motor pierna izquierda", [["Sin caída (0)", 0], ["Caída antes de 5 s (1)", 1], ["Esfuerzo contra gravedad (2)", 2], ["Sin esfuerzo contra gravedad (3)", 3], ["Ningún movimiento (4)", 4]]),
    sel("f2", "6b. Motor pierna derecha", [["Sin caída (0)", 0], ["Caída antes de 5 s (1)", 1], ["Esfuerzo contra gravedad (2)", 2], ["Sin esfuerzo contra gravedad (3)", 3], ["Ningún movimiento (4)", 4]]),
    sel("g", "7. Ataxia de miembros", [["Ausente (0)", 0], ["En una extremidad (1)", 1], ["En dos extremidades (2)", 2]]),
    sel("h", "8. Sensibilidad", [["Normal (0)", 0], ["Pérdida leve-moderada (1)", 1], ["Pérdida grave o total (2)", 2]]),
    sel("i", "9. Lenguaje", [["Normal (0)", 0], ["Afasia leve-moderada (1)", 1], ["Afasia grave (2)", 2], ["Mutismo o afasia global (3)", 3]]),
    sel("j", "10. Disartria", [["Normal (0)", 0], ["Leve-moderada (1)", 1], ["Grave o anartria (2)", 2]]),
    sel("k", "11. Extinción / inatención", [["Ausente (0)", 0], ["Inatención a una modalidad (1)", 1], ["Inatención grave o a más de una (2)", 2]]),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/42", d: 0,
      txt: t === 0 ? "Sin déficit" : t <= 4 ? "Ictus leve" : t <= 15 ? "Ictus moderado" : t <= 20 ? "Ictus moderado-grave" : "Ictus grave",
      lvl: t <= 4 ? "ok" : t <= 15 ? "warn" : "crit",
      extra: [["Nota", "Tiempo de inicio y contraindicaciones definen la trombólisis, no el puntaje."]],
    };
  },
},
{
  id: "abcd2", cat: "Neurología", name: "ABCD²",
  desc: "Riesgo de ictus tras un accidente isquémico transitorio.",
  ref: { t: "Johnston et al., Lancet 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17258668/" },
  in: [
    chk("a", "Edad ≥ 60 años"),
    chk("b", "PA ≥ 140/90 mmHg en la evaluación inicial"),
    sel("c", "Clínica", [["Otros síntomas (0)", 0], ["Disartria sin debilidad (1)", 1], ["Debilidad unilateral (2)", 2]]),
    sel("d", "Duración", [["< 10 min (0)", 0], ["10–59 min (1)", 1], ["≥ 60 min (2)", 2]]),
    chk("dm", "Diabetes mellitus"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/7", d: 0,
      txt: t >= 6 ? "Riesgo alto — ictus a 2 días ~8,1 %; estudio urgente"
        : t >= 4 ? "Riesgo moderado — ictus a 2 días ~4,1 %" : "Riesgo bajo — ictus a 2 días ~1 %",
      lvl: t >= 6 ? "crit" : t >= 4 ? "warn" : "ok",
      extra: [["Nota", "Las guías actuales recomiendan estudio precoz en todo AIT, independiente del puntaje."]],
    };
  },
},

/* ==================== INFECTOLOGÍA Y HEMATOLOGÍA =========================== */
{
  id: "sirs", cat: "Infectología y hematología", name: "SIRS",
  desc: "Criterios clásicos de respuesta inflamatoria sistémica. Reemplazados por Sepsis-3 para definir sepsis, pero aún usados como tamizaje.",
  ref: { t: "ACCP/SCCM Consensus, Chest 1992", url: "https://pubmed.ncbi.nlm.nih.gov/1303622/" },
  in: [
    chk("t", "Temperatura > 38 °C o < 36 °C"),
    chk("fc", "Frecuencia cardíaca > 90/min"),
    chk("fr", "Frecuencia respiratoria > 20/min o PaCO₂ < 32 mmHg"),
    chk("leu", "Leucocitos > 12 000, < 4 000/µL o > 10 % baciliformes"),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/4", d: 0,
      txt: t >= 2 ? "Criterios de SIRS presentes — buscar foco infeccioso y evaluar disfunción orgánica" : "No cumple criterios de SIRS",
      lvl: t >= 2 ? "warn" : "ok",
    };
  },
},
{
  id: "centor", cat: "Infectología y hematología", name: "Centor / McIsaac",
  desc: "Probabilidad de faringitis estreptocócica y necesidad de test.",
  ref: { t: "McIsaac et al., CMAJ 1998", url: "https://pubmed.ncbi.nlm.nih.gov/9475915/" },
  in: [
    chk("fiebre", "Fiebre > 38 °C"),
    chk("tos", "Ausencia de tos"),
    chk("aden", "Adenopatías cervicales anteriores dolorosas"),
    chk("exu", "Exudado o inflamación amigdalar"),
    sel("edad", "Edad", [["3–14 años (+1)", 1], ["15–44 años (0)", 0], ["≥ 45 años (−1)", -1]]),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "puntos", d: 0,
      txt: t <= 1 ? "Riesgo bajo (~5 %) — no requiere test ni antibiótico"
        : t <= 3 ? "Riesgo intermedio (~15–35 %) — test rápido o cultivo" : "Riesgo alto (~50 %) — test rápido; tratar si es positivo",
      lvl: t <= 1 ? "ok" : t <= 3 ? "warn" : "crit",
    };
  },
},
{
  id: "4ts", cat: "Infectología y hematología", name: "4Ts (trombocitopenia por heparina)",
  desc: "Probabilidad pretest de TIH. Un puntaje bajo la descarta sin necesidad de anticuerpos.",
  ref: { t: "Lo, Juhl & Warkentin, J Thromb Haemost 2006", url: "https://pubmed.ncbi.nlm.nih.gov/16634744/" },
  in: [
    sel("t1", "Trombocitopenia", [["Caída > 50 % y nadir ≥ 20 000 (2)", 2], ["Caída 30–50 % o nadir 10 000–19 000 (1)", 1], ["Caída < 30 % o nadir < 10 000 (0)", 0]]),
    sel("t2", "Tiempo de aparición", [["Días 5–10 o ≤ 1 día con heparina en 30 días (2)", 2], ["> 10 días o inicio poco claro (1)", 1], ["≤ 4 días sin exposición previa (0)", 0]]),
    sel("t3", "Trombosis u otras secuelas", [["Trombosis nueva, necrosis cutánea o reacción sistémica (2)", 2], ["Trombosis progresiva o recurrente, lesiones eritematosas (1)", 1], ["Ninguna (0)", 0]]),
    sel("t4", "Otras causas de trombocitopenia", [["Ninguna aparente (2)", 2], ["Posible (1)", 1], ["Definida (0)", 0]]),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/8", d: 0,
      txt: t <= 3 ? "Probabilidad baja (~1 %) — TIH descartada, no suspender heparina por este motivo"
        : t <= 5 ? "Probabilidad intermedia (~10 %) — suspender heparina y solicitar anticuerpos anti-PF4"
        : "Probabilidad alta (~50 %) — suspender heparina, iniciar anticoagulante alternativo y solicitar anticuerpos",
      lvl: t <= 3 ? "ok" : t <= 5 ? "warn" : "crit",
    };
  },
},

/* ===================== PEDIATRÍA Y OBSTETRICIA ============================= */
{
  id: "ped-peso", cat: "Pediatría y obstetricia", name: "Peso y dosis pediátricas de emergencia",
  desc: "Peso estimado y dosis críticas cuando no se puede pesar al niño. Si hay peso real, usarlo siempre.",
  ref: { t: "Luscombe & Owens, Arch Dis Child 2007 · APLS", url: "https://pubmed.ncbi.nlm.nih.gov/17449524/" },
  in: [
    num("edad", "Edad", "años", 0.1, 14, { step: 0.5 }),
    num("peso", "Peso real (si se conoce)", "kg", 1, 100, { opt: true, step: 0.1 }),
  ],
  calc(v) {
    const est = v.edad < 1 ? (v.edad * 12 + 9) / 2 : 3 * v.edad + 7;
    const p = v.peso || est;
    return {
      v: p, u: "kg", d: 1,
      txt: v.peso ? "Usando el peso real ingresado." : "Peso estimado (Luscombe-Owens 3 × edad + 7). Verificar con cinta de Broselow si está disponible.",
      lvl: "info",
      extra: [
        ["Adrenalina PCR (10 µg/kg IV)", (p * 0.1).toFixed(2) + " mL de 1:10 000"],
        ["Desfibrilación", (p * 4).toFixed(0) + " J (4 J/kg)"],
        ["Cardioversión sincronizada", (p * 1).toFixed(0) + "–" + (p * 2).toFixed(0) + " J (1–2 J/kg)"],
        ["Bolo de cristaloide", (p * 10).toFixed(0) + "–" + (p * 20).toFixed(0) + " mL (10–20 mL/kg)"],
        ["Tubo endotraqueal con balón", (v.edad / 4 + 3.5).toFixed(1) + " mm"],
        ["Amiodarona (5 mg/kg)", (p * 5).toFixed(0) + " mg"],
        ["Glucosa 10 % (2 mL/kg)", (p * 2).toFixed(0) + " mL"],
      ],
    };
  },
},
{
  id: "apgar", cat: "Pediatría y obstetricia", name: "Apgar",
  desc: "Evaluación del recién nacido al minuto y a los 5 minutos. No define la necesidad de reanimación (esa es inmediata).",
  ref: { t: "Apgar, Curr Res Anesth Analg 1953 · AAP 2015", url: "https://pubmed.ncbi.nlm.nih.gov/13083014/" },
  in: [
    sel("fc", "Frecuencia cardíaca", [["Ausente (0)", 0], ["< 100/min (1)", 1], ["≥ 100/min (2)", 2]]),
    sel("resp", "Esfuerzo respiratorio", [["Ausente (0)", 0], ["Llanto débil o irregular (1)", 1], ["Llanto vigoroso (2)", 2]]),
    sel("tono", "Tono muscular", [["Flácido (0)", 0], ["Alguna flexión (1)", 1], ["Movimiento activo (2)", 2]]),
    sel("irr", "Irritabilidad refleja", [["Sin respuesta (0)", 0], ["Mueca (1)", 1], ["Llanto o tos (2)", 2]]),
    sel("color", "Color", [["Cianosis o palidez generalizada (0)", 0], ["Acrocianosis (1)", 1], ["Rosado completo (2)", 2]]),
  ],
  calc(v) {
    const t = S(v);
    return {
      v: t, u: "/10", d: 0,
      txt: t >= 7 ? "Normal" : t >= 4 ? "Moderadamente deprimido — asistir y reevaluar" : "Gravemente deprimido — reanimación inmediata",
      lvl: t >= 7 ? "ok" : t >= 4 ? "warn" : "crit",
    };
  },
},

/* ========================== FÁRMACOS Y DOSIS =============================== */
{
  id: "opioides", cat: "Fármacos y dosis", name: "Equivalencia de opioides (MME)",
  desc: "Convierte a miligramos equivalentes de morfina oral. Reducir 25-50 % la dosis del nuevo opioide por tolerancia cruzada incompleta.",
  ref: { t: "CDC Clinical Practice Guideline for Prescribing Opioids 2022", url: "https://pubmed.ncbi.nlm.nih.gov/36327391/" },
  in: [
    sel("orig", "Opioide actual", [
      ["Morfina oral (×1)", 1], ["Morfina IV/SC (×3)", 3], ["Oxicodona oral (×1,5)", 1.5],
      ["Hidromorfona oral (×5)", 5], ["Hidromorfona IV (×20)", 20], ["Codeína oral (×0,15)", 0.15],
      ["Tramadol oral (×0,2)", 0.2], ["Tapentadol oral (×0,4)", 0.4], ["Fentanilo transdérmico µg/h (×2,4)", 2.4],
    ]),
    num("dosis", "Dosis total diaria", "mg (o µg/h si es parche)", 0.1, 5000, { step: 0.1 }),
    sel("dest", "Convertir a", [
      ["Morfina oral (×1)", 1], ["Morfina IV/SC (×3)", 3], ["Oxicodona oral (×1,5)", 1.5],
      ["Hidromorfona oral (×5)", 5], ["Hidromorfona IV (×20)", 20], ["Tramadol oral (×0,2)", 0.2],
    ]),
  ],
  calc(v) {
    const mme = v.dosis * v.orig;
    const eq = mme / v.dest;
    return {
      v: mme, u: "MME/día", d: 1,
      txt: mme >= 90 ? "≥ 90 MME/día — riesgo elevado de sobredosis; justificar, ofrecer naloxona y reevaluar"
        : mme >= 50 ? "≥ 50 MME/día — reevaluar beneficio/riesgo y considerar naloxona" : "Dosis dentro del rango habitual",
      lvl: mme >= 90 ? "crit" : mme >= 50 ? "warn" : "ok",
      extra: [
        ["Dosis equianalgésica bruta", eq.toFixed(1) + " mg/día"],
        ["Dosis inicial sugerida (−25 a −50 %)", (eq * 0.5).toFixed(1) + " – " + (eq * 0.75).toFixed(1) + " mg/día"],
        ["No incluidos", "Metadona y buprenorfina requieren conversión por especialista."],
      ],
    };
  },
},
{
  id: "goteo", cat: "Fármacos y dosis", name: "Goteo IV (gotas por minuto)",
  desc: "Para infusión por gravedad sin bomba.",
  ref: { t: "Cálculo estándar de enfermería", url: "" },
  in: [
    num("vol", "Volumen a infundir", "mL", 1, 5000),
    num("min", "Tiempo", "minutos", 1, 2880),
    sel("factor", "Equipo", [["Macrogotero (20 gotas/mL)", 20], ["Microgotero (60 gotas/mL)", 60], ["Macrogotero 15 gotas/mL", 15], ["Macrogotero 10 gotas/mL", 10]]),
  ],
  calc(v) {
    const g = (v.vol * v.factor) / v.min;
    return {
      v: g, u: "gotas/min", d: 0,
      txt: "Equivale a " + (v.vol / (v.min / 60)).toFixed(0) + " mL/h.",
      lvl: "info",
      extra: [["Gotas cada 10 segundos", (g / 6).toFixed(0)]],
    };
  },
},

/* ================================= GENERAL ================================= */
{
  id: "imc", cat: "General", name: "Índice de masa corporal",
  desc: "Peso relativo a la talla. No distingue masa magra de masa grasa.",
  ref: { t: "OMS, Technical Report Series 894", url: "https://pubmed.ncbi.nlm.nih.gov/11234459/" },
  in: [
    num("peso", "Peso", "kg", 1, 400, { step: 0.1 }),
    num("talla", "Talla", "cm", 30, 250),
  ],
  calc(v) {
    const b = v.peso / Math.pow(v.talla / 100, 2);
    return {
      v: b, u: "kg/m²", d: 1,
      txt: b < 18.5 ? "Bajo peso" : b < 25 ? "Peso normal" : b < 30 ? "Sobrepeso"
        : b < 35 ? "Obesidad grado I" : b < 40 ? "Obesidad grado II" : "Obesidad grado III",
      lvl: b < 18.5 || (b >= 25 && b < 30) ? "warn" : b >= 30 ? "crit" : "ok",
      extra: [["Peso para IMC 25", (25 * Math.pow(v.talla / 100, 2)).toFixed(1) + " kg"]],
    };
  },
},
{
  id: "sc", cat: "General", name: "Superficie corporal",
  desc: "Fórmula de Mosteller, la de uso habitual para dosificación oncológica.",
  ref: { t: "Mosteller, NEJM 1987", url: "https://pubmed.ncbi.nlm.nih.gov/3657876/" },
  in: [
    num("peso", "Peso", "kg", 1, 400, { step: 0.1 }),
    num("talla", "Talla", "cm", 30, 250),
  ],
  calc(v) {
    const m = Math.sqrt((v.talla * v.peso) / 3600);
    const db = 0.007184 * Math.pow(v.talla, 0.725) * Math.pow(v.peso, 0.425);
    return {
      v: m, u: "m²", d: 2, txt: "Superficie corporal por Mosteller.", lvl: "info",
      extra: [["Du Bois", db.toFixed(2) + " m²"]],
    };
  },
},
{
  id: "peso-ideal", cat: "General", name: "Peso ideal, ajustado y volumen corriente",
  desc: "Peso predicho de ARDSNet: base para programar el ventilador y para dosificar fármacos hidrofílicos.",
  ref: { t: "ARDSNet, NEJM 2000", url: "https://pubmed.ncbi.nlm.nih.gov/10793162/" },
  in: [
    num("talla", "Talla", "cm", 100, 230),
    sel("sexo", "Sexo", [["Masculino", 50], ["Femenino", 45.5]]),
    num("peso", "Peso real", "kg", 20, 300, { opt: true, step: 0.1 }),
  ],
  calc(v) {
    const ibw = v.sexo + 0.91 * (v.talla - 152.4);
    const extra = [
      ["Volumen corriente 6 mL/kg", (ibw * 6).toFixed(0) + " mL"],
      ["Volumen corriente 8 mL/kg", (ibw * 8).toFixed(0) + " mL"],
    ];
    if (v.peso) {
      extra.push(["Peso ajustado (IBW + 0,4 × exceso)", (ibw + 0.4 * (v.peso - ibw)).toFixed(1) + " kg"]);
      extra.push(["% sobre el peso ideal", ((v.peso / ibw) * 100).toFixed(0) + " %"]);
    }
    return { v: ibw, u: "kg (peso predicho)", d: 1, txt: "Protección pulmonar: 6 mL/kg de peso predicho, presión meseta < 30 cmH₂O.", lvl: "info", extra };
  },
},
];

/* export para Node (pruebas); en el navegador quedan como globales */
if (typeof module !== "undefined" && module.exports) module.exports = { CALCS, CATS };
