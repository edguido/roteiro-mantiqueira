const APP_VERSAO = "3 · 6 dez 2026";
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
};
const $ = (s, el = document) => el.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lugar = (id) => ({ id, ...DATA.lugares[id] });
const roteiroAtual = () => DATA.roteiros.find((r) => r.id === state.roteiro) || DATA.roteiros[0];
const diaAtual = (r) => r.dias.find((d) => d.id === state.dia[r.id]) || r.dias[0];
const tipo = (t) => TIPOS[t] || TIPOS.atracao;
const isDone = (id) => !!state.feitos[id];

/* ---------- Fotos (Wikimedia Commons, licenças livres) ---------- */
// Cada foto tenta, em ordem: termo do lugar, cidade, região e tipo. A busca roda no aparelho.
const FOTO_V = "fotos2";
const fotoCache = store.get(FOTO_V, {});
const fotoPending = {};
const fotoStatus = { ok: 0, vazio: 0, erro: 0, ultimoErro: "" };
const TIPO_BUSCA = { vinicola: "vineyard Brazil", wine_bar: "wine glasses", restaurante: "comida mineira", queijaria: "queijo minas artesanal",
  azeite: "olive grove", cachoeira: "cachoeira Minas Gerais", mirante: "Serra da Mantiqueira", atracao: "fazenda de café", hospedagem: "Serra da Mantiqueira chalé", origem: "Serra da Mantiqueira" };
