import { defineConfig } from "vite";
import monkey from "vite-plugin-monkey";

export default defineConfig({
  plugins: [
    monkey({
      entry: "src/main.js",
      userscript: {
        name: {
          "": "Emoji Tooltip",
          "zh-CN": "Emoji 含义选中提示",
        },
        description: {
          "": "When an emoji is selected, display its meaning, name, and category. Supports mobile platforms.",
          "zh-CN": "在网页中选中 Emoji 时，显示其含义、名称和分类。支持移动端平台。",
        },
        namespace: "http://tampermonkey.net/",
        icon: "https://www.emojiall.com/images/60/google/1f609.png",
        author: "Kaesinol",
        match: ["*://*/*"],
        connect: [
          "cdn.jsdelivr.net",
          "data.jsdelivr.com",
          "raw.githubusercontent.com",
        ],
        grant: [
          "GM_xmlhttpRequest",
          "GM_getValue",
          "GM_setValue",
          "GM_listValues",
          "GM_deleteValue",
          "GM_registerMenuCommand",
          "GM_unregisterMenuCommand",
        ],
        "run-at": "document-end",
        license: "MIT",
        downloadURL:
          "https://update.greasyfork.org/scripts/557427/Emoji%20Tooltip.user.js",
        updateURL:
          "https://update.greasyfork.org/scripts/557427/Emoji%20Tooltip.meta.js",
      },
      build: {
        fileName: "emoji-tooltip.user.js",
        metaFileName: true,
      },
      server: {
        mountGmApi: true,
      },
    }),
  ],
  build: {
    minify: false,
    cssMinify: false,
  },
});
