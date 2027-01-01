/* global window, document, structuredClone */
/* QQ官机群管 · 可视化视图前端
   仅使用原生 ES Module，无构建步骤、无外部 CDN。 */

const bridge = window.AstrBotPluginView || window.AstrBotPluginPage;
const app = document.getElementById("app");
const modalRoot = document.getElementById("modal-root");
const toastRoot = document.getElementById("toast-root");

const PLUGIN_NAME = "astrbot_plugin_qq_group_manage";
const PLUGIN_VERSION = "3.2.6";
const TAB_IDS = ["overview", "pending", "verify", "groups", "spam", "settings", "broadcast", "data", "lexicon", "menu"];

const TABS = [
  { id: "overview", label: "总览", short: "总览", icon: "layout-dashboard" },
  { id: "pending", label: "入群审批", short: "审批", icon: "inbox", badge: "pending" },
  { id: "verify", label: "进群验证", short: "验证", icon: "badge-check", badge: "verify" },
  { id: "groups", label: "群组", short: "群组", icon: "users" },
  { id: "spam", label: "监控", short: "监控", icon: "activity" },
  { id: "settings", label: "配置", short: "配置", icon: "settings" },
  { id: "broadcast", label: "群广播", short: "广播", icon: "megaphone" },
  { id: "data", label: "数据", short: "数据", icon: "database" },
  { id: "lexicon", label: "词库", short: "词库", icon: "book-open" },
  { id: "menu", label: "菜单编辑", short: "菜单", icon: "layout-dashboard" },
];

const DEFAULT_THEME_COLOR = "#6d5dfc";
const DEFAULT_WALLPAPER_OPACITY = 60;
const DEFAULT_WALLPAPER_BLUR = 8;
const WALLPAPER_MAX_BYTES = 8 * 1024 * 1024;
const PRESET_THEMES = [
  { name: "AstrBot 紫", color: "#6d5dfc" },
  { name: "深海蓝", color: "#2f7cf6" },
  { name: "薄荷绿", color: "#0f9f6e" },
  { name: "玫瑰红", color: "#e04458" },
  { name: "琥珀橙", color: "#d97706" },
  { name: "石墨灰", color: "#4a5164" },
];

const ICONS = {
  "layout-dashboard":
    '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  inbox:
    '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  "badge-check":
    '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  settings:
    '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  database:
    '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  "book-open":
    '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  server:
    '<rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><path d="M6 6.5h.01M6 17.5h.01"/>',
  "refresh-cw":
    '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 21H3v-5"/>',
  "alert-triangle":
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  "check-circle":
    '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  "x-circle":
    '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  "shield-check":
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  timer:
    '<path d="M10 2h4"/><path d="M12 14v-4"/><circle cx="12" cy="14" r="8"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  "user-plus":
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
  "user-minus":
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash:
    '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
  download:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  "external-link":
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  "chevron-right": '<path d="m9 18 6-6-6-6"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  "chevron-up": '<path d="m18 15-6-6-6 6"/>',
  terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  sparkles:
    '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  filter:
    '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  "loader-circle": '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  "circle-help":
    '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  "file-json":
    '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="M10 13a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1"/><path d="M14 13a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  "list-filter": '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  palette:
    '<circle cx="13.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor" stroke="none"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor" stroke="none"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor" stroke="none"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
  pencil:
    '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  upload:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
  megaphone:
    '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  activity:
    '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  link:
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  "qr-code":
    '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
};

function icon(name, size = 18) {
  const span = document.createElement("span");
  span.className = "icon";
  span.style.display = "inline-flex";
  span.style.alignItems = "center";
  span.style.justifyContent = "center";
  span.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
  return span;
}

const state = {
  tab: "overview",
  context: null,
  themeColor: "",
  wallpaper: { url: "", opacity: DEFAULT_WALLPAPER_OPACITY, blur: DEFAULT_WALLPAPER_BLUR },
  overview: null,
  pending: null,
  verifications: null,
  groups: null,
  groupDetail: null,
  spam: null,
  recall: null,
  server: null,
  serverConfig: null,
  serverImage: null,
  serverImagePreview: "",
  serverLoading: false,
  monitorView: "spam",
  recallScope: "global",
  recallGroup: "",
  recallConfig: null,
  recallDirty: false,
  lexicons: null,
  menu: null,
  disclaimer: null,
  disclaimerRead: false,
  selectedGroup: "",
  groupNameRunning: false,
  groupNameProgress: {
    done: 0,
    total: 0,
    updated: 0,
    failed: 0,
    skipped: 0,
  },
  config: null,
  configScope: "global",
  formValues: {},
  initialValues: {},
  busy: new Set(),
  filters: {
    pendingText: "",
    pendingGroup: "",
    verifyText: "",
    verifyGroup: "",
    groupText: "",
    groupProfile: "",
  },
  requestSeq: 0,
};

let modalApi = null;

/* ------------------------------------------------------------------ */
/* 基础工具                                                           */
/* ------------------------------------------------------------------ */

function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }
  return parent;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = String(value);
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) node.setAttribute(key, "");
    else node.setAttribute(key, String(value));
  }
  append(node, children);
  return node;
}

function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, String(value));
    }
  }
  append(node, children);
  return node;
}

function button(label, opts = {}, ...children) {
  const node = el(
    "button",
    {
      class: `btn ${opts.className || ""}`.trim(),
      type: opts.type || "button",
      id: opts.id,
      onclick: opts.onClick,
      disabled: opts.disabled,
      title: opts.title,
    },
    ...(children.length ? children : []),
  );
  if (label !== null && label !== undefined) {
    if (children.length === 0) node.textContent = String(label);
  }
  return node;
}

function iconButton(name, label, onClick, extra = {}) {
  return el(
    "button",
    {
      class: `btn ${extra.className || ""}`.trim(),
      type: "button",
      title: label,
      "aria-label": label,
      onclick: onClick,
      disabled: extra.disabled,
    },
    icon(name, extra.size || 15),
    extra.withLabel ? el("span", {}, label) : null,
  );
}

function initials(value) {
  const text = String(value || "").trim();
  return text ? Array.from(text)[0].toUpperCase() : "?";
}

function formatTime(value) {
  if (!value) return "未知时间";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const now = Date.now();
  const diff = Math.max(0, now - date.getTime());
  if (diff < 60 * 1000) return "刚刚";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatJoinTime(value) {
  if (!value) return "暂无数据";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(seconds) {
  const value = Math.max(0, Number(seconds) || 0);
  if (value < 60) return `${value} 秒`;
  if (value < 3600) return `${Math.floor(value / 60)} 分钟`;
  if (value < 86400) {
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor((value % 3600) / 60);
    return minutes ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`;
  }
  const days = Math.floor(value / 86400);
  const hours = Math.floor((value % 86400) / 3600);
  return hours ? `${days} 天 ${hours} 小时` : `${days} 天`;
}

function formatCount(value) {
  const number = Number(value) || 0;
  return number > 9999 ? `${(number / 1000).toFixed(1)}k` : String(number);
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function clone(value) {
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}

function tabFromHash() {
  const raw = String(window.location.hash || "").replace(/^#\/?/, "");
  return TAB_IDS.includes(raw) ? raw : "overview";
}

function setHash(tab) {
  try {
    if (window.location.hash !== `#/${tab}`) {
      window.location.hash = `#/${tab}`;
    }
  } catch {
    /* 某些沙盒环境不允许修改 hash，不影响功能 */
  }
}

/* ------------------------------------------------------------------ */
/* 请求与提示                                                         */
/* ------------------------------------------------------------------ */

async function apiGet(endpoint, params) {
  if (!bridge) throw new Error("WebUI bridge 未加载");
  try {
    return await bridge.apiGet(endpoint, params);
  } catch (error) {
    throw new Error(cleanError(error));
  }
}

async function apiPost(endpoint, body) {
  if (!bridge) throw new Error("WebUI bridge 未加载");
  try {
    return await bridge.apiPost(endpoint, body);
  } catch (error) {
    throw new Error(cleanError(error));
  }
}

function cleanError(error) {
  const text = String(error?.message || error || "请求失败");
  return text.replace(/^Error:\s*/i, "").trim() || "请求失败";
}

function toast(message, type = "success", duration = 3600) {
  if (!toastRoot) return;
  const names = {
    success: "check-circle",
    error: "x-circle",
    warning: "alert-triangle",
    info: "info",
  };
  const node = el(
    "div",
    { class: `toast is-${type}`, role: "status" },
    el("span", { class: "toast-icon" }, icon(names[type] || "info", 17)),
    el("div", { class: "toast-copy" }, String(message)),
  );
  toastRoot.appendChild(node);
  window.setTimeout(() => {
    node.style.opacity = "0";
    node.style.transform = "translateY(6px)";
    window.setTimeout(() => node.remove(), 180);
  }, duration);
}

function showModal({
  title,
  description = "",
  iconName = "alert-triangle",
  tone = "",
  body = null,
  confirmText = "确定",
  cancelText = "取消",
  danger = false,
  onConfirm = null,
  cardClass = "",
}) {
  return new Promise((resolve) => {
    if (!modalRoot) {
      resolve(false);
      return;
    }
    closeModal(false);
    const previouslyFocused = document.activeElement;
    const backdrop = el("div", { class: "modal-backdrop" });
    const errorLine = el("p", { class: "modal-error hidden" });
    const confirmButton = button(
      confirmText,
      { className: danger ? "btn-danger-solid" : "btn-primary" },
      danger ? icon("trash", 14) : icon("check", 14),
      el("span", {}, confirmText),
    );
    const cancelButton = button(cancelText, { className: "btn-ghost" });
    const card = el(
      "div",
      {
        class: `modal-card ${cardClass}`.trim(),
        role: "dialog",
        "aria-modal": "true",
        "aria-label": title,
      },
      el(
        "div",
        { class: "modal-head" },
        el(
          "div",
          { class: `modal-icon ${danger ? "is-danger" : ""}` },
          icon(iconName, 19),
        ),
        el(
          "div",
          { style: "min-width:0;flex:1" },
          el("h2", { class: "modal-title" }, title),
          description ? el("p", { class: "modal-desc" }, description) : null,
        ),
        el(
          "button",
          {
            class: "modal-close",
            type: "button",
            "aria-label": "关闭",
            onclick: () => close(false),
          },
          icon("x", 16),
        ),
      ),
      el("div", { class: "modal-body" }, body, errorLine),
      el(
        "div",
        { class: "modal-actions" },
        cancelButton,
        confirmButton,
      ),
    );
    modalRoot.replaceChildren(el("div", { class: "modal-root" }, backdrop, card));

    function close(result) {
      modalRoot.replaceChildren();
      document.removeEventListener("keydown", onKeydown);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
      if (modalApi && modalApi.close === close) modalApi = null;
      resolve(result);
    }

    function onKeydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        close(false);
      }
      if (event.key === "Enter" && !event.shiftKey) {
        const target = event.target;
        if (target instanceof HTMLTextAreaElement) return;
        if (target instanceof HTMLElement && target.closest(".modal-card")) {
          event.preventDefault();
          confirmButton.click();
        }
      }
    }

    backdrop.addEventListener("click", () => close(false));
    cancelButton.addEventListener("click", () => close(false));
    confirmButton.addEventListener("click", async () => {
      if (!onConfirm) {
        close(true);
        return;
      }
      confirmButton.disabled = true;
      cancelButton.disabled = true;
      const spinner = el("span", { class: "spinner" });
      const original = confirmButton.innerHTML;
      confirmButton.replaceChildren(spinner, el("span", {}, "处理中…"));
      errorLine.classList.add("hidden");
      try {
        const result = await onConfirm();
        close(result === undefined ? true : result);
      } catch (error) {
        confirmButton.disabled = false;
        cancelButton.disabled = false;
        confirmButton.innerHTML = original;
        errorLine.textContent = cleanError(error);
        errorLine.classList.remove("hidden");
      }
    });

    document.addEventListener("keydown", onKeydown);
    modalApi = { close };
    window.setTimeout(() => confirmButton.focus(), 30);
  });
}

function closeModal(result = false) {
  if (modalApi) {
    const close = modalApi.close;
    modalApi = null;
    close(result);
  }
}

async function confirmAction(title, description, opts = {}) {
  return showModal({
    title,
    description,
    iconName: opts.iconName || "alert-triangle",
    confirmText: opts.confirmText || "确定",
    cancelText: opts.cancelText || "取消",
    danger: Boolean(opts.danger),
    onConfirm: opts.onConfirm || (() => true),
  });
}

async function promptAction(title, description, opts = {}) {
  const input = el("textarea", {
    rows: 3,
    maxlength: 200,
    placeholder: opts.placeholder || "可选，最多 200 个字符",
    style: "min-height:88px",
  });
  return showModal({
    title,
    description,
    iconName: opts.iconName || "x-circle",
    confirmText: opts.confirmText || "确认",
    danger: true,
    body: input,
    onConfirm: () => String(input.value || "").trim(),
  });
}

/* ------------------------------------------------------------------ */
/* 启动与外壳                                                         */
/* ------------------------------------------------------------------ */

async function boot() {
  if (!bridge) {
    renderFatal(
      "未检测到 AstrBot 视图 bridge",
      "请从 AstrBot WebUI → 插件 → QQ官机群管 → 可视化视图打开本页面，不要直接访问 HTML 文件",
    );
    return;
  }
  try {
    state.context = await Promise.race([
      bridge.ready(),
      new Promise((resolve) => window.setTimeout(() => resolve(null), 2500)),
    ]);
  } catch {
    state.context = null;
  }
  if (state.context) {
    document.title =
      `${state.context.pageTitle || "群管控制台"} · ${state.context.displayName || "QQ官机群管"}`;
  }
  try {
    const preferences = await apiGet("ui/preferences");
    state.themeColor = preferences?.theme_color || "";
    state.wallpaper.opacity = clampNumber(
      preferences?.wallpaper_opacity,
      0,
      100,
      DEFAULT_WALLPAPER_OPACITY,
    );
    state.wallpaper.blur = clampNumber(
      preferences?.wallpaper_blur,
      0,
      40,
      DEFAULT_WALLPAPER_BLUR,
    );
  } catch {
    state.themeColor = "";
  }
  applyThemeColor(state.themeColor);
  try {
    const wallpaper = await apiGet("ui/wallpaper");
    state.wallpaper.url = wallpaper?.exists ? String(wallpaper.preview || "") : "";
  } catch {
    state.wallpaper.url = "";
  }
  applyWallpaper(state.wallpaper);
  renderShell();
  bindGlobalEvents();
  try {
    state.overview = await apiGet("overview");
    syncBadges();
  } catch {
    /* 首屏总览失败时仍允许进入其他页签 */
  }
  state.tab = tabFromHash();
  await navigate(state.tab, { updateHash: false });
  window.setInterval(poll, 60_000);
  window.setInterval(refreshSpamSilent, 5_000);
  window.setInterval(refreshServerSilent, 5_000);
}

function renderFatal(title, message) {
  app.replaceChildren(
    el(
      "div",
      { class: "boot-screen" },
      el("div", { class: "empty-icon" }, icon("alert-triangle", 24)),
      el("h2", { style: "margin:0;color:var(--text)" }, title),
      el("p", { style: "max-width:480px;text-align:center;margin:0" }, message),
      button(
        "重新加载",
        {
          className: "btn-primary",
          onClick: () => window.location.reload(),
        },
        icon("refresh-cw", 14),
        el("span", {}, "重新加载"),
      ),
    ),
  );
}

function renderShell() {
  const context = state.context || {};
  const displayName = context.displayName || "QQ官机群管";
  const pageTitle = context.pageTitle || "群管控制台";
  const subtitle = context.pluginName || PLUGIN_NAME;
  app.replaceChildren(
    el(
      "div",
      { class: "app-shell" },
      el(
        "header",
        { class: "topbar" },
        el(
          "div",
          { class: "topbar-inner" },
          el(
            "div",
            { class: "brand" },
            el(
              "div",
              { class: "brand-logo" },
              el("img", { src: "./assets/logo.png", alt: "" }),
            ),
            el(
              "div",
              { class: "brand-copy" },
              el(
                "h1",
                { class: "brand-title" },
                el("span", { id: "brand-name" }, displayName),
                el("span", { class: "version-pill", id: "version-pill" }, `v${PLUGIN_VERSION}`),
              ),
              el(
                "p",
                { class: "brand-subtitle", id: "brand-subtitle", title: subtitle },
                pageTitle,
              ),
            ),
          ),
          el("div", { class: "disclaimer-slot", id: "disclaimer-slot" }),
          el(
            "div",
            { class: "topbar-actions" },
            el(
              "span",
              { class: "status-pill", id: "status-pill" },
              el("span", { class: "status-dot" }),
              el("span", { id: "status-text" }, "连接中"),
            ),
            button(
              "检查更新",
              {
                className: "btn btn-ghost btn-sm topbar-update",
                id: "update-plugin-button",
                title: "检查 GitHub 最新版本，不会自动下载或覆盖插件",
                onClick: () => checkPluginUpdate(),
              },
              icon("refresh-cw", 13),
              el("span", {}, "检查更新"),
            ),
            iconButton("palette", "更改界面主题色", () => openThemeDialog(), {
              className: "icon-btn",
            }),
            iconButton("refresh-cw", "刷新当前页面", () => refreshCurrent(true), {
              className: "icon-btn",
              id: "refresh-button",
            }),
          ),
        ),
      ),
      el(
        "div",
        { class: "tabs-wrap" },
        el(
          "nav",
          { class: "tabs", "aria-label": "群管控制台导航" },
          ...TABS.map((tab) =>
            el(
              "button",
              {
                class: "tab",
                type: "button",
                title: tab.label,
                "aria-label": tab.label,
                dataset: { tab: tab.id },
                onclick: () => navigate(tab.id),
              },
              icon(tab.icon, 15),
              el("span", { class: "tab-label tab-label-full" }, tab.label),
              el("span", { class: "tab-label tab-label-short" }, tab.short || tab.label),
              tab.badge
                ? el("span", {
                    class: "tab-badge hidden",
                    dataset: { badge: tab.badge },
                  })
                : null,
            ),
          ),
        ),
      ),
      el("main", { class: "page", id: "page", "aria-live": "polite" }),
    ),
  );
  app.appendChild(el("div", { class: "app-wallpaper", id: "app-wallpaper" }));
  updateActiveTab();
}

function bindGlobalEvents() {
  window.addEventListener("hashchange", () => {
    const tab = tabFromHash();
    if (tab !== state.tab) navigate(tab, { updateHash: false });
  });
  window.addEventListener("beforeunload", (event) => {
    if (!settingsDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  });
  if (bridge?.onContext) {
    bridge.onContext((context) => {
      state.context = { ...(state.context || {}), ...(context || {}) };
      const brand = document.getElementById("brand-name");
      if (brand && context?.displayName) brand.textContent = context.displayName;
      const subtitle = document.getElementById("brand-subtitle");
      if (subtitle && context?.pageTitle) {
        subtitle.textContent = context.pageTitle;
        subtitle.title = context.pluginName || PLUGIN_NAME;
      }
    });
  }
}

function normalizeHexColor(value, fallback = DEFAULT_THEME_COLOR) {
  const text = String(value || "").trim();
  if (/^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase();
  const rgb = text.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    return `#${rgb
      .slice(1, 4)
      .map((part) => Number(part).toString(16).padStart(2, "0"))
      .join("")}`;
  }
  return fallback;
}

function currentBrandColor() {
  return normalizeHexColor(
    getComputedStyle(document.documentElement).getPropertyValue("--brand"),
    DEFAULT_THEME_COLOR,
  );
}

function applyThemeColor(color) {
  const root = document.documentElement;
  if (color) root.style.setProperty("--brand", color);
  else root.style.removeProperty("--brand");
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function applyWallpaper(wallpaper) {
  const root = document.documentElement;
  const url = String(wallpaper?.url || "");
  const opacity = clampNumber(wallpaper?.opacity, 0, 100, DEFAULT_WALLPAPER_OPACITY);
  const blur = clampNumber(wallpaper?.blur, 0, 40, DEFAULT_WALLPAPER_BLUR);
  if (url) {
    root.style.setProperty("--wallpaper-url", `url("${url}")`);
    root.style.setProperty("--wallpaper-opacity", String(opacity / 100));
    root.style.setProperty("--wallpaper-blur", `${blur}px`);
    root.classList.add("has-wallpaper");
  } else {
    root.style.removeProperty("--wallpaper-url");
    root.style.removeProperty("--wallpaper-opacity");
    root.style.removeProperty("--wallpaper-blur");
    root.classList.remove("has-wallpaper");
  }
}

async function checkPluginUpdate() {
  const buttonNode = document.getElementById("update-plugin-button");
  if (buttonNode) {
    buttonNode.disabled = true;
    buttonNode.replaceChildren(
      el("span", { class: "spinner" }),
      el("span", {}, "检查中…"),
    );
  }
  try {
    const status = await apiGet("update/status");
    if (status?.has_update) {
      toast(`有新版本：v${status.latest}`, "success", 7000);
    } else {
      toast(`当前已是最新版本 v${status?.current || PLUGIN_VERSION}`, "success");
    }
  } catch (error) {
    toast(cleanError(error), "error", 6000);
  } finally {
    if (buttonNode) {
      buttonNode.disabled = false;
      buttonNode.replaceChildren(
        icon("refresh-cw", 13),
        el("span", {}, "检查更新"),
      );
    }
  }
}

async function openThemeDialog() {
  const previous = state.themeColor || "";
  let draft = previous;
  const colorInput = el("input", {
    type: "color",
    value: previous || currentBrandColor(),
    "aria-label": "自定义主题色",
  });
  const colorValue = el("span", { class: "theme-color-value" });
  const preview = el(
    "div",
    { class: "theme-preview" },
    el(
      "div",
      {},
      el("p", { class: "theme-preview-title" }, "主色预览"),
      el("p", { class: "theme-preview-sub" }, "按钮、标签、强调色会同步变化"),
    ),
    el("span", { class: "btn btn-white btn-sm" }, "示例按钮"),
  );
  const swatches = PRESET_THEMES.map((preset) => {
    const swatch = el("button", {
      class: "theme-swatch",
      type: "button",
      title: preset.name,
      "aria-label": preset.name,
      style: `background:${preset.color}`,
      onclick: () => setDraft(preset.color),
    });
    swatch.dataset.color = preset.color;
    return swatch;
  });

  function setDraft(color) {
    draft = color ? normalizeHexColor(color) : "";
    colorInput.value = draft || currentBrandColor();
    colorValue.textContent = draft ? draft.toUpperCase() : "跟随默认主题";
    swatches.forEach((swatch) => {
      swatch.classList.toggle("is-active", swatch.dataset.color === draft);
    });
    applyThemeColor(draft);
  }

  colorInput.addEventListener("input", () => setDraft(colorInput.value));
  setDraft(draft);

  let wallpaperUrl = state.wallpaper.url || "";
  let wallpaperUpload = null;
  let wallpaperRemoved = false;
  const wallpaperThumb = el("div", { class: "theme-wallpaper-thumb" });
  const wallpaperHint = el("p", { class: "field-hint" }, "未导入壁纸，背景保持原来的渐变色");
  const wallpaperRemove = button(
    "移除壁纸",
    {
      className: "btn btn-ghost btn-sm hidden",
      onClick: () => {
        wallpaperUrl = "";
        wallpaperUpload = null;
        wallpaperRemoved = true;
        syncWallpaper();
      },
    },
    icon("trash", 13),
    el("span", {}, "移除壁纸"),
  );

  function syncWallpaper() {
    wallpaperThumb.replaceChildren(
      wallpaperUrl
        ? el("img", { src: wallpaperUrl, alt: "当前壁纸" })
        : el("div", { class: "theme-wallpaper-empty" }, icon("image", 20), el("span", {}, "未导入壁纸")),
    );
    wallpaperThumb.classList.toggle("is-empty", !wallpaperUrl);
    wallpaperRemove.classList.toggle("hidden", !wallpaperUrl);
    wallpaperHint.textContent = wallpaperUpload
      ? `待保存：${wallpaperUpload.name} · ${Math.round(wallpaperUpload.size / 1024)} KB`
      : wallpaperUrl
        ? "已经保存到插件数据目录，下次打开自动恢复"
        : "未导入壁纸，背景保持原来的渐变色";
    applyWallpaper({
      url: wallpaperUrl,
      opacity: Number(opacityInput.value),
      blur: Number(blurInput.value),
    });
  }

  const opacityInput = el("input", {
    type: "range",
    class: "theme-range",
    min: "0",
    max: "100",
    step: "1",
    value: String(clampNumber(state.wallpaper.opacity, 0, 100, DEFAULT_WALLPAPER_OPACITY)),
    "aria-label": "壁纸透明度",
  });
  const opacityValue = el("span", { class: "theme-range-value" });
  const blurInput = el("input", {
    type: "range",
    class: "theme-range",
    min: "0",
    max: "40",
    step: "1",
    value: String(clampNumber(state.wallpaper.blur, 0, 40, DEFAULT_WALLPAPER_BLUR)),
    "aria-label": "壁纸模糊度",
  });
  const blurValue = el("span", { class: "theme-range-value" });

  function syncRangeLabels() {
    opacityValue.textContent = `${opacityInput.value}%`;
    blurValue.textContent = `${blurInput.value} px`;
  }
  syncRangeLabels();
  opacityInput.addEventListener("input", () => {
    syncRangeLabels();
    applyWallpaper({
      url: wallpaperUrl,
      opacity: Number(opacityInput.value),
      blur: Number(blurInput.value),
    });
  });
  blurInput.addEventListener("input", () => {
    syncRangeLabels();
    applyWallpaper({
      url: wallpaperUrl,
      opacity: Number(opacityInput.value),
      blur: Number(blurInput.value),
    });
  });

  const body = el(
    "div",
    { class: "theme-dialog" },
    el(
      "p",
      { class: "theme-tip" },
      "选择预设，或用取色器自定义。保存后会写入插件数据目录，下次打开自动恢复。建议选择中深色，保证按钮文字对比度",
    ),
    el("div", { class: "theme-swatches" }, ...swatches),
    el(
      "div",
      { class: "theme-custom" },
      colorInput,
      colorValue,
      button(
        "恢复默认",
        {
          className: "btn btn-ghost btn-sm",
          onClick: () => setDraft(""),
        },
        icon("refresh-cw", 13),
        el("span", {}, "恢复默认"),
      ),
    ),
    preview,
    el("div", { class: "theme-divider" }),
    el(
      "div",
      { class: "theme-section-head" },
      el(
        "div",
        {},
        el("p", { class: "theme-section-title" }, "界面壁纸"),
        el(
          "p",
          { class: "theme-tip" },
          "导入一张图片铺满控制台背景，PNG / JPG，最大 8MB，会自动压缩到 1920 宽",
        ),
      ),
      el(
        "div",
        { class: "theme-wallpaper-actions" },
        button(
          "导入壁纸",
          { className: "btn btn-sm", onClick: () => pickWallpaper() },
          icon("upload", 13),
          el("span", {}, wallpaperUrl ? "替换壁纸" : "导入壁纸"),
        ),
        wallpaperRemove,
      ),
    ),
    wallpaperThumb,
    wallpaperHint,
    el(
      "div",
      { class: "theme-sliders" },
      el(
        "div",
        { class: "theme-slider-row" },
        el("span", { class: "theme-slider-label" }, "透明度"),
        opacityInput,
        opacityValue,
      ),
      el(
        "div",
        { class: "theme-slider-row" },
        el("span", { class: "theme-slider-label" }, "模糊度"),
        blurInput,
        blurValue,
      ),
    ),
  );

  function pickWallpaper() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.style.display = "none";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return;
      if (file.size > WALLPAPER_MAX_BYTES) {
        toast("壁纸不能超过 8MB", "error");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result || "");
        const image = new Image();
        image.onload = () => {
          const preview = shrinkWallpaper(image, rawUrl, file.type);
          wallpaperUrl = preview.url;
          wallpaperUpload = {
            name: preview.name,
            mime: preview.mime,
            data: preview.url.split(",", 2)[1] || "",
            size: preview.size,
          };
          wallpaperRemoved = false;
          syncWallpaper();
        };
        image.onerror = () => toast("读取图片失败", "error");
        image.src = rawUrl;
      };
      reader.onerror = () => toast("读取图片失败", "error");
      reader.readAsDataURL(file);
    });
    document.body.appendChild(input);
    input.click();
  }

  syncWallpaper();

  const saved = await showModal({
    title: "更改界面主题色",
    description: "只改变这个控制台的强调色，不影响 AstrBot 其他页面",
    iconName: "palette",
    confirmText: "保存主题",
    body,
    onConfirm: async () => {
      if (wallpaperRemoved) {
        await apiPost("ui/wallpaper/delete", {});
      } else if (wallpaperUpload) {
        await apiPost("ui/wallpaper/save", {
          name: wallpaperUpload.name,
          mime: wallpaperUpload.mime,
          data: wallpaperUpload.data,
        });
      }
      const result = await apiPost("ui/preferences/save", {
        theme_color: draft,
        wallpaper_opacity: Number(opacityInput.value),
        wallpaper_blur: Number(blurInput.value),
      });
      state.themeColor = result?.theme_color || "";
      state.wallpaper = {
        url: wallpaperUrl,
        opacity: Number(result?.wallpaper_opacity ?? opacityInput.value),
        blur: Number(result?.wallpaper_blur ?? blurInput.value),
      };
      applyThemeColor(state.themeColor);
      applyWallpaper(state.wallpaper);
      toast("界面设置已更新");
      return true;
    },
  });
  if (!saved) {
    applyThemeColor(previous);
    applyWallpaper(state.wallpaper);
  }
}