function cidadeBusca(c = "") { const [nome, uf] = c.split(",").map((s) => s.trim()); return nome ? `${nome} ${uf === "MG" ? "Minas Gerais" : uf === "SP" ? "São Paulo" : ""}`.trim() : ""; }
async function buscaCommons(q) {
  if (fotoCache[q] !== undefined) return fotoCache[q];
  if (fotoPending[q]) return fotoPending[q];
  const url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=12" +
    "&gsrsearch=" + encodeURIComponent(q) + "&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1400";
  const strip = (h) => (h || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  fotoPending[q] = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => {
    const pages = Object.values(j?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    return pages.map((p) => p.imageinfo?.[0]).filter((i) => i && /image\/(jpeg|png|webp)/.test(i.mime || "") && i.width >= 800 && i.width >= i.height * 0.9)
      .map((i) => ({ src: i.thumburl || i.url, autor: strip(i.extmetadata?.Artist?.value) || "Autor desconhecido", licenca: strip(i.extmetadata?.LicenseShortName?.value), pagina: i.descriptionurl }));
  }).then((lista) => { fotoCache[q] = lista; store.set(FOTO_V, fotoCache); lista.length ? fotoStatus.ok++ : fotoStatus.vazio++; return lista; })
    .catch((err) => { fotoStatus.erro++; fotoStatus.ultimoErro = String(err && err.message || err); return null; }) // erro de rede: não guarda, tenta de novo depois
    .finally(() => { delete fotoPending[q]; });
  return fotoPending[q];
}
function hashStr(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
async function buscarFoto(termos, seed) {
  for (const [i, q] of termos.entries()) {
    if (!q) continue;
    const lista = await buscaCommons(q);
    if (lista && lista.length) {
      // termo exato: primeira foto; termos genéricos: varia pela semente para não repetir a mesma imagem
      const f = i === 0 ? lista[0] : lista[hashStr(seed) % lista.length];
      return { ...f, ilustrativa: i > 0 };
    }
  }
  return null;
}
function fotoHTML(q, t, cidade = "", seed = "") {
  const cor = tipo(t).hex;
  const termos = [q, cidadeBusca(cidade), "Serra da Mantiqueira", TIPO_BUSCA[t]].filter(Boolean);
  return `<div class="photo" style="--ph:${cor}33" data-termos="${esc(JSON.stringify([...new Set(termos)]))}" data-seed="${esc(seed || q || "")}" data-foto="${esc(q || "")}" data-cor="${cor}"></div>`;
}
const fotoLugar = (p) => fotoHTML(p.foto, p.tipo, p.cidade, p.id);
function hidratarFotos(root = document) {
  root.querySelectorAll(".photo[data-termos]:not([data-ok])").forEach(async (el) => {
    el.dataset.ok = "1";
    let termos = []; try { termos = JSON.parse(el.dataset.termos); } catch {}
    const f = await buscarFoto(termos, el.dataset.seed);
    if (!f) { el.classList.add("fallback"); el.style.setProperty("--ph", el.dataset.cor); return; }
    const img = new Image();
    img.alt = ""; img.decoding = "async"; img.referrerPolicy = "no-referrer"; img.src = f.src;
    img.onload = () => img.classList.add("loaded");
    img.onerror = () => { el.classList.add("fallback"); el.style.setProperty("--ph", el.dataset.cor); img.remove(); };
    el.appendChild(img);
    const txt = `Foto: ${f.autor}${f.licenca ? " · " + f.licenca : ""} · Wikimedia Commons${f.ilustrativa ? " · ilustrativa" : ""}`;
    const cred = el.parentElement?.querySelector(":scope > .photo-credit");
    if (cred) cred.textContent = txt;
    const credLine = el.closest(".panel")?.querySelector("[data-credito]");
    if (credLine) credLine.innerHTML = `Foto: <a href="${esc(f.pagina)}" target="_blank" rel="noopener">${esc(f.autor)}</a>${f.licenca ? " · " + esc(f.licenca) : ""} · Wikimedia Commons.${f.ilustrativa ? " Imagem ilustrativa da região." : ""}`;
  });
}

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
  $("#selector").innerHTML = DATA.roteiros.map((r) =>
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
    ${fotoHTML(r.foto, "mirante", "", r.id)}
    <span class="photo-credit"></span>
    <div class="hero-content">
      <div class="eyebrow">${esc(r.subtitulo)}</div>
      <h1>${esc(r.titulo === "6 dias" ? "Seis dias na Mantiqueira" : r.titulo)}</h1>
      <p>${esc(r.intro)}</p>
      <div class="facts">
        <div><b>${r.noites}</b>noites</div>
        <div><b>${esc(r.carro)}</b>de carro</div>
        <div><b>${esc(r.custo.replace("R$ ", "R$ "))}</b>para o casal</div>
      </div>
    </div>
  </section>
  <div class="wrap">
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
        ${pern ? `<button class="stay" data-lugar="${pern.id}">${fotoLugar(pern)}<div><small>Pernoite</small><strong>${esc(pern.nome)}</strong><div>${pern.nota ? `<span class="score">${String(pern.nota).replace(".", ",")}</span> <small style="display:inline;text-transform:none;letter-spacing:0">${pern.avaliacoes} avaliações no Booking</small>` : ""}</div></div></button>` : ""}
      </div>
      <aside class="side-map"><div id="map-mini"></div></aside>
    </div>
  </div>`;
  $("#view").innerHTML = html;
  $("#view").querySelector(".daytabs").onclick = (e) => {
    const b = e.target.closest("button[data-d]"); if (!b) return;
    state.dia[r.id] = b.dataset.d; store.set("dia", state.dia); viewRoteiro();
  };
  hidratarFotos($("#view"));
  if (matchMedia("(min-width: 900px)").matches) desenharMapa("map-mini", [dia]);
}
function minutos(txt = "") {
  const h = /(\d+)h(\d+)?/.exec(txt); const m = /(\d+)\s*min/.exec(txt);
  return h ? (+h[1]) * 60 + (+h[2] || 0) : m ? +m[1] : 0;
}
function tempoCarroDia(dia) {
  const t = dia.paradas.reduce((a, s) => a + minutos(s.carro), 0);
  const h = Math.floor(t / 60), m = t % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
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
    const linha = pts.map((p) => [p.lat, p.lng]);
    L.polyline(linha, { color: "#B5603A", weight: 4, opacity: .85, dashArray: "1 8", lineCap: "round" }).addTo(map);
    L.polyline(linha, { color: "#B5603A", weight: 2, opacity: .5 }).addTo(map);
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
  const sel = store.get("mapaDia:" + r.id, "todos");
  const dias = sel === "todos" ? r.dias : r.dias.filter((d) => d.id === sel);
  $("#view").innerHTML = `<div class="wrap">
    <h2 class="section-title">Mapa · ${esc(r.titulo)}</h2>
    <div class="map-tools">
      <select id="map-dia" aria-label="Escolha o dia">
        <option value="todos">Roteiro inteiro</option>
        ${r.dias.map((d) => `<option value="${d.id}" ${d.id === sel ? "selected" : ""}>${esc(d.rotulo)} · ${esc(d.tema)}</option>`).join("")}
      </select>
      ${dias.map((d) => `<a class="btn ${dias.length === 1 ? "primary" : ""}" href="${gmapsDir(pontosDoDia(d))}" target="_blank" rel="noopener">${ICON.map}${dias.length === 1 ? "Abrir no Google Maps" : esc(d.rotulo)}</a>`).join("")}
      <button class="btn" id="kml">Exportar KML</button>
    </div>
    <div id="map" role="region" aria-label="Mapa do roteiro"></div>
    <p class="lede" style="margin-top:12px;font-size:13px">As linhas ligam as paradas na ordem do roteiro. O Google Maps calcula o caminho pelas estradas. O KML importa todos os pontos no Google My Maps.</p>
  </div>`;
  $("#map-dia").onchange = (e) => { store.set("mapaDia:" + r.id, e.target.value); viewMapa(); };
  $("#kml").onclick = () => exportarKML(r);
  desenharMapa("map", dias);
}
function exportarKML(r) {
  const pl = (p) => `<Placemark><name>${esc(p.nome)}</name><description>${esc((tipo(p.tipo).rotulo) + " · " + p.cidade + (p.descricao ? " — " + p.descricao : ""))}</description><Point><coordinates>${p.lng},${p.lat},0</coordinates></Point></Placemark>`;
  const folders = r.dias.map((d) => `<Folder><name>${esc(d.rotulo + " · " + d.tema)}</name>${pontosDoDia(d).map(pl).join("")}
    <Placemark><name>Trajeto ${esc(d.rotulo)}</name><LineString><tessellate>1</tessellate><coordinates>${pontosDoDia(d).map((p) => `${p.lng},${p.lat},0`).join(" ")}</coordinates></LineString></Placemark></Folder>`).join("");
  const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Mantiqueira · ${esc(r.titulo)}</name>${folders}</Document></kml>`;
  baixar(`mantiqueira-${r.id}.kml`, kml, "application/vnd.google-earth.kml+xml");
}
function baixar(nome, conteudo, tipoMime) {
  const blob = new Blob([conteudo], { type: tipoMime });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- Lugares ---------- */
function viewLugares() {
  const filtro = store.get("filtroTipo", "todos");
  const q = (store.get("busca", "") || "").toLowerCase();
  const tiposUsados = [...new Set(Object.values(DATA.lugares).map((l) => l.tipo))].filter((t) => t !== "origem");
  const lista = Object.keys(DATA.lugares).map(lugar).filter((p) => p.tipo !== "origem")
    .filter((p) => filtro === "todos" || p.tipo === filtro)
    .filter((p) => !q || (p.nome + " " + p.cidade + " " + tipo(p.tipo).rotulo).toLowerCase().includes(q));
  $("#view").innerHTML = `<div class="wrap">
    <h2 class="section-title">Lugares</h2>
    <p class="lede">Todas as vinícolas, queijarias, cachoeiras, restaurantes e pousadas dos três roteiros.</p>
    <input class="search" type="search" placeholder="Buscar por nome, cidade ou tipo" value="${esc(store.get("busca", ""))}" id="busca">
    <div class="chips">
      <button data-t="todos" aria-pressed="${filtro === "todos"}">Todos</button>
      ${tiposUsados.map((t) => `<button data-t="${t}" aria-pressed="${filtro === t}">${tipo(t).rotulo}</button>`).join("")}
    </div>
    <div class="grid">${lista.map((p) => `<button class="tile" data-lugar="${p.id}">${fotoLugar(p)}<div class="t"><span class="tag" style="--c:${tipo(p.tipo).cor}">${tipo(p.tipo).rotulo}${isDone(p.id) ? " · feito" : ""}</span><h3>${esc(p.nome)}</h3><small>${esc(p.cidade)}</small></div></button>`).join("")}</div>
  </div>`;
  $("#busca").oninput = (e) => { store.set("busca", e.target.value); clearTimeout(viewLugares.t); viewLugares.t = setTimeout(() => { viewLugares(); const b = $("#busca"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 250); };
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
      <div style="padding:16px 18px;font-size:15px">Versão ${APP_VERSAO}<small style="color:var(--muted);display:block">Buscas de fotos nesta sessão: ${fotoStatus.ok} com foto, ${fotoStatus.vazio} sem resultado, ${fotoStatus.erro} com erro${fotoStatus.ultimoErro ? " (" + esc(fotoStatus.ultimoErro) + ")" : ""}</small></div>
      <button id="atualizar">Forçar atualização<small>Apaga o cache do app e baixa a versão mais nova. Suas marcações de feito continuam salvas.</small></button>
    </div>
    <h3 class="section-title" style="font-size:32px">Créditos</h3>
    <p class="lede">Fotos do Wikimedia Commons, com autor e licença em cada imagem; quando não há foto do próprio lugar, a imagem é ilustrativa da região. Mapa © OpenStreetMap. Conteúdo: matérias da CNN Viagem &amp; Gastronomia, Elle, Catraca Livre, Melhores Destinos e Booking. Preços e notas de novembro de 2026.</p>
  </div>`;
  $("#exp").onclick = () => baixar("mantiqueira-backup.json", JSON.stringify({ feitos: state.feitos, dia: state.dia, roteiro: state.roteiro }, null, 2), "application/json");
  $("#imp").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); state.feitos = j.feitos || {}; store.set("feitos", state.feitos); toast("Backup restaurado"); viewMais(); } catch { toast("Arquivo inválido"); }
  };
  $("#atualizar").onclick = async () => {
    try {
      const regs = await navigator.serviceWorker?.getRegistrations?.() || [];
      await Promise.all(regs.map((r) => r.unregister()));
      const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k)));
      localStorage.removeItem("mq:fotos"); localStorage.removeItem("mq:" + FOTO_V);
    } catch {}
    location.replace(location.pathname + "?v=" + Date.now() + "#/mais");
  };
  $("#reset").onclick = () => { if (confirm("Limpar todas as marcações de feito?")) { state.feitos = {}; store.set("feitos", {}); viewMais(); } };
}

/* ---------- Ficha ---------- */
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
          ${p.telefone ? `<a class="btn" href="tel:${p.telefone}">${ICON.phone}Ligar</a>` : ""}
        </div>
        ${linhas.length ? `<dl class="info">${linhas.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        ${p.precisao && p.precisao !== "exata" ? `<p class="credit-line">Localização no mapa ${p.precisao === "cidade" ? "pelo centro da cidade" : "aproximada"}.</p>` : ""}
        <p class="credit-line" data-credito="${esc(p.foto || "")}"></p>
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

async function init() {
  DATA = await fetch("data/roteiros.json").then((r) => r.json());
  renderSelector();
  window.addEventListener("hashchange", () => route());
  route();
  if ("serviceWorker" in navigator) {
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").then((reg) => reg.update()).catch(() => {});
    // Quando uma versão nova do app assume, recarrega uma vez para mostrar a atualização
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (tinha && !sessionStorage.getItem("mq:reloaded")) { sessionStorage.setItem("mq:reloaded", "1"); location.reload(); } });
  }
}
init();
