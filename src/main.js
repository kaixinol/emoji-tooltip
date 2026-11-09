import { CONFIG } from "./config.js";
import {
  emojiMap,
  loadEmojiData,
  pruneStaleCaches,
  getIconStyle,
  setIconStyle,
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

function handleSelection(event) {
  if (isTooltipTarget(event.target)) return;
  const selection = window.getSelection();
  const text = selection.toString().trim();
  if (!text) {
    hideTooltip();
    return;
  }
  const segmenter = new Intl.Segmenter(undefined, {
    granularity: "grapheme",
  });
  const segments = Array.from(segmenter.segment(text)).map((s) => s.segment);
  let matched = [];
  for (const seg of segments) {
    let data =
      emojiMap.get(seg) ||
      emojiMap.get(seg.replace("\uFE0E", "\uFE0F")) ||
      emojiMap.get(seg + "\uFE0F");
    if (data && !matched.find((e) => e.char === seg)) {
      matched.push({ char: seg, data });
    }
  }
  if (matched.length > 0) {
    let x = lastInteractionCoords.x,
      y = lastInteractionCoords.y;
    if (selection.rangeCount > 0) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect.width > 0) {
        x = rect.left + rect.width / 2;
        y = rect.bottom;
      }
    }
    processEmojiSelections(matched.slice(0, CONFIG.MAX_EMOJIS), x, y);
  } else hideTooltip();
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
    hideTooltip();
    registerStyleMenu();
  });
}

function init() {
  initTooltipElement();
  pruneStaleCaches();
  loadEmojiData();
  registerStyleMenu();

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