function shrinkWallpaper(image, rawUrl, mime) {
  const maxWidth = 1920;
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (width <= maxWidth && rawUrl.length < 1200 * 1024) {
    return {
      url: rawUrl,
      mime: mime === "image/webp" ? "image/jpeg" : mime || "image/jpeg",
      name: mime === "image/png" ? "wallpaper.png" : "wallpaper.jpg",
      size: Math.round(rawUrl.length * 0.75),
    };
  }
  const scale = Math.min(1, maxWidth / Math.max(1, width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0e1016";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.86);
  return {
    url,
    mime: "image/jpeg",
    name: "wallpaper.jpg",
    size: Math.round((url.split(",", 2)[1] || "").length * 0.75),
  };
}

function updateActiveTab() {
  document.querySelectorAll("[data-tab]").forEach((node) => {
    node.classList.toggle("is-active", node.dataset.tab === state.tab);
  });
}

function updateStatusPill() {
  const pill = document.getElementById("status-pill");
  const text = document.getElementById("status-text");
  if (!pill || !text) return;
  if (!state.overview) {
    text.textContent = "连接中";
    pill.title = "连接中";
    pill.classList.remove("is-warn");
    return;
  }
  const runtime = state.overview.runtime || {};
  const online = Number(runtime.online_platform_count || 0);
  if (online > 0) {
    text.textContent = runtime.per_group ? "运行中 · 分群模式" : "运行中 · 全局模式";
    pill.classList.remove("is-warn");
  } else {
    text.textContent = "平台离线";
    pill.classList.add("is-warn");
  }
  pill.title = text.textContent;
}

function setBadge(name, count) {
  const node = document.querySelector(`[data-badge="${name}"]`);
  if (!node) return;
  const number = Number(count) || 0;
  node.textContent = formatCount(number);
  node.classList.toggle("hidden", number <= 0);
  node.classList.toggle("is-hot", number > 0);
}

function syncBadges() {
  const runtime = state.overview?.runtime;
  const pendingCount =
    state.pending?.total ?? runtime?.pending_count ?? 0;
  const verifyCount =
    state.verifications?.total ?? runtime?.verification_count ?? 0;
  setBadge("pending", pendingCount);
  setBadge("verify", verifyCount);
  updateStatusPill();
}

function setRefreshSpinning(spinning) {
  const node = document.getElementById("refresh-button");
  if (node) node.classList.toggle("is-spinning", Boolean(spinning));
}

/* ------------------------------------------------------------------ */
/* 路由与加载                                                         */
/* ------------------------------------------------------------------ */

async function navigate(tab, opts = {}) {
  if (!TAB_IDS.includes(tab)) tab = "overview";
  if (
    !state.disclaimer?.accepted &&
    !["overview", "settings"].includes(tab)
  ) {
    toast("请先在配置页阅读并同意免责声明", "warning");
    tab = "settings";
  }
  if (tab === state.tab && tab === "settings" && settingsDirty()) return;
  if (state.tab === "settings" && tab !== "settings" && settingsDirty()) {
    const stay = await confirmAction(
      "离开配置页面？",
      "当前有未保存的配置修改，离开后将丢失这些修改",
      { confirmText: "仍然离开", danger: true },
    );
    if (!stay) return;
  }
  state.tab = tab;
  if (opts.updateHash !== false) setHash(tab);
  updateActiveTab();
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderLoading();
  try {
    await loadTab(tab);
  } catch (error) {
    renderError(error);
  }
}

async function loadTab(tab) {
  const seq = ++state.requestSeq;
  if (tab === "overview") {
    const data = await apiGet("overview");
    if (seq !== state.requestSeq) return;
    state.overview = data;
    state.disclaimer = data.disclaimer || state.disclaimer;
    renderDisclaimerHeader();
    syncBadges();
    renderOverview();
    return;
  }
  if (tab === "pending") {
    const data = await apiGet("pending");
    if (seq !== state.requestSeq) return;
    state.pending = data;
    syncBadges();
    renderPending();
    return;
  }
  if (tab === "verify") {
    const data = await apiGet("verifications");
    if (seq !== state.requestSeq) return;
    state.verifications = data;
    syncBadges();
    renderVerify();
    return;
  }
  if (tab === "groups") {
    const data = await apiGet("groups");
    if (seq !== state.requestSeq) return;
    state.groups = data;
    if (!state.selectedGroup || !data.items.some((item) => item.umo === state.selectedGroup)) {
      state.selectedGroup = data.items[0]?.umo || "";
    }
    renderGroups();
    if (state.selectedGroup) await loadGroupDetail(state.selectedGroup, seq);
    return;
  }
  if (tab === "spam") {
    if (state.monitorView === "server") {
      await loadServerData(seq);
      if (seq !== state.requestSeq) return;
      renderMonitor();
      return;
    }
    const data = await apiGet("spam");
    if (!state.groups) {
      try {
        state.groups = await apiGet("groups");
      } catch {
        state.groups = { items: [] };
      }
    }
    if (seq !== state.requestSeq) return;
    state.spam = data;
    await loadRecallData(seq);
    if (seq !== state.requestSeq) return;
    renderMonitor();
    return;
  }
  if (tab === "settings") {
    if (!state.groups) {
      try {
        state.groups = await apiGet("groups");
      } catch {
        state.groups = { items: [] };
      }
    }
    if (state.configScope === "group" && !state.selectedGroup) {
      state.selectedGroup = state.groups.items?.[0]?.umo || "";
    }
    try {
      state.disclaimer = await apiGet("disclaimer");
    } catch {
      state.disclaimer = state.overview?.disclaimer || state.disclaimer;
    }
    renderDisclaimerHeader();
    if (seq !== state.requestSeq) return;
    const umo = state.configScope === "group" ? state.selectedGroup : "";
    const data = await apiGet("config", umo ? { umo } : undefined);
    if (seq !== state.requestSeq) return;
    applyConfigData(data);
    renderSettings();
    return;
  }
  if (tab === "lexicon") {
    const data = await apiGet("lexicons");
    if (seq !== state.requestSeq) return;
    state.lexicons = data;
    renderLexicon();
    return;
  }
  if (tab === "menu") {
    const data = await apiGet("menu");
    if (seq !== state.requestSeq) return;
    state.menu = data;
    renderMenuEditor();
    return;
  }
  if (tab === "data") {
    if (!state.overview) {
      const data = await apiGet("overview");
      if (seq !== state.requestSeq) return;
      state.overview = data;
      state.disclaimer = data.disclaimer || state.disclaimer;
      renderDisclaimerHeader();
      syncBadges();
    }
    renderData();
    return;
  }
  if (tab === "broadcast") {
    if (!state.groups) {
      try {
        state.groups = await apiGet("groups");
      } catch {
        state.groups = { items: [] };
      }
    }
    renderBroadcast();
  }
}

async function refreshCurrent(showToast = false, silent = false) {
  if (state.busy.size > 0) return;
  if (state.tab === "settings" && settingsDirty()) {
    const ok = await confirmAction(
      "刷新配置页面？",
      "当前有未保存的配置修改，刷新后将丢失这些修改",
      { confirmText: "仍然刷新", danger: true },
    );
    if (!ok) return;
  }
  if (!silent) setRefreshSpinning(true);
  try {
    await loadTab(state.tab);
    if (showToast) toast("已刷新", "success", 1800);
  } catch (error) {
    if (!silent) toast(cleanError(error), "error");
  } finally {
    setRefreshSpinning(false);
  }
}

async function refreshOverviewSilent() {
  try {
    state.overview = await apiGet("overview");
    syncBadges();
    if (state.tab === "overview") renderOverview();
  } catch {
    /* 统计刷新失败不影响当前操作结果 */
  }
}

async function refreshSpamSilent() {
  if (state.tab !== "spam" || document.visibilityState !== "visible") return;
  if (state.busy.size > 0 || modalApi) return;
  if (state.monitorView === "risk" && state.recallDirty) return;
  const active = document.activeElement;
  if (
    active &&
    ["INPUT", "TEXTAREA"].includes(active.tagName) &&
    active.closest(".monitor-content")
  ) {
    return;
  }
  try {
    state.spam = await apiGet("spam");
    await loadRecallData();
    if (state.tab === "spam") renderMonitor();
  } catch {
    /* 实时刷新失败时不打断当前页面 */
  }
}

async function poll() {
  if (document.visibilityState !== "visible") return;
  if (!["overview", "pending", "verify", "spam"].includes(state.tab)) return;
  if (state.busy.size > 0 || modalApi) return;
  const active = document.activeElement;
  if (
    active &&
    ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName) &&
    active.closest(".toolbar")
  ) {
    return;
  }
  try {
    await loadTab(state.tab);
  } catch {
    /* 轮询失败不打扰用户 */
  }
}

function renderLoading() {
  const page = document.getElementById("page");
  if (!page) return;
  const cards = [];
  for (let index = 0; index < (state.tab === "settings" ? 4 : 3); index += 1) {
    cards.push(el("div", { class: "skeleton skeleton-card" }));
  }
  page.replaceChildren(
    el(
      "div",
      { class: "stack" },
      el("div", { class: "skeleton", style: "height:132px;border-radius:22px" }),
      el("div", { class: "skeleton", style: "height:76px;border-radius:15px" }),
      ...cards,
    ),
  );
}

function renderError(error) {
  const page = document.getElementById("page");
  if (!page) return;
  page.replaceChildren(
    el(
      "div",
      { class: "card" },
      el(
        "div",
        { class: "empty" },
        el("div", { class: "empty-icon" }, icon("alert-triangle", 23)),
        el("h3", {}, "加载失败"),
        el("p", {}, cleanError(error)),
        button("重试", {
          className: "btn-primary",
          onClick: () => refreshCurrent(false),
        }),
      ),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* 总览                                                               */
/* ------------------------------------------------------------------ */

function renderDisclaimerHeader() {
  const slot = document.getElementById("disclaimer-slot");
  if (!slot) return;
  if (state.disclaimer?.accepted) {
    slot.replaceChildren();
    return;
  }
  slot.replaceChildren(
    el(
      "button",
      {
        class: "topbar-disclaimer",
        type: "button",
        onclick: () => navigate("settings"),
        title: "阅读并同意免责声明",
      },
      icon("alert-triangle", 14),
      el(
        "span",
        {},
        "免责声明未同意 插件功能暂不可用 点击前往插件设置阅读并同意",
      ),
    ),
  );
}

function renderOverview() {
  const data = state.overview;
  if (!data) return renderLoading();
  const page = document.getElementById("page");
  const runtime = data.runtime || {};
  const features = data.features || [];
  const groups = data.groups || [];
  const pending = data.pending || [];
  const verifications = data.verifications || [];
  const health = data.health || [];

  const hero = el(
    "section",
    { class: "hero" },
    el(
      "div",
      { class: "hero-copy" },
      el(
        "span",
        { class: "eyebrow" },
        icon("sparkles", 13),
        "QQ 官方机器人 · 群管理",
      ),
      el("h1", {}, "群管控制台"),
      el(
        "p",
        {},
        runtime.per_group
          ? "当前使用分群配置：每个群可以拥有独立的开关、词表与安全限制"
          : "当前使用全局配置：所有群共享同一套群管开关与安全限制",
        runtime.pending_count
          ? ` 有 ${runtime.pending_count} 条入群申请等待处理`
          : " 暂无待处理申请",
      ),
      el(
        "div",
        { class: "hero-actions" },
        button(
          "处理入群申请",
          {
            className: "btn-white",
            onClick: () => navigate("pending"),
          },
          icon("inbox", 15),
          el("span", {}, "处理入群申请"),
        ),
        button(
          "查看验证队列",
          {
            className: "btn-ghost",
            onClick: () => navigate("verify"),
          },
          icon("badge-check", 15),
          el("span", {}, "查看验证队列"),
        ),
        button(
          "编辑配置",
          {
            className: "btn-ghost",
            onClick: () => navigate("settings"),
          },
          icon("settings", 15),
          el("span", {}, "编辑配置"),
        ),
      ),
    ),
    el(
      "div",
      { class: "hero-side" },
      el(
        "div",
        { class: "hero-orbit" },
        el("span", { class: "hero-orbit-dot" }),
        el("span", { class: "hero-orbit-dot" }),
        el("span", { class: "hero-orbit-dot" }),
        el("div", { class: "hero-orbit-center" }, icon("shield-check", 36)),
      ),
    ),
  );

  const stats = el(
    "section",
    { class: "stat-grid" },
    statCard(
      "inbox",
      "待审申请",
      runtime.pending_count,
      runtime.pending_count ? "需要人工处理" : "队列已清空",
      "",
    ),
    statCard(
      "badge-check",
      "未完成验证",
      runtime.verification_count,
      runtime.enabled_verify_groups
        ? `${runtime.enabled_verify_groups} 个群已开启验证`
        : "未开启进群验证",
      "is-warning",
    ),
    statCard(
      "users",
      "已接入群",
      runtime.group_count,
      runtime.per_group ? "分群配置已启用" : "全局配置模式",
      "is-info",
    ),
    statCard(
      "shield",
      "插件群管",
      runtime.admin_count,
      "由插件额外授权",
      "is-success",
    ),
  );

  const featureCard = el(
    "section",
    { class: "card" },
    cardHead(
      "sparkles",
      "功能开关",
      "所有群管能力的当前生效状态",
      button("去配置", {
        className: "card-link",
        onClick: () => navigate("settings"),
      }),
    ),
    el("div", { class: "card-body" }, featureBoard(features)),
  );

  const pendingCard = el(
    "section",
    { class: "card" },
    cardHead(
      "inbox",
      "最新入群申请",
      pending.length ? `显示最近 ${pending.length} 条` : "暂无待处理申请",
      button("全部", {
        className: "card-link",
        onClick: () => navigate("pending"),
      }),
    ),
    el(
      "div",
      { class: "card-body" },
      pending.length
        ? el(
            "div",
            { class: "mini-queue" },
            ...pending.map((item) =>
              el(
                "button",
                {
                  class: "mini-item",
                  type: "button",
                  style: "width:100%;background:none;border:0;text-align:left;cursor:pointer",
                  onClick: () => navigate("pending"),
                },
                el("span", { class: "mini-avatar" }, initials(item.nickname)),
                el(
                  "span",
                  { class: "mini-copy" },
                  el("p", { class: "mini-title" }, item.nickname),
                  el("p", { class: "mini-sub" }, item.group_label),
                ),
                el("span", { class: "mini-time" }, formatTime(item.stored_at)),
              ),
            ),
          )
        : emptyInline("inbox", "队列已清空", "新的入群申请会出现在这里"),
    ),
  );

  const verifyCard = el(
    "section",
    { class: "card" },
    cardHead(
      "badge-check",
      "进群验证",
      verifications.length ? `待处理 ${verifications.length} 人` : "暂无待处理验证",
      button("全部", {
        className: "card-link",
        onClick: () => navigate("verify"),
      }),
    ),
    el(
      "div",
      { class: "card-body" },
      verifications.length
        ? el(
            "div",
            { class: "mini-queue" },
            ...verifications.map((item) =>
              el(
                "button",
                {
                  class: "mini-item",
                  type: "button",
                  style: "width:100%;background:none;border:0;text-align:left;cursor:pointer",
                  onClick: () => navigate("verify"),
                },
                el(
                  "span",
                  { class: "mini-avatar" },
                  item.status === "failed" ? icon("x", 15) : initials(item.member_short),
                ),
                el(
                  "span",
                  { class: "mini-copy" },
                  el("p", { class: "mini-title" }, item.member_short),
                  el(
                    "p",
                    { class: "mini-sub" },
                    item.status === "failed"
                      ? "验证失败，等待管理员处理"
                      : item.remaining_seconds
                        ? `剩余 ${formatDuration(item.remaining_seconds)}`
                        : "等待作答",
                  ),
                ),
                el(
                  "span",
                  { class: "mini-time" },
                  item.status === "failed" ? "失败" : `${item.failures}/${item.max_failures}`,
                ),
              ),
            ),
          )
        : emptyInline("badge-check", "暂无验证", "新成员进群并开启验证后会出现在这里"),
    ),
  );

  const groupsCard = el(
    "section",
    { class: "card" },
    cardHead(
      "users",
      "群组概览",
      groups.length ? `共 ${runtime.group_count} 个群` : "尚未发现群组",
      button("查看全部", {
        className: "card-link",
        onClick: () => navigate("groups"),
      }),
    ),
    el(
      "div",
      { class: "card-body" },
      groups.length
        ? el(
            "div",
            { class: "mini-queue" },
            ...groups.slice(0, 6).map((group) =>
              el(
                "button",
                {
                  class: "mini-item",
                  type: "button",
                  style: "width:100%;background:none;border:0;text-align:left;cursor:pointer",
                  onClick: () => {
                    state.selectedGroup = group.umo;
                    navigate("groups");
                  },
                },
                el(
                  "span",
                  { class: "mini-avatar" },
                  icon(group.profile?.exists ? "shield-check" : "globe", 15),
                ),
                el(
                  "span",
                  { class: "mini-copy" },
                  el("p", { class: "mini-title" }, group.note || group.group_name || (group.group_uid ? `群 ${group.group_uid}` : group.label)),
                  el("p", { class: "mini-sub mono" }, group.umo),
                ),
                el(
                  "span",
                  { class: "mini-time" },
                  group.pending_count
                    ? `${group.pending_count} 待审`
                    : group.verification_count
                      ? `${group.verification_count} 验证`
                      : group.profile?.exists
                        ? "已配置"
                        : group.last_seen
                          ? formatTime(group.last_seen)
                          : "继承全局",
                ),
              ),
            ),
          )
        : emptyInline("users", "暂无群组", "群消息、入群申请、验证或群管操作后会记录群组"),
    ),
  );

  const healthCard = el(
    "section",
    { class: "card" },
    cardHead("shield", "运行状态", "快速检查关键依赖", null),
    el(
      "div",
      { class: "card-body" },
      el(
        "div",
        { class: "health-list" },
        ...health.map((item) =>
          el(
            "div",
            { class: "health-item" },
            el(
              "span",
              { class: `health-icon is-${item.status === "ok" ? "" : item.status}` },
              icon(item.status === "ok" ? "check" : item.status === "warn" ? "alert-triangle" : "info", 14),
            ),
            el(
              "div",
              { class: "health-copy" },
              el("p", { class: "health-label" }, item.label),
              el("p", { class: "health-detail" }, item.detail),
            ),
          ),
        ),
      ),
    ),
  );

  const runtimeCard = el(
    "section",
    { class: "card" },
    cardHead("gauge", "运行参数", "当前插件实例的关键信息", null),
    el(
      "div",
      { class: "card-body" },
      el(
        "div",
        { class: "kv-list" },
        kvRow("插件版本", `v${data.plugin?.version || PLUGIN_VERSION}`),
        kvRow("配置模式", runtime.per_group ? "分群配置" : "全局配置"),
        kvRow("配置布局", `v${runtime.config_layout_version ?? 0}`),
        kvRow(
          "QQ 平台",
          `${runtime.online_platform_count || 0}/${(runtime.platforms || []).length} 在线`,
        ),
        kvRow("数据保留", `${runtime.retention_days || 30} 天`),
        kvRow("视图 API", state.overview ? "已连接" : "未连接"),
      ),
    ),
  );

  page.replaceChildren(
    ...[hero, stats,
    el(
      "div",
      { class: "layout-2" },
      el("div", { class: "stack" }, featureCard, el("div", { class: "queue-grid" }, pendingCard, verifyCard), groupsCard),
      el("div", { class: "stack" }, healthCard, runtimeCard),
    ),
    footer()].filter(Boolean),
  );
}

function statCard(iconName, label, value, hint, tone) {
  return el(
    "article",
    { class: "stat-card" },
    el("div", { class: `stat-icon ${tone || ""}` }, icon(iconName, 18)),
    el(
      "div",
      { class: "stat-copy" },
      el("p", { class: "stat-label" }, label),
      el("p", { class: "stat-value" }, formatCount(value)),
      el("p", { class: "stat-hint" }, hint),
    ),
  );
}

function cardHead(iconName, title, subtitle, action) {
  return el(
    "div",
    { class: "card-head" },
    el("div", { class: "card-head-icon" }, icon(iconName, 16)),
    el(
      "div",
      { class: "card-head-copy" },
      el("h2", { class: "card-title" }, title),
      subtitle ? el("p", { class: "card-subtitle" }, subtitle) : null,
    ),
    action,
  );
}

function featureBoard(features) {
  const groups = new Map();
  for (const feature of features) {
    if (!groups.has(feature.category)) groups.set(feature.category, []);
    groups.get(feature.category).push(feature);
  }
  if (!groups.size) return emptyInline("sparkles", "暂无功能数据", "插件加载后可查看功能状态");
  return el(
    "div",
    { class: "feature-wrap" },
    ...Array.from(groups.entries()).map(([category, items]) =>
      el(
        "div",
        { class: "feature-group" },
        el("p", { class: "feature-group-title" }, category),
        el(
          "div",
          { class: "feature-chips" },
          ...items.map((feature) =>
            el(
              "span",
              { class: `feature-chip ${feature.enabled ? "is-on" : ""}` },
              el("span", { class: "feature-chip-dot" }),
              feature.name,
            ),
          ),
        ),
      ),
    ),
  );
}

function emptyInline(iconName, title, description) {
  return el(
    "div",
    { class: "empty", style: "padding:26px 14px" },
    el("div", { class: "empty-icon", style: "width:42px;height:42px;border-radius:12px" }, icon(iconName, 19)),
    el("h3", {}, title),
    el("p", {}, description),
  );
}

function kvRow(key, value) {
  return el(
    "div",
    { class: "kv-row" },
    el("span", { class: "kv-key" }, key),
    el("span", { class: "kv-value", title: String(value) }, String(value)),
  );
}

function footer() {
  return el(
    "footer",
    { class: "footer" },
    el("span", {}, "QQ官机群管 · WebUI 视图"),
    el("span", { class: "dot-sep" }, "·"),
    el("span", {}, `v${PLUGIN_VERSION}`),
    el("span", { class: "dot-sep" }, "·"),
    el("span", {}, "数据仅在 AstrBot 本地处理"),
    el("span", { class: "dot-sep" }, "·"),
    el(
      "span",
      {},
      "插件作者：",
      el(
        "a",
        {
          class: "footer-link",
          href: "https://github.com/1023286457",
          target: "_blank",
          rel: "noopener noreferrer",
        },
        "简单么么熊",
      ),
    ),
    el("span", { class: "dot-sep" }, "·"),
    el("span", {}, "QQ：1023286457"),
    el("span", { class: "dot-sep" }, "·"),
    el("span", {}, "QQ群：1081896895"),
  );
}

/* ------------------------------------------------------------------ */
/* 入群审批                                                           */
/* ------------------------------------------------------------------ */

function renderPending() {
  const data = state.pending || { items: [], total: 0 };
  const items = data.items || [];
  const page = document.getElementById("page");
  const groups = uniqueGroups(items);
  if (
    state.filters.pendingGroup &&
    !groups.some(([value]) => value === state.filters.pendingGroup)
  ) {
    state.filters.pendingGroup = "";
  }

  const list = el("div", { class: "queue-list", id: "pending-list" });
  const count = el("span", { id: "pending-count" }, `${items.length} 条待处理`);
  const search = el("input", {
    type: "search",
    placeholder: "搜索昵称或群组",
    value: state.filters.pendingText,
    oninput: (event) => {
      state.filters.pendingText = event.target.value;
      renderPendingList();
    },
  });
  const groupSelect = el(
    "select",
    {
      class: "select",
      onchange: (event) => {
        state.filters.pendingGroup = event.target.value;
        renderPendingList();
      },
    },
    el("option", { value: "" }, "全部群组"),
    ...groups.map(([value, label]) => el("option", { value }, label)),
  );
  groupSelect.value = state.filters.pendingGroup;

  page.replaceChildren(
    el(
      "div",
      { class: "toolbar" },
      el("h2", { class: "toolbar-title" }, "入群审批", count),
      el("div", { class: "search" }, icon("search", 14), search),
      groupSelect,
      iconButton("refresh-cw", "刷新", () => refreshCurrent(true)),
      button(
        "一键删除",
        {
          className: "btn-ghost btn-sm danger pending-delete-btn",
          onClick: () => deleteAllPending(),
          disabled: !items.length,
          title: items.length ? "删除全部后台待审记录" : "当前没有待审记录",
        },
        icon("trash", 13),
        el("span", {}, "一键删除"),
      ),
    ),
    list,
    footer(),
  );
  renderPendingList();
}

function renderPendingList() {
  const container = document.getElementById("pending-list");
  if (!container) return;
  const all = state.pending?.items || [];
  const text = state.filters.pendingText.trim().toLowerCase();
  const group = state.filters.pendingGroup;
  const items = all.filter((item) => {
    if (group && item.group_umo !== group) return false;
    if (!text) return true;
    return `${item.nickname} ${item.group_label} ${item.source}`
      .toLowerCase()
      .includes(text);
  });
  const count = document.getElementById("pending-count");
  if (count) count.textContent = `${items.length} 条待处理`;
  if (!items.length) {
    container.replaceChildren(
      el(
        "div",
        { class: "card" },
        el(
          "div",
          { class: "empty" },
          el("div", { class: "empty-icon" }, icon("inbox", 24)),
          el("h3", {}, all.length ? "没有匹配的申请" : "所有申请都处理完了"),
          el("p", {}, all.length ? "调整搜索或群组筛选后再试" : "新的入群申请会自动出现在这里"),
        ),
      ),
    );
    return;
  }
  container.replaceChildren(...items.map((item) => pendingCard(item)));
}

function pendingCard(item) {
  const busy = state.busy.has(item.id);
  const hasDetails =
    Boolean(item.verify_message) ||
    Boolean(item.risk_tips) ||
    (item.questions || []).length > 0;
  const details = el(
    "div",
    { class: "queue-detail hidden" },
    item.verify_message ? el("div", {}, `验证消息：${item.verify_message}`) : null,
    ...(item.questions || []).map((qa) =>
      el(
        "div",
        { style: "margin-top:4px" },
        el("span", { class: "muted" }, `问：${qa.question || "（无问题）"}`),
        el("br"),
        el("span", {}, `答：${qa.answer || "（未回答）"}`),
      ),
    ),
    item.risk_tips ? el("div", { class: "tag is-warning" }, `风险提示：${item.risk_tips}`) : null,
  );
  const expand = hasDetails
    ? el(
        "button",
        {
          class: "queue-expand",
          type: "button",
          onclick: () => {
            const hidden = details.classList.toggle("hidden");
            expand.textContent = hidden ? "展开详情" : "收起详情";
          },
        },
        "展开详情",
      )
    : null;
  return el(
    "article",
    { class: "queue-card" },
    el("div", { class: "queue-avatar" }, initials(item.nickname)),
    el(
      "div",
      { class: "queue-main" },
      el(
        "div",
        { class: "queue-head" },
        el("h3", { class: "queue-name" }, item.nickname || "未提供昵称"),
        el("span", { class: "tag is-brand" }, item.source || "未知来源"),
        item.risk_tips ? el("span", { class: "tag is-warning" }, "风险提示") : null,
        item.can_review ? null : el("span", { class: "tag is-danger" }, "平台离线"),
      ),
      el(
        "div",
        { class: "meta-line" },
        el("span", {}, item.group_label),
        el("span", {}, formatTime(item.apply_at || item.stored_at)),
        item.questions?.length
          ? el("span", {}, `${item.questions.length} 个入群问题`)
          : el("span", {}, "无入群问题"),
      ),
      item.questions?.length
        ? el(
            "div",
            { class: "qa-preview" },
            ...item.questions.slice(0, 2).map((qa) =>
              el(
                "div",
                { class: "qa-row" },
                el("span", { class: "qa-label" }, "问"),
                el(
                  "span",
                  { class: "qa-text" },
                  `${qa.question || "（无问题）"}`,
                  el("br"),
                  el("span", { class: "muted" }, `答：${qa.answer || "（未回答）"}`),
                ),
              ),
            ),
          )
        : null,
      details,
      expand,
    ),
    el(
      "div",
      { class: "queue-actions" },
      button(
        "删除",
        {
          className: "btn-ghost btn-sm",
          onClick: () => deletePending(item),
        },
        icon("trash", 13),
        el("span", {}, "删除"),
      ),
      button(
        "拒绝",
        {
          className: "btn-danger btn-sm",
          disabled: busy || !item.can_review,
          onClick: () => declinePending(item),
        },
        icon("x", 13),
        el("span", {}, "拒绝"),
      ),
      button(
        "同意",
        {
          className: "btn-success btn-sm",
          disabled: busy || !item.can_review,
          onClick: () => approvePending(item),
        },
        busy ? el("span", { class: "spinner" }) : icon("check", 13),
        el("span", {}, busy ? "处理中" : "同意"),
      ),
    ),
  );
}

async function approvePending(item) {
  const ok = await confirmAction(
    "同意入群申请",
    `确认同意 ${item.nickname || "该用户"} 加入 ${item.group_label}？审批结果会直接提交到 QQ`,
    { iconName: "user-plus", confirmText: "同意入群" },
  );
  if (!ok) return;
  await runPendingAction(item, "approve");
}

async function declinePending(item) {
  const reason = await promptAction(
    "拒绝入群申请",
    `填写拒绝理由（可留空），将直接提交到 QQ：${item.nickname || "该用户"} · ${item.group_label}`,
    { confirmText: "拒绝申请", placeholder: "例如：答案与群主题无关" },
  );
  if (reason === false) return;
  await runPendingAction(item, "decline", reason);
}

async function deletePending(item) {
  const ok = await confirmAction(
    "删除后台待审记录",
    `只删除后台这条待审记录，不会同意或拒绝 QQ 群里的入群申请：${item.nickname || "该用户"} · ${item.group_label}`,
    { iconName: "trash", confirmText: "删除记录", danger: true },
  );
  if (!ok) return;
  try {
    const result = await apiPost("pending/delete", { id: item.id });
    toast(result?.message || "已删除后台待审记录", "success", 5000);
    state.busy.delete(item.id);
    if (state.tab === "pending") await loadTab("pending");
    await refreshOverviewSilent();
    syncBadges();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

async function deleteAllPending() {
  const total = state.pending?.items?.length || 0;
  if (!total) {
    toast("当前没有待审记录", "error");
    return;
  }
  const ok = await confirmAction(
    "一键删除待审记录",
    `确定删除全部 ${total} 条后台待审记录？只清本地记录，不会同意或拒绝 QQ 群里的入群申请`,
    { iconName: "trash", confirmText: "全部删除", danger: true },
  );
  if (!ok) return;
  try {
    const result = await apiPost("pending/delete_all", {});
    toast(result?.message || `已删除 ${total} 条待审记录`, "success", 5000);
    await loadTab("pending");
    await refreshOverviewSilent();
    syncBadges();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

async function runPendingAction(item, action, reason = "") {
  state.busy.add(item.id);
  renderPendingList();
  try {
    const result = await apiPost("pending/review", {
      id: item.id,
      action,
      reason: reason || "",
    });
    toast(result?.message || (action === "approve" ? "已同意入群申请" : "已拒绝入群申请"));
    if (state.tab === "pending") await loadTab("pending");
    await refreshOverviewSilent();
    syncBadges();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
    if (state.tab === "pending") {
      try {
        await loadTab("pending");
      } catch {
        /* 保留当前列表，错误已在上面提示 */
      }
    }
  } finally {
    state.busy.delete(item.id);
    if (state.tab === "pending") renderPendingList();
  }
}

/* ------------------------------------------------------------------ */
/* 进群验证                                                           */
/* ------------------------------------------------------------------ */

function renderVerify() {
  const data = state.verifications || { items: [], total: 0 };
  const items = data.items || [];
  const page = document.getElementById("page");
  const groups = uniqueGroups(items);
  if (
    state.filters.verifyGroup &&
    !groups.some(([value]) => value === state.filters.verifyGroup)
  ) {
    state.filters.verifyGroup = "";
  }
  const count = el("span", { id: "verify-count" }, `${items.length} 人待处理`);
  const search = el("input", {
    type: "search",
    placeholder: "搜索成员或群组",
    value: state.filters.verifyText,
    oninput: (event) => {
      state.filters.verifyText = event.target.value;
      renderVerifyList();
    },
  });
  const groupSelect = el(
    "select",
    {
      class: "select",
      onchange: (event) => {
        state.filters.verifyGroup = event.target.value;
        renderVerifyList();
      },
    },
    el("option", { value: "" }, "全部群组"),
    ...groups.map(([value, label]) => el("option", { value }, label)),
  );
  groupSelect.value = state.filters.verifyGroup;

  page.replaceChildren(
    el(
      "div",
      { class: "toolbar" },
      el("h2", { class: "toolbar-title" }, "进群验证", count),
      el("div", { class: "search" }, icon("search", 14), search),
      groupSelect,
      button(
        "一键通过所有验证",
        { className: "btn-primary btn-sm", onClick: () => releaseAllVerifications() },
        icon("badge-check", 14),
        el("span", {}, "一键通过所有验证"),
      ),
      iconButton("refresh-cw", "刷新", () => refreshCurrent(true)),
    ),
    el("div", { class: "verify-grid", id: "verify-list" }),
    footer(),
  );
  renderVerifyList();
}

function filteredVerifications() {
  const all = state.verifications?.items || [];
  const text = state.filters.verifyText.trim().toLowerCase();
  const group = state.filters.verifyGroup;
  return all.filter((item) => {
    if (group && item.group_umo !== group) return false;
    if (!text) return true;
    return `${item.member_openid} ${item.member_short} ${item.group_label} ${item.question}`
      .toLowerCase()
      .includes(text);
  });
}

async function releaseAllVerifications() {
  const items = filteredVerifications();
  if (!items.length) {
    toast("当前筛选下没有待处理的验证", "warning");
    return;
  }
  const ok = await confirmAction(
    "一键通过所有验证",
    `确认通过当前筛选的 ${items.length} 名成员？验证失败被禁言的成员会同时尝试解禁；该操作不会影响其他筛选范围外的记录`,
    { iconName: "badge-check", confirmText: "全部通过" },
  );
  if (!ok) return;
  try {
    const result = await apiPost(
      "verifications/release-all",
      { ids: items.map((item) => item.id) },
    );
    toast(result?.message || `已放行 ${result?.released || 0} 人`);
    await refreshCurrent(true);
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

function renderVerifyList() {
  const container = document.getElementById("verify-list");
  if (!container) return;
  const all = state.verifications?.items || [];
  const items = filteredVerifications();
  const count = document.getElementById("verify-count");
  if (count) count.textContent = `${items.length} 人待处理`;
  if (!items.length) {
    container.replaceChildren(
      el(
        "div",
        { class: "card", style: "grid-column:1/-1" },
        el(
          "div",
          { class: "empty" },
          el("div", { class: "empty-icon" }, icon("badge-check", 24)),
          el("h3", {}, all.length ? "没有匹配的验证" : "没有待处理的进群验证"),
          el("p", {}, all.length ? "调整搜索或群组筛选后再试" : "新成员进群并开启验证后会出现在这里"),
        ),
      ),
    );
    return;
  }
  container.replaceChildren(...items.map((item) => verifyCard(item)));
}

function verifyCard(item) {
  const busy = state.busy.has(item.id);
  const failed = item.status === "failed";
  const countdown = failed
    ? "等待管理员处理"
    : item.remaining_seconds
      ? `剩余 ${formatDuration(item.remaining_seconds)}`
      : item.expired
        ? "已超时"
        : "等待作答";
  return el(
    "article",
    { class: `verify-card ${failed ? "is-failed" : ""}` },
    el(
      "div",
      { class: "verify-head" },
      el("div", { class: "queue-avatar" }, failed ? icon("x", 16) : initials(item.member_short)),
      el(
        "div",
        { class: "verify-member" },
        el("p", { class: "verify-name" }, item.member_short || item.member_openid),
        el(
          "p",
          { class: "meta-line", style: "margin-top:0" },
          el("span", {}, item.group_label),
          el("span", {}, item.mode_label),
        ),
      ),
      el(
        "span",
        { class: `tag ${failed ? "is-danger" : item.expired ? "is-warning" : "is-info"}` },
        item.status_label,
      ),
    ),
    el("div", { class: "verify-question" }, item.question || "（题目为空）"),
    el(
      "div",
      { class: "verify-meta" },
      el("span", {}, `答错 ${item.failures}/${item.max_failures} 次`),
      el("span", {}, countdown),
      el("span", {}, item.delivered ? "题目已送达" : "题目未送达"),
      item.timeout_handled ? el("span", {}, "超时已处理") : null,
      item.can_act ? null : el("span", { class: "tag is-danger" }, "平台离线"),
    ),
    el(
      "div",
      { class: "verify-actions" },
      button(
        "放行",
        {
          className: "btn-success btn-sm",
          disabled: busy || !item.can_act,
          onClick: () => releaseVerification(item),
        },
        busy ? el("span", { class: "spinner" }) : icon("check", 13),
        el("span", {}, "放行"),
      ),
      button(
        "重新出题",
        {
          className: "btn-sm",
          disabled: busy || !item.can_act,
          onClick: () => retryVerification(item),
        },
        icon("refresh-cw", 13),
        el("span", {}, "重新出题"),
      ),
    ),
  );
}

async function releaseVerification(item) {
  const ok = await confirmAction(
    "放行该成员",
    item.status === "failed"
      ? `确认放行 ${item.member_short}？该成员当前处于验证失败状态，放行时会尝试解除禁言`
      : `确认放行 ${item.member_short}，跳过进群验证？`,
    { iconName: "shield-check", confirmText: "确认放行" },
  );
  if (!ok) return;
  await runVerifyAction(item, "verifications/release");
}

async function retryVerification(item) {
  const ok = await confirmAction(
    "重新发起验证",
    `确认给 ${item.member_short} 重新出题？旧的题目和按钮会立即失效，答错次数清零`,
    { iconName: "refresh-cw", confirmText: "重新出题" },
  );
  if (!ok) return;
  await runVerifyAction(item, "verifications/retry");
}

async function runVerifyAction(item, endpoint) {
  state.busy.add(item.id);
  renderVerifyList();
  try {
    const result = await apiPost(endpoint, { id: item.id });
    toast(result?.message || "操作成功", result?.warning ? "warning" : "success", 4500);
    if (state.tab === "verify") await loadTab("verify");
    await refreshOverviewSilent();
    syncBadges();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  } finally {
    state.busy.delete(item.id);
    if (state.tab === "verify") renderVerifyList();
  }
}

/* ------------------------------------------------------------------ */
/* 群组                                                               */
/* ------------------------------------------------------------------ */

async function importGroups() {
  const file = el("input", { type: "file", accept: ".zip,.csv,.json" });
  const platforms = state.groups?.platforms || [];
  const platformSelect = el(
    "select",
    { class: "select" },
    ...platforms.map((item) =>
      el(
        "option",
        { value: item.id },
        `${item.id || item.name}${item.appid ? ` · ${item.appid}` : ""}${item.online ? "" : "（离线）"}`,
      ),
    ),
  );
  if (!platforms.length) {
    platformSelect.append(el("option", { value: "" }, "暂无 QQ 官方机器人"));
  }
  const body = el(
    "div",
    { class: "field-list" },
    el(
      "p",
      { class: "muted" },
      "选择 QQ 机器人后台导出的群列表压缩包（export.zip）。导入会以导出文件为准同步该机器人的群组：新增导出中的群，并移除导出中没有的群记录；其他机器人不受影响",
    ),
    el("label", { class: "field" }, el("span", {}, "导出文件"), file),
    platforms.length > 1
      ? el("label", { class: "field" }, el("span", {}, "导入到机器人"), platformSelect)
      : null,
  );
  const ok = await showModal({
    title: "导入群组",
    description: "从 QQ 机器人后台导出的群列表导入群组",
    iconName: "upload",
    confirmText: "同步群组",
    body,
  });
  if (!ok) return;
  const selected = file.files?.[0];
  if (!selected) {
    toast("请先选择 export.zip", "error");
    return;
  }
  if (!platforms.length) {
    toast("当前没有可用的 QQ 官方机器人", "error");
    return;
  }
  try {
    const buffer = await selected.arrayBuffer();
    let binary = "";
    const bytes = new Uint8Array(buffer);
    const chunk = 0x8000;
    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
    }
    const result = await apiPost("groups/import", {
      data: btoa(binary),
      platform_id: platformSelect.value || platforms[0]?.id || "",
    });
    toast(result?.message || "群组导入完成", "success", 5000);
    await loadTab("groups");
    await refreshOverviewSilent();
    syncBadges();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

function renderGroups() {
  const data = state.groups || { items: [], total: 0 };
  const items = data.items || [];
  const page = document.getElementById("page");
  const search = el("input", {
    type: "search",
    placeholder: "搜索群组",
    value: state.filters.groupText,
    oninput: (event) => {
      state.filters.groupText = event.target.value;
      renderGroupList();
    },
  });
  const list = el("div", { class: "group-list", id: "group-list" });
  const profileFilter = el(
    "select",
    {
      class: "select group-profile-filter",
      "aria-label": "群配置筛选",
      onchange: (event) => {
        state.filters.groupProfile = event.target.value;
        renderGroupList();
      },
    },
    el("option", { value: "" }, "全部群组"),
    el("option", { value: "group" }, "分群配置"),
    el("option", { value: "global" }, "继承全局"),
  );
  profileFilter.value = state.filters.groupProfile;
  page.replaceChildren(
    el(
      "div",
      { class: "groups-layout" },
      el(
        "section",
        { class: "card group-list-card" },
        el(
          "div",
          { class: "card-head", style: "padding-bottom:10px" },
          el("div", { class: "card-head-icon" }, icon("users", 16)),
          el(
            "div",
            { class: "card-head-copy" },
            el("h2", { class: "card-title" }, "群组"),
            el("p", { class: "card-subtitle" }, `${items.length} 个已知群`),
          ),
        ),
        el(
          "div",
          { class: "group-action-row" },
          el(
            "div",
            { class: "group-action-stack" },
            button(
              "导入群组",
              {
                className: "btn-ghost btn-sm",
                onClick: () => importGroups(),
              },
              icon("upload", 13),
              el("span", {}, "导入群组"),
            ),
            button(
              groupNameButtonLabel(),
              {
                className: `btn-ghost btn-sm group-name-all${state.groupNameRunning ? " is-running" : ""}`,
                onClick: () => fetchAllGroupNames(),
                disabled: state.groupNameRunning,
                "aria-busy": state.groupNameRunning ? "true" : "false",
              },
              icon("refresh-cw", 13),
              el("span", { class: "group-name-label" }, groupNameButtonLabel()),
            ),
          ),
          iconButton("refresh-cw", "刷新", () => refreshCurrent(true), {
            className: "icon-btn",
            size: 14,
          }),
        ),
        el(
          "div",
          { class: "group-search" },
          el("div", { class: "search" }, icon("search", 14), search),
          profileFilter,
        ),
        list,
      ),
      el("div", { class: "group-detail", id: "group-detail" }),
    ),
    footer(),
  );
  renderGroupList();
  renderGroupDetail();
}

function renderGroupList() {
  const container = document.getElementById("group-list");
  if (!container) return;
  const items = (state.groups?.items || []).filter((item) => {
    const text = state.filters.groupText.trim().toLowerCase();
    const profileFilter = state.filters.groupProfile;
    if (profileFilter === "group" && !item.profile?.exists) return false;
    if (profileFilter === "global" && item.profile?.exists) return false;
    if (!text) return true;
    return `${item.group_uid || ""} ${item.note || ""} ${item.group_name || ""} ${item.label} ${item.umo} ${item.platform_name}`
      .toLowerCase()
      .includes(text);
  });
  if (!items.length) {
    container.replaceChildren(
      emptyInline("users", "没有群组", "调整搜索条件，或等待插件记录群组"),
    );
    return;
  }
  container.replaceChildren(
    ...items.map((item) =>
      el(
        "button",
        {
          class: `group-item ${item.umo === state.selectedGroup ? "is-active" : ""}`,
          type: "button",
          title: item.last_seen ? `最近活跃：${formatTime(item.last_seen)}` : item.umo,
          onClick: () => selectGroup(item.umo),
        },
        el(
          "span",
          { class: "group-item-icon" },
          icon(item.profile?.exists ? "shield-check" : "globe", 15),
        ),
        el(
          "span",
          { class: "group-item-copy" },
          el(
            "span",
            { class: "group-item-title" },
            el("span", {}, item.note || item.group_name || (item.group_uid ? `群 ${item.group_uid}` : item.label)),
            item.whitelisted ? null : el("span", { class: "tag is-warning" }, "白名单外"),
          ),
          el("p", { class: "group-item-sub" }, item.umo),
        ),
        el(
          "span",
          { class: "group-item-badges" },
          item.pending_count
            ? el("span", { class: "mini-dot is-hot" }, String(item.pending_count))
            : null,
          item.verification_count
            ? el("span", { class: "mini-dot" }, String(item.verification_count))
            : null,
        ),
      ),
    ),
  );
}

async function selectGroup(umo) {
  if (state.selectedGroup === umo && state.groupDetail?.group?.umo === umo) return;
  state.selectedGroup = umo;
  renderGroupList();
  await loadGroupDetail(umo);
}

async function loadGroupDetail(umo, seq = state.requestSeq) {
  const container = document.getElementById("group-detail");
  if (!container) return;
  container.replaceChildren(
    el("div", { class: "skeleton", style: "height:180px;border-radius:15px" }),
    el("div", { class: "skeleton", style: "height:220px;border-radius:15px" }),
  );
  try {
    const data = await apiGet("groups/detail", { umo });
    if (seq !== state.requestSeq || state.selectedGroup !== umo) return;
    state.groupDetail = data;
    renderGroupDetail();
  } catch (error) {
    if (seq !== state.requestSeq) return;
    container.replaceChildren(
      el(
        "div",
        { class: "card" },
        el(
          "div",
          { class: "empty" },
          el("div", { class: "empty-icon" }, icon("alert-triangle", 22)),
          el("h3", {}, "读取群组详情失败"),
          el("p", {}, cleanError(error)),
        ),
      ),
    );
  }
}

function renderGroupDetail() {
  const container = document.getElementById("group-detail");
  if (!container) return;
  const data = state.groupDetail;
  if (!data?.group) {
    container.replaceChildren(
      el(
        "div",
        { class: "card" },
        el(
          "div",
          { class: "empty" },
          el("div", { class: "empty-icon" }, icon("users", 24)),
          el("h3", {}, "选择一个群组"),
          el("p", {}, "左侧列表会展示插件的群配置、待审申请和验证记录"),
        ),
      ),
    );
    return;
  }
  const group = data.group;
  const features = data.features || [];
  const profile = group.profile || {};
  const header = el(
    "section",
    { class: "card" },
    el(
      "div",
      { class: "card-body" },
      el(
        "div",
        { class: "detail-hero" },
        el("div", { class: "detail-avatar" }, icon("shield-check", 25)),
        el(
          "div",
          { class: "detail-copy" },
          el(
            "h2",
            { class: "detail-title" },
            group.note || group.group_name || (group.group_uid ? `群 ${group.group_uid}` : group.label),
            group.note ? el("span", { class: "tag is-info" }, "已备注") : null,
            profile.exists
              ? el("span", { class: "tag is-success" }, "分群配置")
              : el("span", { class: "tag" }, "继承全局"),
            profile.duplicate
              ? el("span", { class: "tag is-danger" }, "重复 UMO")
              : null,
            group.platform_online
              ? null
              : el("span", { class: "tag is-danger" }, "平台离线"),
            group.whitelisted
              ? null
              : el("span", { class: "tag is-warning" }, "白名单外"),
          ),
          el("p", { class: "detail-umo" }, group.umo),
        ),
        el(
          "div",
          { class: "detail-actions" },
          button(
            "编辑分群配置",
            {
              className: "btn-primary btn-sm",
              onClick: () => openGroupConfig(group),
            },
            icon("settings", 13),
            el("span", {}, profile.exists ? "编辑分群配置" : "创建分群配置"),
          ),
          button(
            group.note ? "编辑备注" : "添加备注",
            {
              className: "btn btn-sm",
              onClick: () => editGroupNote(group),
            },
            icon("pencil", 13),
            el("span", {}, group.note ? "编辑备注" : "添加备注"),
          ),
          button(
            group.group_name ? "刷新群名" : "获取群名",
            {
              className: "btn btn-sm",
              onClick: () => fetchGroupName(group),
            },
            icon("refresh-cw", 13),
            el("span", {}, group.group_name ? "刷新群名" : "获取群名"),
          ),
          profile.exists
            ? button(
                "恢复继承全局",
                {
                  className: "btn-danger btn-sm",
                  onClick: () => restoreGroupInheritance(group),
                },
                icon("refresh-cw", 13),
                el("span", {}, "恢复继承全局"),
              )
            : null,
        ),
      ),
      el(
        "div",
        { class: "detail-stats", style: "margin-top:16px" },
        miniStat("待审申请", group.pending_count),
        miniStat("进群验证", group.verification_count),
        miniStat("插件群管", group.admin_count),
        miniStat("配置来源", profile.exists ? (profile.confirmed ? "本群" : "待确认") : "全局"),
      ),
    ),
  );

  const adminCard = el(
    "section",
    { class: "card" },
    cardHead("shield", "插件群管", "这些 OpenID 拥有本群普通群管权限"),
    el(
      "div",
      { class: "card-body" },
      group.admins?.length
        ? el(
            "div",
            { class: "admin-list" },
            ...group.admins.map((admin) =>
              el(
                "div",
                { class: "admin-row" },
                el("span", { class: "admin-icon" }, icon("user", 13)),
                el("span", { class: "admin-openid", title: admin }, admin),
                iconButton("copy", "复制 OpenID", () => copyText(admin), {
                  className: "btn-ghost btn-icon-only",
                  size: 13,
                }),
                iconButton("user-minus", "移除群管", () => removeAdmin(group, admin), {
                  className: "btn-ghost btn-icon-only",
                  size: 13,
                }),
              ),
            ),
          )
        : el("p", { class: "muted", style: "margin:0;font-size:11.5px" }, "本群还没有插件群管"),
      adminInput(group),
    ),
  );

  const featureCard = el(
    "section",
    { class: "card" },
    cardHead("sparkles", "本群功能", "已合并分群配置与全局继承"),
    el(
      "div",
      { class: "card-body" },
      features.length
        ? el(
            "div",
            { class: "feature-grid" },
            ...features.map((feature) =>
              el(
                "div",
                { class: "feature-toggle" },
                el("span", {
                  class: `feature-toggle-dot ${feature.enabled ? "is-on" : "is-off"}`,
                }),
                el("span", { style: "flex:1" }, feature.name),
                el("span", { class: "muted", style: "font-size:9px" }, feature.enabled ? "开" : "关"),
              ),
            ),
          )
        : el("p", { class: "muted" }, "暂无功能数据"),
    ),
  );

  const infoCard = el(
    "section",
    { class: "card" },
    cardHead("info", "群组信息", "用于排查平台与配置归属", null),
    el(
      "div",
      { class: "card-body" },
      el(
        "div",
        { class: "kv-list" },
        kvRow(
          "平台",
          group.platform_name === group.platform_id
            ? group.platform_id
            : `${group.platform_name}（${group.platform_id}）`,
        ),
        kvRow("群 UID", group.group_uid || "未分配"),
        kvRow("群名称", group.group_name || "未获取"),
        kvRow("群 OpenID", group.group_openid),
        kvRow("UMO", group.umo),
        kvRow("备注", group.note || "未备注"),
        kvRow(
          "入群时间",
          group.joined_at
            ? formatJoinTime(group.joined_at)
            : group.bot_state_error || "暂无数据",
        ),
        kvRow("配置来源", (group.sources || []).join(" / ") || "未知"),
        kvRow("最近活跃", group.last_seen ? formatTime(group.last_seen) : "暂无消息记录"),
        kvRow("白名单", group.whitelisted ? "已包含" : "未包含"),
      ),
    ),
  );

  container.replaceChildren(
    ...[
      header,
      el("div", { class: "layout-2", style: "margin-top:0" }, el("div", { class: "stack" }, adminCard, featureCard), el("div", { class: "stack" }, infoCard)),
    ].filter(Boolean),
  );
}

function miniStat(label, value) {
  return el(
    "div",
    { class: "mini-stat" },
    el("p", { class: "mini-stat-label" }, label),
    el("p", { class: "mini-stat-value" }, String(value)),
  );
}

function adminInput(group) {
  const input = el("input", {
    type: "text",
    placeholder: "输入成员 OpenID",
    maxlength: 128,
    "aria-label": "成员 OpenID",
  });
  const addButton = button(
    "添加",
    { className: "btn-primary btn-sm" },
    icon("user-plus", 13),
    el("span", {}, "添加"),
  );
  const add = async () => {
    const value = input.value.trim();
    if (!value) {
      toast("请先输入成员 OpenID", "warning");
      input.focus();
      return;
    }
    try {
      addButton.disabled = true;
      await apiPost("groups/admins", {
        umo: group.umo,
        member_openid: value,
        action: "add",
      });
      input.value = "";
      toast("已添加群管");
      await loadGroupDetail(group.umo);
    } catch (error) {
      toast(cleanError(error), "error");
    } finally {
      addButton.disabled = false;
    }
  };
  addButton.addEventListener("click", add);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      add();
    }
  });
  return el("div", { class: "admin-add" }, input, addButton);
}

async function removeAdmin(group, admin) {
  const ok = await confirmAction(
    "移除插件群管",
    `确认移除 ${admin}？移除后该成员将失去本群插件群管权限`,
    { iconName: "user-minus", confirmText: "移除", danger: true },
  );
  if (!ok) return;
  try {
    await apiPost("groups/admins", {
      umo: group.umo,
      member_openid: admin,
      action: "remove",
    });
    toast("已移除群管");
    await loadGroupDetail(group.umo);
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function restoreGroupInheritance(group) {
  const display = group.note || group.group_name || (group.group_uid ? `群 ${group.group_uid}` : group.label);
  const ok = await confirmAction(
    "恢复继承全局配置",
    `确认让 ${display} 恢复继承全局配置？这会删除该群的独立配置，群管名单、待审记录和验证记录不会删除`,
    { iconName: "refresh-cw", confirmText: "恢复继承", danger: true },
  );
  if (!ok) return;
  try {
    await apiPost("config/group/delete", { umo: group.umo });
    toast("已恢复继承全局配置");
    await refreshGroupData(group.umo);
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function refreshGroupData(umo) {
  try {
    state.groups = await apiGet("groups");
    if (state.tab === "groups") renderGroupList();
  } catch {
    /* 列表刷新失败时仍然刷新详情 */
  }
  if (state.tab === "groups" && umo) await loadGroupDetail(umo);
}

function groupNameButtonLabel() {
  if (!state.groupNameRunning) return "一键获取群名";
  const { done, total } = state.groupNameProgress;
  return total ? `获取中 ${done}/${total}` : "正在获取群名…";
}

function updateGroupNameButton() {
  const buttonNode = document.querySelector(".group-name-all");
  if (!buttonNode) return;
  buttonNode.disabled = state.groupNameRunning;
  buttonNode.classList.toggle("is-running", state.groupNameRunning);
  buttonNode.setAttribute("aria-busy", state.groupNameRunning ? "true" : "false");
  const labelNode = buttonNode.querySelector(".group-name-label");
  if (labelNode) labelNode.textContent = groupNameButtonLabel();
}

async function fetchAllGroupNames() {
  if (state.groupNameRunning) return;

  state.groupNameRunning = true;
  state.groupNameProgress = {
    done: 0,
    total: 0,
    updated: 0,
    failed: 0,
    skipped: 0,
  };
  updateGroupNameButton();

  try {
    let remaining = 0;
    let total = 0;
    const totals = { updated: 0, failed: 0, skipped: 0 };

    do {
      const data = await apiPost("groups/names", {});
      const batchUpdated = Number(data.updated || 0);
      const batchFailed = Number(data.failed || 0);
      const batchSkipped = Number(data.skipped || 0);
      const batchDone = batchUpdated + batchFailed + batchSkipped;

      totals.updated += batchUpdated;
      totals.failed += batchFailed;
      totals.skipped += batchSkipped;
      remaining = Number(data.remaining || 0);
      if (!total) total = batchDone + remaining;

      state.groupNameProgress = {
        done: state.groupNameProgress.done + batchDone,
        total,
        ...totals,
      };
      updateGroupNameButton();

      if (remaining > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
    } while (remaining > 0);

    const parts = [`已获取 ${totals.updated} 个群名`];
    if (totals.failed) parts.push(`失败 ${totals.failed} 个`);
    if (totals.skipped) parts.push(`跳过 ${totals.skipped} 个`);
    toast(parts.join("，"), totals.failed ? "warning" : "success", 6000);
    await refreshGroupData(state.selectedGroup);
  } catch (error) {
    const { done, updated } = state.groupNameProgress;
    if (done > 0) {
      toast(
        `已获取 ${updated} 个群名，批次中断：${cleanError(error)}`,
        "error",
        7000,
      );
    } else {
      toast(cleanError(error), "error", 6000);
    }
  } finally {
    state.groupNameRunning = false;
    updateGroupNameButton();
  }
}

async function fetchGroupName(group) {
  try {
    const data = await apiPost("groups/name", { umo: group.umo });
    toast(data.message || "群名已获取", "success");
    await refreshGroupData(group.umo);
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

async function editGroupNote(group) {
  const input = el("input", {
    type: "text",
    value: group.note || "",
    maxlength: 120,
    placeholder: "例如：123456789（QQ群号）或 天文社",
    "aria-label": "群备注",
  });
  const body = el(
    "div",
    {},
    el(
      "p",
      { class: "field-hint", style: "margin:0 0 8px" },
      "备注只用于控制台显示，方便你记住这个 group_openid 对应哪个 QQ 群；不会改变 AstrBot 识别群的方式",
    ),
    input,
  );
  const saved = await showModal({
    title: group.note ? "编辑群备注" : "添加群备注",
    description: "可以填 QQ 群号、群名或你能认出的任何标记；留空保存即可清除备注",
    iconName: "pencil",
    confirmText: "保存备注",
    body,
    onConfirm: async () => {
      const result = await apiPost("groups/note", {
        umo: group.umo,
        note: input.value.trim(),
      });
      toast(result?.message || "群备注已保存");
      return true;
    },
  });
  if (saved) await refreshGroupData(group.umo);
}

async function openGroupConfig(group) {
  if (!group.profile?.exists) {
    const ok = await confirmAction(
      "创建分群配置",
      `将为 ${group.note || group.group_name || (group.group_uid ? `群 ${group.group_uid}` : group.label)} 创建独立配置，初始值复制当前全局配置。创建后该群不再跟随全局修改`,
      { iconName: "settings", confirmText: "创建并编辑" },
    );
    if (!ok) return;
    try {
      await apiPost("config/group/create", { umo: group.umo });
      toast("已创建分群配置");
      await refreshGroupData(group.umo);
    } catch (error) {
      toast(cleanError(error), "error");
      return;
    }
  }
  state.selectedGroup = group.umo;
  state.configScope = "group";
  await navigate("settings");
}

function legacyCopyText(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-2000px";
  area.style.left = "-2000px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  let ok = false;
  try {
    area.select();
    area.setSelectionRange(0, text.length);
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function selectTextNode(node) {
  if (!node) return;
  try {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    /* 选区不可用就算了，用户仍可手动拖选 */
  }
}

async function copyText(value, fallbackNode) {
  const text = String(value);
  let ok = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = false;
    }
  }
  // 插件视图在 iframe 里，没拿到剪贴板权限时退回 execCommand
  if (!ok) ok = legacyCopyText(text);
  if (ok) {
    toast("已复制到剪贴板");
    return;
  }
  selectTextNode(fallbackNode);
  toast("浏览器不允许自动复制，已选中文本，请按 Ctrl + C", "warning");
}

/* ------------------------------------------------------------------ */
/* 配置                                                               */
/* ------------------------------------------------------------------ */

function applyConfigData(data) {
  state.config = data;
  state.configScope = data.scope || "global";
  state.formValues = clone(data.values || {});
  state.initialValues = clone(data.values || {});
  renderSettingsSaveState();
}

function settingsDirty() {
  if (!state.config) return false;
  return !deepEqual(state.formValues, state.initialValues);
}

/* ------------------------------------------------------------------ */
/* 刷屏监控                                                           */
/* ------------------------------------------------------------------ */

function groupDisplayName(groupId) {
  const value = String(groupId || "");
  if (!value) return "—";
  const items = state.groups?.items || [];
  const match = items.find(
    (item) =>
      item.group_openid === value ||
      item.umo?.endsWith(`:${value}`),
  );
  return (
    match?.group_name ||
    match?.note ||
    (match?.group_uid ? `群 ${match.group_uid}` : "") ||
    value
  );
}

function shortId(value) {
  const text = String(value || "");
  if (text.length <= 14) return text || "—";
  return `${text.slice(0, 8)}…${text.slice(-4)}`;
}

function spamStatCard(iconName, label, value, hint, tone) {
  return el(
    "article",
    { class: "stat-card" },
    el("div", { class: `stat-icon ${tone || ""}` }, icon(iconName, 18)),
    el(
      "div",
      { class: "stat-copy" },
      el("p", { class: "stat-label" }, label),
      el("p", { class: "stat-value" }, String(value)),
      el("p", { class: "stat-hint" }, hint),
    ),
  );
}

function spamLimitItem(label, value, hint) {
  return el(
    "div",
    { class: "spam-limit-item" },
    el("span", { class: "spam-limit-label" }, label),
    el("strong", { class: "spam-limit-value" }, String(value)),
    hint ? el("span", { class: "spam-limit-hint" }, hint) : null,
  );
}

const RECALL_CONFIG_KEYS = [
  "enable_keyword_recall",
  "keyword_recall_notice",
  "enable_link_recall",
  "link_recall_notice",
  "enable_qr_recall",
  "qr_recall_notice",
];

async function switchMonitorView(view) {
  if (view === "server") {
    state.monitorView = "server";
    try {
      await loadServerData();
    } catch (error) {
      toast(cleanError(error), "error");
    }
    renderMonitor();
    return;
  }
  state.monitorView = view === "risk" ? "risk" : "spam";
  renderMonitor();
}

/* ------------------------------------------------------------------ */
/* Server status                                                      */
/* ------------------------------------------------------------------ */

function serverBytes(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return "--";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let index = 0;
  let current = number;
  while (current >= 1024 && index < units.length - 1) {
    current /= 1024;
    index += 1;
  }
  return `${current.toFixed(1)} ${units[index]}`;
}

function serverMetric(label, value, sub, tone = "", percent = null) {
  return el(
    "div",
    { class: `status-metric ${tone}` },
    el("span", { class: "status-metric-label" }, label),
    el("strong", { class: "status-metric-value" }, value),
    sub ? el("span", { class: "status-metric-sub" }, sub) : null,
    percent === null || percent === undefined ? null : serverBar(percent, tone),
  );
}

function serverBar(value, tone = "") {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  return el(
    "div",
    { class: "status-bar" },
    el("span", { class: `status-bar-fill ${tone}`, style: `width:${percent}%` }),
  );
}

async function refreshServerSilent() {
  if (state.tab !== "spam" || state.monitorView !== "server") return;
  if (state.serverLoading || document.visibilityState !== "visible") return;
  const active = document.activeElement;
  if (active && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName)) return;
  state.serverLoading = true;
  try {
    state.server = await apiGet("status/overview");
    if (state.tab === "spam" && state.monitorView === "server") renderMonitor();
  } catch {
    /* 静默刷新失败不打断页面 */
  } finally {
    state.serverLoading = false;
  }
}

async function loadServerData(seq = state.requestSeq) {
  const [overview, config] = await Promise.all([
    apiGet("status/overview"),
    apiGet("status/config"),
  ]);
  if (seq !== state.requestSeq) return;
  state.server = overview;
  state.serverConfig = config.config || {};
  state.serverImage = config.image || { exists: false };
  state.serverImagePreview = config.preview || "";
}

function renderServerOverview(data) {
  const memory = data.memory || {};
  const swap = data.swap || {};
  const disk = data.disk || {};
  const network = data.network || {};
  const system = data.system || {};
  return el(
    "div",
    { class: "stack" },
    el(
      "div",
      { class: "status-grid status-grid-five" },
      serverMetric("CPU", `${Number(data.cpu || 0).toFixed(1)}%`, `${system.load1 == null ? "负载 --" : `负载 ${Number(system.load1).toFixed(2)}`}`, "is-cpu", data.cpu),
      serverMetric("内存", `${Number(memory.percent || 0).toFixed(1)}%`, memory.text || "--", "is-memory", memory.percent),
      serverMetric("SWAP", `${Number(swap.percent || 0).toFixed(1)}%`, `${serverBytes(swap.used)} / ${serverBytes(swap.total)}`, "is-swap", swap.percent),
      serverMetric("磁盘", `${Number(disk.percent || 0).toFixed(1)}%`, disk.text || "--", "is-disk", disk.percent),
      serverMetric("运行时间", system.uptime || "--", `进程 ${system.processes ?? "--"}`),
    ),
    el(
      "section",
      { class: "card status-network-card" },
      el(
        "div",
        { class: "card-head" },
        el("div", { class: "card-head-icon" }, icon("activity", 16)),
        el("div", { class: "card-head-copy" }, el("h2", { class: "card-title" }, "网络"), el("p", { class: "card-subtitle" }, "实时速率与累计流量")),
      ),
      el(
        "div",
        { class: "status-network-grid" },
        el("div", {}, el("span", {}, "上行"), el("strong", {}, network.up_text || "--")),
        el("div", {}, el("span", {}, "下行"), el("strong", {}, network.down_text || "--")),
        el("div", {}, el("span", {}, "累计上行"), el("strong", {}, serverBytes(network.total_sent))),
        el("div", {}, el("span", {}, "累计下行"), el("strong", {}, serverBytes(network.total_recv))),
      ),
    ),
    el(
      "div",
      { class: "layout-2 layout-2-server", style: "margin-top:0" },
      el(
        "section",
        { class: "card status-system-card" },
        el("div", { class: "card-head" }, el("div", { class: "card-head-icon" }, icon("server", 16)), el("div", { class: "card-head-copy" }, el("h2", { class: "card-title" }, "系统信息"), el("p", { class: "card-subtitle" }, "QQ 官方平台与宿主机"))),
        el(
          "div",
          { class: "card-body status-kv" },
          kvRow("主机名", system.hostname || "--"),
          kvRow("系统", system.platform || "--"),
          kvRow("运行时长", system.uptime || "--"),
          kvRow("进程数", String(system.processes ?? "--")),
          kvRow("采样间隔", `${data.sample_seconds || "--"} 秒`),
        ),
      ),
      el(
        "section",
        { class: "card" },
        el("div", { class: "card-head" }, el("div", { class: "card-head-icon" }, icon("activity", 16)), el("div", { class: "card-head-copy" }, el("h2", { class: "card-title" }, "CPU 占用"), el("p", { class: "card-subtitle" }, "前 6 个进程"))),
        el(
          "div",
          { class: "card-body" },
          el(
            "div",
            { class: "table-wrap" },
            el(
              "table",
              { class: "table status-process-table" },
              el("thead", {}, el("tr", {}, el("th", {}, "进程"), el("th", {}, "PID"), el("th", {}, "CPU"), el("th", {}, "内存"))),
              el(
                "tbody",
                {},
                ...(data.processes || []).map((proc) =>
                  el("tr", {}, el("td", {}, proc.name || "--"), el("td", {}, String(proc.pid || "--")), el("td", {}, `${Number(proc.cpu || 0).toFixed(1)}%`), el("td", {}, proc.memory_text || serverBytes(proc.memory))),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

async function saveServerConfig() {
  try {
    const data = await apiPost("status/config/save", { config: state.serverConfig || {} });
    state.serverConfig = data.config || state.serverConfig;
    toast("服务器状态配置已保存", "success");
    state.server = await apiGet("status/overview");
    renderServer();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

async function uploadServerImage(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const data = await apiPost("status/image/save", {
        name: file.name,
        mime: file.type,
        data: String(reader.result || ""),
      });
      state.serverImage = data.image || { exists: false };
      state.serverImagePreview = data.preview || "";
      toast("状态图片已保存", "success");
      renderServer();
    } catch (error) {
      toast(cleanError(error), "error", 5000);
    }
  };
  reader.readAsDataURL(file);
}

async function deleteServerImage() {
  try {
    await apiPost("status/image/delete", {});
    state.serverImage = { exists: false };
    state.serverImagePreview = "";
    toast("状态图片已删除", "success");
    renderServer();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

function renderServerConfig() {
  const config = state.serverConfig || {};
  const image = state.serverImage || {};
  const input = (key, label, hint, attrs = {}) =>
    el(
      "label",
      { class: "status-config-row" },
      el("span", {}, el("strong", {}, label), hint ? el("small", {}, hint) : null),
      el("input", {
        type: "number",
        value: config[key] ?? "",
        ...attrs,
        onInput: (event) => {
          state.serverConfig[key] = Number(event.target.value);
        },
      }),
    );
  const toggle = (key, label, hint) =>
    el(
      "label",
      { class: "status-config-row" },
      el("span", {}, el("strong", {}, label), hint ? el("small", {}, hint) : null),
      el("input", {
        type: "checkbox",
        checked: Boolean(config[key]),
        onChange: (event) => {
          state.serverConfig[key] = event.target.checked;
        },
      }),
    );
  return el(
    "section",
    { class: "card status-config-card", id: "server-config" },
    el("div", { class: "card-head" }, el("div", { class: "card-head-icon" }, icon("settings", 16)), el("div", { class: "card-head-copy" }, el("h2", { class: "card-title" }, "服务器状态配置"), el("p", { class: "card-subtitle" }, "开关、采样与毛玻璃"))),
    el(
      "div",
      { class: "card-body stack" },
      el(
        "div",
        { class: "status-config-grid" },
        toggle("enabled", "启用服务器状态采集", "关闭后停止采样，历史仍保留"),
        input("sample_seconds", "采样间隔", "15-300 秒", { min: 15, max: 300 }),
        input("glass_opacity", "卡片透明度", "20-100%", { min: 20, max: 100 }),
        input("glass_blur", "毛玻璃模糊", "0-30，0 为关闭", { min: 0, max: 30 }),
      ),
      el(
        "div",
        { class: "status-image-row" },
        el(
          "div",
          { class: "status-image-preview", style: state.serverImagePreview ? `background-image:url('${state.serverImagePreview}')` : "" },
          state.serverImagePreview ? null : icon("image", 22),
        ),
        el(
          "div",
          { class: "status-image-copy" },
          el("strong", {}, "状态图片"),
          el("small", {}, image.exists ? `${image.name || "已上传"}，PNG/JPG，最大 5MB` : "支持 PNG/JPG，最大 5MB"),
          el(
            "div",
            { class: "status-image-actions" },
            el("label", { class: "btn btn-ghost btn-sm" }, "上传图片", el("input", { type: "file", accept: "image/png,image/jpeg", hidden: true, onChange: (event) => uploadServerImage(event.target.files?.[0]) })),
            image.exists ? button("删除", { className: "btn-danger btn-sm", onClick: deleteServerImage }) : null,
          ),
        ),
      ),
      el("div", { class: "status-config-actions" }, button("保存配置", { className: "btn-primary", onClick: saveServerConfig })),
    ),
  );
}

function renderMonitor() {
  const page = document.getElementById("page");
  if (!page) return;
  const view = ["risk", "server"].includes(state.monitorView)
    ? state.monitorView
    : "spam";
  const subnav = el(
    "div",
    { class: "segmented monitor-subnav", role: "tablist", "aria-label": "监控分类" },
    el(
      "button",
      {
        type: "button",
        class: view === "spam" ? "is-active" : "",
        onclick: () => switchMonitorView("spam"),
      },
      "刷屏监控",
    ),
    el(
      "button",
      {
        type: "button",
        class: view === "risk" ? "is-active" : "",
        onclick: () => switchMonitorView("risk"),
      },
      "风险消息撤回",
    ),
    el(
      "button",
      {
        type: "button",
        class: view === "server" ? "is-active" : "",
        onclick: () => switchMonitorView("server"),
      },
      "服务器运行状态",
    ),
  );
  const content = el("div", { class: "monitor-content", id: "monitor-content" });
  page.replaceChildren(subnav, content, footer());
  if (view === "spam") renderSpam(content);
  else if (view === "risk") renderRiskRecall(content);
  else renderServerEmbedded(content);
}

function renderServerEmbedded(container) {
  const data = state.server || { ok: false, error: "状态尚未加载" };
  const body =
    data.ok === false
      ? el(
          "section",
          { class: "card" },
          el(
            "div",
            { class: "card-body" },
            emptyInline("alert-triangle", "服务器状态不可用", data.error || "请检查 psutil 依赖"),
          ),
        )
      : renderServerOverview(data);
  container.replaceChildren(
    el(
      "div",
      { class: "server-embedded-head" },
      el("div", {}, el("h2", { class: "card-title" }, "服务器运行状态"), el("p", { class: "card-subtitle" }, "QQ 官方平台在线状态、宿主机资源和网络")),
      el("div", { class: "server-live" }, el("i", { class: `live-dot ${data.bot?.online ? "is-on" : ""}` }), data.bot?.online ? "官方平台在线" : "官方平台离线", el("span", {}, data.ts ? `更新于 ${formatTime(data.ts)}` : "")),
    ),
    body,
    renderServerConfig(),
  );
}

function applyRecallData(data) {
  state.recall = data;
  state.recallConfig = clone(data.config || {});
  state.recallDirty = false;
  if (!data.per_group) {
    state.recallScope = "global";
    state.recallGroup = "";
    return;
  }
  const groups = data.groups || [];
  if (
    state.recallScope === "group" &&
    !groups.some((group) => group.umo === state.recallGroup)
  ) {
    state.recallGroup = groups[0]?.umo || "";
  }
}

async function loadRecallData(seq) {
  const umo = state.recallScope === "group" ? state.recallGroup : "";
  const data = await apiGet("recall", umo ? { umo } : undefined);
  if (seq !== undefined && seq !== state.requestSeq) return;
  applyRecallData(data);
}

async function reloadRecallView() {
  try {
    await loadRecallData();
    renderMonitor();
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function switchRecallScope(scope) {
  state.recallScope = scope === "group" ? "group" : "global";
  if (state.recallScope === "group" && !state.recallGroup) {
    state.recallGroup = state.recall?.groups?.[0]?.umo || "";
  }
  await reloadRecallView();
}

async function selectRecallGroup(umo) {
  state.recallGroup = umo;
  await reloadRecallView();
}

async function saveRecallConfig() {
  if (!state.recallConfig) return;
  const groupScope = Boolean(state.recall?.per_group) && state.recallScope === "group";
  const values = {};
  for (const key of RECALL_CONFIG_KEYS) {
    if (groupScope && key.endsWith("_notice")) continue;
    values[key] = state.recallConfig[key];
  }
  const scope = groupScope ? "group" : "global";
  try {
    const result = await apiPost("config/save", {
      scope,
      umo: groupScope ? state.recallGroup : "",
      values,
    });
    toast(result?.message || "风险消息撤回配置已保存");
    await loadRecallData();
    renderMonitor();
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

function recallFieldRow(label, hint, control) {
  return el(
    "div",
    { class: "field" },
    el(
      "div",
      {},
      el("p", { class: "field-label" }, label),
      hint ? el("p", { class: "field-hint" }, hint) : null,
    ),
    el("div", { class: "field-control" }, control),
  );
}

function recallToggle(label, value, onChange) {
  const statusLabel = el("p", { class: "field-label" }, value ? "已开启" : "已关闭");
  const toggle = el("button", {
    class: "switch",
    type: "button",
    role: "switch",
    "aria-checked": value ? "true" : "false",
    "aria-label": label,
    onclick: () => {
      const next = toggle.getAttribute("aria-checked") !== "true";
      toggle.setAttribute("aria-checked", next ? "true" : "false");
      statusLabel.textContent = next ? "已开启" : "已关闭";
      onChange(next);
    },
  });
  return el(
    "div",
    { class: "switch-row" },
    toggle,
    el(
      "div",
      { class: "switch-row-copy" },
      statusLabel,
      el("p", { class: "field-hint" }, "点击切换"),
    ),
  );
}

function recallTextInput(value, placeholder, onChange) {
  const input = el("input", {
    type: "text",
    placeholder,
    oninput: (event) => onChange(event.target.value),
  });
  input.value = value || "";
  return input;
}

function recallContentNode(row) {
  const content = String(row.content || "").trim();
  if (!content) return el("span", { class: "muted" }, "—");
  if (row.kind === "qr") {
    if (/^https?:\/\//i.test(content)) {
      return el(
        "div",
        { class: "recall-qr" },
        el("img", {
          class: "recall-qr-thumb",
          src: content,
          alt: "二维码图片",
          loading: "lazy",
          onerror: (event) => {
            event.target.style.display = "none";
          },
        }),
        el(
          "a",
          {
            class: "recall-link",
            href: content,
            target: "_blank",
            rel: "noreferrer",
          },
          "查看二维码图片",
        ),
      );
    }
    return el("span", {}, "二维码图片");
  }
  if (/^https?:\/\//i.test(content)) {
    const display = content.length > 60 ? `${content.slice(0, 57)}…` : content;
    return el(
      "a",
      {
        class: "recall-link",
        href: content,
        target: "_blank",
        rel: "noreferrer",
        title: content,
      },
      display,
    );
  }
  const display = content.length > 60 ? `${content.slice(0, 57)}…` : content;
  return el("span", { class: "recall-text", title: content }, display);
}

function renderRiskRecall(target) {
  const data = state.recall;
  if (!target) return;
  if (!data) {
    target.replaceChildren(el("p", { class: "muted" }, "正在加载风险撤回记录…"));
    return;
  }
  const stats = data.stats || {};
  const rows = data.rows || [];
  const config = state.recallConfig || data.config || {};
  const perGroup = Boolean(data.per_group);
  const groupScope = perGroup && state.recallScope === "group";

  const cards = el(
    "section",
    { class: "stat-grid is-recall" },
    statCard(
      "shield-check",
      "风险撤回总数",
      stats.total || 0,
      `最近 ${stats.retention_hours || 24} 小时的记录`,
      "is-info",
    ),
    statCard("link", "链接撤回", stats.link_count || 0, "文字中包含链接的消息", ""),
    statCard("qr-code", "二维码撤回", stats.qr_count || 0, "图片中识别到二维码", ""),
    statCard(
      "shield",
      "关键词撤回",
      stats.keyword_count || 0,
      "命中词库违禁词的消息",
      "",
    ),
    statCard(
      "users",
      "涉及群数",
      stats.tracked_groups || 0,
      "出现过风险消息的群",
      "is-warning",
    ),
  );

  const table = rows.length
    ? el(
        "div",
        { class: "spam-table-wrap" },
        el(
          "table",
          { class: "spam-table" },
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              ...["时间", "群号", "用户ID", "类型", "内容"].map((heading) =>
                el("th", {}, heading),
              ),
            ),
          ),
          el(
            "tbody",
            {},
            ...rows.map((row) =>
              el(
                "tr",
                {},
                el("td", { class: "spam-mono" }, row.time || "—"),
                el("td", { class: "spam-mono" }, row.group_id || "—"),
                el(
                  "td",
                  { class: "spam-mono", title: row.user_id || "" },
                  shortId(row.user_id),
                ),
                el(
                  "td",
                  {},
                  el(
                    "span",
                    {
                      class: `spam-status is-${row.kind === "qr" ? "warning" : "info"}`,
                    },
                    row.kind_label || "—",
                  ),
                ),
                el("td", { class: "recall-content" }, recallContentNode(row)),
              ),
            ),
          ),
        ),
      )
    : emptyInline(
        "shield-check",
        "暂无风险撤回记录",
        "开启违禁词、链接或二维码撤回后，被撤回的消息会显示在这里",
      );

  const tableCard = el(
    "section",
    { class: "card" },
    cardHead(
      "activity",
      "最近撤回记录",
      rows.length ? `共 ${rows.length} 条 · 保留 1 天` : "保留 1 天",
      iconButton("refresh-cw", "刷新", () => refreshCurrent(true), {
        className: "icon-btn",
        size: 14,
      }),
    ),
    el("div", { class: "card-body" }, table),
  );

  const saveButton = button(
    "保存配置",
    { className: "btn-primary btn-sm", onClick: saveRecallConfig },
    icon("check", 14),
    el("span", {}, "保存配置"),
  );
  const scopeSwitch = perGroup
    ? el(
        "div",
        { class: "segmented", role: "tablist", "aria-label": "撤回配置范围" },
        el(
          "button",
          {
            type: "button",
            class: state.recallScope === "global" ? "is-active" : "",
            onclick: () => switchRecallScope("global"),
          },
          "全局配置",
        ),
        el(
          "button",
          {
            type: "button",
            class: state.recallScope === "group" ? "is-active" : "",
            onclick: () => switchRecallScope("group"),
          },
          "分群配置",
        ),
      )
    : null;
  const groupSelect = groupScope
    ? el(
        "select",
        {
          class: "select",
          onchange: (event) => selectRecallGroup(event.target.value),
        },
        ...((data.groups || []).length
          ? (data.groups || []).map((group) =>
              el("option", { value: group.umo }, group.label || group.umo),
            )
          : [el("option", { value: "" }, "暂无群组")]),
      )
    : null;
  if (groupSelect) groupSelect.value = state.recallGroup;

  const configCard = el(
    "section",
    { class: "card" },
    cardHead(
      "shield-check",
      "风险消息撤回配置",
      groupScope
        ? "仅影响当前选中的群"
        : perGroup
          ? "全局默认值，分群可单独覆盖"
          : "全局生效",
      saveButton,
    ),
    el(
      "div",
      { class: "card-body" },
      scopeSwitch
        ? el(
            "div",
            { class: "toolbar" },
            scopeSwitch,
            groupSelect,
            el(
              "span",
              { class: "muted", style: "margin-left:auto;font-size:10.5px" },
              groupScope ? "仅影响当前群" : "作为所有群的默认值",
            ),
          )
        : null,
      el(
        "div",
        { class: "field-list" },
        recallFieldRow(
          "撤回违禁词",
          "消息命中「词库」中已启用的违禁词时自动撤回",
          recallToggle(
            "撤回违禁词",
            Boolean(config.enable_keyword_recall),
            (value) => {
              config.enable_keyword_recall = value;
              state.recallDirty = true;
            },
          ),
        ),
        !groupScope
          ? recallFieldRow(
              "撤回后发送提醒",
              "违禁词消息撤回成功后发送的文字，留空则不发送",
              recallTextInput(
                config.keyword_recall_notice,
                "留空则不发送提醒",
                (value) => {
                  config.keyword_recall_notice = value;
                  state.recallDirty = true;
                },
              ),
            )
          : null,
        recallFieldRow(
          "撤回链接消息",
          "消息文字中出现网址或域名时自动撤回",
          recallToggle(
            "撤回链接消息",
            Boolean(config.enable_link_recall),
            (value) => {
              config.enable_link_recall = value;
              state.recallDirty = true;
            },
          ),
        ),
        !groupScope
          ? recallFieldRow(
              "撤回后发送提醒",
              "链接消息撤回成功后发送的文字，留空则不发送",
              recallTextInput(
                config.link_recall_notice,
                "留空则不发送提醒",
                (value) => {
                  config.link_recall_notice = value;
                  state.recallDirty = true;
                },
              ),
            )
          : null,
        recallFieldRow(
          "撤回二维码图片",
          "图片经识别为二维码时自动撤回，需要 zxing-cpp 依赖",
          recallToggle(
            "撤回二维码图片",
            Boolean(config.enable_qr_recall),
            (value) => {
              config.enable_qr_recall = value;
              state.recallDirty = true;
            },
          ),
        ),
        !groupScope
          ? recallFieldRow(
              "撤回后发送提醒",
              "二维码图片撤回成功后发送的文字，留空则不发送",
              recallTextInput(
                config.qr_recall_notice,
                "留空则不发送提醒",
                (value) => {
                  config.qr_recall_notice = value;
                  state.recallDirty = true;
                },
              ),
            )
          : null,
      ),
      el(
        "p",
        { class: "muted", style: "font-size:10.5px;margin-top:12px" },
        groupScope
          ? "分群只配置三个撤回开关；撤回后发送提醒统一使用全局配置"
          : "链接提醒与二维码提醒分开保存；只有撤回成功时才会发送对应提醒",
      ),
    ),
  );

  target.replaceChildren(
    el(
      "div",
      { class: "risk-recall-stack" },
      ...[
        perGroup
          ? el(
              "div",
              { class: "banner is-info" },
              icon("info", 15),
              el(
                "span",
                {},
                "当前使用分群配置：可在下方切换全局或单个群的撤回设置",
              ),
            )
          : null,
        cards,
        tableCard,
        configCard,
      ].filter(Boolean),
    ),
  );
}

function renderSpam(host) {
  const data = state.spam;
  const target = host || document.getElementById("monitor-content");
  if (!target) return;
  if (!data) {
    target.replaceChildren(el("p", { class: "muted" }, "正在加载监控数据…"));
    return;
  }
  const stats = data.stats || {};
  const limits = data.limits || {};
  const rows = data.rows || [];
  const enabled = Boolean(stats.enabled ?? data.enabled);
  const perGroup = Boolean(data.per_group);
  const limitNumber = (value) => Math.max(0, Number(value) || 0);
  const rate = (value, unit) => {
    const number = limitNumber(value);
    return number > 0 ? `${number} ${unit}` : "关闭";
  };
  const nightEnabled = Boolean(limits.spam_night_enabled);
  const nightLimit = limitNumber(limits.spam_night_limit);

  const cards = el(
    "section",
    { class: "stat-grid" },
    spamStatCard(
      "shield-check",
      "防刷屏状态",
      enabled ? "已启用" : "未启用",
      enabled ? "命中阈值自动撤回并禁言" : "可在配置中开启",
      enabled ? "is-success" : "is-warning",
    ),
    statCard(
      "users",
      "追踪群数",
      stats.tracked_groups || 0,
      "最近一小时有消息的群",
      "is-info",
    ),
    statCard(
      "activity",
      "追踪用户",
      stats.tracked_users || 0,
      "最近一小时有消息的成员",
      "",
    ),
    statCard(
      "timer",
      "活跃用户",
      stats.active_users || 0,
      "最近一分钟内发过言",
      "is-warning",
    ),
  );

  const limitGrid = el(
    "div",
    { class: "spam-limit-grid" },
    spamLimitItem("最近1秒上限", rate(limits.spam_limit_1s, "条/秒"), "0 表示关闭该窗口"),
    spamLimitItem("最近1分钟上限", rate(limits.spam_limit_1m, "条/分"), "0 表示关闭该窗口"),
    spamLimitItem("最近1小时上限", rate(limits.spam_limit_1h, "条/小时"), "0 表示关闭该窗口"),
    spamLimitItem(
      "夜间限速",
      nightEnabled ? "已开启" : "未开启",
      nightEnabled ? "22:00-06:00 生效" : "点击配置可开启",
    ),
    spamLimitItem(
      "夜间阈值",
      nightEnabled && nightLimit > 0 ? `${nightLimit} 条/分` : "--",
      nightEnabled ? "夜间最近1分钟上限" : "未开启夜间限速",
    ),
    spamLimitItem(
      "禁言时长",
      limits.spam_mute_duration || "300秒",
      "触发刷屏后的禁言时间",
    ),
    spamLimitItem(
      "撤回阈值",
      `${limitNumber(limits.spam_recall_threshold)} 条`,
      "触发时撤回最近消息的条数",
    ),
  );

  const limitCard = el(
    "section",
    { class: "card" },
    cardHead(
      "gauge",
      "当前速率限制配置",
      perGroup ? "分群模式：以下为全局默认值，各群可单独覆盖" : "全局生效",
      button("去配置", {
        className: "card-link",
        onClick: () => {
          state.configScope = "global";
          navigate("settings");
        },
      }),
    ),
    el("div", { class: "card-body" }, limitGrid),
  );

  const table = rows.length
    ? el(
        "div",
        { class: "spam-table-wrap" },
        el(
          "table",
          { class: "spam-table" },
          el(
            "thead",
            {},
            el(
              "tr",
              {},
              ...["群名称", "用户ID", "追踪队列", "最近1秒", "最近1分钟", "最近1小时", "状态"].map(
                (heading) => el("th", {}, heading),
              ),
            ),
          ),
          el(
            "tbody",
            {},
            ...rows.map((row) =>
              el(
                "tr",
                {},
                el(
                  "td",
                  { class: "spam-mono", title: row.group_id || "" },
                  groupDisplayName(row.group_id),
                ),
                el("td", { class: "spam-mono", title: row.user_id || "" }, shortId(row.user_id)),
                el("td", {}, `${row.queue || 0} 条`),
                el("td", {}, String(row.recent_1s || 0)),
                el("td", {}, String(row.recent_1m || 0)),
                el("td", {}, String(row.recent_1h || 0)),
                el(
                  "td",
                  {},
                  el(
                    "span",
                    { class: `spam-status is-${row.status_key || "normal"}` },
                    row.status || "正常",
                  ),
                ),
              ),
            ),
          ),
        ),
      )
    : emptyInline("activity", "暂无活跃追踪数据", "群成员发言后会在这里实时显示消息频率");

  const trackCard = el(
    "section",
    { class: "card" },
    cardHead(
      "activity",
      "实时追踪用户",
      rows.length ? `${rows.length} 位成员正在追踪` : "等待成员发言",
      iconButton("refresh-cw", "刷新", () => refreshCurrent(true), {
        className: "icon-btn",
        size: 14,
      }),
    ),
    el(
      "div",
      { class: "card-body" },
      enabled
        ? table
        : el(
            "div",
            { class: "banner is-info" },
            icon("info", 15),
            el("span", {}, "刷屏监控当前未启用，开启后才会记录消息频率"),
          ),
    ),
  );

  target.replaceChildren(
    ...[
      perGroup
        ? el(
            "div",
            { class: "banner is-info" },
            icon("info", 15),
            el("span", {}, "当前使用分群配置：各群可以单独设置刷屏监控开关与阈值"),
          )
        : null,
      el("div", { class: "stack spam-stack" }, cards, limitCard, trackCard),
    ].filter(Boolean),
  );
}

async function setDisclaimerAccepted(accepted, node = null) {
  if (node) node.disabled = true;
  try {
    const result = await apiPost("disclaimer/accept", { accepted });
    state.disclaimer = {
      accepted: Boolean(result.accepted),
      url: result.url || state.disclaimer?.url,
    };
    if (!result.accepted) state.disclaimerRead = false;
    if (state.overview) {
      state.overview.disclaimer = state.disclaimer;
    }
    renderDisclaimerHeader();
    toast(accepted ? "已同意免责声明，插件功能已启用" : "已撤销同意，插件功能已停用", "success");
    if (state.tab === "settings") renderSettings();
    else if (state.tab === "overview") renderOverview();
  } catch (error) {
    toast(cleanError(error), "error");
  } finally {
    if (node) node.disabled = false;
  }
}

async function openDisclaimerModal({ accept = false } = {}) {
  const url =
    state.disclaimer?.url || "https://docs.qq.com/doc/DZE94aXRTbGppaUtn";
  const urlCode = el("code", { class: "disclaimer-url" }, url);
  const copy = el(
    "button",
    {
      class: "btn btn-ghost btn-sm",
      type: "button",
      onclick: () => copyText(url, urlCode),
    },
    icon("copy", 13),
    el("span", {}, "复制完整链接"),
  );
  const body = el(
    "div",
    { class: "disclaimer-modal-body" },
    el(
      "p",
      {},
      "请在使用前阅读以下要点，完整内容以链接中的免责声明为准：",
    ),
    el(
      "ul",
      { class: "disclaimer-points" },
      el("li", {}, "本插件按“原样”提供，不承诺稳定性、准确性或持续可用"),
      el("li", {}, "撤回、禁言、踢人、审批等群管操作需获得群主或管理员授权"),
      el("li", {}, "关键词、正则、链接和二维码识别可能误判或漏判，请结合人工复核"),
      el("li", {}, "运行数据默认保存在本地，使用 LLM 功能时会受对应服务商隐私政策约束"),
      el("li", {}, "不得利用本插件从事违法违规、骚扰或其他违反群规的行为"),
    ),
      el("div", { class: "disclaimer-url-row" }, urlCode, copy),
  );
  return showModal({
    title: accept ? "阅读并同意免责声明" : "免责声明",
    description: accept
      ? "请先阅读声明要点，确认后再同意"
      : "完整免责声明请通过下方链接查看",
    iconName: "book-open",
    confirmText: accept ? "我已阅读并同意" : "我已阅读",
    body,
    onConfirm: async () => {
      state.disclaimerRead = true;
      if (accept) await setDisclaimerAccepted(true);
      return true;
    },
  });
}

function disclaimerSettingsCard() {
  const accepted = Boolean(state.disclaimer?.accepted);
  const toggle = el(
    "button",
    {
      class: "switch",
      type: "button",
      role: "switch",
      "aria-checked": accepted ? "true" : "false",
      "aria-label": accepted ? "撤销同意免责声明" : "同意免责声明",
      onclick: async (event) => {
        if (!accepted && !state.disclaimerRead) {
          await openDisclaimerModal({ accept: true });
          return;
        }
        await setDisclaimerAccepted(!accepted, event.currentTarget);
      },
    },
  );
  return el(
    "section",
    { class: "card disclaimer-settings-card" },
    el(
      "div",
      { class: "card-head" },
      el(
        "div",
        { class: "card-heading" },
        icon("alert-triangle", 16),
        el("h2", {}, "免责声明"),
      ),
      el(
        "span",
        { class: `tag ${accepted ? "is-success" : "is-warning"}` },
        accepted ? "已同意" : "未同意",
      ),
    ),
    el(
      "div",
      { class: "card-body disclaimer-settings-body" },
      el(
        "p",
        { class: "muted" },
        "使用本插件前需阅读并同意免责协议，未同意时插件所有功能均不可用",
      ),
      el(
        "div",
        { class: "disclaimer-consent-row" },
        el(
          "div",
          { class: "disclaimer-consent-copy" },
          el(
            "button",
            {
              type: "button",
              class: "disclaimer-link",
              onclick: () => openDisclaimerModal({ accept: false }),
            },
            icon("external-link", 13),
            "阅读完整声明",
          ),
          el("span", { class: "muted" }, accepted ? "已同意" : "未同意"),
        ),
        toggle,
      ),
      el(
        "p",
        { class: "muted disclaimer-hint" },
        accepted ? "同意已生效 插件功能可用" : "同意后插件功能立即生效",
      ),
    ),
  );
}

function renderSettings() {
  const data = state.config;
  const page = document.getElementById("page");
  if (!data) return renderLoading();
  const groups = state.groups?.items || [];
  if (state.configScope === "group" && !state.selectedGroup && groups.length) {
    state.selectedGroup = groups[0].umo;
  }

  const scopeSwitch = el(
    "div",
    { class: "segmented", role: "tablist", "aria-label": "配置范围" },
    el(
      "button",
      {
        type: "button",
        class: state.configScope === "global" ? "is-active" : "",
        onclick: () => switchConfigScope("global"),
      },
      "全局配置",
    ),
    el(
      "button",
      {
        type: "button",
        class: state.configScope === "group" ? "is-active" : "",
        onclick: () => switchConfigScope("group"),
      },
      "分群配置",
    ),
  );

  const groupSelect =
    state.configScope === "group"
      ? el(
          "select",
          {
            class: "select",
            onchange: (event) => switchGroup(event.target.value),
          },
          ...(groups.length
            ? groups.map((group) =>
                el(
                  "option",
                  { value: group.umo },
                  (group.group_name || group.group_uid || group.label) +
                    (group.profile?.exists ? " · 已配置" : " · 继承"),
                ),
              )
            : [el("option", { value: "" }, "暂无群组")]),
        )
      : null;
  if (groupSelect) groupSelect.value = state.selectedGroup;

  const warnings = (data.warnings || []).map((warning) =>
    el("div", { class: "banner is-info" }, icon("info", 15), el("span", {}, warning)),
  );

  const sections = (data.sections || []).map((section) => settingsSection(section));

  const saveBar = el(
    "div",
    { class: "save-bar is-hidden", id: "save-bar" },
    el(
      "div",
      { class: "save-state", id: "save-state" },
      icon("info", 14),
      el("span", {}, "所有修改已保存"),
    ),
    button("重置", { className: "btn-ghost btn-sm", onClick: resetSettings }, icon("refresh-cw", 13), el("span", {}, "重置")),
    button("保存更改", { className: "btn-primary btn-sm", id: "save-button", onClick: saveSettings }, icon("check", 14), el("span", {}, "保存更改")),
  );

  page.replaceChildren(
    ...[
      disclaimerSettingsCard(),
      el(
        "div",
        { class: "scope-bar" },
        scopeSwitch,
        groupSelect,
        state.configScope === "group" && data.profile?.exists
          ? button(
              "恢复继承全局",
              {
                className: "btn-danger btn-sm",
                onClick: async () => {
                  const group = {
                    umo: state.selectedGroup,
                    label: state.selectedGroup,
                    note: "",
                  };
                  await restoreGroupInheritance(group);
                  await reloadConfig();
                },
              },
              icon("refresh-cw", 13),
              el("span", {}, "恢复继承全局"),
            )
          : null,
        el(
          "span",
          { class: "muted", style: "margin-left:auto;font-size:10.5px" },
          state.configScope === "group"
            ? "仅影响当前选中的群"
            : "作为所有未单独配置群组的默认值",
        ),
      ),
      warnings.length ? el("div", { class: "banner-list" }, ...warnings) : null,
      el("div", { class: "settings-layout", id: "settings-layout" }, ...sections),
      saveBar,
      footer(),
    ].filter(Boolean),
  );
  renderSettingsSaveState();
  applyFieldConditions();
}

function settingsSection(section) {
  const hidden = new Set(RECALL_CONFIG_KEYS);
  const fields = (section.fields || [])
    .filter((field) => !hidden.has(field.key))
    .map((field) => settingsField(field));
  const details = el(
    "details",
    { class: "card settings-section", open: true, dataset: { section: section.key } },
    el(
      "summary",
      {},
      el("span", { class: "settings-section-icon" }, icon(section.icon || "settings", 15)),
      el(
        "span",
        { style: "min-width:0;flex:1" },
        el("span", { class: "settings-section-title" }, section.title),
        section.hint ? el("p", { class: "settings-section-hint" }, section.hint) : null,
      ),
      el("span", { class: "settings-section-chevron" }, icon("chevron-right", 15)),
    ),
    el("div", { class: "settings-fields" }, ...fields),
  );
  return details;
}

function settingsField(field) {
  const key = field.key;
  const value = state.formValues[key];
  const control = fieldControl(field, value);
  const node = el(
    "div",
    {
      class: "field",
      dataset: {
        key,
        condition: field.condition ? JSON.stringify(field.condition) : "",
      },
    },
    el(
      "div",
      {},
      el("p", { class: "field-label" }, field.label),
      field.hint ? el("p", { class: "field-hint" }, field.hint) : null,
    ),
    el("div", { class: "field-control" }, control),
  );
  return node;
}

function fieldControl(field, value) {
  const key = field.key;
  if (field.kind === "bool") {
    const statusLabel = el("p", { class: "field-label" }, value ? "已开启" : "已关闭");
    const toggle = el("button", {
      class: "switch",
      type: "button",
      role: "switch",
      "aria-checked": value ? "true" : "false",
      "aria-label": field.label,
      onclick: () => {
        state.formValues[key] = !state.formValues[key];
        const checked = Boolean(state.formValues[key]);
        toggle.setAttribute("aria-checked", checked ? "true" : "false");
        statusLabel.textContent = checked ? "已开启" : "已关闭";
        markSettingsDirty();
        applyFieldConditions();
      },
    });
    return el(
      "div",
      { class: "switch-row" },
      toggle,
      el(
        "div",
        { class: "switch-row-copy" },
        statusLabel,
        el("p", { class: "field-hint" }, "点击切换"),
      ),
    );
  }

  if (field.kind === "int") {
    const input = el("input", {
      type: "number",
      value: value ?? "",
      min: field.min,
      max: field.max,
      step: field.step || 1,
      oninput: (event) => {
        state.formValues[key] = event.target.value === "" ? "" : Number(event.target.value);
        markSettingsDirty();
      },
    });
    return el(
      "div",
      { class: "field-inline" },
      input,
      field.unit ? el("span", { class: "field-unit" }, field.unit) : null,
    );
  }

  if (field.kind === "text") {
    const textarea = el("textarea", {
      rows: field.rows || 4,
      placeholder: field.placeholder || "",
      oninput: (event) => {
        state.formValues[key] = event.target.value;
        markSettingsDirty();
      },
    });
    textarea.value = value ?? "";
    if (key === "member_join_message" || key === "member_leave_message") {
      return el(
        "div",
        { class: "tpl-field-with-edit" },
        textarea,
        button(
          "编辑与预览",
          {
            className: "btn btn-ghost btn-sm tpl-edit-btn",
            type: "button",
            onClick: () => openTemplateEditor(field),
          },
          icon("pencil", 13),
          el("span", {}, "编辑与预览"),
        ),
      );
    }
    return textarea;
  }

  if (field.kind === "string") {
    if (field.options?.length) {
      const select = el(
        "select",
        {
          onchange: (event) => {
            state.formValues[key] = event.target.value;
            markSettingsDirty();
            applyFieldConditions();
          },
        },
        ...field.options.map((option) => el("option", { value: option }, option)),
      );
      select.value = value ?? field.options[0];
      return select;
    }
    const input = el("input", {
      type: "text",
      value: value ?? "",
      placeholder: field.placeholder || "",
      maxlength: 512,
      oninput: (event) => {
        state.formValues[key] = event.target.value;
        markSettingsDirty();
      },
    });
    return el(
      "div",
      { class: "field-inline" },
      input,
      field.unit ? el("span", { class: "field-unit" }, field.unit) : null,
    );
  }

  if (field.kind === "list") {
    if (field.choices?.length) {
      const selected = new Set(Array.isArray(value) ? value : []);
      return el(
        "div",
        { class: "checkbox-grid" },
        ...field.choices.map((choice) => {
          const input = el("input", {
            type: "checkbox",
            checked: selected.has(choice),
            onchange: (event) => {
              if (event.target.checked) selected.add(choice);
              else selected.delete(choice);
              state.formValues[key] = field.choices.filter((item) => selected.has(item));
              event.target.closest(".check-chip")?.classList.toggle("is-checked", event.target.checked);
              markSettingsDirty();
            },
          });
          return el(
            "label",
            { class: `check-chip ${selected.has(choice) ? "is-checked" : ""}` },
            input,
            choice,
          );
        }),
      );
    }
    if (key === "custom_questions") {
      const textarea = el("textarea", {
        rows: field.rows || 5,
        placeholder: field.placeholder || "",
        oninput: (event) => {
          state.formValues[key] = event.target.value
            .split("\n")
            .map((item) => item.trim())
            .filter(Boolean);
          markSettingsDirty();
        },
      });
      textarea.value = Array.isArray(value) ? value.join("\n") : value ?? "";
      return textarea;
    }
    return tagEditor(field, Array.isArray(value) ? value : []);
  }

  return el("input", { type: "text", value: value ?? "" });
}

function escapeTemplateText(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function templatePreviewHtml(raw, format, isLeave) {
  const atLabel = isLeave ? "@成员OpenID" : "@成员";
  let html = escapeTemplateText(raw)
    .replaceAll("{member_at}", `<span class="tpl-at">${atLabel}</span>`)
    .replace(/\{member_avatar(?::(\d+))?\}/g, (match, size) => {
      const px = Math.max(24, Math.min(parseInt(size, 10) || 100, 320));
      return `<span class="tpl-avatar" style="width:${px}px;height:${px}px">头像</span>`;
    });
  if (format === "markdown") {
    html = html
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
      .replace(/~~(.+?)~~/g, "<del>$1</del>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  return html.replace(/\n/g, "<br>");
}

async function openTemplateEditor(field) {
  const key = field.key;
  const isLeave = key === "member_leave_message";
  let format = "markdown";
  const textarea = el("textarea", {
    class: "tpl-editor-textarea",
    rows: 18,
    placeholder: field.placeholder || "输入模板内容",
    "aria-label": `${field.label}内容`,
  });
  textarea.value = state.formValues[key] ?? field.default ?? "";
  const preview = el("div", { class: "tpl-editor-preview" });
  const tabs = el("div", { class: "segmented tpl-editor-tabs" });
  const textTab = el(
    "button",
    { type: "button", onclick: () => setFormat("text") },
    "纯文本",
  );
  const markdownTab = el(
    "button",
    { type: "button", onclick: () => setFormat("markdown") },
    "Markdown",
  );
  tabs.append(textTab, markdownTab);

  function renderPreview() {
    preview.innerHTML = templatePreviewHtml(textarea.value, format, isLeave);
    if (!textarea.value.trim()) {
      preview.innerHTML = '<span class="tpl-editor-empty">（空内容）</span>';
    }
  }

  function setFormat(next) {
    format = next;
    textTab.classList.toggle("is-active", format === "text");
    markdownTab.classList.toggle("is-active", format === "markdown");
    renderPreview();
  }

  function insertSnippet(snippet) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? start;
    textarea.value =
      textarea.value.slice(0, start) + snippet + textarea.value.slice(end);
    textarea.focus();
    textarea.setSelectionRange(start + snippet.length, start + snippet.length);
    renderPreview();
  }

  const editor = el(
    "div",
    { class: "tpl-editor" },
    el(
      "div",
      { class: "tpl-editor-head" },
      tabs,
      el(
        "span",
        { class: "tpl-editor-hint" },
        "变量：{member_at} 会艾特成员；{member_avatar:40} 小头像，{member_avatar:160} 大头像",
      ),
    ),
    el(
      "div",
      { class: "tpl-editor-grid" },
      el(
        "div",
        { class: "tpl-editor-pane" },
        el("span", { class: "tpl-editor-label" }, "模板内容（支持变量）"),
        textarea,
      ),
      el(
        "div",
        { class: "tpl-editor-pane" },
        el("span", { class: "tpl-editor-label" }, "QQ 渲染效果预览"),
        preview,
      ),
    ),
    el(
      "div",
      { class: "tpl-editor-tools" },
      el("span", { class: "tpl-editor-tools-label" }, "插入变量"),
      button(
        "{member_at}",
        { className: "btn btn-ghost btn-sm", type: "button", onClick: () => insertSnippet("{member_at}") },
        icon("at-sign", 12),
        el("span", {}, isLeave ? "成员OpenID" : "@群员"),
      ),
      button(
        "{member_avatar:40}",
        { className: "btn btn-ghost btn-sm", type: "button", onClick: () => insertSnippet("{member_avatar:40}") },
        icon("user", 12),
        el("span", {}, "头像·小"),
      ),
      button(
        "{member_avatar:100}",
        { className: "btn btn-ghost btn-sm", type: "button", onClick: () => insertSnippet("{member_avatar:100}") },
        icon("user", 12),
        el("span", {}, "头像"),
      ),
      button(
        "{member_avatar:160}",
        { className: "btn btn-ghost btn-sm", type: "button", onClick: () => insertSnippet("{member_avatar:160}") },
        icon("user", 12),
        el("span", {}, "头像·大"),
      ),
      button(
        "恢复默认",
        {
          className: "btn btn-ghost btn-sm",
          type: "button",
          onClick: () => {
            textarea.value = field.default ?? "";
            renderPreview();
          },
        },
        icon("rotate-ccw", 12),
        el("span", {}, "恢复默认"),
      ),
    ),
  );
  textarea.addEventListener("input", renderPreview);
  setFormat("markdown");
  renderPreview();

  const saved = await showModal({
    title: field.label,
    description: field.hint || "编辑后可直接预览，保存后立即生效",
    iconName: "pencil",
    body: editor,
    confirmText: "保存此项",
    cancelText: "取消",
    cardClass: "tpl-editor-modal",
    onConfirm: async () => {
      if (state.configScope === "group" && !state.selectedGroup) {
        throw new Error("请先选择一个群组");
      }
      const text = textarea.value;
      await apiPost("config/save", {
        scope: state.configScope,
        umo: state.configScope === "group" ? state.selectedGroup : "",
        values: { [key]: text },
      });
      state.formValues[key] = text;
      state.initialValues[key] = text;
      toast("模板已保存");
    },
  });
  if (saved) renderSettings();
}

function tagEditor(field, values) {
  const key = field.key;
  const tags = el("div", { style: "display:contents" });
  const input = el("input", {
    class: "tag-input",
    type: "text",
    placeholder: field.placeholder || "输入后按回车添加",
    "aria-label": field.label,
  });
  const wrapper = el("div", { class: "tag-editor" }, tags, input);

  function renderTags() {
    tags.replaceChildren(
      ...values.map((value, index) =>
        el(
          "span",
          { class: "tag-item" },
          el("span", { title: value }, value),
          el(
            "button",
            {
              class: "tag-remove",
              type: "button",
              "aria-label": `移除 ${value}`,
              onclick: () => {
                values.splice(index, 1);
                state.formValues[key] = [...values];
                renderTags();
                markSettingsDirty();
              },
            },
            icon("x", 10),
          ),
        ),
      ),
    );
  }

  function addValue() {
    const raw = input.value.trim();
    if (!raw) return;
    const items = raw
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    let changed = false;
    for (const item of items) {
      if (!values.includes(item)) {
        values.push(item);
        changed = true;
      }
    }
    input.value = "";
    if (changed) {
      state.formValues[key] = [...values];
      renderTags();
      markSettingsDirty();
    }
  }

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addValue();
    }
    if (event.key === "Backspace" && !input.value && values.length) {
      values.pop();
      state.formValues[key] = [...values];
      renderTags();
      markSettingsDirty();
    }
  });
  input.addEventListener("blur", addValue);
  wrapper.addEventListener("click", () => input.focus());
  renderTags();
  return wrapper;
}

function applyFieldConditions() {
  const fields = document.querySelectorAll("#settings-layout .field[data-condition]");
  fields.forEach((field) => {
    let condition = null;
    try {
      condition = JSON.parse(field.dataset.condition || "null");
    } catch {
      condition = null;
    }
    if (!condition || typeof condition !== "object") return;
    const visible = Object.entries(condition).every(
      ([key, expected]) => state.formValues[key] === expected,
    );
    field.classList.toggle("is-hidden", !visible);
  });
  document.querySelectorAll("#settings-layout .settings-section").forEach((section) => {
    const fieldsInSection = section.querySelectorAll(".field");
    const anyVisible = Array.from(fieldsInSection).some(
      (field) => !field.classList.contains("is-hidden"),
    );
    section.classList.toggle("hidden", fieldsInSection.length > 0 && !anyVisible);
  });
}

function markSettingsDirty() {
  renderSettingsSaveState();
}

function renderSettingsSaveState() {
  const bar = document.getElementById("save-bar");
  if (!bar) return;
  if (!state.disclaimer?.accepted) {
    bar.classList.add("is-hidden");
    return;
  }
  const dirty = settingsDirty();
  const changes = countChanges();
  bar.classList.toggle("is-hidden", !dirty);
  const stateNode = document.getElementById("save-state");
  if (stateNode) {
    stateNode.classList.toggle("is-dirty", dirty);
    stateNode.replaceChildren(
      icon(dirty ? "alert-triangle" : "check-circle", 14),
      el("span", {}, dirty ? `${changes} 项已修改` : "所有修改已保存"),
    );
  }
  const save = document.getElementById("save-button");
  if (save) save.disabled = !dirty;
}

function countChanges() {
  let count = 0;
  for (const key of Object.keys(state.formValues)) {
    if (!deepEqual(state.formValues[key], state.initialValues[key])) count += 1;
  }
  return count;
}

async function switchConfigScope(scope) {
  if (scope === state.configScope) return;
  if (settingsDirty()) {
    const ok = await confirmAction(
      "切换配置范围",
      "当前修改尚未保存，切换后将丢失，确定继续？",
      { confirmText: "继续切换", danger: true },
    );
    if (!ok) return;
  }
  if (scope === "group" && !(state.groups?.items || []).length) {
    toast("暂无可配置的群组", "warning");
    return;
  }
  state.configScope = scope;
  if (scope === "group" && !state.selectedGroup) {
    state.selectedGroup = state.groups?.items?.[0]?.umo || "";
  }
  await reloadConfig();
}

async function switchGroup(umo) {
  if (umo === state.selectedGroup) return;
  if (settingsDirty()) {
    const ok = await confirmAction(
      "切换群组",
      "当前修改尚未保存，切换后将丢失，确定继续？",
      { confirmText: "继续切换", danger: true },
    );
    if (!ok) return;
  }
  state.selectedGroup = umo;
  await reloadConfig();
}

async function reloadConfig() {
  try {
    const umo = state.configScope === "group" ? state.selectedGroup : "";
    const data = await apiGet("config", umo ? { umo } : undefined);
    applyConfigData(data);
    renderSettings();
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function saveSettings() {
  if (!settingsDirty()) return;
  if (state.configScope === "group" && !state.selectedGroup) {
    toast("请先选择一个群组", "warning");
    return;
  }
  const values = {};
  for (const key of Object.keys(state.formValues)) {
    if (!deepEqual(state.formValues[key], state.initialValues[key])) {
      values[key] = state.formValues[key];
    }
  }
  const saveButton = document.getElementById("save-button");
  if (saveButton) {
    saveButton.disabled = true;
    saveButton.replaceChildren(el("span", { class: "spinner" }), el("span", {}, "保存中…"));
  }
  try {
    const result = await apiPost("config/save", {
      scope: state.configScope,
      umo: state.configScope === "group" ? state.selectedGroup : "",
      values,
    });
    toast(result?.message || "配置已保存");
    if (result?.config) applyConfigData(result.config);
    else await reloadConfig();
    renderSettings();
    if (state.overview) {
      try {
        state.overview = await apiGet("overview");
        syncBadges();
      } catch {
        /* 忽略后台刷新失败 */
      }
    }
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  } finally {
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.replaceChildren(icon("check", 14), el("span", {}, "保存更改"));
    }
    renderSettingsSaveState();
  }
}

async function resetSettings() {
  if (!settingsDirty()) return;
  const ok = await confirmAction(
    "撤销未保存的修改",
    "所有尚未保存的修改都会恢复为上次保存的值",
    { confirmText: "撤销修改", danger: true },
  );
  if (!ok) return;
  state.formValues = clone(state.initialValues);
  renderSettings();
}

/* ------------------------------------------------------------------ */
/* 群广播                                                             */
/* ------------------------------------------------------------------ */

function pickBroadcastImage() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png,image/jpeg";
  input.style.display = "none";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast("图片不能超过 5MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.includes(",") ? dataUrl.split(",", 2)[1] : dataUrl;
      state.broadcastImage = {
        name: file.name || "broadcast.png",
        mime: file.type || "image/png",
        dataUrl,
        data: base64,
      };
      renderBroadcast();
    };
    reader.onerror = () => toast("读取图片失败", "error");
    reader.readAsDataURL(file);
  });
  document.body.appendChild(input);
  input.click();
}

function clearBroadcastImage() {
  state.broadcastImage = null;
  renderBroadcast();
}

function renderBroadcast() {
  const page = document.getElementById("page");
  const groups = state.groups?.items || [];
  const image = state.broadcastImage;
  const textarea = el("textarea", {
    id: "broadcast-text",
    class: "textarea",
    maxlength: 2000,
    rows: 7,
    placeholder: "输入要广播到所有已知群的文字……",
    value: state.broadcastText || "",
    oninput: (event) => {
      state.broadcastText = event.target.value;
    },
  });
  const result = el("pre", {
    id: "broadcast-result",
    class: "broadcast-result",
    style: "display:none;white-space:pre-wrap;margin-top:12px",
  });
  page.replaceChildren(
    el(
      "div",
      { class: "toolbar" },
      el(
        "h2",
        { class: "toolbar-title" },
        "群广播",
        el("span", {}, `${groups.length} 个已知群`),
      ),
      button(
        "一键广播到所有群",
        {
          className: "btn-primary",
          onClick: () => sendBroadcast(groups.length),
        },
        icon("megaphone", 15),
        el("span", {}, "一键广播"),
      ),
    ),
    el(
      "section",
      { class: "card" },
      el(
        "div",
        { class: "card-body" },
        el(
          "div",
          { class: "banner is-warning", style: "margin-bottom:14px" },
          icon("alert-triangle", 15),
          el(
            "div",
            {},
            "会发送到插件已知的全部群。文字和图片分两条消息发送；图片需 PNG/JPG，最大 5MB。请先确认内容，发送后无法撤回所有群的消息",
          ),
        ),
        el(
          "div",
          { class: "field" },
          el("p", { class: "field-label" }, "广播文字"),
          textarea,
          el("p", { class: "field-hint" }, `${(state.broadcastText || "").length}/2000 字`),
        ),
        el(
          "div",
          { class: "field" },
          el("p", { class: "field-label" }, "广播图片（可选）"),
          el(
            "div",
            { class: "broadcast-image-row" },
            button("选择图片", { className: "btn", onClick: pickBroadcastImage }, icon("upload", 14), el("span", {}, "选择图片")),
            image
              ? button("移除图片", { className: "btn btn-ghost btn-sm", onClick: clearBroadcastImage }, icon("x", 13), el("span", {}, "移除图片"))
              : null,
          ),
          image
            ? el("img", { class: "broadcast-image", src: image.dataUrl, alt: image.name })
            : el("p", { class: "field-hint" }, "不选图片时只发文字；选图片后文字和图片都会发送"),
        ),
        result,
      ),
    ),
    footer(),
  );
}

async function sendBroadcast(totalGroups) {
  const text = (state.broadcastText || "").trim();
  const image = state.broadcastImage;
  if (!text && !image) {
    toast("先输入文字或选择图片", "warning");
    return;
  }
  if (!totalGroups) {
    toast("当前没有已知群组", "warning");
    return;
  }
  const ok = await confirmAction(
    "确认群广播",
    `将向 ${totalGroups} 个已知群发送${text ? "文字" : ""}${text && image ? "和" : ""}${image ? "图片" : ""}。确定现在发送？`,
    { iconName: "megaphone", confirmText: "开始广播", danger: true },
  );
  if (!ok) return;
  const resultNode = document.getElementById("broadcast-result");
  if (resultNode) {
    resultNode.style.display = "block";
    resultNode.textContent = "正在广播，请稍候……";
  }
  try {
    const result = await apiPost("broadcast/send", {
      text,
      image: image ? { name: image.name, mime: image.mime, data: image.data } : null,
    });
    const lines = [
      result?.message || "广播完成",
      `总数：${result?.total || 0}，成功：${result?.sent || 0}，失败：${result?.failed || 0}`,
    ];
    if (result?.image_failed) lines.push(`图片失败：${result.image_failed} 个群`);
    if (result?.errors?.length) {
      lines.push("部分错误：", ...result.errors.slice(0, 10));
    }
    if (resultNode) resultNode.textContent = lines.join("\n");
    toast(result?.message || "广播完成", "success");
  } catch (error) {
    if (resultNode) resultNode.textContent = cleanError(error);
    toast(cleanError(error), "error");
  }
}

/* ------------------------------------------------------------------ */
/* 词库                                                               */
/* ------------------------------------------------------------------ */

function lexiconSwitch(item) {
  return el(
    "button",
    {
      class: `switch${item.builtin ? " builtin-switch" : ""}`,
      type: "button",
      role: "switch",
      "aria-checked": item.enabled ? "true" : "false",
      "aria-label": `${item.enabled ? "停用" : "启用"}${item.name}`,
      onclick: async (event) => {
        const node = event.currentTarget;
        node.disabled = true;
        if (!item.enabled && item.risk_level === "high") {
          const confirmed = await confirmAction(
            "启用高风险词库",
            `${item.name}：${item.risk_note || "规则量较大，启用后可能影响性能"} 确认启用？`,
            { iconName: "alert-triangle", confirmText: "仍然启用" },
          );
          if (!confirmed) {
            node.disabled = false;
            return;
          }
        }
        try {
          const result = await apiPost("lexicons/toggle", {
            id: item.id,
            enabled: !item.enabled,
          });
          state.lexicons = result;
          renderLexicon();
          toast(item.enabled ? "已停用词库" : "已启用词库", "success");
        } catch (error) {
          toast(cleanError(error), "error");
        } finally {
          node.disabled = false;
        }
      },
    },
  );
}

function lexiconRiskName(level) {
  return level === "high" ? "高风险" : level === "medium" ? "中风险" : "低风险";
}

function lexiconOverviewCard() {
  const items = state.lexicons?.lexicons || [];
  return el(
    "section",
    { class: "card" },
    el(
      "div",
      { class: "card-head" },
      el(
        "div",
        { class: "card-heading" },
        icon("book-open", 16),
        el("h2", {}, "词库总览"),
      ),
      el("span", { class: "muted" }, "按分类查看覆盖范围、启用状态和风险提示"),
    ),
    el(
      "div",
      { class: "card-body lex-overview-grid" },
      ...items.map((item) =>
        el(
          "div",
          { class: `lex-overview-item ${item.enabled ? "is-on" : ""}` },
          el(
            "div",
            { class: "lex-overview-head" },
            el("strong", {}, item.name),
            el(
              "span",
              { class: `lex-tag ${item.builtin ? "builtin" : "local"}` },
              item.builtin ? "内置" : "本地",
            ),
            el(
              "span",
              { class: `lex-tag risk-${item.risk_level || "low"}` },
              lexiconRiskName(item.risk_level),
            ),
          ),
          el("p", { class: "lex-desc" }, item.description || "（无说明）"),
          el(
            "p",
            { class: "lex-overview-counts" },
            `关键词 ${item.enabled_count}/${item.count} · 正则 ${item.regex_count}${
              item.linked_rule_count
                ? `（关联变体 ${item.linked_rule_count}）`
                : ""
            }`,
          ),
          el(
            "p",
            { class: "lex-risk-note" },
            item.risk_note || "启用前建议先进行命中测试",
          ),
        ),
      ),
    ),
  );
}

function lexiconRows() {
  const lexicons = state.lexicons?.lexicons || [];
  if (!lexicons.length) {
    return el("p", { class: "muted" }, "还没有词库");
  }
  return el(
    "div",
    { class: "lex-table-wrap" },
    el(
      "table",
      { class: "lex-table" },
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          el("th", {}, "启用"),
          el("th", {}, "词库"),
          el("th", {}, "词条数"),
          el("th", {}, "操作"),
        ),
      ),
      el(
        "tbody",
        {},
        ...lexicons.map((item) =>
          el(
            "tr",
            { class: item.enabled ? "" : "lex-off" },
            el("td", {}, lexiconSwitch(item)),
            el(
              "td",
              {},
              el(
                "div",
                { class: "lex-name" },
                item.name,
                el(
                  "span",
                  { class: `lex-tag ${item.builtin ? "builtin" : "local"}` },
                  item.builtin ? "内置" : "本地",
                ),
                el(
                  "span",
                  { class: `lex-tag risk-${item.risk_level || "low"}` },
                  lexiconRiskName(item.risk_level),
                ),
                item.regex_count
                  ? el("span", { class: "lex-tag ok" }, `正则 ${item.regex_count}`)
                  : null,
                item.linked_rule_count
                  ? el(
                      "span",
                      { class: "lex-tag linked" },
                      `变体 ${item.linked_rule_count}`,
                    )
                  : null,
              ),
              el("div", { class: "lex-desc" }, item.description || "（无说明）"),
            ),
            el(
              "td",
              {},
              String(item.count),
              el(
                "div",
                { class: "lex-desc" },
                `关键词 ${item.enabled_count}/${item.count}${
                  item.regex_count ? ` · 正则 ${item.regex_count}` : ""
                }${
                  item.linked_rule_count
                    ? ` · 关联变体 ${item.linked_rule_count}`
                    : ""
                }`,
              ),
            ),
            el(
              "td",
              {},
              el(
                "div",
                { class: "lex-actions" },
                el(
                  "button",
                  {
                    class: "btn btn-ghost btn-sm",
                    type: "button",
                    onclick: () => editLexicon(item),
                  },
                  "编辑",
                ),
                item.builtin
                  ? null
                  : el(
                      "button",
                      {
                        class: "btn btn-ghost btn-sm danger",
                        type: "button",
                        onclick: () => lexiconDelete(item),
                      },
                      "删除",
                    ),
                item.builtin
                  ? null
                  : el(
                      "button",
                      {
                        class: "btn btn-ghost btn-sm",
                        type: "button",
                        onclick: () => lexiconExport(item),
                      },
                      "导出",
                    ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

async function editLexicon(item, initialWord = "") {
  const PAGE_SIZE = 100;
  let query = "";
  let offset = 0;
  let words = [];
  let wordTotal = Number(item.count || 0);
  let matchedTotal = 0;
  let expandedWord = initialWord;
  let categoryName = item.name || "词库";
  const wordMap = new Map();
  const variantButtons = new Map();

  const paramsFor = (nextOffset, nextQuery) => {
    const params = {
      id: item.id,
      offset: Math.max(0, Number(nextOffset) || 0),
      limit: PAGE_SIZE,
    };
    const keyword = String(nextQuery ?? "").trim();
    if (keyword) params.q = keyword;
    return params;
  };
  const loadPage = async (nextOffset = offset, nextQuery = query) => {
    const data = await apiGet(
      "lexicons/words",
      paramsFor(nextOffset, nextQuery),
    );
    words = data.words || [];
    wordTotal = Number(data.word_total ?? words.length);
    matchedTotal = Number(data.matched_total ?? words.length);
    offset = Math.max(0, Number(data.offset ?? nextOffset) || 0);
    query = String(nextQuery ?? "").trim();
    categoryName = data.category?.name || item.name || "词库";
    wordMap.clear();
    words.forEach((word) => wordMap.set(word.text, word));
  };

  const addInput = el("input", {
    placeholder: "输入要新增的关键词",
    maxlength: 120,
  });
  const searchInput = el("input", {
    placeholder: "搜索关键词",
    maxlength: 120,
  });
  const summary = el("p", { class: "muted" });
  const listHost = el("div", { class: "lex-word-list" });
  const pagerHost = el("div", { class: "lex-word-pager" });
  const selectAll = el("input", {
    class: "lex-word-check-all",
    type: "checkbox",
    onchange: (event) => {
      listHost
        .querySelectorAll(".lex-word-check")
        .forEach((node) => {
          node.checked = event.target.checked;
        });
    },
  });
  const selected = () =>
    [...listHost.querySelectorAll(".lex-word-check:checked")].map(
      (node) => node.value,
    );
  const linkedCountOf = (values) =>
    values.reduce(
      (sum, text) => sum + Number(wordMap.get(text)?.linked_count || 0),
      0,
    );

  const confirmDeleteWords = async (values, linkedCount) => {
    const keepRules = el("input", { type: "checkbox" });
    const confirmed = await showModal({
      title: "删除关键词及正则变体",
      description: `选中的 ${values.length} 个关键词下共有 ${linkedCount} 条关联正则。`,
      iconName: "trash",
      confirmText: "删除关键词",
      danger: true,
      body: el(
        "label",
        { class: "lex-test-check lex-delete-keep" },
        keepRules,
        el(
          "span",
          {},
          "保留关联正则，仅解除绑定；默认会连同正则变体一起删除",
        ),
      ),
    });
    if (!confirmed) return false;
    return { deleteLinkedRules: !keepRules.checked };
  };

  const loadVariantPanel = async (word, panel) => {
    panel.replaceChildren(el("p", { class: "muted" }, "正在加载关联正则…"));
    let result;
    try {
      result = await apiGet("lexicons/word/rules", {
        id: item.id,
        word,
        q: "",
      });
    } catch (error) {
      panel.replaceChildren(
        el("p", { class: "lex-test-error" }, cleanError(error)),
      );
      return;
    }

    const linkedBox = el("div", { class: "lex-variant-list" });
    const availableBox = el("div", { class: "lex-variant-list" });
    const patternInput = el("input", {
      placeholder: "输入正则表达式，例如：微\\s*信",
      maxlength: 300,
    });
    const nameInput = el("input", {
      placeholder: "规则名称（可选）",
      maxlength: 40,
    });
    const variantSearchInput = el("input", {
      placeholder: "搜索可绑定的未关联正则",
      maxlength: 120,
    });
    const addButton = button("添加变体", {
      className: "btn btn-primary btn-sm",
      type: "button",
    });
    const searchButton = button("搜索", {
      className: "btn btn-ghost btn-sm",
      type: "button",
    });

    const ruleRow = (rule, { linked = true } = {}) => {
      const toggle = el("button", {
        class: `switch${rule.enabled ? "" : " is-off"}`,
        type: "button",
        role: "switch",
        "aria-checked": rule.enabled ? "true" : "false",
        "aria-label": `${rule.enabled ? "停用" : "启用"}${rule.name || "正则"}`,
      });
      toggle.addEventListener("click", async () => {
        toggle.disabled = true;
        try {
          const response = await apiPost("lexicons/rule/toggle", {
            id: rule.id,
            enabled: !rule.enabled,
          });
          state.lexicons = response;
          rule.enabled = !rule.enabled;
          renderLinked();
          refreshWordCounts();
        } catch (error) {
          toast(cleanError(error), "error");
        } finally {
          toggle.disabled = false;
        }
      });

      const actions = [
        toggle,
        button("编辑", {
          className: "btn btn-ghost btn-sm",
          type: "button",
          onClick: async () => {
            await editLexiconRule(rule);
            await loadVariantPanel(word, panel);
          },
        }),
      ];
      if (linked) {
        actions.push(
          button("解绑", {
            className: "btn btn-ghost btn-sm",
            type: "button",
            onClick: async () => {
              const confirmed = await confirmAction(
                "解除正则关联",
                `保留正则「${rule.name || rule.pattern}」，只解除它与「${word}」的关联？`,
                { confirmText: "解除关联" },
              );
              if (!confirmed) return;
              try {
                const response = await apiPost("lexicons/word/unlink", {
                  rule_id: rule.id,
                });
                state.lexicons = response;
                toast("已解除关联，正则仍保留", "success");
                await loadVariantPanel(word, panel);
                refreshWordCounts();
              } catch (error) {
                toast(cleanError(error), "error");
              }
            },
          }),
          button("删除", {
            className: "btn btn-ghost btn-sm danger",
            type: "button",
            onClick: async () => {
              const confirmed = await confirmAction(
                "删除正则变体",
                `确定删除正则「${rule.name || rule.pattern}」？`,
                { confirmText: "删除", danger: true },
              );
              if (!confirmed) return;
              try {
                const response = await apiPost("lexicons/rule/delete", {
                  id: rule.id,
                });
                state.lexicons = response;
                toast("正则变体已删除", "success");
                await loadVariantPanel(word, panel);
                refreshWordCounts();
              } catch (error) {
                toast(cleanError(error), "error");
              }
            },
          }),
        );
      } else {
        actions.push(
          button("绑定", {
            className: "btn btn-primary btn-sm",
            type: "button",
            onClick: async () => {
              try {
                const response = await apiPost("lexicons/word/link", {
                  id: item.id,
                  word,
                  rule_id: rule.id,
                });
                state.lexicons = response;
                toast("已绑定到当前关键词", "success");
                await loadVariantPanel(word, panel);
                refreshWordCounts();
              } catch (error) {
                toast(cleanError(error), "error");
              }
            },
          }),
        );
      }

      return el(
        "div",
        { class: "lex-variant-row" },
        el(
          "div",
          { class: "lex-variant-main" },
          el("code", {
            class: "lex-pattern",
            title: rule.pattern,
          }, rule.pattern),
          el(
            "div",
            { class: "lex-desc" },
            rule.name || "未命名正则",
            rule.description ? ` · ${rule.description}` : "",
          ),
        ),
        el("div", { class: "lex-actions" }, ...actions),
      );
    };

    const renderLinked = () => {
      const rules = result.rules || [];
      linkedBox.replaceChildren(
        ...(rules.length
          ? rules.map((rule) => ruleRow(rule))
          : [
              el(
                "p",
                { class: "muted lex-variant-empty" },
                "还没有关联正则，可在下方新增或绑定已有规则",
              ),
            ]),
      );
    };
    const renderAvailable = (rules, total) => {
      availableBox.replaceChildren(
        ...(rules.length
          ? rules.map((rule) => ruleRow(rule, { linked: false }))
          : [
              el(
                "p",
                { class: "muted lex-variant-empty" },
                total === 0
                  ? "当前词库没有可绑定的未关联正则"
                  : "没有匹配的正则，可换个关键词搜索",
              ),
            ]),
      );
    };

    const searchAvailable = async () => {
      searchButton.disabled = true;
      try {
        const searched = await apiGet("lexicons/word/rules", {
          id: item.id,
          word,
          q: variantSearchInput.value.trim(),
        });
        result.available_rules = searched.available_rules || [];
        result.available_total = searched.available_total || 0;
        renderAvailable(result.available_rules, result.available_total);
      } catch (error) {
        toast(cleanError(error), "error");
      } finally {
        searchButton.disabled = false;
      }
    };

    addButton.addEventListener("click", async () => {
      const pattern = patternInput.value.trim();
      if (!pattern) {
        toast("请输入正则表达式", "error");
        return;
      }
      addButton.disabled = true;
      try {
        const response = await apiPost("lexicons/rule/save", {
          id: "",
          category_id: item.id,
          word,
          source_word: word,
          name: nameInput.value.trim(),
          pattern,
          description: "",
          enabled: true,
        });
        state.lexicons = response;
        patternInput.value = "";
        nameInput.value = "";
        toast("正则变体已添加并启用", "success");
        await loadVariantPanel(word, panel);
        refreshWordCounts();
      } catch (error) {
        toast(cleanError(error), "error");
      } finally {
        addButton.disabled = false;
      }
    });
    [patternInput, nameInput, variantSearchInput].forEach((input) => {
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          if (input === variantSearchInput) searchButton.click();
          else addButton.click();
        }
      });
    });
    searchButton.addEventListener("click", searchAvailable);

    renderLinked();
    renderAvailable(result.available_rules || [], result.available_total || 0);

    panel.replaceChildren(
      el("div", { class: "lex-variant-add" }, patternInput, nameInput, addButton),
      el("div", { class: "lex-variant-title" }, `关联正则（${result.rules?.length || 0}）`),
      linkedBox,
      el("div", { class: "lex-variant-title" }, "绑定已有正则"),
      el("div", { class: "lex-variant-search" }, variantSearchInput, searchButton),
      availableBox,
    );
  };

  const refreshWordCounts = async () => {
    try {
      const data = await apiGet("lexicons/words", paramsFor(offset, query));
      (data.words || []).forEach((word) => {
        const current = wordMap.get(word.text);
        if (current) {
          current.linked_count = word.linked_count || 0;
          current.linked_enabled_count = word.linked_enabled_count || 0;
        }
      });
      variantButtons.forEach((node, text) => {
        const word = wordMap.get(text);
        const count = Number(word?.linked_count || 0);
        node.textContent = `变体${count ? ` ${count}` : ""}`;
        node.classList.toggle("has", count > 0);
      });
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };

  const renderPager = () => {
    const page = Math.floor(offset / PAGE_SIZE) + 1;
    const pages = Math.max(1, Math.ceil(matchedTotal / PAGE_SIZE));
    const prev = button("上一页", {
      className: "btn btn-ghost btn-sm",
      disabled: offset <= 0,
      onClick: () => goPage(offset - PAGE_SIZE),
    });
    const next = button("下一页", {
      className: "btn btn-ghost btn-sm",
      disabled: offset + PAGE_SIZE >= matchedTotal,
      onClick: () => goPage(offset + PAGE_SIZE),
    });
    pagerHost.replaceChildren(
      prev,
      el("span", { class: "muted" }, `第 ${page} / ${pages} 页`),
      next,
    );
  };
  const goPage = async (nextOffset) => {
    try {
      expandedWord = "";
      await loadPage(nextOffset, query);
      renderList();
      listHost.scrollTop = 0;
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };
  const runSearch = async () => {
    try {
      expandedWord = "";
      await loadPage(0, searchInput.value.trim());
      renderList();
      listHost.scrollTop = 0;
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };
  const reloadCurrent = async (nextExpanded = "") => {
    try {
      await loadPage(offset, query);
      if (!words.length && offset > 0) {
        await loadPage(Math.max(0, offset - PAGE_SIZE), query);
      }
      expandedWord = nextExpanded || "";
      renderList();
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };

  const renderList = () => {
    variantButtons.clear();
    selectAll.checked = false;
    if (offset + words.length > matchedTotal) {
      // 数据可能已变化，保持摘要准确
      matchedTotal = Math.max(matchedTotal, offset + words.length);
    }
    if (wordTotal > 0) {
      const from = matchedTotal ? offset + 1 : 0;
      const to = offset + words.length;
      summary.textContent = query
        ? `「${categoryName}」匹配 ${matchedTotal} / ${wordTotal} 个关键词，当前显示第 ${from}–${to} 个`
        : `「${categoryName}」共 ${wordTotal} 个关键词，当前显示第 ${from}–${to} 个`;
    } else {
      summary.textContent = `「${categoryName}」还没有关键词`;
    }
    if (!words.length) {
      listHost.replaceChildren(
        el(
          "p",
          { class: "muted lex-word-empty" },
          wordTotal && query
            ? `没有找到包含「${query}」的关键词`
            : "这个词库还没有关键词，可以在上方新增或上传词库",
        ),
      );
    } else {
      listHost.replaceChildren(
        ...words.map((word) => {
          const variantButton = button(
            `变体${word.linked_count ? ` ${word.linked_count}` : ""}`,
            {
              className: `btn btn-ghost btn-sm lex-word-variant${
                word.linked_count ? " has" : ""
              }`,
              type: "button",
            },
          );
          variantButtons.set(word.text, variantButton);
          const panel = el("div", { class: "lex-word-panel", hidden: true });
          variantButton.addEventListener("click", async () => {
            const willOpen = panel.hidden;
            panel.hidden = !willOpen;
            variantButton.classList.toggle("is-active", willOpen);
            if (willOpen && !panel.dataset.loaded) {
              panel.dataset.loaded = "1";
              await loadVariantPanel(word.text, panel);
            }
          });
          return el(
            "div",
            { class: "lex-word-group" },
            el(
              "div",
              { class: "lex-word-row" },
              el("input", {
                class: "lex-word-check",
                type: "checkbox",
                value: word.text,
              }),
              el("span", { class: "lex-word-text", title: word.text }, word.text),
              el(
                "span",
                { class: `lex-tag ${word.enabled ? "ok" : ""}` },
                word.enabled ? "启用" : "停用",
              ),
              variantButton,
              el(
                "button",
                {
                  class: "btn btn-ghost btn-sm danger",
                  type: "button",
                  onclick: () => deleteWord(word.text),
                },
                "删除",
              ),
            ),
            panel,
          );
        }),
      );
    }
    renderPager();
    if (expandedWord && wordMap.has(expandedWord)) {
      variantButtons.get(expandedWord)?.click();
    }
  };

  const batch = async (action) => {
    const values = selected();
    if (!values.length) {
      toast("请先勾选关键词", "error");
      return;
    }
    let deleteLinkedRules = true;
    if (action === "delete") {
      const linkedCount = linkedCountOf(values);
      if (linkedCount) {
        const decision = await confirmDeleteWords(values, linkedCount);
        if (decision === false) return;
        deleteLinkedRules = decision.deleteLinkedRules;
      }
    }
    try {
      await apiPost("lexicons/words/update", {
        id: item.id,
        action,
        words: values,
        delete_linked_rules: deleteLinkedRules,
      });
      const variantCount = linkedCountOf(values);
      toast(
        action === "enable"
          ? `已启用 ${values.length} 个关键词${variantCount ? `及 ${variantCount} 条变体` : ""}`
          : action === "disable"
            ? `已停用 ${values.length} 个关键词${variantCount ? `及 ${variantCount} 条变体` : ""}`
            : `已删除 ${values.length} 个关键词${
                deleteLinkedRules && variantCount
                  ? `及 ${variantCount} 条正则变体`
                  : ""
              }`,
        "success",
      );
      await reloadCurrent(action === "delete" ? "" : expandedWord);
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };

  const addWord = async () => {
    const value = addInput.value.trim();
    if (!value) {
      toast("请输入关键词", "error");
      return;
    }
    try {
      await apiPost("lexicons/words/update", {
        id: item.id,
        action: "add",
        words: [value],
      });
      toast("关键词已新增并启用", "success");
      addInput.value = "";
      searchInput.value = value;
      await loadPage(0, value);
      expandedWord = value;
      renderList();
      listHost.scrollTop = 0;
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };

  const deleteWord = async (word) => {
    const linkedCount = Number(wordMap.get(word)?.linked_count || 0);
    let deleteLinkedRules = true;
    if (linkedCount) {
      const decision = await confirmDeleteWords([word], linkedCount);
      if (decision === false) return;
      deleteLinkedRules = decision.deleteLinkedRules;
    }
    try {
      await apiPost("lexicons/words/update", {
        id: item.id,
        action: "delete",
        words: [word],
        delete_linked_rules: deleteLinkedRules,
      });
      toast(
        deleteLinkedRules && linkedCount
          ? "关键词及其正则变体已删除"
          : "关键词已删除",
        "success",
      );
      await reloadCurrent(expandedWord === word ? "" : expandedWord);
    } catch (error) {
      toast(cleanError(error), "error");
    }
  };

  try {
    await loadPage(0, "");
    if (initialWord && !wordMap.has(initialWord)) {
      searchInput.value = initialWord;
      await loadPage(0, initialWord);
    }
  } catch (error) {
    toast(cleanError(error), "error");
    return;
  }

  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      runSearch();
    }
  });
  addInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      addWord();
    }
  });

  const body = el(
    "div",
    { class: "lex-word-editor" },
    summary,
    el(
      "div",
      { class: "lex-word-toolbar" },
      el(
        "label",
        { class: "lex-word-selectall" },
        selectAll,
        el("span", {}, "全选本页"),
      ),
      button("启用选中", { className: "btn btn-ghost btn-sm", onClick: () => batch("enable") }),
      button("停用选中", { className: "btn btn-ghost btn-sm", onClick: () => batch("disable") }),
      button("删除选中", {
        className: "btn btn-ghost btn-sm danger",
        onClick: () => batch("delete"),
      }),
    ),
    el(
      "div",
      { class: "lex-word-add" },
      addInput,
      button("新增关键词", {
        className: "btn btn-primary btn-sm",
        onClick: () => addWord(),
      }),
    ),
    el(
      "div",
      { class: "lex-word-search" },
      searchInput,
      button("搜索", { className: "btn btn-ghost btn-sm", onClick: () => runSearch() }),
    ),
    listHost,
    pagerHost,
  );
  renderList();
  await showModal({
    title: "编辑词库关键词",
    description: "关键词停用或删除时，其关联正则会同步处理；词库总开关仍需在列表中开启",
    iconName: "pencil",
    confirmText: "完成",
    cancelText: "关闭",
    cardClass: "lex-word-modal",
    body,
  });
}

function lexiconRuleSwitch(rule) {  return el(
    "button",
    {
      class: "switch",
      type: "button",
      role: "switch",
      "aria-checked": rule.enabled ? "true" : "false",
      "aria-label": `${rule.enabled ? "停用" : "启用"}${rule.name}`,
      onclick: async (event) => {
        const node = event.currentTarget;
        node.disabled = true;
        try {
          const result = await apiPost("lexicons/rule/toggle", {
            id: rule.id,
            enabled: !rule.enabled,
          });
          state.lexicons = result;
          renderLexicon();
          toast(rule.enabled ? "已停用正则规则" : "已启用正则规则", "success");
        } catch (error) {
          toast(cleanError(error), "error");
        } finally {
          node.disabled = false;
        }
      },
    },
  );
}

function lexiconRuleRows() {
  const allRules = state.lexicons?.rules || [];
  const rules = allRules;
  const total = Number(state.lexicons?.rule_total) || allRules.length;
  if (!rules.length) {
    return el("p", { class: "muted" }, "还没有正则规则");
  }
  const table = el(
    "div",
    { class: "lex-table-wrap" },
    el(
      "table",
      { class: "lex-table" },
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          el("th", {}, "启用"),
          el("th", {}, "规则"),
          el("th", {}, "表达式"),
          el("th", {}, "所属词库"),
          el("th", {}, "关联关键词"),
          el("th", {}, "操作"),
        ),
      ),
      el(
        "tbody",
        {},
        ...rules.map((rule) =>
          el(
            "tr",
            { class: rule.enabled ? "" : "lex-off" },
            el("td", {}, lexiconRuleSwitch(rule)),
            el(
              "td",
              {},
              el("div", { class: "lex-name" }, rule.name),
              el("div", { class: "lex-desc" }, rule.description || "（无说明）"),
            ),
            el(
              "td",
              {},
              el("code", { class: "lex-pattern", title: rule.pattern }, rule.pattern),
            ),
            el("td", {}, rule.category_name || "未命名词库"),
            el(
              "td",
              {},
              rule.source_word
                ? el(
                    "span",
                    {
                      class: "lex-tag linked",
                      title: `关联关键词：${rule.source_word}`,
                    },
                    rule.source_word,
                  )
                : el("span", { class: "muted" }, "—"),
            ),
            el(
              "td",
              {},
              el(
                "div",
                { class: "lex-actions" },
                el(
                  "button",
                  {
                    class: "btn btn-ghost btn-sm",
                    type: "button",
                    onclick: () => editLexiconRule(rule),
                  },
                  "编辑",
                ),
                el(
                  "button",
                  {
                    class: "btn btn-ghost btn-sm danger",
                    type: "button",
                    onclick: () => lexiconRuleDelete(rule),
                  },
                  "删除",
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  return el(
    "div",
    {},
    table,
    allRules.length > 0 && total > rules.length
      ? el(
          "p",
          { class: "muted", style: "margin-top:8px" },
          `共 ${total} 条正则规则，页面仅展示前 ${rules.length} 条；匹配时会使用全部规则`,
        )
      : null,
  );
}

async function editLexiconRule(rule = null) {
  const categories = state.lexicons?.lexicons || [];
  if (!categories.length) {
    toast("请先创建词库", "error");
    return;
  }
  const name = el("input", {
    value: rule?.name || "",
    placeholder: "规则名称，例如：联系方式正则",
    maxlength: 40,
  });
  const category = el(
    "select",
    {},
    ...categories.map((item) =>
      el("option", { value: item.id }, item.name),
    ),
  );
  if (rule?.category_id) category.value = rule.category_id;
  const pattern = el("textarea", {
    rows: 3,
    placeholder: "例如：1[3-9]\\d{9}",
    value: rule?.pattern || "",
  });
  const description = el("input", {
    value: rule?.description || "",
    placeholder: "说明（可选）",
    maxlength: 120,
  });
  const sourceWord = el("input", {
    value: rule?.source_word || "",
    placeholder: "关联关键词原文；留空表示不关联",
    maxlength: 120,
  });
  const enabled = el("input", { type: "checkbox", checked: rule?.enabled !== false });
  const body = el(
    "div",
    { class: "field-list" },
    el("label", { class: "field" }, el("span", {}, "规则名称"), name),
    el("label", { class: "field" }, el("span", {}, "所属词库"), category),
    el("label", { class: "field" }, el("span", {}, "关联关键词"), sourceWord),
    el("label", { class: "field" }, el("span", {}, "正则表达式"), pattern),
    el("label", { class: "field" }, el("span", {}, "说明"), description),
    el(
      "label",
      { class: "lex-test-check" },
      enabled,
      el("span", {}, "启用这条正则规则"),
    ),
  );
  return showModal({
    title: rule ? "编辑正则规则" : "新增正则规则",
    description: "正则规则会与关键词一起参与违禁词命中测试和撤回判断",
    iconName: "shield",
    confirmText: "保存规则",
    body,
    onConfirm: async () => {
      if (!pattern.value.trim()) throw new Error("正则表达式不能为空");
      const result = await apiPost("lexicons/rule/save", {
        id: rule?.id || "",
        category_id: category.value,
        name: name.value.trim(),
        pattern: pattern.value.trim(),
        description: description.value.trim(),
        enabled: enabled.checked,
        source_word: sourceWord.value.trim(),
      });
      state.lexicons = result;
      renderLexicon();
      toast("正则规则已保存", "success");
      return true;
    },
  });
}

async function lexiconRuleDelete(rule) {
  const confirmed = await confirmAction(
    "删除正则规则",
    `确定删除「${rule.name}」？`,
    { confirmText: "删除", danger: true },
  );
  if (!confirmed) return;
  try {
    const result = await apiPost("lexicons/rule/delete", { id: rule.id });
    state.lexicons = result;
    renderLexicon();
    toast("已删除正则规则", "success");
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function lexiconExport(item) {
  try {
    const result = await apiGet("lexicons/export", { id: item.id });
    const blob = new Blob([result.content || ""], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = result.filename || `${item.id}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast("已导出词库", "success");
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function lexiconDelete(item) {
  const confirmed = await confirmAction(
    "删除词库",
    `确定删除「${item.name}」？其中的 ${item.count} 条关键词和 ${item.regex_count} 条正则规则会一起删除`,
    { confirmText: "删除", danger: true },
  );
  if (!confirmed) return;
  try {
    const result = await apiPost("lexicons/delete", { id: item.id });
    state.lexicons = result;
    renderLexicon();
    toast("已删除词库", "success");
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

function lexiconUploadCard() {
  const file = el("input", { type: "file", accept: ".txt,.csv,.json" });
  const name = el("input", {
    placeholder: "词库名称，例如：本群广告词",
    maxlength: 40,
  });
  const mode = el(
    "select",
    {},
    el("option", { value: "new" }, "新建词库"),
    el("option", { value: "append" }, "追加到已有本地词库"),
  );
  const target = el(
    "select",
    {},
    ...(state.lexicons?.lexicons || []).map((item) =>
      el("option", { value: item.id }, item.name),
    ),
  );
  if (!target.children.length) target.append(el("option", { value: "" }, "暂无词库"));
  const textarea = el("textarea", {
    rows: 6,
    placeholder: "一行一条；支持 TXT / CSV / JSON；以 # 或 // 开头的行会忽略",
  });
  const msg = el("span", { class: "lex-upload-msg" });
  const targetRow = el(
    "label",
    { class: "lex-field" },
    el("span", {}, "追加到"),
    target,
  );
  targetRow.style.display = "none";
  mode.addEventListener("change", () => {
    targetRow.style.display = mode.value === "append" ? "" : "none";
  });
  const upload = el(
    "button",
    {
      class: "btn btn-primary btn-sm",
      type: "button",
      onclick: async (event) => {
        const button = event.currentTarget;
        let content = textarea.value;
        if (!content.trim() && file.files?.[0]) {
          content = await file.files[0].text();
        }
        if (!content.trim()) {
          msg.textContent = "先选择文件或粘贴词条";
          return;
        }
        button.disabled = true;
        msg.textContent = "上传中…";
        try {
          const result = await apiPost("lexicons/upload", {
            name: name.value.trim(),
            content,
            mode: mode.value,
            target_id: mode.value === "append" ? target.value : "",
          });
          msg.textContent = `已写入「${result.name}」：${result.count} 条`;
          toast(`已上传 ${result.count} 条词条`, "success");
          await loadTab("lexicon");
        } catch (error) {
          msg.textContent = cleanError(error);
          toast(cleanError(error), "error");
        } finally {
          button.disabled = false;
        }
      },
    },
    "上传并启用",
  );
  const parse = el(
    "button",
    {
      class: "btn btn-ghost btn-sm",
      type: "button",
      onclick: async () => {
        let content = textarea.value;
        if (!content.trim() && file.files?.[0]) content = await file.files[0].text();
        const lines = content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line && !line.startsWith("#") && !line.startsWith("//"));
        msg.textContent = content.trim()
          ? `当前内容约 ${lines.length} 行，上传后由服务端解析去重`
          : "先选择文件或粘贴词条";
      },
    },
    "查看能解析多少条",
  );
  return el(
    "section",
    { class: "card" },
    el(
      "div",
      { class: "card-head" },
      el("div", { class: "card-heading" }, icon("upload", 16), el("h2", {}, "上传词库")),
    ),
    el(
      "div",
      { class: "card-body lex-upload" },
      el(
        "div",
        { class: "lex-upload-grid" },
        el("label", { class: "lex-field" }, el("span", {}, "选择文件"), file),
        el("label", { class: "lex-field" }, el("span", {}, "词库名称"), name),
        el("label", { class: "lex-field" }, el("span", {}, "导入方式"), mode),
      ),
      targetRow,
      textarea,
      el("div", { class: "lex-upload-actions" }, parse, upload, msg),
    ),
  );
}

function lexiconTestCard() {
  const input = el("textarea", {
    rows: 3,
    placeholder: "粘贴一条群消息，例如：加我vx：abc123 进群领福利",
  });
  const includeDisabled = el("input", { type: "checkbox" });
  const result = el("div", { class: "lex-test-result" });
  const run = el(
    "button",
    {
      class: "btn btn-primary btn-sm",
      type: "button",
      onclick: async (event) => {
        const text = input.value.trim();
        if (!text) {
          toast("先输入要测试的文字", "error");
          return;
        }
        const button = event.currentTarget;
        button.disabled = true;
        result.replaceChildren(el("p", { class: "muted" }, "测试中…"));
        try {
          const data = await apiPost("lexicons/test", {
            text,
            include_disabled: includeDisabled.checked,
          });
          if (!data.count) {
            result.replaceChildren(
              el("p", { class: "lex-test-ok" }, "没有命中任何词库规则"),
            );
            return;
          }
          result.replaceChildren(
            el("p", { class: "lex-test-summary" }, `命中 ${data.count} 条规则`),
            el(
              "div",
              { class: "lex-table-wrap" },
              el(
                "table",
                { class: "lex-table" },
                el(
                  "thead",
                  {},
                  el(
                    "tr",
                    {},
                    el("th", {}, "词库"),
                    el("th", {}, "类型"),
                    el("th", {}, "关联关键词"),
                    el("th", {}, "词长"),
                    el("th", {}, "位置"),
                  ),
                ),
                el(
                  "tbody",
                  {},
                  ...(data.hits || []).map((hit) =>
                    el(
                      "tr",
                      {},
                      el("td", {}, hit.lexicon),
                      el(
                        "td",
                        {},
                        hit.kind === "regex" ? "正则规则" : "关键词",
                      ),
                      el(
                        "td",
                        {},
                        hit.source_word
                          ? el("span", { class: "lex-tag linked" }, hit.source_word)
                          : el("span", { class: "muted" }, "—"),
                      ),
                      el("td", {}, `${hit.length} 字`),
                      el("td", {}, `${hit.start}~${hit.end}`),
                    ),
                  ),
                ),
              ),
            ),
            el(
              "p",
              { class: "lex-test-hint" },
              "为保护词库内容，命中词本身不在页面展示",
            ),
          );
        } catch (error) {
          result.replaceChildren(
            el("p", { class: "lex-test-error" }, cleanError(error)),
          );
        } finally {
          button.disabled = false;
        }
      },
    },
    "测试命中",
  );
  return el(
    "section",
    { class: "card" },
    el(
      "div",
      { class: "card-head" },
      el(
        "div",
        { class: "card-heading" },
        icon("search", 16),
        el("h2", {}, "命中测试"),
      ),
      el("span", { class: "muted" }, "检查一段文字会被哪些词库命中"),
    ),
    el(
      "div",
      { class: "card-body lex-test" },
      input,
      el(
        "div",
        { class: "lex-test-actions" },
        el(
          "label",
          { class: "lex-test-check" },
          includeDisabled,
          el("span", {}, "包含已停用的词库"),
        ),
        run,
      ),
      result,
    ),
  );
}

function renderLexicon() {
  const page = document.getElementById("page");
  if (!page) return;
  const data = state.lexicons || {};
  const stats = data.stats || {};
  const statItems = [
    ["启用词库", `${stats.enabled_count || 0} / ${stats.lexicon_count || 0}`],
    ["生效规则", String(stats.pattern_count || 0)],
    ["其中关键词", String(stats.literal_count || 0)],
    ["其中正则", String(stats.regex_count || 0)],
    ["白名单", String(stats.allow_count || 0)],
    ["解析告警", String((stats.error_count || 0) + (stats.warning_count || 0))],
  ];
  page.replaceChildren(
    el(
      "div",
      { class: "lex-head" },
      el(
        "div",
        {},
        el("h2", { class: "card-title" }, "词库"),
        el("p", { class: "card-subtitle" }, "管理关键词词库与正则规则，启用的规则会参与违禁词撤回"),
      ),
      el(
        "div",
        { class: "lex-head-actions" },
        el(
          "button",
          {
            class: "btn btn-ghost btn-sm",
            type: "button",
            onclick: async () => {
              await loadTab("lexicon");
              toast("已刷新词库", "success");
            },
          },
          icon("refresh-cw", 13),
          "刷新",
        ),
      ),
    ),
    el(
      "div",
      { class: "lex-stats" },
      ...statItems.map(([label, value]) =>
        el("div", { class: "lex-stat" }, el("strong", {}, value), el("span", {}, label)),
      ),
    ),
    el(
      "div",
      { class: "lex-sections" },
      lexiconOverviewCard(),
      el(
        "section",
        { class: "card" },
        el(
          "div",
          { class: "card-head" },
          el(
            "div",
            { class: "card-heading" },
            icon("shield", 16),
            el("h2", {}, "规则中心"),
          ),
          el(
            "div",
            { class: "lex-head-actions" },
            el("span", { class: "muted" }, `共 ${stats.lexicon_count || 0} 个词库`),
            el(
              "button",
              {
                class: "btn btn-primary btn-sm",
                type: "button",
                onclick: () => editLexiconRule(),
              },
              icon("plus", 13),
              "新增正则规则",
            ),
          ),
        ),
        el(
          "div",
          { class: "card-body lex-list" },
          el(
            "div",
            { class: "lex-subhead" },
            el("strong", {}, "关键词词库"),
            el("span", { class: "muted" }, "按词库分类维护关键词"),
          ),
          lexiconRows(),
          el(
            "div",
            { class: "lex-subhead" },
            el("strong", {}, "正则规则"),
            el("span", { class: "muted" }, `共 ${data.rule_total || 0} 条`),
          ),
          lexiconRuleRows(),
        ),
      ),
      lexiconUploadCard(),
      lexiconTestCard(),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* 菜单编辑                                                           */
/* ------------------------------------------------------------------ */

function menuActionInfo(action) {
  const actions = state.menu?.actions || [];
  return actions.find((item) => item.action === action) || {};
}

/* 插件互连：群管是主插件，逐项决定要不要调用某个外部插件。
   这枚按钮真的会出现在聊天菜单里 = 该插件开关打开 + 总开关打开 + 插件在线 */
function interlinkItems() {
  const items = state.menu?.interlink?.items;
  return Array.isArray(items) ? items : [];
}

function interlinkActions() {
  return interlinkItems().map((item) => item.action);
}

function interlinkItem(action) {
  return interlinkItems().find((item) => item.action === action) || null;
}

function interlinkReady(action) {
  const link = state.menu?.interlink || {};
  const settings = link.settings || {};
  const item = interlinkItem(action);
  if (!item) return false;
  if (settings.enabled === false) return false;
  return item.enabled !== false && item.installed === true;
}

function visibleMenuButtons(menu) {
  const actions = interlinkActions();
  return (menu?.buttons || []).filter(
    (item) => !actions.includes(item.action) || interlinkReady(item.action),
  );
}

function updateMenuPreview(menu) {
  const root = document.querySelector(".menu-preview");
  if (!root || !menu) return;
  const title = root.querySelector(".menu-preview-title");
  const subtitle = root.querySelector(".menu-preview-subtitle");
  if (title) title.textContent = menu.title || "淼淼菜单";
  if (subtitle) subtitle.textContent = menu.subtitle || "";
  const grid = root.querySelector(".menu-preview-grid");
  if (grid) {
    grid.replaceChildren(
      ...visibleMenuButtons(menu).map((item) =>
        el("span", { class: "menu-preview-button" }, item.label),
      ),
    );
  }
}

function moveMenuItem(index, delta) {
  const menu = state.menu?.menu;
  if (!menu || !Array.isArray(menu.buttons)) return;
  const target = index + delta;
  if (target < 0 || target >= menu.buttons.length) return;
  const [item] = menu.buttons.splice(index, 1);
  menu.buttons.splice(target, 0, item);
  renderMenuEditor();
}

function menuPreview(menu) {
  return el(
    "section",
    { class: "card menu-preview-card" },
    cardHead("layout-dashboard", "菜单预览", "保存后在聊天中发送「菜单」即可看到"),
    el(
      "div",
      { class: "card-body" },
      el(
        "div",
        { class: "menu-preview" },
        el("div", { class: "menu-preview-title" }, menu.title || "淼淼菜单"),
        el("div", { class: "menu-preview-subtitle" }, menu.subtitle || ""),
        el(
          "div",
          { class: "menu-preview-grid" },
          ...visibleMenuButtons(menu).map((item) =>
            el("span", { class: "menu-preview-button" }, item.label),
          ),
        ),
        el("div", { class: "menu-preview-hint" }, "按钮功能由插件固定，只修改名称与顺序"),
      ),
    ),
  );
}

/* ---------------- 插件互连配置 ---------------- */

function interlinkCard() {
  const link = state.menu?.interlink || {};
  const settings = link.settings || {};
  const masterOn = settings.enabled !== false;
  const items = interlinkItems();

  const rows = items.map((item) => {
    const on = masterOn && item.enabled !== false;
    const installed = item.installed === true;
    const label = el(
      "p",
      { class: "field-label" },
      item.label || item.plugin || "未命名插件",
      installed
        ? el("span", { class: "interlink-version" }, `v${item.version || "?"}`)
        : el("span", { class: "interlink-version is-off" }, "未安装"),
    );

    const toggle = el("button", {
      class: "switch",
      type: "button",
      role: "switch",
      "aria-checked": on ? "true" : "false",
      "aria-label": `${item.label || item.plugin} 按钮开关`,
      onclick: () => {
        const next = toggle.getAttribute("aria-checked") !== "true";
        toggle.setAttribute("aria-checked", next ? "true" : "false");
        toggleRow(next);
        saveInterlinkTarget(item.action, next);
      },
    });

    const row = el(
      "div",
      { class: "interlink-plugin" + (on ? "" : " is-off") },
      el(
        "div",
        { class: "interlink-plugin-copy" },
        label,
        el(
          "p",
          { class: "field-hint" },
          installed
            ? `${item.plugin} · 点击后由它直接回复`
            : "插件没装或没启用，这枚按钮不会出现在聊天菜单里",
        ),
      ),
      toggle,
    );

    function toggleRow(state) {
      row.classList.toggle("is-off", !state);
    }

    return row;
  });

  const masterToggle = el("button", {
    class: "switch",
    type: "button",
    role: "switch",
    "aria-checked": masterOn ? "true" : "false",
    "aria-label": "插件互连总开关",
    onclick: () => {
      const next = masterToggle.getAttribute("aria-checked") !== "true";
      masterToggle.setAttribute("aria-checked", next ? "true" : "false");
      settings.enabled = next;
      link.settings = settings;
      state.menu = { ...(state.menu || {}), interlink: { ...link, settings } };
      saveInterlinkMaster(next);
    },
  });

  return el(
    "section",
    { class: "card" },
    cardHead("link", "插件互连配置", "群管决定调用谁，对方决定允不允许被调"),
    el(
      "div",
      { class: "card-body interlink-body" },
      el(
        "div",
        { class: "switch-row" },
        masterToggle,
        el(
          "div",
          { class: "switch-row-copy" },
          el("p", { class: "field-label" }, masterOn ? "互连已开启" : "互连已关闭"),
          el(
            "p",
            { class: "field-hint" },
            "总开关关掉后，下面这些插件的按钮都不再出现在聊天菜单里",
          ),
        ),
      ),
      el("div", { class: "interlink-plugins" }, ...rows),
      el(
        "p",
        { class: "interlink-note" },
        "同进程直调，不走接口、不需要密钥；拨动开关即时保存。按钮名称和位置在左侧「按钮顺序」里改",
      ),
    ),
  );
}

async function saveInterlinkMaster(enabled) {
  const link = state.menu?.interlink || {};
  try {
    // 一定要把 targets 一起回传：后端按整份配置覆盖，只传 enabled 会把
    // 每个插件的开关重置回默认值。
    const result = await apiPost("menu/interlink", {
      enabled,
      targets: { ...(link.settings?.targets || {}) },
    });
    if (result?.interlink) {
      const items = result.interlink.items || [];
      const targets = result.interlink.settings?.targets || {};
      items.forEach((item) => {
        if (targets[item.action] !== undefined) item.enabled = targets[item.action] !== false;
      });
      state.menu = { ...(state.menu || {}), interlink: result.interlink };
    }
    renderMenuEditor();
    toast(enabled ? "插件互连已开启" : "插件互连已关闭", "success");
  } catch (error) {
    toast(cleanError(error), "error", 5000);
    renderMenuEditor();
  }
}

async function saveInterlinkTarget(action, enabled) {
  const link = state.menu?.interlink || {};
  const targets = { ...(link.settings?.targets || {}), [action]: enabled };
  try {
    const result = await apiPost("menu/interlink", {
      enabled: link.settings?.enabled !== false,
      targets,
    });
    if (result?.interlink) {
      state.menu = { ...(state.menu || {}), interlink: result.interlink };
    }
    renderMenuEditor();
    toast(enabled ? "已开启这枚按钮" : "已关闭这枚按钮", "success");
  } catch (error) {
    toast(cleanError(error), "error", 5000);
    renderMenuEditor();
  }
}

function menuEditorCard(menu) {
  const title = el("input", {
    class: "input",
    maxlength: "20",
    value: menu.title || "",
    oninput: (event) => {
      menu.title = event.target.value;
      updateMenuPreview(menu);
    },
  });
  const subtitle = el("input", {
    class: "input",
    maxlength: "60",
    value: menu.subtitle || "",
    oninput: (event) => {
      menu.subtitle = event.target.value;
      updateMenuPreview(menu);
    },
  });
  const rows = (menu.buttons || []).map((item, index) => {
    const info = menuActionInfo(item.action);
    const isLink = interlinkActions().includes(item.action);
    const ready = !isLink || interlinkReady(item.action);
    const linkState = isLink && !ready ? "（互连未启用，暂不显示）" : "";
    return el(
      "div",
      { class: "menu-edit-row" + (ready ? "" : " is-off") },
      el("span", { class: "menu-edit-index" }, String(index + 1).padStart(2, "0")),
      el(
        "div",
        { class: "menu-edit-main" },
        el("input", {
          class: "input",
          maxlength: "12",
          value: item.label || "",
          oninput: (event) => {
            item.label = event.target.value;
            updateMenuPreview(menu);
          },
        }),
        el(
          "span",
          { class: "menu-edit-action" },
          `${info.default_label || item.action} · ${info.description || "固定功能"}${linkState}`,
        ),
      ),
      el(
        "div",
        { class: "menu-edit-actions" },
        el(
          "button",
          {
            class: "icon-btn",
            type: "button",
            title: "上移",
            disabled: index === 0,
            onclick: () => moveMenuItem(index, -1),
          },
          icon("chevron-up", 15),
        ),
        el(
          "button",
          {
            class: "icon-btn",
            type: "button",
            title: "下移",
            disabled: index === menu.buttons.length - 1,
            onclick: () => moveMenuItem(index, 1),
          },
          icon("chevron-down", 15),
        ),
      ),
    );
  });
  return el(
    "section",
    { class: "card" },
    cardHead(
      "layout-dashboard",
      "菜单外观与按钮",
      "按钮功能不变；可以改标题、说明、按钮名称和上下顺序",    ),
    el(
      "div",
      { class: "card-body menu-edit-body" },
      el(
        "label",
        { class: "field" },
        el(
          "div",
          {},
          el("p", { class: "field-label" }, "菜单标题"),
          el("p", { class: "field-hint" }, "聊天中显示在菜单顶部，例如「淼淼菜单」"),
        ),
        el("div", { class: "field-control" }, title),
      ),
      el(
        "label",
        { class: "field" },
        el(
          "div",
          {},
          el("p", { class: "field-label" }, "说明文字"),
          el("p", { class: "field-hint" }, "标题下方的小字，例如「请点击下方按钮选择功能~」"),
        ),
        el("div", { class: "field-control" }, subtitle),
      ),
      el(
        "div",
        { class: "menu-edit-list-head" },
        el("span", {}, "按钮顺序"),
        el("span", { class: "muted" }, "使用右侧上下按钮调整顺序"),
      ),
      el("div", { class: "menu-edit-list" }, ...rows),
    ),
  );
}

function renderMenuEditor() {
  const page = document.getElementById("page");
  if (!page) return;
  const data = state.menu;
  if (!data) {
    page.replaceChildren(el("p", { class: "muted" }, "正在加载菜单设置…"));
    return;
  }
  const menu = data.menu || data.default;
  if (!menu) {
    page.replaceChildren(el("p", { class: "muted" }, "菜单设置不可用"));
    return;
  }
  const save = button(
    "保存菜单",
    { className: "btn-primary btn-sm", onClick: saveMenuSettings },
    icon("check", 14),
    el("span", {}, "保存菜单"),
  );
  const reset = button(
    "恢复默认",
    { className: "btn-ghost btn-sm", onClick: resetMenuSettings },
    icon("refresh-cw", 14),
    el("span", {}, "恢复默认"),
  );
  page.replaceChildren(
    el(
      "div",
      { class: "lex-head" },
      el(
        "div",
        {},
        el("h2", { class: "card-title" }, "菜单编辑"),
        el("p", { class: "card-subtitle" }, "编辑 QQ/钉钉菜单的标题、说明文字、按钮名称和顺序"),
      ),
      el("div", { class: "lex-head-actions" }, reset, save),
    ),
    el(
      "div",
      { class: "menu-editor-layout" },
      menuEditorCard(menu),
      el("div", { class: "menu-side" }, menuPreview(menu), interlinkCard()),
    ),
    el("div", { class: "menu-panel-images" }, panelImageCard()),
  );
  loadPanelImages();
}

async function saveMenuSettings() {
  const menu = state.menu?.menu;
  if (!menu) return;
  try {
    const result = await apiPost("menu/save", {
      title: menu.title,
      subtitle: menu.subtitle,
      buttons: (menu.buttons || []).map((item) => ({
        action: item.action,
        label: item.label,
      })),
    });
    state.menu = { ...(state.menu || {}), ...(result || {}), menu: result?.menu || menu };
    renderMenuEditor();
    toast(result?.message || "菜单设置已保存", "success");
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

async function resetMenuSettings() {
  const ok = await confirmAction(
    "恢复默认菜单？",
    "标题、说明文字、按钮名称和顺序都会恢复为默认值",
    { confirmText: "恢复默认", danger: true },
  );
  if (!ok) return;
  try {
    const result = await apiPost("menu/reset", {});
    state.menu = { ...(state.menu || {}), ...(result || {}), menu: result?.menu || state.menu?.menu };
    renderMenuEditor();
    toast(result?.message || "已恢复默认菜单", "success");
  } catch (error) {
    toast(cleanError(error), "error", 5000);
  }
}

/* ------------------------------------------------------------------ */
/* 数据                                                               */
/* ------------------------------------------------------------------ */

function renderData() {
  const page = document.getElementById("page");
  const runtime = state.overview?.runtime || {};
  const plugin = state.overview?.plugin || {};
  const context = state.context || {};
  page.replaceChildren(
    el(
      "div",
      { class: "data-grid" },
      dataCard(
      "database",
      "运行数据快照",
      "导出 state.json，包含待审映射、审批完成标记、群管名单与验证记录。文件可能包含成员 OpenID，请妥善保管",
      "导出 state.json",
      () => downloadState(),
    ),
    dataCard(
      "file-json",
      "插件配置快照",
      "以 JSON 形式导出当前完整配置，便于迁移、备份或排查配置问题。此操作不会修改运行中的配置",
      "导出配置 JSON",
      () => downloadConfig(),
    ),
    dataCard(
      "upload",
      "安全导入运行数据",
      "导入 state.json 前会先校验结构、显示影响范围，并自动备份当前运行数据；可选择合并或覆盖",
      "选择 state.json",
      () => pickStateImport(),
      "upload",
    ),
    dataCard(
      "upload",
      "安全导入配置快照",
      "导入插件配置前会校验布局版本和分群 UMO，并自动备份当前配置；不会接受不匹配的快照",
      "选择配置 JSON",
      () => pickConfigImport(),
      "upload",
    ),
    el(
      "section",
      { class: "data-card" },
      el("div", { class: "data-card-icon" }, icon("gauge", 19)),
      el("h3", {}, "视图信息"),
      el(
        "div",
        { class: "kv-list", style: "width:100%" },
        kvRow("插件版本", `v${plugin.version || PLUGIN_VERSION}`),
        kvRow("视图名称", context.pageName || "console"),
        kvRow("WebUI 语言", context.locale || "zh-CN"),
        kvRow("主题", context.isDark ? "暗色" : "亮色"),
        kvRow(
          "主题色",
          state.themeColor ? state.themeColor.toUpperCase() : "跟随 AstrBot",
        ),
        kvRow("待审 / 验证", `${runtime.pending_count || 0} / ${runtime.verification_count || 0}`),
        kvRow("已接入群", String(runtime.group_count || 0)),
      ),
    ),
    el(
      "section",
      { class: "data-card" },
      el("div", { class: "data-card-icon" }, icon("shield-check", 19)),
      el("h3", {}, "安全边界"),
      el(
        "p",
        {},
        "本视图运行在 AstrBot Dashboard 的受限 iframe 中，不能读取 Dashboard Cookie 或 LocalStorage；所有操作都通过 bridge 转发到插件后端，并由 Dashboard 会话鉴权",
      ),
      el(
        "p",
        {},
        "建议只在受信任的网络环境开放 Dashboard，并定期备份 data/plugin_data/astrbot_plugin_qq_group_manage/state.json",
      ),
      button(
        "打开视图配置",
        {
          className: "btn",
          onClick: () => navigate("settings"),
        },
        icon("settings", 14),
        el("span", {}, "打开视图配置"),
      ),
    ),
    ),
    footer(),
  );
}

function panelImageCard() {
  return el(
    "section",
    { class: "data-card", style: "grid-column:1/-1" },
    el("div", { class: "data-card-icon" }, icon("image", 19)),
    el("h3", {}, "群管面板图片"),
    el(
      "p",
      {},
      "为「功能列表」「使用指南」「获取帮助」上传图片，群成员点击群管面板按钮时发送。PNG/JPG，最大 5MB",
    ),
    el("div", { class: "panel-image-grid", id: "panel-image-slots" }, el("p", { class: "muted" }, "加载中……")),
  );
}

async function loadPanelImages() {
  const container = document.getElementById("panel-image-slots");
  if (!container) return;
  try {
    const data = await apiGet("panel/images");
    const items = data?.items || {};
    const keys = [
      ["features", "功能列表"],
      ["guide", "使用指南"],
      ["help", "获取帮助"],
    ];
    container.replaceChildren(
      ...keys.map(([key, label]) => {
        const item = items[key] || {};
        return el(
          "article",
          { class: "panel-image-slot" },
          el("h4", {}, label),
          item.exists && item.preview
            ? el("img", { src: item.preview, alt: label })
            : el("div", { class: "panel-image-empty" }, icon("image", 22), el("span", {}, "未上传")),
          el(
            "p",
            { class: "field-hint" },
            item.exists ? `${item.name || label} · ${Math.round((item.size || 0) / 1024)} KB` : "点击上传图片",
          ),
          el(
            "div",
            { class: "panel-image-actions" },
            button(
              item.exists ? "替换图片" : "上传图片",
              { className: "btn btn-sm", onClick: () => pickPanelImage(key) },
              icon("upload", 13),
              el("span", {}, item.exists ? "替换图片" : "上传图片"),
            ),
            item.exists
              ? button(
                  "删除",
                  { className: "btn btn-ghost btn-sm", onClick: () => deletePanelImage(key) },
                  icon("trash", 13),
                  el("span", {}, "删除"),
                )
              : null,
          ),
        );
      }),
    );
  } catch (error) {
    container.replaceChildren(el("p", { class: "muted" }, cleanError(error)));
  }
}

function pickPanelImage(key) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png,image/jpeg";
  input.style.display = "none";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast("图片不能超过 5MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      const data = dataUrl.includes(",") ? dataUrl.split(",", 2)[1] : dataUrl;
      try {
        const result = await apiPost("panel/images/save", {
          key,
          name: file.name,
          mime: file.type,
          data,
        });
        toast(result?.message || "图片已保存", "success");
        await loadPanelImages();
      } catch (error) {
        toast(cleanError(error), "error");
      }
    };
    reader.onerror = () => toast("读取图片失败", "error");
    reader.readAsDataURL(file);
  });
  document.body.appendChild(input);
  input.click();
}

async function deletePanelImage(key) {
  const ok = await confirmAction("删除面板图片", "删除后对应按钮会提示尚未上传，确认删除？", {
    confirmText: "删除",
    danger: true,
  });
  if (!ok) return;
  try {
    const result = await apiPost("panel/images/delete", { key });
    toast(result?.message || "图片已删除", "success");
    await loadPanelImages();
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

function dataCard(iconName, title, description, actionLabel, action, actionIcon = "download") {
  return el(
    "section",
    { class: "data-card" },
    el("div", { class: "data-card-icon" }, icon(iconName, 19)),
    el("h3", {}, title),
    el("p", {}, description),
    button(actionLabel, { className: "btn", onClick: action }, icon(actionIcon, 14), el("span", {}, actionLabel)),
  );
}

async function downloadState() {
  try {
    if (bridge?.download) {
      const result = await bridge.download("export/state", {}, "qq-group-manage-state.json");
      toast(`已开始下载${result?.filename ? `：${result.filename}` : ""}`);
      return;
    }
    toast("当前 bridge 不支持文件下载", "warning");
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

async function downloadConfig() {
  try {
    const data = await apiGet("export/config");
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qq-group-manage-config-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("配置已导出");
  } catch (error) {
    toast(cleanError(error), "error");
  }
}

function pickStateImport() {
  pickImportFile("state");
}

function pickConfigImport() {
  pickImportFile("config");
}

function pickImportFile(kind) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.style.display = "none";
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const preview = await apiPost("import/preview", { kind, data });
      openImportConfirm(kind, data, preview?.preview || {});
    } catch (error) {
      toast(cleanError(error), "error");
    }
  });
  document.body.appendChild(input);
  input.click();
}

function importSummary(kind, preview) {
  if (kind === "state") {
    return [
      `群管名单：${preview.admin_groups || 0} 个群 / ${preview.admin_members || 0} 人`,
      `待审申请：${preview.pending || 0} 条`,
      `进群验证：${preview.verifications || 0} 条`,
      `已记录群组：${preview.seen_groups || 0} 个`,
      `群备注：${preview.group_notes || 0} 条`,
      `界面偏好：${preview.ui_preferences || 0} 项`,
    ];
  }
  return [
    `快照版本：${preview.version || "未标注"}`,
    `分群配置：${preview.groups || 0} 个`,
    `全局配置段：${preview.global_settings || 0} 项`,
    `作用域配置：${preview.scope_keys || 0} 项`,
    `导出时间：${preview.exported_at || "未标注"}`,
  ];
}

async function openImportConfirm(kind, data, preview) {
  const modeName = `import-mode-${Date.now()}`;
  const merge = el("input", {
    type: "radio",
    name: modeName,
    value: "merge",
    checked: true,
  });
  const replace = el("input", {
    type: "radio",
    name: modeName,
    value: "replace",
  });
  const body = el(
    "div",
    {},
    el(
      "div",
      { class: "banner is-warning", style: "margin:0 0 12px" },
      icon("alert-triangle", 15),
      el(
        "div",
        {},
        "导入前会自动备份当前数据。覆盖模式会用快照替换对应的现有记录，请确认这是你要的效果",
      ),
    ),
    el("div", { class: "kv-list", style: "margin-bottom:12px" }, ...importSummary(kind, preview).map((line) => kvRow(line.split("：")[0], line.split("：").slice(1).join("：")))),
    el("label", { class: "field", style: "display:flex;gap:8px;align-items:flex-start;margin-bottom:8px" }, merge, el("span", {}, "合并：保留当前记录，快照补充/更新同名项")),
    el("label", { class: "field", style: "display:flex;gap:8px;align-items:flex-start" }, replace, el("span", {}, "覆盖：用快照替换现有运行数据/分群配置")),
  );
  const result = await showModal({
    title: kind === "state" ? "导入运行数据" : "导入插件配置",
    description: "请选择导入模式；完成后视图会自动刷新",
    iconName: "upload",
    confirmText: "确认导入",
    body,
    onConfirm: async () => {
      const selected = body.querySelector(`input[name="${modeName}"]:checked`);
      const mode = selected?.value === "replace" ? "replace" : "merge";
      const endpoint = kind === "state" ? "import/state" : "import/config";
      const res = await apiPost(endpoint, { data, mode });
      toast(
        `导入完成${res?.backup ? `，已备份到 ${res.backup}` : ""}`,
        "success",
      );
      window.setTimeout(() => window.location.reload(), 800);
      return true;
    },
  });
  return result;
}

/* ------------------------------------------------------------------ */
/* 工具：分组、时间、空状态                                           */
/* ------------------------------------------------------------------ */

function uniqueGroups(items) {
  const map = new Map();
  for (const item of items) {
    if (!item.group_umo) continue;
    if (!map.has(item.group_umo)) map.set(item.group_umo, item.group_label || item.group_umo);
  }
  return Array.from(map.entries());
}

/* 启动 */
boot().catch((error) => {
  renderFatal("群管控制台启动失败", cleanError(error));
});






