import type { ToolRouteKey } from "./router"
import { defineAsyncComponent } from "vue"

/** 工具页面异步加载，避免拖慢价格走势首屏 */
export const TOOL_PAGE_COMPONENTS: Partial<Record<ToolRouteKey, ReturnType<typeof defineAsyncComponent>>> = {
  dashboard: defineAsyncComponent(() => import("./pages/DashboardPage.vue")),
  manualchemy: defineAsyncComponent(() => import("./pages/ManualchemyPage.vue")),
  jungle: defineAsyncComponent(() => import("./pages/JunglePage.vue")),
  pickout: defineAsyncComponent(() => import("./pages/PickoutPage.vue")),
  junglest: defineAsyncComponent(() => import("./pages/JunglestPage.vue")),
  junglerit: defineAsyncComponent(() => import("./pages/JungleritPage.vue")),
  inherit: defineAsyncComponent(() => import("./pages/InheritPage.vue")),
  decompose: defineAsyncComponent(() => import("./pages/DecomposePage.vue")),
  enhancer: defineAsyncComponent(() => import("./pages/EnhancerPage.vue")),
  enhancest: defineAsyncComponent(() => import("./pages/EnhancestPage.vue")),
  enhanposer: defineAsyncComponent(() => import("./pages/EnhanposerPage.vue")),
  enhanposest: defineAsyncComponent(() => import("./pages/EnhanposestPage.vue")),
  dungeon: defineAsyncComponent(() => import("./pages/DungeonPage.vue")),
  combat: defineAsyncComponent(() => import("./pages/CombatPage.vue")),
  advisor: defineAsyncComponent(() => import("./pages/AdvisorPage.vue")),
  foodoptimizer: defineAsyncComponent(() => import("./pages/FoodOptimizerPage.vue")),
  budgetoptimizer: defineAsyncComponent(() => import("./pages/BudgetOptimizerPage.vue")),
  triggeroptimizer: defineAsyncComponent(() => import("./pages/TriggerOptimizerPage.vue")),
  queue: defineAsyncComponent(() => import("./pages/QueuePage.vue")),
  multiresults: defineAsyncComponent(() => import("./pages/MultiResultsPage.vue")),
  settings: defineAsyncComponent(() => import("./pages/SettingsPage.vue")),
  skilling: defineAsyncComponent(() => import("./pages/SkillingPage.vue")),
  assets: defineAsyncComponent(() => import("./pages/AssetsPage.vue")),
  guide: defineAsyncComponent(() => import("./pages/GuidePage.vue"))
}
