/* Prueba de las fórmulas contra valores de referencia publicados.
   Uso: node test-calcs.js                                                    */
const { CALCS, CATS } = require("./calcs.js");

let pass = 0, fail = 0;
const ok = (cond, msg) => { cond ? pass++ : (fail++, console.log("  ✗", msg)); };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg} — esperado ${b}±${tol}, obtenido ${a}`);
const C = (id) => {
  const c = CALCS.find((x) => x.id === id);
  if (!c) throw new Error("no existe el cálculo " + id);
  return c;
};
// rellena con los valores por defecto declarados y aplica los del test
const run = (id, vals) => {
  const c = C(id);
  const v = {};
  for (const f of c.in) v[f.k] = f.type === "chk" ? 0 : (f.def !== undefined ? f.def : (f.type === "sel" ? f.o[0].v : NaN));
  for (const f of c.in) if (f.k in vals) v[f.k] = f.type === "chk" ? (vals[f.k] ? f.pts : 0) : vals[f.k];
  return c.calc(v);
};

/* --- integridad estructural de la base --- */
const ids = new Set();
for (const c of CALCS) {
  ok(!ids.has(c.id), `id duplicado: ${c.id}`); ids.add(c.id);
  ok(CATS.includes(c.cat), `categoría desconocida en ${c.id}: ${c.cat}`);
  ok(c.name && c.desc && typeof c.calc === "function", `campos incompletos en ${c.id}`);
  ok(Array.isArray(c.in) && c.in.length > 0, `sin campos de entrada: ${c.id}`);
  const ks = new Set();
  for (const f of c.in) {
    ok(!ks.has(f.k), `clave repetida ${f.k} en ${c.id}`); ks.add(f.k);
    ok(f.l && f.type, `campo mal definido en ${c.id}: ${f.k}`);
    if (f.type === "sel") ok(f.o.length >= 2, `select con menos de 2 opciones en ${c.id}`);
    if (f.type === "chk") ok(typeof f.pts === "number", `chk sin puntaje en ${c.id}`);
  }
}

/* --- valores de referencia --- */
// GCS
near(run("gcs", { o: 4, vb: 5, m: 6 }).v, 15, 0, "GCS máximo");
ok(run("gcs", { o: 1, vb: 1, m: 4 }).lvl === "crit", "GCS 6 debe marcar grave");

// qSOFA
ok(run("qsofa", { fr: 1, pas: 1 }).v === 2, "qSOFA 2 de 3");

// NEWS2: caso RCP UK — FR 24, SpO2 93, con O2, PAS 95, FC 115, T 38.5, alerta = 2+2+2+2+2+1 = 11
near(run("news2", { fr: 24, spo2: 93, o2: 1, pas: 95, fc: 115, temp: 38.5 }).v, 11, 0, "NEWS2 caso mixto");
near(run("news2", { fr: 16, spo2: 98, pas: 120, fc: 70, temp: 36.8 }).v, 0, 0, "NEWS2 paciente normal");

// SOFA
near(run("sofa", { resp: 3, coag: 1, hep: 2, cv: 3, snc: 2, ren: 1 }).v, 12, 0, "SOFA suma");

// Índice de shock
near(run("shock-index", { fc: 120, pas: 80 }).v, 1.5, 0.01, "índice de shock");

// PAM 120/80 = 93.3
near(run("pam", { pas: 120, pad: 80 }).v, 93.3, 0.1, "PAM 120/80");

// Parkland: 70 kg, 30 % → ABA 2 mL = 4200 mL; Parkland 4 mL = 8400
near(run("parkland", { peso: 70, scq: 30 }).v, 4200, 0, "reanimación quemados ABA");

// Infusión: noradrenalina 4 mg/250 mL, 70 kg, 0.1 µg/kg/min → 26.25 mL/h
near(run("infusion", { peso: 70, mg: 4, vol: 250, dosis: 0.1 }).v, 26.25, 0.05, "µg/kg/min a mL/h");

// CHA2DS2-VASc: mujer 80 años con HTA y diabetes = 2 (edad) +1 (sexo) +1 +1 = 5
near(run("cha2ds2vasc", { edad: 80, sexo: 1, hta: 1, dm: 1 }).v, 5, 0, "CHA2DS2-VASc");
ok(run("cha2ds2vasc", { edad: 40, sexo: 0 }).lvl === "ok", "CHA2DS2-VASc 0 sin indicación");

// HEART alto
ok(run("heart", { h: 2, e: 2, a: 2, r: 2, t: 2 }).lvl === "crit", "HEART 10 riesgo alto");

// QTc: QT 400 ms, FC 60 → RR 1 → Bazett = Fridericia = 400
near(run("qtc", { qt: 400, fc: 60, sexo: 450 }).v, 400, 0.5, "QTc con FC 60");
// QT 400 con FC 100 (RR 0.6): Bazett 516, Fridericia 474
near(run("qtc", { qt: 400, fc: 100, sexo: 450 }).v, 474, 1, "QTc Fridericia con taquicardia");

// Wells TEP: TVP + más probable = 6 → probable
ok(run("wells-tep", { tvp: 1, alt: 1 }).v === 6 && run("wells-tep", { tvp: 1, alt: 1 }).lvl === "crit", "Wells TEP probable");

// PERC negativo
ok(run("perc", {}).lvl === "ok", "PERC sin criterios descarta");

// CURB-65
ok(run("curb65", { c: 1, u: 1, r: 1 }).lvl === "crit", "CURB-65 de 3 puntos");

// PaO2/FiO2: 80 mmHg con FiO2 50 % = 160 → SDRA moderado
near(run("pafi", { pao2: 80, fio2: 50 }).v, 160, 0.5, "PaO2/FiO2");

// Gradiente A-a: FiO2 21 %, PaCO2 40, PaO2 90, 40 años, 760 → PAO2 99.7, gradiente 9.7
near(run("aa", { pao2: 90, paco2: 40, fio2: 21, edad: 40, patm: 760 }).v, 9.7, 0.3, "gradiente A-a");

// CKD-EPI 2021: mujer 55 años, creatinina 1.1 mg/dL
// 142 × (1,1/0,7)^-1,2 × 0,9938^55 × 1,012 = 59,3
near(run("ckdepi", { cr: 1.1, edad: 55, sexo: 1 }).v, 59.3, 0.2, "CKD-EPI 2021 mujer");
// hombre 60 años, creatinina 1,0: 142 × (1/0,9)^-1,2 × 0,9938^60 = 86,2
near(run("ckdepi", { cr: 1.0, edad: 60, sexo: 0 }).v, 86.2, 0.2, "CKD-EPI 2021 hombre");
// la conversión de unidades debe dar el mismo resultado (1,1 mg/dL = 97,2 µmol/L)
near(run("ckdepi", { cr: 97.2 / 88.4, edad: 55, sexo: 1 }).v, 59.3, 0.3, "CKD-EPI con creatinina en µmol/L");

// Cockcroft-Gault: hombre 60 años, 70 kg, Cr 1.0 → 77.8
near(run("cockcroft", { edad: 60, peso: 70, cr: 1, sexo: 1 }).v, 77.8, 0.5, "Cockcroft-Gault");

// FeNa: UNa 20, PCr 2, PNa 140, UCr 100 → 0.29 % (prerrenal)
near(run("fena", { una: 20, pcr: 2, pna: 140, ucr: 100 }).v, 0.29, 0.01, "FeNa prerrenal");

// Anion gap: Na 140, Cl 100, HCO3 12, alb 2 → AG 28, corregido 33
near(run("anion", { na: 140, cl: 100, hco3: 12, alb: 2 }).v, 33, 0.01, "anion gap corregido");

// Gap osmolar: Na 140, glu 90, BUN 14, medida 290 → calculada 290, gap 0
near(run("osmgap", { na: 140, glu: 90, bun: 14, med: 290, etoh: 0 }).v, 0, 0.5, "gap osmolar normal");

// Sodio corregido: Na 130, glucosa 600 → Hillier 142
near(run("na-corr", { na: 130, glu: 600 }).v, 142, 0.1, "sodio corregido (Hillier)");

// Adrogué: Na 120, 70 kg hombre (ACT 0.6 → 42 L), NaCl 3 % → (513-120)/43 = 9.14
near(run("adrogue", { na: 120, peso: 70, act: 0.6, sol: 513 }).v, 9.14, 0.02, "Adrogué-Madias NaCl 3 %");

// Déficit de agua libre: Na 160, 70 kg hombre → 0.6*70*(160/140-1) = 6 L
near(run("agua-libre", { na: 160, peso: 70, act: 0.6 }).v, 6, 0.01, "déficit de agua libre");

// Calcio corregido: Ca 7.6, alb 2 → 9.2
near(run("ca-corr", { ca: 7.6, alb: 2 }).v, 9.2, 0.01, "calcio corregido");

// Winter: HCO3 12 → 26
near(run("winter", { hco3: 12, paco2: 26 }).v, 26, 0.01, "fórmula de Winter");
ok(run("winter", { hco3: 12, paco2: 40 }).lvl === "warn", "Winter detecta acidosis respiratoria agregada");

// MELD 3.0: varón, bili 2, INR 1,5, Cr 1,5, Na 130, alb 3
// 4,56·ln2 + 0,82·7 − 0,24·7·ln2 + 9,09·ln1,5 + 11,14·ln1,5 + 1,85·0,5 − 1,83·0,5·ln1,5 + 6 = 22,5 → 22
near(run("meld3", { sexo: 0, bili: 2, inr: 1.5, cr: 1.5, na: 130, alb: 3 }).v, 22, 0, "MELD 3.0 caso tipo");
// el término de sexo suma 1,33 puntos a igualdad de laboratorio
ok(run("meld3", { sexo: 1, bili: 2, inr: 1.5, cr: 1.5, na: 130, alb: 3 }).v === 24, "MELD 3.0 ajuste por sexo femenino");
ok(run("meld3", { sexo: 0, bili: 1, inr: 1, cr: 1, na: 137, alb: 3.5 }).v === 6, "MELD 3.0 piso en 6");
ok(run("meld3", { sexo: 1, bili: 40, inr: 5, cr: 4, na: 120, alb: 1.5 }).v === 40, "MELD 3.0 techo en 40");
ok(run("meld3", { sexo: 0, bili: 2, inr: 1.5, cr: 1.2, na: 130, alb: 3, dial: 1 }).v >
   run("meld3", { sexo: 0, bili: 2, inr: 1.5, cr: 1.2, na: 130, alb: 3 }).v, "diálisis fuerza creatinina 3");

// Child-Pugh
ok(run("child-pugh", { bili: 1, alb: 1, inr: 1, asc: 1, enc: 1 }).u.includes("A"), "Child-Pugh clase A");
ok(run("child-pugh", { bili: 3, alb: 3, inr: 3, asc: 3, enc: 3 }).u.includes("C"), "Child-Pugh clase C");

// Glasgow-Blatchford: BUN 30 (4) + Hb 11 hombre (3) + PAS 105 (1) + melena (1) = 9
near(run("blatchford", { bun: 30, hb: 11, sexo: 1, pas: 105, mel: 1 }).v, 9, 0, "Glasgow-Blatchford");
ok(run("blatchford", { bun: 12, hb: 15, sexo: 1, pas: 130 }).v === 0, "Glasgow-Blatchford 0 = alta");

// Alvarado
ok(run("alvarado", { mig: 1, ano: 1, nau: 1, fid: 1, reb: 1, temp: 1, leu: 1, des: 1 }).v === 10, "Alvarado máximo");

// NIHSS
ok(run("nihss", { a1: 3, e1: 4, e2: 4, f1: 4, f2: 4, i: 3 }).lvl === "crit", "NIHSS grave");
ok(run("nihss", {}).v === 0, "NIHSS sin déficit");

// ABCD2
near(run("abcd2", { a: 1, b: 1, c: 2, d: 2, dm: 1 }).v, 7, 0, "ABCD2 máximo");

// 4Ts
ok(run("4ts", { t1: 2, t2: 2, t3: 2, t4: 2 }).lvl === "crit", "4Ts probabilidad alta");
ok(run("4ts", { t1: 1, t2: 1, t3: 0, t4: 1 }).lvl === "ok", "4Ts probabilidad baja");

// Centor / McIsaac: 4 criterios + niño = 5
near(run("centor", { fiebre: 1, tos: 1, aden: 1, exu: 1, edad: 1 }).v, 5, 0, "McIsaac máximo");
near(run("centor", { fiebre: 1, edad: -1 }).v, 0, 0, "McIsaac resta por edad ≥ 45");

// Pediatría: 5 años → 3*5+7 = 22 kg
near(run("ped-peso", { edad: 5 }).v, 22, 0, "peso estimado Luscombe-Owens");
ok(run("ped-peso", { edad: 5, peso: 18 }).v === 18, "usa el peso real si se ingresa");

// Apgar
ok(run("apgar", { fc: 2, resp: 2, tono: 2, irr: 2, color: 2 }).v === 10, "Apgar máximo");
ok(run("apgar", { fc: 1, resp: 0, tono: 0, irr: 0, color: 0 }).lvl === "crit", "Apgar 1 deprimido grave");

// Opioides: 40 mg oxicodona = 60 MME
near(run("opioides", { orig: 1.5, dosis: 40, dest: 1 }).v, 60, 0.01, "oxicodona 40 mg = 60 MME");
// parche fentanilo 25 µg/h = 60 MME
near(run("opioides", { orig: 2.4, dosis: 25, dest: 1 }).v, 60, 0.01, "fentanilo 25 µg/h = 60 MME");

// Goteo: 1000 mL en 480 min con macrogotero = 41.7 gotas/min
near(run("goteo", { vol: 1000, min: 480, factor: 20 }).v, 41.7, 0.1, "goteo macrogotero");

// IMC 70 kg / 175 cm = 22.86
near(run("imc", { peso: 70, talla: 175 }).v, 22.86, 0.01, "IMC");

// Superficie corporal Mosteller: 70 kg / 175 cm = 1.84
near(run("sc", { peso: 70, talla: 175 }).v, 1.84, 0.01, "superficie corporal");

// Peso predicho ARDSNet hombre 175 cm = 50 + 0.91*(175-152.4) = 70.6
near(run("peso-ideal", { talla: 175, sexo: 50 }).v, 70.6, 0.05, "peso predicho ARDSNet");

/* --- ningún cálculo debe romperse ni devolver NaN con valores plausibles --- */
for (const c of CALCS) {
  const v = {};
  for (const f of c.in) {
    if (f.type === "chk") v[f.k] = f.pts;
    else if (f.type === "sel") v[f.k] = f.o[0].v;
    else v[f.k] = f.def !== undefined ? f.def : (f.min + f.max) / 2;
  }
  let r;
  try { r = c.calc(v); } catch (e) { r = null; }
  ok(r && isFinite(r.v), `${c.id}: resultado no numérico con valores medios`);
  ok(r && typeof r.txt === "string" && r.txt.length > 0, `${c.id}: sin interpretación`);
  ok(r && ["ok", "warn", "crit", "info"].includes(r.lvl), `${c.id}: nivel inválido`);
}

console.log(`\n${CALCS.length} cálculos · ${pass} comprobaciones OK, ${fail} fallos.`);
process.exit(fail ? 1 : 0);
