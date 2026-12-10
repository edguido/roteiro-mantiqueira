const APP_NUM = 12;
const APP_VERSAO = "12 · 10 dez 2026";
const TIPOS = {
  vinicola: { rotulo: "Vinícola", cor: "var(--bordo)", hex: "#6E2639" },
  wine_bar: { rotulo: "Wine bar", cor: "var(--terracota)", hex: "#B5603A" },
  restaurante: { rotulo: "Restaurante", cor: "var(--terracota)", hex: "#B5603A" },
  queijaria: { rotulo: "Queijaria", cor: "var(--ocre)", hex: "#A97E2F" },
  azeite: { rotulo: "Azeite", cor: "var(--ocre)", hex: "#A97E2F" },
  cachoeira: { rotulo: "Cachoeira", cor: "var(--musgo)", hex: "#5E6B47" },
  mirante: { rotulo: "Mirante", cor: "var(--musgo)", hex: "#5E6B47" },
  atracao: { rotulo: "Cultura", cor: "var(--pedra)", hex: "#7A6E64" },
  hospedagem: { rotulo: "Hospedagem", cor: "var(--pedra)", hex: "#7A6E64" },
  origem: { rotulo: "Partida", cor: "var(--ink)", hex: "#2B211B" },
};
const ICON = {
  ig: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.6"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M5 16h14M6 16l1.5-5h9L18 16M7 19v-3M17 19v-3M8.5 11 10 7h4l1.5 4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
};

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("mq:" + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem("mq:" + k, JSON.stringify(v)); },
};

let DATA;
const state = {
  roteiro: store.get("roteiro", "oeste"),
  dia: store.get("dia", {}),
  feitos: store.get("feitos", {}),
  flex: store.get("flex", { dias: 4, regiao: "oeste" }),
};
const $ = (s, el = document) => el.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lugar = (id) => ({ id, ...DATA.lugares[id] });
const roteiroAtual = () => (state.roteiro === "flex" && DATA.flexivel ? montarFlex() : DATA.roteiros.find((r) => r.id === state.roteiro) || DATA.roteiros[0]);

/* ---------- Roteiro flexível: de 2 a 6 dias, montado com os dias já curados ---------- */
// Cada duração usa uma sequência de dias de data/roteiros.json ("oeste/sex", "seis/d3"...) ou um bloco próprio do flexível.
// As sequências foram escolhidas para que o fim de um dia seja o começo do seguinte (mesmas pousadas e tempos de carro).
const NUM_EXTENSO = ["", "Um", "Dois", "Três", "Quatro", "Cinco", "Seis"];
const fmtHoras = (t) => { const h = Math.floor(t / 60), m = t % 60; return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`; };
const fmtReais = (v) => "R$ " + (Math.round(v / 100) * 100).toLocaleString("pt-BR");
function regioesFlex(n) { return Object.keys(DATA.flexivel.planos).filter((k) => DATA.flexivel.planos[k][n]); }
function montarFlex() {
  const F = DATA.flexivel;
  const n = Math.min(6, Math.max(2, +state.flex.dias || 4));
  const regs = regioesFlex(n);
  const regiao = regs.includes(state.flex.regiao) ? state.flex.regiao : regs[0];
  const seq = F.planos[regiao][n];
  const dias = seq.map((ref, i) => {
    let base;
    if (ref.includes("/")) { const [rid, did] = ref.split("/"); base = DATA.roteiros.find((r) => r.id === rid).dias.find((d) => d.id === did); }
    else base = F.blocos[ref];
    return { ...base, id: "f" + (i + 1), rotulo: F.rotulos[i], origem: ref };
  });
  const minTot = dias.reduce((a, d) => a + d.paradas.reduce((b, s) => b + minutos(s.carro), 0), 0);
  // Pernoites por cidade, na ordem da viagem
  const pern = [];
  dias.forEach((d) => { if (!d.pernoite) return; const c = lugar(d.pernoite).cidade.split(",")[0]; const u = pern[pern.length - 1]; if (u && u.c === c) u.n++; else pern.push({ c, n: 1 }); });
  // O que fica de fora nas cidades por onde a viagem passa
  const incl = new Set(dias.flatMap((d) => d.paradas.map((s) => s.lugar)));
  const cidades = new Set([...incl].map((id) => lugar(id).cidade));
  const fora = [...new Set(DATA.roteiros.flatMap((r) => r.dias.flatMap((d) => d.paradas.map((s) => s.lugar))))]
    .filter((id) => !incl.has(id) && cidades.has(lugar(id).cidade) && !["origem", "hospedagem"].includes(lugar(id).tipo));
  const semanal = n === 3 ? DATA.roteiros.find((r) => r.id === regiao) : null;
  const noites = n - 1;
  const capa = (n === 6 ? DATA.roteiros.find((r) => r.id === "seis") : DATA.roteiros.find((r) => r.id === regiao))?.imagem;
  return {
    id: `flex-${regiao}-${n}`, flex: true, n, regiao, regioes: regs,
    titulo: F.titulo, subtitulo: F.subtitulo, imagem: capa,
    tituloHero: `${NUM_EXTENSO[n]} dias na Mantiqueira`,
    intro: `Saída sexta às 15h de São Paulo. Pernoites: ${pern.map((p) => `${p.c} (${p.n} ${p.n > 1 ? "noites" : "noite"})`).join(", ")}.`,
    fora: fora.map((id) => lugar(id).nome),
    noites, carro: "~" + Math.round(minTot / 60) + "h",
    custo: semanal ? semanal.custo : `${fmtReais(noites * 1500)}–${fmtReais(noites * 2150).replace("R$ ", "")}`,
    dias,
  };
}
const diaAtual = (r) => r.dias.find((d) => d.id === state.dia[r.id]) || r.dias[0];
const tipo = (t) => TIPOS[t] || TIPOS.atracao;
const isDone = (id) => !!state.feitos[id];

/* ---------- Fotos ---------- */
// Só fotos verificadas: cada lugar pode ter "imagem": { src, autor, licenca, pagina } em data/roteiros.json.
// Sem foto verificada, o app mostra uma capa ilustrada no tom do tipo de lugar (nunca uma imagem aleatória).
const ICONE_TIPO = {
  vinicola: '<path d="M8 3h8l-.5 6a3.5 3.5 0 0 1-7 0L8 3zM12 12.5V20M8.5 20h7"/>',
  wine_bar: '<path d="M8 3h8l-.5 6a3.5 3.5 0 0 1-7 0L8 3zM12 12.5V20M8.5 20h7"/>',
  restaurante: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 1-3 4-3 7h3v11"/>',
  queijaria: '<path d="M3 15 14 5l7 6v6H3v-2zM3 15h18M9 13.5h.01M14 15.5h.01M17 12.5h.01"/>',
  azeite: '<path d="M12 21c-4 0-6-4-4-8l4-8 4 8c2 4 0 8-4 8z"/>',
  cachoeira: '<path d="M4 4h16M7 4v9c0 2-1 3-1 5M12 4v12M17 4v9c0 2 1 3 1 5M4 20c2-1 4 1 6 0s4 1 6 0 4 1 4 0"/>',
  mirante: '<path d="m3 19 6-9 4 5 3-4 5 8H3z"/>',
  atracao: '<path d="M4 10 12 4l8 6M6 10v9h12v-9M10 19v-5h4v5"/>',
  hospedagem: '<path d="M3 20V9l9-5 9 5v11M3 20h18M9 20v-6h6v6"/>',
  origem: '<path d="m3 19 6-9 4 5 3-4 5 8H3z"/>',
};
function fotoHTML(img, t) {
  const cor = tipo(t).hex;
  if (img && img.src) {
    return `<div class="photo" style="--ph:${cor}33"><img src="${esc(img.src)}" alt="" loading="lazy" decoding="async" onload="this.classList.add('loaded')"></div>`;
  }
  return `<div class="photo capa" style="--ph:${cor}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE_TIPO[t] || ICONE_TIPO.mirante}</svg></div>`;
}
const CENA_SERRA = `<div class="photo cena"><svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9C9A0"/><stop offset=".55" stop-color="#C98E62"/><stop offset="1" stop-color="#8E5A3E"/></linearGradient></defs>
  <rect width="1200" height="600" fill="url(#ceu)"/><circle cx="640" cy="200" r="50" fill="#F3DDB8" opacity=".9"/>
  <path d="M0 330 140 250 260 300 420 200 560 280 700 210 860 290 1000 230 1200 300V600H0z" fill="#A4704F" opacity=".85"/>
  <path d="M0 390 180 300 330 370 480 290 640 360 800 300 980 380 1200 320V600H0z" fill="#7E4F3A"/>
  <path d="M0 450 160 390 340 440 520 380 700 450 900 400 1080 450 1200 420V600H0z" fill="#5B3A2C"/>
  <path d="M0 520 220 470 420 510 640 465 860 515 1060 480 1200 500V600H0z" fill="#3A2820"/>
</svg></div>`;
const fotoLugar = (p) => fotoHTML(p.imagem, p.tipo);
const creditoFoto = (img) => img && img.src ? `Foto: ${img.pagina ? `<a href="${esc(img.pagina)}" target="_blank" rel="noopener">${esc(img.autor || "autor")}</a>` : esc(img.autor || "")}${img.licenca ? " · " + esc(img.licenca) : ""}${img.ilustrativa ? " · paisagem da região" : ""}` : "";
function hidratarFotos() {}

