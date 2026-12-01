import { version as pkgVersion } from "../package.json";

// 启动时只保留当前版本前缀的 key，升级后旧缓存自动清掉
const CACHE_PREFIX = `emoji_tooltip_${pkgVersion}_`;
// 图片按 hexcode 内容寻址、与脚本版本无关，跨版本保留缓存
const IMAGE_CACHE_NAMESPACE = "emoji_tooltip_";

export const CONFIG = {
  BASE_URL: "https://cdn.jsdelivr.net/npm/emojibase-data",
  TREE_BASE_URL: "https://data.jsdelivr.com/v1/package/npm/emojibase-data",
  SVG_BASE_URL:
    "https://raw.githubusercontent.com/googlefonts/noto-emoji/refs/heads/main/2D/svg",
  FLAG_SVG_BASE_URL:
    "https://raw.githubusercontent.com/googlefonts/noto-emoji/refs/heads/main/third_party/region-flags/waved-svg",
  IMAGE_3D_BASE_URL:
    "https://raw.githubusercontent.com/googlefonts/noto-emoji/refs/heads/main/3D/png",
  CACHE_PREFIX,
  LOCALE_CACHE_KEY: `${CACHE_PREFIX}locales`,
  DATA_CACHE_PREFIX: `${CACHE_PREFIX}data_`,
  MESSAGES_CACHE_PREFIX: `${CACHE_PREFIX}messages_`,
  IMAGE_CACHE_PREFIX: `${IMAGE_CACHE_NAMESPACE}svg_`,
  IMAGE_3D_CACHE_PREFIX: `${IMAGE_CACHE_NAMESPACE}png_`,
  STYLE_KEY: `${CACHE_PREFIX}style`,
  DEFAULT_STYLE: "2d",
  MIXED_SELECTION_KEY: `${CACHE_PREFIX}mixed_selection`,
  DEFAULT_MIXED_SELECTION: false,
  RELOAD_NOTICE_KEY: `${CACHE_PREFIX}reload_notice`,
  ICON_SIZE: 32,
  PNG_3D_SIZES: [32, 72, 128],
  AUTO_HIDE_DELAY: 15000,
  MAX_EMOJIS: 10,
  GROUP_NAMES: [
    "Smileys & Emotion",
    "People & Body",
    "Component",
    "Animals & Nature",
    "Food & Drink",
    "Travel & Places",
    "Activities",
    "Objects",
    "Symbols",
    "Flags",
  ],
};
