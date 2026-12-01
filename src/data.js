import { CONFIG } from "./config.js";

export const emojiMap = new Map();

let groupNames = CONFIG.GROUP_NAMES;

function parseGroupNames(messages) {
  return [...messages.groups]
    .sort((a, b) => a.order - b.order)
    .map((group) => group.message);
}

export function pruneStaleCaches() {
  GM_listValues().forEach((key) => {
    // 图片按 hexcode 内容寻址，跨版本保留；只清旧版 DPR 档的 img_ 缓存
    const stale =
      (!key.startsWith(CONFIG.CACHE_PREFIX) ||
        key.startsWith(`${CONFIG.CACHE_PREFIX}img_`)) &&
      !key.startsWith(CONFIG.IMAGE_CACHE_PREFIX) &&
      !key.startsWith(CONFIG.IMAGE_3D_CACHE_PREFIX);
    if (stale) GM_deleteValue(key);
  });
}

function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++)
    binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function getGroupName(group) {
  return groupNames[group] || "Other";
}

export function getIconStyle() {
  return GM_getValue(CONFIG.STYLE_KEY, CONFIG.DEFAULT_STYLE);
}

export function setIconStyle(style) {
  GM_setValue(CONFIG.STYLE_KEY, style);
}

export function getMixedSelection() {
  return GM_getValue(CONFIG.MIXED_SELECTION_KEY, CONFIG.DEFAULT_MIXED_SELECTION);
}

export function setMixedSelection(enabled) {
  GM_setValue(CONFIG.MIXED_SELECTION_KEY, enabled);
}

function png3dSize() {
  return (
    CONFIG.PNG_3D_SIZES.find((s) => s >= CONFIG.ICON_SIZE * devicePixelRatio) ??
    CONFIG.PNG_3D_SIZES.at(-1)
  );
}

function processAndCacheData(data) {
  emojiMap.clear();
  data.forEach((item) => {
    const info = {
      name: item.label,
      group: item.group,
      hexcode: item.hexcode,
    };
    emojiMap.set(item.emoji, info);
    if (item.skins)
      item.skins.forEach((s) =>
        emojiMap.set(s.emoji, {
          ...info,
          name: s.label,
          hexcode: s.hexcode,
        }),
      );
  });
}

function localeCandidates(raw) {
  const loc = new Intl.Locale(raw);
  const script = loc.script || loc.maximize().script;
  const candidates = [];
  if (script) candidates.push(`${loc.language}-${script}`.toLowerCase());
  if (loc.region)
    candidates.push(`${loc.language}-${loc.region}`.toLowerCase());
  candidates.push(loc.language);
  return candidates;
}

function resolveLocale(locales) {
  const supported = new Set(locales);
  const languages = navigator.languages?.length
    ? navigator.languages
    : [navigator.language || "en"];
  for (const raw of languages) {
    const hit = localeCandidates(raw).find((candidate) =>
      supported.has(candidate),
    );
    if (hit) return hit;
  }
  return "en";
}

// meta/ 和 versions/ 也在顶层，但没有 data.json，不算语言目录
function parseLocales(tree) {
  return tree.files
    .filter(
      (dir) =>
        dir.type === "directory" &&
        dir.files.some(
          (file) =>
            (typeof file === "string" ? file : file.name) === "data.json",
        ),
    )
    .map((dir) => dir.name);
}

function requestJson(url, onOk, onFail) {
  GM_xmlhttpRequest({
    method: "GET",
    url,
    onload: (res) => {
      let value = null;
      if (res.status === 200) {
        try {
          value = JSON.parse(res.responseText);
        } catch {
          value = null;
        }
      }
      if (value === null) {
        onFail?.();
        return;
      }
      onOk(value);
    },
    onerror: () => onFail?.(),
  });
}