/* ---------- Google Maps ---------- */
const ll = (p) => `${p.lat},${p.lng}`;
function pontosDoDia(dia) {
  const pts = [];
  dia.paradas.forEach((s) => { const p = lugar(s.lugar); const last = pts[pts.length - 1]; if (!last || ll(last) !== ll(p)) pts.push(p); });
  return pts;
}
function gmapsDir(pts) {
  if (pts.length < 2) return `https://www.google.com/maps/search/?api=1&query=${ll(pts[0])}`;
  const o = pts[0], d = pts[pts.length - 1], w = pts.slice(1, -1).slice(0, 8);
  return `https://www.google.com/maps/dir/?api=1&origin=${ll(o)}&destination=${ll(d)}${w.length ? "&waypoints=" + w.map(ll).join("%7C") : ""}&travelmode=driving`;
}
const gmapsLugar = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.nome + " " + p.cidade)}`;
const amapsLugar = (p) => `https://maps.apple.com/?q=${encodeURIComponent(p.nome)}&ll=${ll(p)}`;

/* ---------- UI: seletor ---------- */
function renderSelector() {
  const opcoes = [...DATA.roteiros, ...(DATA.flexivel ? [{ id: "flex", titulo: DATA.flexivel.titulo }] : [])];
  $("#selector").innerHTML = opcoes.map((r) =>
    `<button role="tab" aria-selected="${r.id === state.roteiro}" data-r="${r.id}">${esc(r.titulo)}</button>`).join("");
  $("#selector").onclick = (e) => {
    const b = e.target.closest("button[data-r]"); if (!b) return;
    state.roteiro = b.dataset.r; store.set("roteiro", state.roteiro);
    renderSelector(); route();
    window.scrollTo({ top: 0 });
  };
}

function progresso(lista) {
  const ids = [...new Set(lista.filter((id) => lugar(id).tipo !== "origem"))];
  const feitos = ids.filter(isDone).length;
  return { feitos, total: ids.length, pct: ids.length ? Math.round((feitos / ids.length) * 100) : 0 };
}

