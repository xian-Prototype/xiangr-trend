/* eslint-disable perfectionist/sort-imports */

// core
import { pinia } from "@/pinia"
import { installPlugins } from "@/plugins"
import App from "@/App.vue"

// css
import "element-plus/dist/index.css"
import "normalize.css"
import "@@/assets/styles/index.scss"
import "virtual:uno.css"

import locales from "@/locales"
import { useGameStoreOutside } from "@/pinia/stores/game"

const app = createApp(App)

installPlugins(app)
app.use(locales).use(pinia)

// 定时刷新行情数据
setInterval(() => {
  useGameStoreOutside().tryFetchData()
}, 300 * 1000)

useGameStoreOutside().tryFetchData().then(() => {
  app.mount("#app")
})
