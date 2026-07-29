/* =============================================================================
   Update Calc — interfaz (un solo motor de render para todos los cálculos)
   ============================================================================= */
const $ = (s) => document.querySelector(s);
const LS = "updatecalc.v1";

const st = { q: "", cat: null, id: null, fav: [], vals: {} };

function load() {
  try { Object.assign(st, JSON.parse(localStorage.getItem(LS) || "{}"), { q: "", cat: null, id: null }); }
  catch (e) { /* almacenamiento corrupto: se ignora y se parte limpio */ }
}
function save() {
  localStorage.setItem(LS, JSON.stringify({ fav: st.fav, vals: st.vals }));
}
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 1900);
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ------------------------------- listado ---------------------------------- */
function matches(c) {
  if (st.cat && c.cat !== st.cat) return false;
  if (!st.q) return true;
  const q = norm(st.q);
  return norm(c.name + " " + c.desc + " " + c.cat + " " + c.id).includes(q);
}

function renderCats() {
  const usadas = CATS.filter((c) => CALCS.some((x) => x.cat === c));
  $("#cats").innerHTML = usadas
    .map((c) => `<button class="cat${st.cat === c ? " on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`)
    .join("");
}

function renderList() {
  const hits = CALCS.filter(matches);
  const favs = hits.filter((c) => st.fav.includes(c.id));
  const resto = hits.filter((c) => !st.fav.includes(c.id));
  const row = (c) => `<button class="item" data-id="${c.id}">
      <span class="nm"><b>${esc(c.name)}</b><span>${esc(c.cat)}</span></span>
      ${st.fav.includes(c.id) ? '<span class="star">★</span>' : ""}
    </button>`;
  let html = "";
  if (favs.length) html += `<div class="group">Favoritos</div>` + favs.map(row).join("");
  if (resto.length) html += (favs.length ? `<div class="group">Todos los cálculos (${CALCS.length})</div>` : "") + resto.map(row).join("");
  if (!hits.length) html = `<p class="empty">Sin resultados para «${esc(st.q)}».</p>`;
  $("#list").innerHTML = html;
}

/* ------------------------------- detalle ---------------------------------- */
function calcById(id) { return CALCS.find((c) => c.id === id); }

function fieldHtml(f, saved) {
  const val = saved && saved[f.k] !== undefined ? saved[f.k] : f.def;
  if (f.type === "chk") {
    const on = Number(val) > 0;
    return `<label class="chkrow${on ? " on" : ""}" data-k="${f.k}">
      <input type="checkbox" data-k="${f.k}"${on ? " checked" : ""}>
      <span>${esc(f.l)}</span><span class="pts">${f.pts > 0 ? "+" : ""}${f.pts}</span>
    </label>`;
  }
  if (f.type === "sel") {
    return `<div class="field"><label for="f-${f.k}">${esc(f.l)}</label>
      <select id="f-${f.k}" data-k="${f.k}">
        ${f.o.map((o) => `<option value="${o.v}"${String(o.v) === String(val) ? " selected" : ""}>${esc(o.l)}</option>`).join("")}
      </select></div>`;
  }
  const ui = saved && saved[f.k + "__u"] !== undefined ? Number(saved[f.k + "__u"]) : 0;
  const unidad = f.conv
    ? `<select class="unit" data-uk="${f.k}">${f.conv.map((u, i) => `<option value="${i}"${i === ui ? " selected" : ""}>${esc(u.l)}</option>`).join("")}</select>`
    : f.u ? `<span class="uf">${esc(f.u)}</span>` : "";
  return `<div class="field">
    <label for="f-${f.k}">${esc(f.l)}${f.opt ? " <span class=\"pts\">(opcional)</span>" : ""}</label>
    <div class="inrow">
      <input type="number" inputmode="decimal" id="f-${f.k}" data-k="${f.k}"
        step="${f.step || 1}" value="${val !== undefined ? val : ""}" placeholder="—">
      ${unidad}
    </div>
    ${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ""}
  </div>`;
}

function openCalc(id) {
  const c = calcById(id);
  if (!c) return;
  st.id = id;
  $("#title").textContent = c.name;
  $("#subtitle").textContent = c.cat;
  $("#btn-back").classList.remove("hidden");
  $("#btn-fav").classList.remove("hidden");
  $("#btn-fav").textContent = st.fav.includes(id) ? "★" : "☆";
  $("#btn-fav").classList.toggle("on", st.fav.includes(id));
  $("#calc-head").innerHTML = `<p>${esc(c.desc)}</p>`;
  $("#form").innerHTML = c.in.map((f) => fieldHtml(f, st.vals[id])).join("");
  $("#ref").innerHTML = c.ref && c.ref.t
    ? `Referencia: ${c.ref.url ? `<a href="${esc(c.ref.url)}" target="_blank" rel="noopener">${esc(c.ref.t)}</a>` : esc(c.ref.t)}`
    : "";
  $("#screen-list").classList.remove("active");
  $("#screen-calc").classList.add("active");
  window.scrollTo(0, 0);
  compute();
}

function closeCalc() {
  st.id = null;
  $("#title").textContent = "Update Calc";
  $("#subtitle").textContent = "Calculadora clínica";
  $("#btn-back").classList.add("hidden");
  $("#btn-fav").classList.add("hidden");
  $("#screen-calc").classList.remove("active");
  $("#screen-list").classList.add("active");
  renderList();
}

