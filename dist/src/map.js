import { counts, group } from "./model.js";
import { attr, btn, escape, icon } from "./ui.js";
import { chartGroups, colour } from "./research-model.js";

const WIDTH = 860;
const HEIGHT = 480;
export const scenes = {
  sources: { lon: 113.6, lat: 34.7, scale: 42 },
  national: { lon: 104.3, lat: 36.1, scale: 12.1 },
  region: { lon: 109.35, lat: 34.55, scale: 155 },
  xian: { lon: 108.93, lat: 34.25, scale: 1680 },
  luoyang: { lon: 112.44, lat: 34.64, scale: 245 },
};
const rad = Math.PI / 180;
const mercator = (lat) => Math.log(Math.tan(Math.PI / 4 + Math.min(83, Math.max(-83, lat)) * rad / 2)) / rad;
const inverseMercator = (v) => (2 * Math.atan(Math.exp(v * rad)) - Math.PI / 2) / rad;
const shortCity = (city) => city.replace(/市$/, "");


const viewLabels = { national: "全国", sources: "主要来源区", region: "关中", xian: "西安", luoyang: "洛阳" };
const mapPath = (points, close = false) => points.map(([lon, lat], idx) =>
  `${idx ? "L" : "M"}${lon.toFixed(3)} ${(-mercator(lat)).toFixed(3)}`).join("") + (close ? "Z" : "");
let renderedBasemap;

