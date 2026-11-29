import { CONFIG } from "./config.js";
import { loadImage, getGroupName } from "./data.js";
import tooltipCss from "./style.css?inline";

let tooltipElement, scrollBox, rowTemplate;
let autoHideTimer;
let isTooltipVisible = false;
let currentSessionId = 0;

export function initTooltipElement() {
  if (document.getElementById("emoji-tooltip-container")) return;

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(tooltipCss);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

  tooltipElement = document.createElement("div");
  tooltipElement.id = "emoji-tooltip-container";
  scrollBox = document.createElement("div");
  scrollBox.id = "emoji-list-scroll-box";
  tooltipElement.appendChild(scrollBox);

  rowTemplate = document.createElement("div");
  rowTemplate.className = "emoji-row";
  const icon = document.createElement("div");
  icon.className = "emoji-icon";
  const info = document.createElement("div");
  info.className = "emoji-info";
  info.appendChild(document.createElement("div")).className = "emoji-name";
  info.appendChild(document.createElement("div")).className = "emoji-group";
  rowTemplate.append(icon, info);

  (document.body || document.documentElement).appendChild(tooltipElement);
}

export function isTooltipTarget(target) {
  return !!tooltipElement && tooltipElement.contains(target);
}

// 选区可能在 shadow DOM 里，document 层的 anchorNode 会失效；逐层找最深的选中文字颜色
function selectedTextColor(fallback) {
  let color = fallback,
    deepest = -1;
  const visit = (root, depth) => {
    const selection = root.getSelection?.();
    if (selection?.toString()) {
      const anchor = selection.anchorNode;
      const anchorEl =
        anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
      if (anchorEl && depth >= deepest) {
        color = getComputedStyle(anchorEl).color;
        deepest = depth;
      }
    }
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot) visit(el.shadowRoot, depth + 1);
    }
  };
  visit(document, 0);
  return color;
}

// color-scheme 只描述 UA 配色，不等于页面视觉明暗；站点显式声明时优先遵守，
// 未声明（normal，如 Google / YouTube / B站）时按实际选中文字亮度补正
function applyPageColorScheme() {
  const body = getComputedStyle(document.body);
  if (body.colorScheme !== "normal") {
    tooltipElement.style.colorScheme = "";
    return;
  }
  const [r, g, b] = selectedTextColor(body.color).match(/[\d.]+/g).map(Number);
  tooltipElement.style.colorScheme =
    0.2126 * r + 0.7152 * g + 0.0722 * b > 128 ? "dark" : "light";
}

function showTooltip(x, y) {
  applyPageColorScheme();
  clearTimeout(autoHideTimer);
  tooltipElement.style.display = "block";
  void tooltipElement.offsetWidth;

  const vW = window.innerWidth,
    vH = window.innerHeight;
  const tW = tooltipElement.offsetWidth,
    tH = tooltipElement.offsetHeight;

  let left = x + 10,
    top = y + 15;
  if (left + tW > vW - 10) left = vW - tW - 10;
  if (top + tH > vH - 10) top = y - tH - 15;

  tooltipElement.style.left = `${Math.max(10, left)}px`;
  tooltipElement.style.top = `${Math.max(10, top)}px`;
  tooltipElement.style.opacity = "1";
  isTooltipVisible = true;

  autoHideTimer = setTimeout(hideTooltip, CONFIG.AUTO_HIDE_DELAY);
}

export function hideTooltip() {
  if (!isTooltipVisible) return;
  tooltipElement.style.opacity = "0";
  setTimeout(() => {
    if (tooltipElement.style.opacity === "0") {
      tooltipElement.style.display = "none";
      isTooltipVisible = false;
      currentSessionId++;
    }
  }, 150);
}

function detectLang() {
  const raw = navigator.language ?? "en";
  const locale = new Intl.Locale(raw);

  if (locale.language === "zh") {
    if (locale.script === "Hant") return "zh-hant";
    if (locale.script === "Hans") return "zh-hans";

    const region = locale.region?.toUpperCase();
    if (["TW", "HK", "MO"].includes(region)) {
      return "zh-hant";
    }
    return "zh-hans";
  }

  return locale.language || "en";
}

function renderEmojiList(emojiStates, x, y) {
  while (scrollBox.firstChild) scrollBox.removeChild(scrollBox.firstChild);

  emojiStates.forEach((item) => {
    const row = rowTemplate.cloneNode(true);
    row.title = [...item.char]
      .map((c) => "U+" + c.codePointAt(0).toString(16).toUpperCase())
      .join(" ");

    const icon = row.querySelector(".emoji-icon");
    if (item.status === "loading") {
      icon.textContent = "⏳";
    } else if (item.status === "error") {
      icon.textContent = item.char;
      icon.classList.add("is-fallback");
    } else {
      const img = document.createElement("img");
      img.src = item.dataUri;
      icon.appendChild(img);
    }

    row.querySelector(".emoji-name").textContent = item.data.name;
    row.querySelector(".emoji-group").textContent = getGroupName(
      item.data.group,
    );

    row.onclick = (e) => {
      const selection = window.getSelection();
      if (
        selection.toString().length > 0 &&
        tooltipElement.contains(selection.anchorNode)
      )
        return;

      e.stopPropagation();
      const lang = detectLang();
      window.open(
        `https://www.emojiall.com/${lang}/emoji/${encodeURIComponent(item.char)}`,
        "_blank",
      );
    };

    scrollBox.appendChild(row);
  });
  showTooltip(x, y);
}

export function processEmojiSelections(matchedEmojis, x, y) {
  currentSessionId++;
  const sessionId = currentSessionId;
  let emojiStates = matchedEmojis.map((e) => ({
    char: e.char,
    data: e.data,
    status: "loading",
    dataUri: null,
  }));
  renderEmojiList(emojiStates, x, y);

  emojiStates.forEach((item, index) => {
    loadImage(item, (uri, status = "loaded") => updateItem(index, uri, status));
  });

  function updateItem(index, uri, status = "loaded") {
    if (sessionId !== currentSessionId) return;
    emojiStates[index].dataUri = uri;
    emojiStates[index].status = status;
    renderEmojiList(emojiStates, x, y);
  }
}