/* Lee el formulario: devuelve valores canónicos y marca campos fuera de rango. */
function readForm(c) {
  const v = {}, crudos = {};
  let faltan = 0;
  for (const f of c.in) {
    const el = $(`#f-${f.k}`) || document.querySelector(`[data-k="${f.k}"]`);
    if (f.type === "chk") {
      const on = document.querySelector(`input[type=checkbox][data-k="${f.k}"]`).checked;
      v[f.k] = on ? f.pts : 0;
      crudos[f.k] = v[f.k];
      continue;
    }
    if (f.type === "sel") {
      v[f.k] = Number(el.value);
      crudos[f.k] = el.value;
      continue;
    }
    const raw = el.value.trim().replace(",", ".");
    if (raw === "") { if (!f.opt) faltan++; v[f.k] = NaN; el.classList.remove("bad"); continue; }
    let n = Number(raw);
    crudos[f.k] = raw;
    if (f.conv) {
      const us = document.querySelector(`select.unit[data-uk="${f.k}"]`);
      const i = us ? Number(us.value) : 0;
      crudos[f.k + "__u"] = i;
      n = n * f.conv[i].f;
    }
    const fuera = isNaN(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max);
    el.classList.toggle("bad", fuera);
    if (isNaN(n) && !f.opt) faltan++;
    v[f.k] = n;
  }
  return { v, faltan, crudos };
}

function compute() {
  const c = calcById(st.id);
  if (!c) return;
  const { v, faltan, crudos } = readForm(c);
  st.vals[c.id] = crudos; save();

  if (faltan) {
    $("#result").innerHTML = `<div class="waiting">Completa ${faltan} campo${faltan > 1 ? "s" : ""} para ver el resultado.</div>`;
    compute._last = null;
    return;
  }
  let r;
  try { r = c.calc(v); } catch (e) { r = null; }
  if (!r || !isFinite(r.v)) {
    $("#result").innerHTML = `<div class="waiting">Los valores ingresados no permiten calcular un resultado.</div>`;
    compute._last = null;
    return;
  }
  const num = r.v.toFixed(r.d === undefined ? 1 : r.d).replace(".", ",");
  $("#result").innerHTML = `<div class="rcard ${r.lvl || "info"}">
      <div><span class="big">${num}</span><span class="un">${esc(r.u || "")}</span></div>
      <div class="txt">${esc(r.txt || "")}</div>
      ${r.extra && r.extra.length ? `<ul class="extras">${r.extra.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join("")}</ul>` : ""}
    </div>`;
  compute._last = `${c.name}: ${num} ${r.u || ""}\n${r.txt || ""}` +
    (r.extra ? "\n" + r.extra.map(([a, b]) => `· ${a}: ${b}`).join("\n") : "") +
    `\n\n(Update Calc — verificar con juicio clínico)`;
}

/* ------------------------------- eventos ---------------------------------- */
document.addEventListener("input", (e) => {
  if (e.target.id === "q") { st.q = e.target.value; renderList(); return; }
  if (st.id && e.target.closest("#screen-calc")) compute();
});
document.addEventListener("change", (e) => {
  if (st.id && e.target.closest("#screen-calc")) {
    const row = e.target.closest(".chkrow");
    if (row) row.classList.toggle("on", e.target.checked);
    compute();
  }
});
document.addEventListener("click", (e) => {
  const item = e.target.closest(".item");
  if (item) return openCalc(item.dataset.id);
  const cat = e.target.closest(".cat");
  if (cat) { st.cat = st.cat === cat.dataset.cat ? null : cat.dataset.cat; renderCats(); renderList(); }
});
$("#btn-back").onclick = closeCalc;
$("#btn-fav").onclick = () => {
  const i = st.fav.indexOf(st.id);
  if (i >= 0) st.fav.splice(i, 1); else st.fav.push(st.id);
  save();
  $("#btn-fav").textContent = st.fav.includes(st.id) ? "★" : "☆";
  $("#btn-fav").classList.toggle("on", st.fav.includes(st.id));
  toast(i >= 0 ? "Quitado de favoritos" : "Agregado a favoritos");
};
$("#btn-reset").onclick = () => {
  delete st.vals[st.id]; save();
  openCalc(st.id);
};
$("#btn-copy").onclick = async () => {
  if (!compute._last) return toast("Aún no hay resultado");
  try {
    if (navigator.share) await navigator.share({ text: compute._last });
    else { await navigator.clipboard.writeText(compute._last); toast("Resultado copiado"); }
  } catch (e) { /* el usuario canceló el diálogo de compartir */ }
};
$("#btn-info").onclick = () => {
  alert("Update Calc — calculadora clínica de bolsillo\n\n" + CALCS.length +
    " cálculos con referencia bibliográfica. Funciona sin conexión una vez instalada.\n\n" +
    "Herramienta de apoyo: no reemplaza el juicio clínico ni la evaluación del paciente. " +
    "Verificar siempre las dosis antes de administrar.\n\nUpdate Capacitación · Osvaldo Campos");
};
window.addEventListener("popstate", () => { if (st.id) closeCalc(); });

/* instalación PWA */
let deferred = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); deferred = e; $("#btn-install").classList.remove("hidden");
});
$("#btn-install").onclick = async () => {
  if (!deferred) return toast("En iPhone: Compartir → Agregar a inicio");
  deferred.prompt(); await deferred.userChoice;
  deferred = null; $("#btn-install").classList.add("hidden");
};

/* ------------------------------- arranque --------------------------------- */
load();
renderCats();
renderList();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
