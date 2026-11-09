import { CONFIG } from "./config.js";

export const emojiMap = new Map();

let groupNames = CONFIG.GROUP_NAMES;

function parseGroupNames(messages) {
  return [...messages.groups]
    .sort((a, b) => a.order - b.order)
    .map((group) => group.message);
}

function pngSize() {
  const needed = CONFIG.ICON_SIZE * (window.devicePixelRatio || 1);
  return (
    CONFIG.PNG_SIZES.find((size) => size >= needed) ?? CONFIG.PNG_SIZES.at(-1)
  );
}

export function pruneStaleCaches() {
  const imagePrefix = `${CONFIG.IMAGE_CACHE_PREFIX}${pngSize()}_`;
  GM_listValues().forEach((key) => {
    const stale =
      !key.startsWith(CONFIG.CACHE_PREFIX) ||
      (key.startsWith(CONFIG.IMAGE_CACHE_PREFIX) &&
        !key.startsWith(imagePrefix));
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

export function loadImage(item, onDone) {
  const size = pngSize();
  const cacheKey = `${CONFIG.IMAGE_CACHE_PREFIX}${size}_${item.data.hexcode}`;
  const cached = GM_getValue(cacheKey);
  if (cached) {
    onDone(cached);
    return;
  }

  const isFlag = item.data.group === 9;
  const url = isFlag
    ? `${CONFIG.PNG_BASE_URL}/${size}/google/${item.data.hexcode.toLowerCase()}.png`
    : `${CONFIG.SVG_BASE_URL}/emoji_u${item.data.hexcode.toLowerCase().replace(/-fe0f/g, "").replace(/-/g, "_")}.svg`;
  GM_xmlhttpRequest({
    method: "GET",
    url,
    responseType: "arraybuffer",
    onload: (res) => {
      if (res.status === 200) {
        const uri = `data:image/${isFlag ? "png" : "svg+xml"};base64,${arrayBufferToBase64(res.response)}`;
        GM_setValue(cacheKey, uri);
        onDone(uri);
      } else onDone(null, "error");
    },
    onerror: () => onDone(null, "error"),
  });
}