/* ---------- View: Roteiro ---------- */
function viewRoteiro() {
  const r = roteiroAtual();
  const dia = diaAtual(r);
  const todos = r.dias.flatMap((d) => d.paradas.map((s) => s.lugar));
  const prog = progresso(todos);
  const pern = dia.pernoite ? lugar(dia.pernoite) : null;
  const html = `
  <section class="hero">
    ${(r.imagem ? fotoHTML(r.imagem, "mirante") : CENA_SERRA)}
    <span class="photo-credit">${creditoFoto(r.imagem)}</span>
    <div class="hero-content">
      <div class="eyebrow">${esc(r.subtitulo)}</div>
      <h1>${esc(r.tituloHero || (r.titulo === "6 dias" ? "Seis dias na Mantiqueira" : r.titulo))}</h1>
      <p>${esc(r.intro)}</p>
      <div class="facts">
        <div><b>${r.noites}</b>${r.noites === 1 ? "noite" : "noites"}</div>
        <div><b>${esc(r.carro)}</b>de carro</div>
        <div><b>${esc(r.custo.replace("R$ ", "R$ "))}</b>para o casal</div>
      </div>
    </div>
  </section>
  <div class="wrap">
    ${r.flex ? flexPainel(r) : ""}
    <div class="progress-row"><div class="progress"><i style="width:${prog.pct}%"></i></div><span class="progress-label">${prog.feitos} de ${prog.total} feitos</span></div>
    <div class="daytabs" role="tablist" aria-label="Dias">
      ${r.dias.map((d) => `<button role="tab" data-d="${d.id}" aria-selected="${d.id === dia.id}">${esc(d.rotulo)}</button>`).join("")}
    </div>
    <div class="roteiro-layout">
      <div>
        <div class="day-head">
          <h2>${esc(dia.tema)}</h2>
          <a class="btn dark" href="${gmapsDir(pontosDoDia(dia))}" target="_blank" rel="noopener">${ICON.map}Google Maps</a>
          <div class="day-meta">
            <span>${ICON.car.replace("<svg", '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"')}${tempoCarroDia(dia)} de carro</span>
            ${pern ? `<span>${ICON.moon.replace("<svg", '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"')}${esc(pern.nome)}</span>` : ""}
          </div>
        </div>
        <ol class="timeline">${dia.paradas.map(stopHTML).join("")}</ol>
        ${pern ? `<button class="stay" data-lugar="${pern.id}">${fotoLugar(pern)}<div><small>Pernoite</small><strong>${esc(pern.nome)}</strong><div>${pern.nota ? `<span class="score">${String(pern.nota).replace(".", ",")}</span> <small style="display:inline;text-transform:none;letter-spacing:0">${pern.avaliacoes} avaliações no Booking</small>` : ""}</div></div></button>${altResumo(pern.cidade)}` : ""}
      </div>
      <aside class="side-map"><div id="map-mini"></div></aside>
    </div>
  </div>`;
  $("#view").innerHTML = html;
  if (r.flex) ligarFlexPainel(viewRoteiro);
  $("#view").querySelector(".daytabs").onclick = (e) => {
    const b = e.target.closest("button[data-d]"); if (!b) return;
    state.dia[r.id] = b.dataset.d; store.set("dia", state.dia); viewRoteiro();
  };
  hidratarFotos($("#view"));
  if (matchMedia("(min-width: 900px)").matches) desenharMapa("map-mini", [dia]);
}
function flexPainel(r) {
  return `<section class="flex-box" aria-label="Quantos dias você tem">
    <h3>Quantos dias você tem?</h3>
    <div class="seg flex-dias" id="flex-dias">${[2, 3, 4, 5, 6].map((n) => `<button data-n="${n}" aria-pressed="${n === r.n}" aria-label="${n} dias">${n}</button>`).join("")}<span class="flex-unid">dias</span></div>
    ${r.regioes.length > 1 ? `<small class="flex-rot">Começar por</small><div class="seg" id="flex-reg">${r.regioes.map((k) => `<button data-reg="${k}" aria-pressed="${k === r.regiao}">${esc(DATA.flexivel.regioes[k])}</button>`).join("")}</div>` : ""}
    <p class="flex-nota">${r.n - 1} ${r.n - 1 > 1 ? "noites" : "noite"}, contando a sexta. O roteiro, o mapa e as rotas se ajustam sozinhos.${r.fora.length ? ` Fica de fora nesta duração: ${esc(r.fora.join(", "))}.` : ""}</p>
  </section>`;
}
function ligarFlexPainel(redesenhar) {
  const salvar = (mud) => { state.flex = { ...state.flex, ...mud }; store.set("flex", state.flex); redesenhar(); };
  $("#flex-dias")?.addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (b) salvar({ dias: +b.dataset.n }); });
  $("#flex-reg")?.addEventListener("click", (e) => { const b = e.target.closest("[data-reg]"); if (b) salvar({ regiao: b.dataset.reg }); });
}
function minutos(txt = "") {
  const h = /(\d+)h(\d+)?/.exec(txt); const m = /(\d+)\s*min/.exec(txt);
  return h ? (+h[1]) * 60 + (+h[2] || 0) : m ? +m[1] : 0;
}
function tempoCarroDia(dia) {
  return fmtHoras(dia.paradas.reduce((a, s) => a + minutos(s.carro), 0));
}
function stopHTML(s, i) {
  const p = lugar(s.lugar); const t = tipo(p.tipo);
  const leg = s.carro ? `<li class="leg">${ICON.car}${esc(s.carro)}</li>` : "";
  if (p.tipo === "origem") {
    return `${leg}<li class="stop"><div class="stop-time">${s.hora}</div><div class="card" style="grid-template-columns:1fr;cursor:default"><div class="card-body"><span class="tag" style="--c:${t.cor}">${i === 0 ? "Partida" : "Chegada"}</span><h3>São Paulo</h3>${s.nota ? `<p class="note-line">${esc(s.nota)}</p>` : ""}</div></div></li>`;
  }
  return `${leg}<li class="stop">
    <div class="stop-time">${s.hora}</div>
    <div class="card ${isDone(p.id) ? "done" : ""}" role="button" tabindex="0" data-lugar="${p.id}">
      ${fotoLugar(p)}
      <div class="card-body">
        <span class="tag" style="--c:${t.cor}">${t.rotulo}</span>
        <h3>${esc(p.nome)}</h3>
        <p>${esc(s.nota || p.fazer || p.descricao || "")}</p>
        ${s.planoB ? `<div class="planb"><b>Plano B:</b> ${esc(s.planoB)}</div>` : ""}
      </div>
      <button class="check" aria-pressed="${isDone(p.id)}" aria-label="Marcar ${esc(p.nome)} como feito" data-check="${p.id}">${ICON.check}</button>
    </div>
  </li>`;
}