function loadData(version, locales) {
  const locale = resolveLocale(locales);
  const dataKey = CONFIG.DATA_CACHE_PREFIX + locale;
  const groupsKey = CONFIG.MESSAGES_CACHE_PREFIX + locale;
  GM_listValues()
    .filter(
      (key) =>
        (key.startsWith(CONFIG.DATA_CACHE_PREFIX) && key !== dataKey) ||
        (key.startsWith(CONFIG.MESSAGES_CACHE_PREFIX) && key !== groupsKey),
    )
    .forEach((key) => GM_deleteValue(key));

  const cachedData = GM_getValue(dataKey);
  if (cachedData) {
    processAndCacheData(cachedData);
  } else {
    requestJson(
      `${CONFIG.BASE_URL}@${version}/${locale}/data.json`,
      (data) => {
        if (!Array.isArray(data) || !data.length) return;
        GM_setValue(dataKey, data);
        processAndCacheData(data);
      },
    );
  }

  const cachedGroups = GM_getValue(groupsKey);
  if (cachedGroups) {
    groupNames = cachedGroups;
  } else {
    requestJson(
      `${CONFIG.BASE_URL}@${version}/${locale}/messages.json`,
      (messages) => {
        if (!Array.isArray(messages.groups)) return;
        groupNames = parseGroupNames(messages);
        GM_setValue(groupsKey, groupNames);
      },
    );
  }
}

// 名单随脚本版本缓存；升级时 pruneStaleCaches 会清掉，重新取一次
export function loadEmojiData() {
  const cached = GM_getValue(CONFIG.LOCALE_CACHE_KEY);
  if (cached) {
    loadData(cached.version, cached.locales);
    return;
  }

  // 拿不到名单就先用英文，且不写缓存，下次启动再试
  const fallback = (version) => loadData(version, ["en"]);

  requestJson(
    `${CONFIG.BASE_URL}@latest/package.json`,
    (pkg) =>
      requestJson(
        `${CONFIG.TREE_BASE_URL}@${pkg.version}`,
        (tree) => {
          if (!Array.isArray(tree.files)) {
            fallback(pkg.version);
            return;
          }
          const locales = parseLocales(tree);
          GM_setValue(CONFIG.LOCALE_CACHE_KEY, {
            version: pkg.version,
            locales,
          });
          loadData(pkg.version, locales);
        },
        () => fallback(pkg.version),
      ),
    () => fallback("latest"),
  );
}

// 组合区域指示符与 tag flag 只在 region-flags/waved-svg，8 个基础旗在 2D/svg
const WAVED_FLAG = /^(?:1f1[e-f][0-9a-f]-1f1[e-f][0-9a-f]|1f3f4-e0067)/i;

function requestImage(url, cacheKey, mime, onDone) {
  const cached = GM_getValue(cacheKey);
  if (cached) {
    onDone(cached);
    return;
  }
  GM_xmlhttpRequest({
    method: "GET",
    url,
    responseType: "arraybuffer",
    onload: (res) => {
      if (res.status === 200) {
        const uri = `data:${mime};base64,${arrayBufferToBase64(res.response)}`;
        GM_setValue(cacheKey, uri);
        onDone(uri);
      } else onDone(null, "error");
    },
    onerror: () => onDone(null, "error"),
  });
}

export function loadImage(item, onDone) {
  const { hexcode, group } = item.data;
  const stem = hexcode.toLowerCase().replace(/-fe0f/g, "").replace(/-/g, "_");

  if (getIconStyle() === "3d") {
    const cacheKey = CONFIG.IMAGE_3D_CACHE_PREFIX + hexcode;
    const size = png3dSize();
    requestImage(
      `${CONFIG.IMAGE_3D_BASE_URL}/${size}/emoji_u${stem}.png`,
      cacheKey,
      "image/png",
      onDone,
    );
    return;
  }

  const cacheKey = CONFIG.IMAGE_CACHE_PREFIX + hexcode;
  const base =
    group === 9 && WAVED_FLAG.test(hexcode)
      ? CONFIG.FLAG_SVG_BASE_URL
      : CONFIG.SVG_BASE_URL;
  requestImage(`${base}/emoji_u${stem}.svg`, cacheKey, "image/svg+xml", onDone);
}
