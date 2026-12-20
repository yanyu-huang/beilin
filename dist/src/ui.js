export const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
);
export const attr = escape;
export const link = (url, label = "查看原始来源 ↗") => /^https?:\/\//i.test(url || "")
  ? `<a href="${attr(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`
  : "";
export const btn = (label, action, value = "", classes = "") =>
  `<button type="button" class="${classes}" data-act="${action}" data-value="${attr(value)}">${escape(label)}</button>`;
export const empty = (message = "没有符合当前条件的记录。") =>
  `<div class="empty"><strong>${escape(message)}</strong></div>`;
export const head = (title, subtitle = "", extra = "") =>
  `<div class="panel-head"><div><h2>${escape(title)}</h2>${subtitle ? `<p>${escape(subtitle)}</p>` : ""}</div>${extra}</div>`;
export const icon = (name) => {
  const paths = {
    search: '<circle cx="10.8" cy="10.8" r="5.6"/><path d="m15 15 4 4"/>',
    reset: '<path d="M5 11a7 7 0 1 1 2.3 6M5 6v5h5"/>',
    layers: '<path d="m12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
    filter: '<path d="M4 7h16M4 12h16M4 17h16"/><path d="M8 5v4m8 1v4m-5 1v4"/>',
    map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14m6-12v14"/>',
    chart: '<path d="M4 4v16h16M8 16v-4m5 4V8m5 8V5"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    quality: '<path d="M12 3 4 6v5c0 4 3 8 8 10 5-2 8-6 8-10V6Zm-3 9 2 2 4-4"/>',
    archive: '<path d="M4 8h16v12H4zm-1-4h18v4H3zm6 8h6"/>',
    arrow: '<path d="M5 12h13m-5-5 5 5-5 5"/>',
    pin: '<path d="M19 10c0 4-7 10-7 10S5 14 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  };
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ""}</svg>`;
};