/* ---------- Rotas pelas estradas (OSRM, guardadas no aparelho para uso offline) ---------- */
const ROTA_V = "rotas1";
const rotaCache = store.get(ROTA_V, {});
async function rotaPelasEstradas(pts) {
  if (pts.length < 2) return null;
  const chave = pts.map((p) => `${p.lng},${p.lat}`).join(";");
  if (rotaCache[chave]) return rotaCache[chave];
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${chave}?overview=full&geometries=geojson&steps=false`);
    const j = await r.json();
    if (j.code !== "Ok") return null;
    const passo = Math.max(1, Math.floor(j.routes[0].geometry.coordinates.length / 1500));
    const coords = j.routes[0].geometry.coordinates.filter((_, i, a) => i % passo === 0 || i === a.length - 1).map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]);
    rotaCache[chave] = coords;
    try { store.set(ROTA_V, rotaCache); } catch {}
    return coords;
  } catch { return null; }
}

/* ---------- Mapa ---------- */
let mapas = {};
function desenharMapa(elId, dias) {
  if (!window.L) { $("#" + elId).innerHTML = '<div class="offline-map">Mapa indisponível.</div>'; return; }
  if (mapas[elId]) { mapas[elId].remove(); }
  const map = L.map(elId, { zoomControl: false, attributionControl: true });
  mapas[elId] = map;
  L.control.zoom({ position: "bottomright" }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18, className: "tiles-terra", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const bounds = [];
  const vistos = new Map();
  dias.forEach((dia) => {
    const pts = pontosDoDia(dia);
    const reta = L.polyline(pts.map((p) => [p.lat, p.lng]), { color: "#B5603A", weight: 2, opacity: .45, dashArray: "2 8", lineCap: "round" }).addTo(map);
    rotaPelasEstradas(pts).then((coords) => {
      if (!coords || !mapas[elId] || mapas[elId] !== map) return;
      map.removeLayer(reta);
      L.polyline(coords, { color: "#FFFDF9", weight: 7, opacity: .9 }).addTo(map);
      L.polyline(coords, { color: "#B5603A", weight: 4, opacity: .95 }).addTo(map);
    });
  });
  let n = 0;
  dias.forEach((dia) => dia.paradas.forEach((s) => {
    const p = lugar(s.lugar);
    const k = ll(p) + p.id;
    if (vistos.has(k)) return;
    vistos.set(k, true);
    if (p.tipo !== "origem") n++;
    const t = tipo(p.tipo);
    const icon = L.divIcon({ className: "", html: `<div class="pin" style="--c:${t.hex}"><span>${p.tipo === "origem" ? "SP" : n}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30], popupAnchor: [0, -28] });
    L.marker([p.lat, p.lng], { icon, title: p.nome }).addTo(map)
      .bindPopup(`<div class="popup"><b>${esc(p.nome)}</b>${esc(p.cidade)}<br>${p.tipo !== "origem" ? `<a href="#/lugar/${p.id}">Ver ficha →</a>` : ""}</div>`);
    bounds.push([p.lat, p.lng]);
  }));
  if (bounds.length) map.fitBounds(bounds, { padding: [40, 40] });
}
function viewMapa() {
  const r = roteiroAtual();
  let sel = store.get("mapaDia:" + r.id, "todos");
  if (!r.dias.some((d) => d.id === sel)) sel = "todos";
  const dias = sel === "todos" ? r.dias : r.dias.filter((d) => d.id === sel);
  $("#view").innerHTML = `<div class="wrap">
    <h2 class="section-title">Mapa · ${esc(r.flex ? `${r.n} dias` : r.titulo)}</h2>
    ${r.flex ? flexPainel(r) : ""}
    <div class="map-tools">
      <select id="map-dia" aria-label="Escolha o dia">
        <option value="todos">Roteiro inteiro</option>
        ${r.dias.map((d) => `<option value="${d.id}" ${d.id === sel ? "selected" : ""}>${esc(d.rotulo)} · ${esc(d.tema)}</option>`).join("")}
      </select>
      ${dias.map((d) => `<a class="btn ${dias.length === 1 ? "primary" : ""}" href="${gmapsDir(pontosDoDia(d))}" target="_blank" rel="noopener">${ICON.map}${dias.length === 1 ? "Abrir no Google Maps" : esc(d.rotulo)}</a>`).join("")}
      <button class="btn" id="kml">Exportar KML</button>
    </div>
    <div id="map" role="region" aria-label="Mapa do roteiro"></div>
    <p class="lede" style="margin-top:12px;font-size:13px">O traçado segue as estradas e fica guardado no aparelho para usar sem internet. Sem conexão na primeira vez, aparece uma linha pontilhada entre as paradas. O KML importa todos os pontos no Google My Maps.</p>
  </div>`;
  if (r.flex) ligarFlexPainel(viewMapa);
  $("#map-dia").onchange = (e) => { store.set("mapaDia:" + r.id, e.target.value); viewMapa(); };
  $("#kml").onclick = () => exportarKML(r);
  desenharMapa("map", dias);
}
function exportarKML(r) {
  const pl = (p) => `<Placemark><name>${esc(p.nome)}</name><description>${esc((tipo(p.tipo).rotulo) + " · " + p.cidade + (p.descricao ? " — " + p.descricao : ""))}</description><Point><coordinates>${p.lng},${p.lat},0</coordinates></Point></Placemark>`;
  const folders = r.dias.map((d) => `<Folder><name>${esc(d.rotulo + " · " + d.tema)}</name>${pontosDoDia(d).map(pl).join("")}
    <Placemark><name>Trajeto ${esc(d.rotulo)}</name><LineString><tessellate>1</tessellate><coordinates>${pontosDoDia(d).map((p) => `${p.lng},${p.lat},0`).join(" ")}</coordinates></LineString></Placemark></Folder>`).join("");
  const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Mantiqueira · ${esc(r.flex ? `${r.n} dias` : r.titulo)}</name>${folders}</Document></kml>`;
  baixar(`mantiqueira-${r.id}.kml`, kml, "application/vnd.google-earth.kml+xml");
}
function baixar(nome, conteudo, tipoMime) {
  const blob = new Blob([conteudo], { type: tipoMime });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- Lugares ---------- */
/* ---------- Alternativas de hospedagem e restaurantes ---------- */
function altDaCidade(cidade) {
  const c = (cidade || "").split(",")[0].trim().toLowerCase();
  return (DATA.alternativas || []).find((a) => a.cidade.toLowerCase().split(/,| e /).map((x) => x.trim()).includes(c));
}
// Vinícolas: as que servem comida (almoço, restaurante, piquenique) vêm primeiro
const COMIDA_RE = /almo|restaurante|piquenique|menu|harmoniz/i;
const temComida = (v) => v.experiencias.some((x) => COMIDA_RE.test(x));
const vinOrdenadas = (a) => [...(a.vinicolas || [])].sort((x, y) => temComida(y) - temComida(x));
function vinCard(v, cidadeBusca) {
  const gmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.nome.split(" · ")[0] + " " + (v.local || cidadeBusca))}`;
  const exp = v.experiencias.map((x) => `<span class="exp${COMIDA_RE.test(x) ? " food" : ""}">${esc(x)}</span>`).join("");
  return `<article class="alt-item vin-item${temComida(v) ? " com-comida" : ""}">
    <div class="exp-row">${exp}</div>
    <div class="alt-top"><strong>${esc(v.nome)}</strong></div>
    ${v.local ? `<small>${esc(v.local)}</small>` : ""}
    <div class="vin-mesa"><span>${temComida(v) ? "À mesa" : "Na visita"}</span>${esc(v.comida)}</div>
    ${v.desc ? `<p>${esc(v.desc)}</p>` : ""}
    <dl class="vin-info">
      ${v.preco ? `<dt>Preço</dt><dd>${esc(v.preco)}</dd>` : ""}
      ${v.quando ? `<dt>Quando</dt><dd>${esc(v.quando)}</dd>` : ""}
      ${v.reserva ? `<dt>Reserva</dt><dd>${esc(v.reserva)}</dd>` : ""}
      ${v.endereco ? `<dt>Endereço</dt><dd>${esc(v.endereco)}</dd>` : ""}
      ${v.acesso ? `<dt>Acesso</dt><dd>${esc(v.acesso)}</dd>` : ""}
    </dl>
    <div class="btn-row">
      <a class="btn" href="${gmaps}" target="_blank" rel="noopener">${ICON.map}Mapa</a>
      ${v.links?.reserva ? `<a class="btn" href="${esc(v.links.reserva)}" target="_blank" rel="noopener">${ICON.link}Reservar</a>` : ""}
      ${v.links?.site ? `<a class="btn" href="${esc(v.links.site)}" target="_blank" rel="noopener">${ICON.link}Site</a>` : ""}
      ${v.links?.instagram ? `<a class="btn" href="${esc(v.links.instagram)}" target="_blank" rel="noopener">${ICON.ig}Instagram</a>` : ""}
    </div>
  </article>`;
}
// Resumo das alternativas da cidade do pernoite, direto no roteiro do dia
function altResumo(cidade) {
  const a = altDaCidade(cidade); if (!a) return "";
  const nome = esc(a.cidade.split(",")[0]);
  const vins = vinOrdenadas(a);
  const vs = vins.slice(0, 3).map((v) => `<li><span>${esc(v.nome.split(" · ")[0])}</span>${temComida(v) ? `<span class="exp food">${esc(v.experiencias[0])}</span>` : ""}</li>`).join("");
  const hs = a.hospedagem.slice(0, 3).map((h) => `<li><span>${esc(h.nome)}</span><span class="score">${String(h.nota).replace(".", ",")}</span></li>`).join("");
  const rs = a.restaurantes.slice(0, 3).map((r) => `<li><span>${esc(r.nome)}</span></li>`).join("");
  return `<section class="alt-box">
    <h3>Outras opções em ${nome}</h3>
    <div class="alt-cols">
      <div><small>Pousadas (Booking acima de 9)</small><ul>${hs}</ul></div>
      ${rs ? `<div><small>Restaurantes</small><ul>${rs}</ul></div>` : ""}
      ${vs ? `<div class="alt-vin"><small>Vinícolas com mesa</small><ul>${vs}</ul></div>` : ""}
    </div>
    <button class="btn dark" data-altlink="${a.id}">Ver todas: ${a.hospedagem.length} pousadas, ${a.restaurantes.length} restaurantes${vins.length ? ` e ${vins.length} ${vins.length > 1 ? "vinícolas" : "vinícola"}` : ""}</button>
  </section>`;
}
function viewAlternativas() {
  const alts = DATA.alternativas || [];
  const atual = alts.find((a) => a.id === store.get("altCidade")) || alts[0];
  const cidadeNome = atual.cidade.split(",")[0];
  const booking = (h) => `https://www.booking.com/searchresults.pt-br.html?ss=${encodeURIComponent(h.nome + ", " + atual.cidade.split(" e ")[0])}`;
  const gmaps = (r) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.nome + " " + atual.cidade.split(" e ")[0])}`;
  return `
    <p class="lede">Opções extras por cidade, para trocar a pousada ou o jantar. Hospedagens só com nota acima de 9 no Booking. Notas e preços são de dezembro de 2026: confira na hora de reservar.</p>
    <div class="chips" id="alt-cidades">${alts.map((a) => `<button data-alt="${a.id}" aria-pressed="${a.id === atual.id}">${esc(a.cidade.split(",")[0])}</button>`).join("")}</div>
    <h3 class="alt-h">Onde ficar em ${esc(cidadeNome)}</h3>
    <div class="alt-list">${atual.hospedagem.map((h) => `<article class="alt-item">
      <div class="alt-top"><strong>${esc(h.nome)}</strong><span class="score">${String(h.nota).replace(".", ",")}</span></div>
      <small>${h.avaliacoes} avaliações no Booking · ${esc(h.preco)}${h.preco.startsWith("a partir") ? " por noite (casal)" : ""}</small>
      ${h.obs ? `<p>${esc(h.obs)}</p>` : ""}
      <div class="btn-row"><a class="btn" href="${booking(h)}" target="_blank" rel="noopener">${ICON.link}Ver no Booking</a></div>
    </article>`).join("")}</div>
    <h3 class="alt-h">Onde comer em ${esc(cidadeNome)}</h3>
    ${atual.restaurantes.length ? `<div class="alt-list">${atual.restaurantes.map((r) => `<article class="alt-item">
      <div class="alt-top"><strong>${esc(r.nome)}</strong>${r.nota ? `<small class="alt-nota">${esc(r.nota)}</small>` : ""}</div>
      <p>${esc(r.desc)}</p>
      <div class="btn-row">
        <a class="btn" href="${gmaps(r)}" target="_blank" rel="noopener">${ICON.map}Mapa</a>
        ${r.links?.site ? `<a class="btn" href="${esc(r.links.site)}" target="_blank" rel="noopener">${ICON.link}Site</a>` : ""}
        ${r.links?.instagram ? `<a class="btn" href="${esc(r.links.instagram)}" target="_blank" rel="noopener">${ICON.ig}Instagram</a>` : ""}
      </div>
    </article>`).join("")}</div>` : `<p class="lede">Em Alagoa as melhores refeições já estão no roteiro (Dona Inês e as queijarias).</p>`}
    <h3 class="alt-h">Outras vinícolas perto de ${esc(cidadeNome)}</h3>
    ${vinOrdenadas(atual).length ? `<p class="lede">Primeiro as que servem comida (almoço, restaurante ou piquenique). Preços e horários de dezembro de 2026: confirme ao reservar.</p>
    <div class="alt-list">${vinOrdenadas(atual).map((v) => vinCard(v, atual.cidade.split(" e ")[0])).join("")}</div>`
      : `<p class="lede">Não achamos outra vinícola aberta à visitação perto de Alagoa e Maria da Fé além da Lorenzo, que já está no roteiro.</p>`}`;
}
function viewLugares() {
  const aba = store.get("lugaresAba", "roteiro");
  if (aba === "alt") {
    $("#view").innerHTML = `<div class="wrap">
      <h2 class="section-title">Lugares</h2>
      <div class="seg" id="lug-aba"><button data-aba="roteiro" aria-pressed="false">Do roteiro</button><button data-aba="alt" aria-pressed="true">Alternativas</button></div>
      ${viewAlternativas()}
    </div>`;
    $("#lug-aba").onclick = (e) => { const b = e.target.closest("[data-aba]"); if (b) { store.set("lugaresAba", b.dataset.aba); viewLugares(); } };
    $("#alt-cidades").onclick = (e) => { const b = e.target.closest("[data-alt]"); if (b) { store.set("altCidade", b.dataset.alt); viewLugares(); } };
    return;
  }
  const filtro = store.get("filtroTipo", "todos");
  const q = (store.get("busca", "") || "").toLowerCase();
  const tiposUsados = [...new Set(Object.values(DATA.lugares).map((l) => l.tipo))].filter((t) => t !== "origem");
  const lista = Object.keys(DATA.lugares).map(lugar).filter((p) => p.tipo !== "origem")
    .filter((p) => filtro === "todos" || p.tipo === filtro)
    .filter((p) => !q || (p.nome + " " + p.cidade + " " + tipo(p.tipo).rotulo).toLowerCase().includes(q));
  $("#view").innerHTML = `<div class="wrap">
    <h2 class="section-title">Lugares</h2>
    <div class="seg" id="lug-aba"><button data-aba="roteiro" aria-pressed="true">Do roteiro</button><button data-aba="alt" aria-pressed="false">Alternativas</button></div>
    <p class="lede">Todas as vinícolas, queijarias, cachoeiras, restaurantes e pousadas dos três roteiros.</p>
    <input class="search" type="search" placeholder="Buscar por nome, cidade ou tipo" value="${esc(store.get("busca", ""))}" id="busca">
    <div class="chips">
      <button data-t="todos" aria-pressed="${filtro === "todos"}">Todos</button>
      ${tiposUsados.map((t) => `<button data-t="${t}" aria-pressed="${filtro === t}">${tipo(t).rotulo}</button>`).join("")}
    </div>
    <div class="grid">${lista.map((p) => `<button class="tile" data-lugar="${p.id}">${fotoLugar(p)}<div class="t"><span class="tag" style="--c:${tipo(p.tipo).cor}">${tipo(p.tipo).rotulo}${isDone(p.id) ? " · feito" : ""}</span><h3>${esc(p.nome)}</h3><small>${esc(p.cidade)}</small></div></button>`).join("")}</div>
  </div>`;
  $("#busca").oninput = (e) => { store.set("busca", e.target.value); clearTimeout(viewLugares.t); viewLugares.t = setTimeout(() => { viewLugares(); const b = $("#busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); };
  $("#lug-aba").onclick = (e) => { const b = e.target.closest("[data-aba]"); if (b) { store.set("lugaresAba", b.dataset.aba); viewLugares(); } };
  $(".chips").onclick = (e) => { const b = e.target.closest("button[data-t]"); if (!b) return; store.set("filtroTipo", b.dataset.t); viewLugares(); };
  hidratarFotos($("#view"));
}

/* ---------- Mais ---------- */
function viewMais() {
  const pendentes = {};
  DATA.roteiros.forEach((r) => r.dias.forEach((d) => d.paradas.forEach((s) => {
    const p = lugar(s.lugar); if (p.tipo === "origem" || p.tipo === "hospedagem" || isDone(p.id)) return;
    (pendentes[r.titulo] ||= new Set()).add(p.nome);
  })));
  $("#view").innerHTML = `<div class="wrap">
    <h2 class="section-title">Mais</h2>
    <div class="list">
      <button id="exp">Fazer backup<small>Salva as marcações num arquivo para passar ao iPad</small></button>
      <label for="imp">Restaurar backup<small>Escolha o arquivo salvo</small><input type="file" id="imp" accept="application/json" class="sr-only"></label>
      <button id="reset">Limpar marcações de feito</button>
    </div>
    <h3 class="section-title" style="font-size:32px">Para a próxima viagem</h3>
    <p class="lede">O que ainda não foi marcado como feito.</p>
    <div class="pending">${Object.entries(pendentes).map(([k, v]) => `<h4>${esc(k)}</h4><ul>${[...v].map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`).join("") || "<p>Tudo feito. Hora de planejar a próxima.</p>"}</div>
    <h3 class="section-title" style="font-size:32px">Em breve</h3>
    <p class="lede">Previsão do tempo, controle de gastos, reservas e contatos, e o diário de vinhos e queijos entram na versão completa.</p>
    <h3 class="section-title" style="font-size:32px">Versão do app</h3>
    <div class="list">
      <div style="padding:16px 18px;font-size:15px">Versão ${APP_VERSAO}</div>
      <button id="atualizar">Forçar atualização<small>Apaga o cache do app e baixa a versão mais nova. Suas marcações de feito continuam salvas.</small></button>
    </div>
    <h3 class="section-title" style="font-size:32px">Créditos</h3>
    <p class="lede">Fotos apenas quando verificadas, com autor e licença; os demais lugares usam uma capa ilustrada. Mapa © OpenStreetMap; rotas calculadas pelo OSRM. Conteúdo: matérias da CNN Viagem &amp; Gastronomia, Elle, Catraca Livre, Melhores Destinos e Booking. Preços e notas de novembro de 2026.</p>
  </div>`;
  $("#exp").onclick = () => baixar("mantiqueira-backup.json", JSON.stringify({ feitos: state.feitos, dia: state.dia, roteiro: state.roteiro }, null, 2), "application/json");
  $("#imp").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); state.feitos = j.feitos || {}; store.set("feitos", state.feitos); toast("Backup restaurado"); viewMais(); } catch { toast("Arquivo inválido"); }
  };
  $("#atualizar").onclick = () => forcarAtualizacao("#/mais");
  $("#reset").onclick = () => { if (confirm("Limpar todas as marcações de feito?")) { state.feitos = {}; store.set("feitos", {}); viewMais(); } };
}

/* ---------- Ficha ---------- */
/* Instagram oficial: embed do próprio Instagram, só com internet (nada é copiado nem guardado offline) */
function igEmbedURL(p) {
  if (p.instagramPost) return p.instagramPost.replace(/\/?$/, "/") + "embed/captioned/";
  return p.links.instagram.replace(/\/?$/, "/") + "embed/";
}
function igBloco(p) {
  if (!p.links?.instagram) return "";
  const handle = p.links.instagram.replace(/\/$/, "").split("/").pop();
  const corpo = navigator.onLine
    ? `<iframe class="ig-frame" src="${esc(igEmbedURL(p))}" loading="lazy" title="Instagram de ${esc(p.nome)}" referrerpolicy="strict-origin-when-cross-origin" allowtransparency="true"></iframe>`
    : `<p class="ig-off">Sem internet agora. As publicações aparecem aqui quando você estiver online.</p>`;
  return `<section class="ig"><h3>${ICON.ig}<span>Instagram oficial · @${esc(handle)}</span></h3>${corpo}</section>`;
}
function abrirFicha(id) {
  const p = lugar(id); if (!p.nome) return;
  const t = tipo(p.tipo);
  const linhas = [["O que fazer", p.fazer], ["Preço", p.preco], ["Reserva", p.reserva], ["Horário", p.horario], ["Endereço", p.endereco], ["Acesso", p.acesso]].filter(([, v]) => v);
  const sheet = $("#sheet");
  sheet.innerHTML = `<div class="scrim" data-close></div>
    <div class="panel" role="document">
      <div class="gallery">${fotoLugar(p)}<button class="close" data-close aria-label="Fechar">${ICON.close}</button></div>
      <div class="ficha">
        <span class="tag" style="--c:${t.cor}">${t.rotulo}</span>
        <h2>${esc(p.nome)}</h2>
        <p class="city">${esc(p.cidade)}${p.nota ? ` · <span class="score">${String(p.nota).replace(".", ",")}</span> ${p.avaliacoes} avaliações no Booking` : ""}</p>
        ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ""}
        <div class="btn-row">
          <button class="btn ${isDone(p.id) ? "" : "primary"}" data-check="${p.id}" aria-pressed="${isDone(p.id)}">${ICON.check.replace("<svg", '<svg')}${isDone(p.id) ? "Feito" : "Marcar como feito"}</button>
          <a class="btn" href="${gmapsLugar(p)}" target="_blank" rel="noopener">${ICON.map}Google Maps</a>
          <a class="btn" href="${amapsLugar(p)}" target="_blank" rel="noopener">Apple Maps</a>
          ${p.links?.site ? `<a class="btn" href="${esc(p.links.site)}" target="_blank" rel="noopener">${ICON.link}Site oficial</a>` : `<a class="btn" href="https://www.google.com/search?q=${encodeURIComponent(p.nome + " " + p.cidade)}" target="_blank" rel="noopener">${ICON.link}Buscar site</a>`}
          ${p.links?.instagram ? `<a class="btn" href="${esc(p.links.instagram)}" target="_blank" rel="noopener">${ICON.ig}Ver no Instagram</a>` : ""}
          ${p.telefone ? `<a class="btn" href="tel:${p.telefone}">${ICON.phone}Ligar</a>` : ""}
        </div>
        ${linhas.length ? `<dl class="info">${linhas.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        ${igBloco(p)}
        ${p.precisao && p.precisao !== "exata" ? `<p class="credit-line">Localização no mapa ${p.precisao === "cidade" ? "pelo centro da cidade" : "aproximada"}.</p>` : ""}
        ${p.imagem ? `<p class="credit-line">${creditoFoto(p.imagem)}</p>` : ""}
      </div>
    </div>`;
  sheet.classList.add("open"); sheet.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  hidratarFotos(sheet);
  setTimeout(() => $(".close", sheet)?.focus(), 50);
}
function fecharFicha() {
  const sheet = $("#sheet"); if (!sheet.classList.contains("open")) return;
  sheet.classList.remove("open"); sheet.setAttribute("aria-hidden", "true"); document.body.style.overflow = "";
  if (location.hash.startsWith("#/lugar/")) history.replaceState(null, "", "#/" + (store.get("tab", "roteiro")));
}

