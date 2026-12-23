export const initialState = (scopes) => ({
  scope: [...scopes],
  tab: "map",
  filters: {},
  query: "",
  list: "all",
  page: 0,
  eventType: "",
  eventFrom: "",
  eventTo: "",
});

export const labels = {
  period: "历史时期", dynasty: "原始朝代", category: "文物类别", precision: "定位精度",
  teacher: "重点名单", donor: "捐赠者", city: "定位城市", coord: "坐标点",
};

export const shortCategory = (name) => ({
  "碑刻／其他文字石刻": "碑刻", "墓志／圹志": "墓志／圹志",
  "刻帖／书法刻石": "刻帖", "墓表／墓碑": "墓表／墓碑",
}[name] || name);

export const filterValue = (r, key) => ({
  dynasty: r.dynasty, category: r.category, precision: r.precision || "未定位",
  teacher: r.teacher ? "老师重点名单" : "其余研究对象", donor: r.donor || "捐赠者未详",
  city: r.city || "城市未核定", coord: r.coord,
}[key]);

export function derive(records, state) {
  const terms = state.query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const attributes = Object.entries(state.filters);
  const filtered = records.filter((r) => {
    const text = [r.name, r.id, ...r.aliases].join(" ").toLocaleLowerCase();
    return terms.every((term) => text.includes(term)) && attributes.every(([key, val]) =>
      key === "period" ? r.periods.includes(val) : filterValue(r, key) === val,
    );
  });
  const mapped = filtered.filter((r) => r.point && state.scope.includes(r.scope));
  return { filtered, mapped };
}

export function group(rows, key) {
  const values = new Map();
  for (const row of rows) {
    const keys = key(row);
    for (const value of Array.isArray(keys) ? keys : [keys]) {
      if (!values.has(value)) values.set(value, new Map());
      values.get(value).set(row.id, row);
    }
  }
  return [...values.entries()].map(([value, rowsById]) => [value, [...rowsById.values()]]);
}

export function counts(rows, key) {
  return group(rows, key).map(([value, members]) => [value, members.length])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
}

export function eventsFor(rows, state) {
  const from = state.eventFrom === "" ? null : Number(state.eventFrom);
  const to = state.eventTo === "" ? null : Number(state.eventTo);
  return rows.flatMap((record) => record.events.map((event) => ({ record, event })))
    .filter(({ event }) => {
      if (state.eventType && event["事件类型"] !== state.eventType) return false;
      if (from === null && to === null) return true;
      const start = event["公元起年"] ?? event["公元止年"];
      const end = event["公元止年"] ?? event["公元起年"];
      return start != null && end != null && (from === null || Number(end) >= from)
        && (to === null || Number(start) <= to) && (from === null || to === null || from <= to);
    })
    .sort((a, b) => Number(a.event["公元起年"] || Infinity) - Number(b.event["公元起年"] || Infinity));
}

export const pct = (count, total) => total ? `${(100 * count / total).toFixed(1)}%` : "—";

export function quantile(sorted, fraction) {
  if (!sorted.length) return null;
  const index = (sorted.length - 1) * fraction;
  const low = Math.floor(index);
  return sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low);
}
