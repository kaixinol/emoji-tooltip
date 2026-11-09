import { version as pkgVersion } from "../package.json";

export const CONFIG = {
  BASE_URL: "https://cdn.jsdelivr.net/npm/emojibase-data@latest",
  SVG_BASE_URL:
    "https://raw.githubusercontent.com/googlefonts/noto-emoji/refs/heads/main/svg",
  PNG_BASE_URL: "https://www.emojiall.com/images/60/google",
  CACHE_KEY: "emoji_tooltip_data_v5",
  IMAGE_CACHE_KEY_PREFIX: "emoji_img_",
  CACHE_VERSION: pkgVersion,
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
