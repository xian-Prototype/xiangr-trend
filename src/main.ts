/* eslint-disable perfectionist/sort-imports */

// 字体：仅引入可变字重，浏览器按 unicode-range 只下载用到的子集
import "@fontsource-variable/fraunces/wght.css"
import "@fontsource-variable/instrument-sans/wght.css"
import "@fontsource-variable/jetbrains-mono/wght.css"
// 品牌字标，风格与标志里的字形一致
import "@fontsource/audiowide/latin-400.css"

// 全局样式
import "@/styles/tokens.css"
import "@/styles/base.css"
import "@/styles/tools.css"

import App from "@/App.vue"
import locales from "@/locales"
import { initTheme } from "@/lib/theme"
import { vItemSuggest } from "@/tools/directives/itemSuggest"
import { pinia } from "@/tools/pinia"
import { startDataSync } from "@/tools/boot"
import { registerCharacterImportBridge } from "@/lib/characterBridge"

initTheme()
registerCharacterImportBridge()
createApp(App).use(pinia).use(locales).directive("item-suggest", vItemSuggest).mount("#app")
startDataSync()
