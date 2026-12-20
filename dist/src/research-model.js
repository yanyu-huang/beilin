import { group } from "./model.js";

export const colours = {
  category: { "碑刻／其他文字石刻": "#9a434b", "墓志／圹志": "#417970", "石经": "#ba8a44", "刻帖／书法刻石": "#6c668f",
    "图刻": "#61849c", "塔铭": "#997251", "墓表／墓碑": "#a67c93", "经幢": "#727a45" },
  scope: { "原立地": "#9a434b", "出土地代用": "#3c8077", "墓主葬地代用": "#b48544", "已知旧藏地代用": "#777297" },
};
const palette = ["#994450", "#487b74", "#b47e45", "#666f97", "#6f8460", "#a2718d", "#7e695a", "#668b9b"];
export const colour = (key, value, index = 0) => colours[key]?.[value] ?? (String(value).includes("未") ? "#a39a8e" : palette[index % palette.length]);
export const singlePeriod = (r) => r.periods.length > 1 ? "跨时期复合" : r.periods[0];
export const valuesFor = {
  city: (r) => r.city || "城市未核定",
  scope: (r) => r.scope,
  category: (r) => r.category,
  donor: (r) => r.donor || "捐赠者未详",
  region: (r) => r.region || "区域未核定",
  period: singlePeriod,
  accession: (r) => r.accessionYear == null ? "迁入年代未详" : r.accessionYear < 1900 ? "1900 年前" : r.accessionYear < 1940 ? "1900–1939" : "1940 年及以后",
};
export const dimensionNames = { city: "定位城市", scope: "原址口径", category: "文物类别", donor: "捐赠者",
  region: "来源区域", period: "历史时期", accession: "迁入年代" };
export const unique = (rows) => [...new Map(rows.map((r) => [r.id, r])).values()];

export function chartGroups(rows, field) {
  return group(rows, valuesFor[field]).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "zh-CN"));
}

export function pairPreset(name, scopes) {
  const all = [...scopes];
  const choices = {
    scope: [{ scopes: [all[0]] }, { scopes: all }],
    era: [{ periods: ["南北朝", "隋"] }, { periods: ["唐", "清"] }],
    category: [{ category: "碑刻／其他文字石刻" }, { category: "墓志／圹志" }],
    case: [{ city: "洛阳市", category: "墓志／圹志", periods: ["南北朝", "隋"] },
      { city: "西安市", category: "碑刻／其他文字石刻", periods: ["唐", "清"] }],
  };
  return choices[name].map((entry) => ({ city: "", category: "", donor: "", periods: [], scopes: all, ...entry }));
}

export function cohort(rows, options) {
  const attributes = unique(rows).filter((r) => (!options.city || valuesFor.city(r) === options.city)
    && (!options.category || r.category === options.category) && (!options.donor || valuesFor.donor(r) === options.donor)
    && (!options.periods.length || r.periods.some((p) => options.periods.includes(p))));
  return { attributes, spatial: attributes.filter((r) => r.point && options.scopes.includes(r.scope)) };
}

export function alluvial(rows, dimensions) {
  const members = unique(rows);
  const layers = dimensions.map((kind) => chartGroups(members, kind).map(([value, records]) => ({ value, records })));
  const links = dimensions.slice(1).map((dest, index) => {
    const origin = valuesFor[dimensions[index]];
    const target = valuesFor[dest];
    return group(members, (r) => JSON.stringify([origin(r), target(r)])).map(([pair, records]) => {
      const [source, destination] = JSON.parse(pair);
      return { source, destination, records };
    });
  });
  return { layers, links, total: members.length };
}

export function migrations(rows) {
  return unique(rows).flatMap((record) => record.events.flatMap((event, index) =>
    event["出发地原文"] && event["到达地原文"] ? [{ record, event, index }] : []));
}

export function affiliations(rows, field, museum) {
  return chartGroups(rows.filter((r) => r.point), "city").flatMap(([city, entries]) => {
    const point = city === "西安市" ? museum : entries.find((r) => r.precision === "城市级")?.point || entries[0].point;
    return chartGroups(entries, field).map(([label, records]) => ({ city, point, label, records, local: city === "西安市" }));
  });
}

export function overlaps(start, end, lo, hi) {
  return start !== null && end !== null && lo <= hi && start <= hi && end >= lo;
}

export function yearRange(label) {
  const text = (label || "").trim();
  const match = /^(?:公元)?(\d{3,4})(?:\s*(?:[-–—]|至)\s*(\d{3,4}))?\s*年?$/.exec(text);
  return match ? [Number(match[1]), Number(match[2] || match[1])] : [null, null];
}