function basemapReference(base) {
  if (renderedBasemap === base) return "#beilin-basemap";
  renderedBasemap = base;
  document.querySelector("#geo-definitions")?.remove();
  const element = document.createElement("div");
  element.id = "geo-definitions";
  element.setAttribute("aria-hidden", "true");
  element.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><defs><g id="beilin-basemap">
    <path class="land" fill-rule="evenodd" d="${base.land.map((p) => p.map((r) => mapPath(r, true)).join("")).join("")}"/>
    <path class="boundary" d="${base.boundaries.map((r) => mapPath(r)).join("")}"/>
    <path class="river" d="${base.rivers.map((r) => mapPath(r)).join("")}"/>
  </g></defs></svg>`;
  document.body.prepend(element);
  return "#beilin-basemap";
}

function parts(rows, mode, radius) {
  if (mode !== "category" && mode !== "scope") return "";
  let fraction = 0;
  const ringRadius = 0.74 * radius;
  return chartGroups(rows, mode).map(([label, group]) => {
    const share = group.length / rows.length;
    const offset = -fraction;
    fraction += share;
    return `<circle class="map-segment" r="${ringRadius}" pathLength="1" fill="none"
       stroke="${colour(mode, label)}" stroke-width="${radius * .52}" stroke-dasharray="${share} ${1 - share}"
       stroke-dashoffset="${offset}" transform="rotate(-90)" pointer-events="none"><title>${escape(label)} · ${group.length}</title></circle>`;
  }).join("");
}

export function makeMap(onSelect, onCamera = () => {}, initial = "sources") {
  let camera = { ...scenes[initial] };
  let host, markerLayer, baseLayer, map, drag, points, selected, reference, settings;

  function mount(node, basemap, mapped, selection, target, parameters = {}) {
    host = node;
    settings = parameters;
    const background = basemapReference(basemap);
    points = group(mapped, (r) => r.coord).sort((a, b) => b[1].length - a[1].length);
    selected = selection;
    reference = target;
    host.innerHTML = `
      <svg class="geo" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-label="馆藏石刻原址代表点地图" role="group">
        <use class="geography" href="${background}" aria-hidden="true"/>
        <g class="markers"></g>
      </svg>
      ${parameters.compact ? "" : `<div class="map-mode" aria-label="地图范围">${Object.entries(viewLabels).map(([key, label]) => btn(label, "map-scene", key)).join("")}</div>`}
      ${parameters.compact ? "" : `<div class="zoom" aria-label="地图缩放">${btn("＋", "map-zoom", "in")}${btn("−", "map-zoom", "out")}</div>`}
      ${parameters.compact ? "" : '<div class="map-north" aria-hidden="true">▲<br>北</div>'}
      ${parameters.compact ? "" : '<div class="scale" aria-hidden="true"></div>'}
      <span class="map-credit">Natural Earth · WGS84</span>`;
    map = host.querySelector(".geo");
    host.classList.add("geo-host");
    markerLayer = map.querySelector(".markers");
    baseLayer = map.querySelector(".geography");
    map.addEventListener("pointerdown", startPan);
    map.addEventListener("pointermove", movePan);
    map.addEventListener("pointerup", () => { drag = null; map.classList.remove("dragging"); });
    map.addEventListener("pointercancel", () => { drag = null; map.classList.remove("dragging"); });
    map.addEventListener("wheel", (event) => {
      if (!event.ctrlKey || settings.static) return;
      event.preventDefault();
      const rect = map.getBoundingClientRect();
      zoom(event.deltaY < 0 ? 1.2 : 1 / 1.2, (event.clientX - rect.left) * WIDTH / rect.width,
        (event.clientY - rect.top) * HEIGHT / rect.height);
    }, { passive: false });
    map.addEventListener("click", (event) => {
      const hit = event.target.closest("[data-point]");
      if (hit) onSelect(hit.dataset.point);
    });
    map.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        const hit = event.target.closest("[data-point]");
        if (hit) {
          event.preventDefault();
          onSelect(hit.dataset.point);
        }
      }
    });
    draw();
  }

  const project = ([lon, lat]) => [
    WIDTH / 2 + (lon - camera.lon) * camera.scale,
    HEIGHT / 2 - (mercator(lat) - mercator(camera.lat)) * camera.scale,
  ];
  const px = (number) => number.toFixed(1);

  function draw() {
    if (!map || !map.isConnected) return;
    const { scale } = camera;
    map.dataset.camera = [camera.lon, camera.lat, scale].join(",");
    const [originX, originY] = project([0, 0]);
    baseLayer.setAttribute("transform", `translate(${originX},${originY}) scale(${scale})`);
    const step = scale < 20 ? 10 : scale < 100 ? 5 : scale < 240 ? 1 : scale < 600 ? 0.25 : 0.1;
    const halfLon = WIDTH / 2 / scale;
    const bottom = inverseMercator(mercator(camera.lat) - HEIGHT / 2 / scale);
    const top = inverseMercator(mercator(camera.lat) + HEIGHT / 2 / scale);
    const grid = [];
    for (let lon = Math.ceil((camera.lon - halfLon) / step) * step; lon < camera.lon + halfLon; lon += step) {
      const [x] = project([lon, 0]);
      grid.push(`<path d="M${px(x)} 0V${HEIGHT}"/>${x > 285 && x < WIDTH - 52 ? `<text x="${px(x + 4)}" y="18">${lon}°E</text>` : ""}`);
    }
    for (let lat = Math.ceil(bottom / step) * step; lat < top; lat += step) {
      const [, y] = project([0, lat]);
      grid.push(`<path d="M0 ${px(y)}H${WIDTH}"/>${y > 61 && y < HEIGHT - 42 ? `<text x="8" y="${px(y - 5)}">${lat}°N</text>` : ""}`);
    }
    const projected = points.map(([key, rows]) => {
      const [x, y] = project(rows[0].point);
      const weight = settings.denominator ? 100 * rows.length / settings.denominator : rows.length;
      return { key, rows, x, y, weight, radius: (settings.factor || 4.2) * Math.sqrt(weight) };
    }).filter(({ x, y }) => x > -30 && x < WIDTH + 30 && y > -30 && y < HEIGHT + 30);
    const bubbles = projected.map(({ key, rows, x, y, weight, radius }) => {
      const r = rows[0];
      return `<g role="button" tabindex="0" aria-label="${attr(r.place)}，${rows.length} 项${settings.denominator ? "，" + weight.toFixed(1) + "%" : ""}"
        aria-pressed="${key === selected || r.city === selected}" class="bubble ${r.precision === "城市级" ? "city-point" : "site-point"}"
        data-point="${attr(key)}" data-weight="${weight}" data-radius="${radius}" transform="translate(${px(x)},${px(y)})">
        <title>${escape(r.place)} · ${r.precision} · ${rows.length} 项${settings.denominator ? ` · ${weight.toFixed(1)}%` : ""}${["category", "scope"].includes(settings.mode) ? " · " + chartGroups(rows, settings.mode).map(([key, group]) => escape(key) + " " + group.length).join(" / ") : ""}</title>
        <circle class="halo" r="${px(radius + 4)}"></circle>
        <circle class="dot" r="${px(radius)}"></circle>${parts(rows, settings.mode, radius)}
        ${["category", "scope"].includes(settings.mode) ? `<circle fill="${r.precision === "城市级" ? "#fffaf0" : "#3c3029"}" r="${radius * .44}" pointer-events="none"/>` : ""}</g>`;
    });
    const used = [];
    const cityLabels = [];
    for (const { rows, x, y, radius, key } of projected) {
      const r = rows[0];
      const isSite = r.precision !== "城市级";
      if (isSite && key !== selected && r.city !== selected && scale < 260) continue;
      const name = isSite ? r.place.replace(/（.+?）/, "") : shortCity(r.city);
      const label = settings.compact ? name : name + " " + (settings.denominator ? (rows.length * 100 / settings.denominator).toFixed(1) + "%" : rows.length);
      const size = settings.compact ? 26 : host.clientWidth < 430 ? 20 : host.hasAttribute("data-compare-map") ? 17 : 13;
      const w = Array.from(label).reduce((n, ch) => n + (ch.charCodeAt(0) < 128 ? 0.58 : 1) * size, 4);
      const placements = [
        [x + radius + 6, y + 4], [x - w - radius - 4, y + 4], [x - w / 2, y - radius - 7],
        [x - w / 2, y + radius + 15], [x + radius + 6, y + 22], [x - w - radius - 4, y - 14],
      ];
      for (const [lx, ly] of placements) {
        if (lx < 12 || lx + w > WIDTH - 12 || ly < 35 || ly > HEIGHT - 31) continue;
        if (used.some(([a, b, span]) => lx - 4 < a + span && lx + w > a && Math.abs(ly - b) < 17)) continue;
        if (projected.some((p) => p.key !== key && p.x > lx - p.radius && p.x < lx + w + p.radius && p.y > ly - 12 - p.radius && p.y < ly + p.radius)) continue;
        used.push([lx, ly, w]);
        cityLabels.push(`<text class="map-label ${settings.compact ? "compact-label" : ""}" x="${px(lx)}" y="${px(ly)}">${escape(label)}</text>`);
        break;
      }
    }
    let pin = "";
    if (reference?.point) {
      const [x, y] = project(reference.point);
      pin = `<g class="reference" transform="translate(${px(x)} ${px(y)})"><circle r="35"/><path d="M-40 0h9m62 0h9m-40-40v9m0 62v9"/><text y="-43" text-anchor="middle">${escape(reference.place)}</text></g>`;
    }
    const linework = settings.overlay?.(project) || "";
    markerLayer.innerHTML = `${settings.compact ? "" : `<g class="gridlines" aria-hidden="true">${grid.join("")}</g>`}
      ${linework}${pin}${bubbles.join("")}${cityLabels.join("")}`;
    if (settings.compact) return;
    const kmPerUnit = Math.cos(camera.lat * rad) * 111.195 / scale;
    const target = kmPerUnit * 88;
    const pow = 10 ** Math.floor(Math.log10(target));
    const nice = [1, 2, 5, 10].map((v) => v * pow).filter((v) => v <= target).at(-1) || pow;
    host.querySelector(".scale").innerHTML = `<span>${nice} km</span><i style="width:${(nice / kmPerUnit / WIDTH * 100).toFixed(2)}cqw"></i>`;
    for (const button of host.querySelectorAll("[data-act=map-scene]")) {
      const preset = scenes[button.dataset.value];
      button.setAttribute("aria-pressed", String(preset.lon === camera.lon && preset.scale === scale));
    }
  }

  function startPan(event) {
    if (settings.static || event.target.closest("[data-point],[data-act]") || event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, camera: { ...camera } };
    map.setPointerCapture(event.pointerId);
    map.classList.add("dragging");
  }

  function movePan(event) {
    if (!drag) return;
    const rect = map.getBoundingClientRect();
    camera.lon = Math.min(145, Math.max(55, drag.camera.lon - (event.clientX - drag.x) * WIDTH / rect.width / camera.scale));
    camera.lat = Math.min(60, Math.max(9, inverseMercator(mercator(drag.camera.lat) + (event.clientY - drag.y) * HEIGHT / rect.height / camera.scale)));
    draw();
    onCamera({ ...camera });
  }

  function zoom(factor, x = WIDTH / 2, y = HEIGHT / 2) {
    const before = camera.scale;
    camera.scale = Math.min(1800, Math.max(8, before * factor));
    const delta = 1 / before - 1 / camera.scale;
    camera.lon += (x - WIDTH / 2) * delta;
    camera.lat = inverseMercator(mercator(camera.lat) - (y - HEIGHT / 2) * delta);
    draw();
    onCamera({ ...camera });
  }

  return {
    mount,
    zoom,
    scene(name) { camera = { ...scenes[name] }; draw(); onCamera({ ...camera }); },
    setCamera(value) { camera = { ...value }; draw(); },
    focus(point, scale = 85) { if (point) camera = { lon: point[0], lat: point[1], scale }; },
  };
}

export function mapLegend(share = false) {
  return `<div class="map-legend"><span><i class="ring"></i> 城市级代表点</span>
    <span><i class="solid"></i> 场所级代表点</span>
    <span class="bubble-legend"><i></i><i></i><i></i> 气泡面积表示${share ? "组内入图占比" : "文物项数"}</span></div>`;
}

export function placeDetails(rows, filters) {
  if (!rows.length || (!filters.city && !filters.coord)) return "";
  const first = rows[0];
  const city = first.city;
  const composition = (key) => counts(rows, (row) => row[key])
    .map(([label, n]) => `<span>${escape(label)} <b>${n}</b></span>`).join("");
  const marks = group(rows, (r) => r.coord);
  return `<section class="panel location" id="location">
    <div class="panel-head"><div><h2>${icon("pin")} ${escape(filters.coord ? first.place : city)}</h2>
    <p>${filters.coord ? first.precision + "代表点" : marks.length + " 个坐标点"} · 当前入图 ${rows.length} 项</p></div>
    ${btn("查看文物清单 →", "list-mode", "map", "quiet")}</div>
    <div class="location-content">
      <div><h3>类别构成</h3><div class="composition">${composition("category")}</div></div>
      <div><h3>原址口径</h3><div class="composition">${composition("scope")}</div></div>
      <div><h3>原始朝代</h3><div class="composition">${composition("dynasty")}</div></div>
      <div><h3>捐赠者</h3><div class="composition">${composition("donor").replace("<span> <b>", "<span>未详 <b>")}</div></div>
    </div>
    ${!filters.coord ? `<div class="point-links">${marks.map(([key, entries]) =>
      btn(`${entries[0].place} · ${entries[0].precision} · ${entries.length} 项`, "point", key, "quiet")).join("")}</div>` : ""}
    <details class="point-records" ${filters.coord ? "open" : ""}><summary>文物列表 · ${rows.length} 项</summary>
      <div>${rows.map((r) => btn(r.name, "detail", r.id, "text-action")).join("")}</div>
    </details>
    <p class="panel-note">同点归并表示这些记录共享一个制图代表点，各件文物的历史地名可在详情中核查。</p>
  </section>`;
}
