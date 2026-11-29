import { CONFIG } from "./config.js";
import {
  emojiMap,
  loadEmojiData,
  pruneStaleCaches,
  getIconStyle,
  setIconStyle,
  getMixedSelection,
  setMixedSelection,
} from "./data.js";
import {
  initTooltipElement,
  isTooltipTarget,
  hideTooltip,
  processEmojiSelections,
} from "./tooltip.js";

let lastInteractionCoords = { x: 0, y: 0 };
const isZh = (navigator.languages?.[0] || navigator.language || "")
  .toLowerCase()
  .startsWith("zh");

// 图片/图标元素里的 emoji 不会进 Selection.toString()，补读常见属性
const EMOJI_ATTRS = ["alt", "title", "aria-label", "data-emoji"];

function collectEmoji(selection, extended) {
  const segmenter = new Intl.Segmenter(undefined, {
    granularity: "grapheme",
  });
  const matched = [];
  const seen = new Set();

  const add = (text) => {
    for (const { segment } of segmenter.segment(text)) {
      if (matched.length >= CONFIG.MAX_EMOJIS) return;
      if (seen.has(segment)) continue;
      const data =
        emojiMap.get(segment) ||
        emojiMap.get(segment.replace("\uFE0E", "\uFE0F")) ||
        emojiMap.get(segment + "\uFE0F");
      if (data) {
        seen.add(segment);
        matched.push({ char: segment, data });
      }
    }
  };

  add(selection.toString().trim());

  if (extended && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    const root = range.commonAncestorContainer;
    const elements =
      root.nodeType === Node.ELEMENT_NODE
        ? [root, ...root.querySelectorAll("*")]
        : (root.querySelectorAll?.("*") ?? []);
    for (const el of elements) {
      if (matched.length >= CONFIG.MAX_EMOJIS) break;
      if (!range.intersectsNode(el)) continue;
      for (const attr of EMOJI_ATTRS) {
        const value = el.getAttribute?.(attr);
        if (value) add(value.trim());
      }
    }
  }
  return matched;
}

// 跨大图选区时 range 的整体矩形可能整块落在视口外，取视口内的行矩形
function selectionCoords(selection) {
  if (selection.rangeCount > 0) {
    const rects = [...selection.getRangeAt(0).getClientRects()].filter(
      (r) =>
        r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight,
    );
    const rect = rects.at(-1);
    if (rect) return { x: rect.left + rect.width / 2, y: rect.bottom };
  }
  return lastInteractionCoords;
}

function handleSelection(event) {
  if (isTooltipTarget(event.target)) return;
  const selection = window.getSelection();
  const extended = getMixedSelection();
  const matched = collectEmoji(selection, extended);
  if (matched.length > 0) {
    let x = lastInteractionCoords.x,
      y = lastInteractionCoords.y;
    if (!extended && selection.rangeCount > 0) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0) {
        x = rect.left + rect.width / 2;
        y = rect.bottom;
      }
    }
    const coords = extended ? selectionCoords(selection) : { x, y };
    processEmojiSelections(matched.slice(0, CONFIG.MAX_EMOJIS), coords.x, coords.y);
  } else hideTooltip();
}

function notifyReloadOnce() {
  if (GM_getValue(CONFIG.RELOAD_NOTICE_KEY, false)) return;
  GM_setValue(CONFIG.RELOAD_NOTICE_KEY, true);
  alert(
    isZh
      ? "设置已更改，请刷新网站后生效。"
      : "Setting changed. Please refresh the website to apply.",
  );
}

let styleMenuId;

function registerStyleMenu() {
  if (styleMenuId) GM_unregisterMenuCommand(styleMenuId);
  const current = getIconStyle();
  const next = current === "2d" ? "3d" : "2d";
  const caption = isZh
    ? `图标：${current.toUpperCase()}（2D/3D）`
    : `Icon: ${current.toUpperCase()} (2D/3D)`;
  styleMenuId = GM_registerMenuCommand(caption, () => {
    setIconStyle(next);
    notifyReloadOnce();
    hideTooltip();
    registerStyleMenu();
  });
}

let mixedMenuId;

function registerMixedMenu() {
  if (mixedMenuId) GM_unregisterMenuCommand(mixedMenuId);
  const enabled = getMixedSelection();
  const state = enabled ? (isZh ? "开" : "On") : isZh ? "关" : "Off";
  const caption = isZh
    ? `识别图片式 Emoji：${state}`
    : `Image Emoji: ${state}`;
  mixedMenuId = GM_registerMenuCommand(caption, () => {
    setMixedSelection(!enabled);
    notifyReloadOnce();
    hideTooltip();
    registerMixedMenu();
  });
}

function init() {
  initTooltipElement();
  pruneStaleCaches();
  loadEmojiData();
  registerStyleMenu();
  registerMixedMenu();

  const updateCoords = (e) => {
    const touch = (e.changedTouches && e.changedTouches[0]) || e;

    if (touch && typeof touch.clientX !== "undefined") {
      lastInteractionCoords = { x: touch.clientX, y: touch.clientY };
    }
  };

  let selectionTimer;
  const scheduleSelection = (e) => {
    updateCoords(e);
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => handleSelection(e), 50);
  };

  const hideHandler = (e) => {
    if (!isTooltipTarget(e.target)) hideTooltip();
  };

  document.addEventListener("mousedown", hideHandler, { passive: true });
  document.addEventListener("mouseup", scheduleSelection, { passive: true });
  document.addEventListener("touchend", scheduleSelection, { passive: true });
  document.addEventListener("selectionchange", scheduleSelection, {
    passive: true,
  });
  window.addEventListener(
    "scroll",
    (e) => {
      if (isTooltipTarget(e.target)) return;
      hideTooltip();
    },
    { capture: true, passive: true },
  );

  window.addEventListener("blur", hideTooltip);
}

init();
