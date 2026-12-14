/* eslint-disable perfectionist/sort-imports */

// 字体：仅引入可变字重，浏览器按 unicode-range 只下载用到的子集
import "@fontsource-variable/fraunces/wght.css"
import "@fontsource-variable/instrument-sans/wght.css"
import "@fontsource-variable/jetbrains-mono/wght.css"

// 全局样式
import "@/styles/tokens.css"
import "@/styles/base.css"

import App from "@/App.vue"
import locales from "@/locales"

createApp(App).use(locales).mount("#app")