/* ---------- Eventos globais ---------- */
document.addEventListener("click", (e) => {
  const al = e.target.closest("[data-altlink]");
  if (al) { store.set("lugaresAba", "alt"); store.set("altCidade", al.dataset.altlink); location.hash = "#/lugares"; return; }
  const chk = e.target.closest("[data-check]");
  if (chk) {
    e.stopPropagation();
    const id = chk.dataset.check;
    if (state.feitos[id]) delete state.feitos[id]; else state.feitos[id] = new Date().toISOString().slice(0, 10);
    store.set("feitos", state.feitos);
    toast(state.feitos[id] ? "Marcado como feito" : "Desmarcado");
    const sheetOpen = $("#sheet").classList.contains("open");
    route(true);
    if (sheetOpen) abrirFicha(id);
    return;
  }
  if (e.target.closest("[data-close]")) { fecharFicha(); return; }
  const card = e.target.closest("[data-lugar]");
  if (card) { abrirFicha(card.dataset.lugar); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") fecharFicha();
  if ((e.key === "Enter" || e.key === " ") && e.target.matches(".card[data-lugar]")) { e.preventDefault(); abrirFicha(e.target.dataset.lugar); }
});
function toast(msg) {
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 1800);
}

/* ---------- Rotas ---------- */
function route(keepScroll) {
  const y = window.scrollY;
  const h = location.hash || "#/roteiro";
  const [, tab, arg] = h.split("/");
  if (tab === "lugar" && arg) { abrirFicha(arg); return; }
  fecharFicha();
  const views = { roteiro: viewRoteiro, mapa: viewMapa, lugares: viewLugares, mais: viewMais };
  const fn = views[tab] || viewRoteiro;
  store.set("tab", views[tab] ? tab : "roteiro");
  document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.tab === (views[tab] ? tab : "roteiro")));
  fn();
  if (keepScroll) window.scrollTo(0, y);
}

