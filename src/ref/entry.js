/**
 * 参考站（MWICombatSimulator）独立入口：与本站主应用并存，挂载在 ref.html 上。
 * 使用自己的 Pinia / vue-router（hash 模式）/ i18next，互不干扰；
 * 待页面逐个转正到本站工具区后，再逐步删除这里的页面与依赖。
 */
import { createApp } from "vue"
import { createPinia } from "pinia"
import "@fontsource/chakra-petch/latin-400.css"
import "@fontsource/chakra-petch/latin-500.css"
import "@fontsource/chakra-petch/latin-600.css"
import "@fontsource/chakra-petch/latin-700.css"
import "@fontsource/ibm-plex-sans/latin-400.css"
import "@fontsource/ibm-plex-sans/latin-500.css"
import "@fontsource/ibm-plex-sans/latin-600.css"
import App from "./ui/App.vue"
import router from "./ui/router/index.js"
import { initI18n } from "./ui/i18n/i18n.js"
import { initializeTheme } from "./ui/composables/useTheme.js"
import { validateSpecialMarketFeeRateHrids } from "./services/marketPriceService.js"
import { scheduleEnginePrewarm } from "./services/enginePrewarm.js"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/components/ui/table/index.js"
import { NativeSelect } from "./ui/components/ui/native-select/index.js"
import "./ui/styles.css"

async function bootstrap() {
  initializeTheme()
  validateSpecialMarketFeeRateHrids()
  await initI18n()

  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  app.component("Table", Table)
  app.component("TableBody", TableBody)
  app.component("TableCell", TableCell)
  app.component("TableHead", TableHead)
  app.component("TableHeader", TableHeader)
  app.component("TableRow", TableRow)
  app.component("NativeSelect", NativeSelect)
  app.mount("#ref-app")

  scheduleEnginePrewarm()
}

bootstrap()
