import { version as pkgVersion } from "../package.json";

// 启动时只保留当前版本前缀的 key，升级后旧缓存自动清掉
const CACHE_PREFIX = `emoji_tooltip_${pkgVersion}_`;

export const CONFIG = {
  BASE_URL: "https://cdn.jsdelivr.net/npm/emojibase-data",
  TREE_BASE_URL: "https://data.jsdelivr.com/v1/package/npm/emojibase-data",
  SVG_BASE_URL:
    "https://raw.githubusercontent.com/googlefonts/noto-emoji/refs/heads/main/svg",
  PNG_BASE_URL: "https://www.emojiall.com/images/60/google",
  CACHE_PREFIX,
  LOCALE_CACHE_KEY: `${CACHE_PREFIX}locales`,
  DATA_CACHE_PREFIX: `${CACHE_PREFIX}data_`,
  IMAGE_CACHE_PREFIX: `${CACHE_PREFIX}img_`,
  AUTO_HIDE_DELAY: 15000,
  MAX_EMOJIS: 10,
  GROUP_MAP: {
    0: "Smileys & Emotion",
    1: "People & Body",
    2: "Component",
    3: "Animals & Nature",
    4: "Food & Drink",
    5: "Travel & Places",
    6: "Activities",
    7: "Objects",
    8: "Symbols",
    9: "Flags",
  },
};
