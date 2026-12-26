export type ToolRouteKey =
  | "trend"
  | "dashboard"
  | "manualchemy"
  | "jungle"
  | "pickout"
  | "junglest"
  | "junglerit"
  | "inherit"
  | "decompose"
  | "enhancer"
  | "enhancest"
  | "enhanposer"
  | "enhanposest"
  | "dungeon"
  | "combat"
  | "advisor"
  | "foodoptimizer"
  | "budgetoptimizer"
  | "triggeroptimizer"
  | "queue"
  | "multiresults"
  | "settings"
  | "skilling"
  | "assets"
  | "guide"

export interface ToolRouteMeta {
  key: ToolRouteKey
  /** 标题文案键（中文源串） */
  title: string
  /** 图标名，供抽屉列表使用 */
  icon: string
}

/** 抽屉中各栏目顺序：价格走势排第一，其余沿用旧站入口顺序 */
export const TOOL_ROUTES: ToolRouteMeta[] = [
  { key: "trend", title: "价格走势", icon: "trend" },
  { key: "dashboard", title: "利润排行", icon: "dashboard" },
  { key: "manualchemy", title: "制作炼金", icon: "alchemy" },
  { key: "jungle", title: "打野工具", icon: "jungle" },
  { key: "pickout", title: "捡漏工具", icon: "pickout" },
  { key: "junglest", title: "超级打野工具", icon: "junglest" },
  { key: "junglerit", title: "继承打野工具", icon: "junglerit" },
  { key: "inherit", title: "继承", icon: "inherit" },
  { key: "decompose", title: "分解", icon: "decompose" },
  { key: "enhancer", title: "强化计算", icon: "enhancer" },
  { key: "enhancest", title: "超级强化计算", icon: "enhancest" },
  { key: "enhanposer", title: "强化分解", icon: "enhanposer" },
  { key: "enhanposest", title: "超级强化分解", icon: "enhanposest" },
  { key: "dungeon", title: "地牢收益", icon: "dungeon" },
  { key: "combat", title: "战斗模拟", icon: "combat" },
  { key: "advisor", title: "刷图推荐", icon: "advisor" },
  { key: "foodoptimizer", title: "食物优化器", icon: "foodoptimizer" },
  { key: "budgetoptimizer", title: "预算优化器", icon: "budgetoptimizer" },
  { key: "triggeroptimizer", title: "触发器优化器", icon: "triggeroptimizer" },
  { key: "queue", title: "队列", icon: "queue" },
  { key: "multiresults", title: "多轮结果", icon: "multiresults" },
  { key: "settings", title: "设置", icon: "settings" },
  { key: "skilling", title: "技能路线", icon: "skilling" },
  { key: "assets", title: "资产估值", icon: "assets" },
  { key: "guide", title: "指南", icon: "guide" }
]

const ROUTE_KEYS = new Set<string>(TOOL_ROUTES.map(item => item.key))

function parseHash(): ToolRouteKey {
  const raw = window.location.hash.replace(/^#\/?/, "").split("?")[0].split("/")[0].toLowerCase()
  if (raw && ROUTE_KEYS.has(raw)) {
    return raw as ToolRouteKey
  }
  return "trend"
}

export const toolRoute = ref<ToolRouteKey>(parseHash())

window.addEventListener("hashchange", () => {
  toolRoute.value = parseHash()
})

export function navigateTool(key: ToolRouteKey) {
  const next = key === "trend" ? "#/" : `#/${key}`
  if (window.location.hash === next || (key === "trend" && (!window.location.hash || window.location.hash === "#"))) {
    toolRoute.value = key
    return
  }
  window.location.hash = next
}

export function isTrendRoute(route: ToolRouteKey) {
  return route === "trend"
}
