import { CONFIG } from "./config.js";

export const emojiMap = new Map();

function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++)
    binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function processAndCacheData(data) {
  emojiMap.clear();
  data.forEach((item) => {
    const info = {
      name: item.label,
      group: CONFIG.GROUP_MAP[item.group] || "Other",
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

export function loadEmojiData() {
  const cached = GM_getValue(CONFIG.CACHE_KEY);
  if (cached && cached.version === CONFIG.CACHE_VERSION) {
    processAndCacheData(cached.data);
  } else {
    const lang = (navigator.language || "en").split("-")[0];
    GM_xmlhttpRequest({
      method: "GET",
      url: `${CONFIG.BASE_URL}/${lang}/data.json`,
      onload: (res) => {
        if (res.status === 200) {
          const data = JSON.parse(res.responseText);
          GM_setValue(CONFIG.CACHE_KEY, {
            version: CONFIG.CACHE_VERSION,
            lang,
            data,
          });
          processAndCacheData(data);
        }
      },
    });
  }
}

export function loadImage(item, onDone) {
  const cacheKey = CONFIG.IMAGE_CACHE_KEY_PREFIX + item.data.hexcode;
  const cached = GM_getValue(cacheKey);
  if (cached) {
    onDone(cached);
    return;
  }

  const isFlag = item.data.group === "Flags";
  const url = isFlag
    ? `${CONFIG.PNG_BASE_URL}/${item.data.hexcode.toLowerCase()}.png`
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