/* ---------- Atualização ---------- */
// Apaga service worker e cache do app e recarrega da rede. As marcações de feito (localStorage) continuam.
async function forcarAtualizacao(hash) {
  try {
    const regs = await navigator.serviceWorker?.getRegistrations?.() || [];
    await Promise.all(regs.map((r) => r.unregister()));
    const ks = await caches.keys(); await Promise.all(ks.filter((k) => k !== "mq-tiles" && k !== "mq-img").map((k) => caches.delete(k)));
    ["mq:fotos", "mq:fotos2"].forEach((k) => localStorage.removeItem(k));
  } catch {}
  location.replace(location.pathname + "?v=" + Date.now() + (hash || location.hash || ""));
}
// Confere na rede (sem cache) se há versão mais nova publicada; se houver, atualiza sozinho uma vez
async function conferirVersao() {
  if (!navigator.onLine) return;
  try {
    const j = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json());
    if (j.versao > APP_NUM && localStorage.getItem("mq:auto-atualizou") !== String(j.versao)) {
      localStorage.setItem("mq:auto-atualizou", String(j.versao));
      toast("Atualizando para a versão " + j.versao + "…");
      setTimeout(() => forcarAtualizacao(), 600);
    }
  } catch {}
}

async function init() {
  DATA = await fetch("data/roteiros.json", { cache: "no-cache" }).then((r) => r.json());
  renderSelector();
  window.addEventListener("hashchange", () => route());
  route();
  if ("serviceWorker" in navigator) {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => reg.update()).catch(() => {});
    // Quando uma versão nova do app assume, recarrega uma vez para mostrar a atualização
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (tinha && !sessionStorage.getItem("mq:reloaded")) { sessionStorage.setItem("mq:reloaded", "1"); location.reload(); } });
  }
  conferirVersao();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") conferirVersao(); });
}
init();
