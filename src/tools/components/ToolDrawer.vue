<script setup lang="ts">
import { useTrans } from "@/locales"
import type { ToolRouteKey } from "@/tools/router"
import { TOOL_ROUTES, navigateTool } from "@/tools/router"

const props = defineProps<{
  open: boolean
  current: ToolRouteKey
}>()

const emit = defineEmits<{
  (e: "close"): void
}>()

const t = useTrans()

const ICONS: Record<string, string> = {
  trend: "M4 17l5-5 4 3 7-8",
  dashboard: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  alchemy: "M9 3h6M10 3v5.2L4.8 18a2 2 0 0 0 1.8 3h10.8a2 2 0 0 0 1.8-3L14 8.2V3M7.5 14h9",
  jungle: "M12 21V9M12 9c0-3 2-5 6-6 0 4-2 6-6 6ZM12 13c0-2.5-1.7-4.3-5-5 0 3.4 1.7 5 5 5Z",
  pickout: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16.5 16.5 21 21M8.5 11h5M11 8.5v5",
  junglest: "M13 2 5 13h5l-1 9 8-11h-5l1-9Z",
  junglerit: "M6 3v6a4 4 0 0 0 4 4h4M6 21v-8M14 9a4 4 0 0 0 4 4M14 13v4M10 17l4 4 4-4",
  inherit: "M9 15l6-6M8 8a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM16 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z",
  decompose: "M4 7l8-4 8 4-8 4-8-4ZM4 7v10l8 4 8-4V7M12 11v10",
  enhancer: "M14.5 4.5l5 5-9.5 9.5H5v-5L14.5 4.5ZM12.5 6.5l5 5M4 20h6",
  enhancest: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z",
  enhanposer: "M4 6h12M4 12h7M4 18h12M17 4l3 3-3 3M20 16l-3 3 3 3",
  enhanposest: "M12 2 3 7l9 5 9-5-9-5ZM3 12l9 5 9-5M3 17l9 5 9-5",
  dungeon: "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM9 7h6M9 12h6M9 17h3",
  combat: "M14.5 17.5 3 6 3 3 6 3 17.5 14.5M13 19l6-6M16 16l4 4M19 21l2-2",
  advisor: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z",
  foodoptimizer: "M5 3v6a3 3 0 0 0 6 0V3M8 9v12M15 3c-1.6 1.6-2 3.4-2 5.5 0 1.8.8 2.5 2 2.5s2-1 2-2.5C17 6.4 16.6 4.6 15 3ZM15 11v10",
  budgetoptimizer: "M3 7h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM3 7l2.2-3h13.6L21 7M16 13h2",
  triggeroptimizer: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  queue: "M4 6h16M4 12h16M4 18h10M17 18h3M18.5 16.5v3",
  multiresults: "M3 5h18v14H3ZM3 10h18M9 10v9",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z",
  skilling: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  assets: "M4 8h16M4 8l2-4h12l2 4M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M9 12h6",
  guide: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"
}

const SUBTITLES: Record<string, string> = {
  trend: "Price Trend",
  dashboard: "Market Overview",
  manualchemy: "Manual Alchemy",
  jungle: "Jungle",
  pickout: "Pickout",
  junglest: "Super Jungle",
  junglerit: "Inherit Jungle",
  inherit: "Inherit",
  decompose: "Decompose",
  enhancer: "Enhancer",
  enhancest: "Super Enhancer",
  enhanposer: "Enhancer Decompose",
  enhanposest: "Super Enhancer Decompose",
  dungeon: "Dungeon Profit",
  combat: "Combat Simulation",
  advisor: "Run Advisor",
  foodoptimizer: "Food Optimizer",
  budgetoptimizer: "Budget Optimizer",
  triggeroptimizer: "Trigger Optimizer",
  queue: "Queue Runner",
  multiresults: "Multi-Round Results",
  settings: "Settings",
  skilling: "Skilling Route",
  assets: "Asset Valuation",
  guide: "User Guide"
}

/** 收纳进「打野」分组的栏目（放在生活向功能最后） */
const JUNGLE_KEYS: ToolRouteKey[] = ["jungle", "pickout", "junglest", "junglerit", "inherit", "decompose"]
/** 生活向功能：市场行情、制作炼金、技能路线与强化，打野子折叠组排在其后 */
const LIFE_BEFORE_JUNGLE_KEYS: ToolRouteKey[] = ["trend", "dashboard", "manualchemy", "skilling"]
const LIFE_AFTER_JUNGLE_KEYS: ToolRouteKey[] = ["enhancer", "enhancest", "enhanposer", "enhanposest"]
const LIFE_ALL_KEYS: ToolRouteKey[] = [...LIFE_BEFORE_JUNGLE_KEYS, ...LIFE_AFTER_JUNGLE_KEYS, ...JUNGLE_KEYS]
/** 战斗向功能：战斗模拟、刷图推荐、地牢收益、优化器、队列、多轮结果与设置 */
const COMBAT_KEYS: ToolRouteKey[] = [
  "combat",
  "advisor",
  "dungeon",
  "foodoptimizer",
  "budgetoptimizer",
  "triggeroptimizer",
  "queue",
  "multiresults",
  "settings"
]
/** 不归入两组折叠栏的入口，放在两组之后 */
const PLAIN_KEYS: ToolRouteKey[] = ["assets", "guide"]

function routesOf(keys: ToolRouteKey[]) {
  return keys
    .map(key => TOOL_ROUTES.find(item => item.key === key))
    .filter((item): item is (typeof TOOL_ROUTES)[number] => Boolean(item))
}

const lifeBeforeJungleRoutes = computed(() => routesOf(LIFE_BEFORE_JUNGLE_KEYS))
const lifeAfterJungleRoutes = computed(() => routesOf(LIFE_AFTER_JUNGLE_KEYS))
const jungleRoutes = computed(() => TOOL_ROUTES.filter(item => JUNGLE_KEYS.includes(item.key)))
const combatRoutes = computed(() => routesOf(COMBAT_KEYS))
const plainRoutes = computed(() => routesOf(PLAIN_KEYS))
const lifeOpen = ref(LIFE_ALL_KEYS.includes(props.current))
const inLifeGroup = computed(() => LIFE_ALL_KEYS.includes(props.current))
const jungleOpen = ref(JUNGLE_KEYS.includes(props.current))
const inJungleGroup = computed(() => JUNGLE_KEYS.includes(props.current))
const combatOpen = ref(COMBAT_KEYS.includes(props.current))
const inCombatGroup = computed(() => COMBAT_KEYS.includes(props.current))

watch(() => props.current, () => openActiveGroups())

function pick(key: ToolRouteKey) {
  navigateTool(key)
  emit("close")
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && props.open) {
    emit("close")
  }
}

const listRef = ref<HTMLElement | null>(null)

/** 打开抽屉时确保当前页面所在分组处于展开状态 */
function openActiveGroups() {
  if (LIFE_ALL_KEYS.includes(props.current)) {
    lifeOpen.value = true
  }
  if (JUNGLE_KEYS.includes(props.current)) {
    jungleOpen.value = true
  }
  if (COMBAT_KEYS.includes(props.current)) {
    combatOpen.value = true
  }
}

/** 打开抽屉时把当前页面所在条目滚动到列表可视区域中部 */
async function scrollActiveIntoView() {
  await nextTick()
  const list = listRef.value
  if (!list) {
    return
  }
  const active = list.querySelector<HTMLElement>(".tool-drawer-item.is-active")
  if (!active) {
    return
  }
  const listRect = list.getBoundingClientRect()
  const itemRect = active.getBoundingClientRect()
  const offset = itemRect.top - listRect.top - (listRect.height - itemRect.height) / 2
  list.scrollTop = Math.max(0, list.scrollTop + offset)
}

watch(() => props.open, async (open) => {
  if (open) {
    document.addEventListener("keydown", onKeydown)
    openActiveGroups()
    await scrollActiveIntoView()
    // 抽屉入场动画期间尺寸还在变化，下一帧再校正一次
    requestAnimationFrame(() => {
      void scrollActiveIntoView()
    })
  } else {
    document.removeEventListener("keydown", onKeydown)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="tool-drawer">
      <div v-if="open" class="tool-drawer-layer">
        <div class="tool-drawer-backdrop" @click="emit('close')" />
        <aside class="tool-drawer" role="navigation" aria-label="tools">
          <header class="tool-drawer-head">
            <div class="tool-drawer-title">
              <span>Navigator</span>
              <strong>{{ t("工具") }}</strong>
            </div>
            <button type="button" class="tool-icon-btn" aria-label="close" @click="emit('close')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M6 6l12 12M18 6 6 18" stroke-linecap="round" />
              </svg>
            </button>
          </header>

          <nav ref="listRef" class="tool-drawer-list">
            <div class="tool-drawer-group">
              <button
                type="button"
                class="tool-drawer-group-head"
                :class="{ 'is-open': lifeOpen, 'is-active': inLifeGroup }"
                :aria-expanded="lifeOpen"
                @click="lifeOpen = !lifeOpen"
              >
                <span class="tool-drawer-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                    <path :d="ICONS.alchemy" />
                  </svg>
                </span>
                <span class="tool-drawer-copy">
                  <span class="tool-drawer-label">{{ t("生活向功能") }}</span>
                  <span class="tool-drawer-sub">Life &amp; Market</span>
                </span>
                <svg class="tool-drawer-group-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              <div v-show="lifeOpen" class="tool-drawer-group-items">
                <button
                  v-for="item in lifeBeforeJungleRoutes"
                  :key="item.key"
                  type="button"
                  class="tool-drawer-item"
                  :class="{ 'is-active': item.key === current }"
                  @click="pick(item.key)"
                >
                  <span class="tool-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                      <path :d="ICONS[item.icon]" />
                    </svg>
                  </span>
                  <span class="tool-drawer-copy">
                    <span class="tool-drawer-label">{{ t(item.title) }}</span>
                    <span class="tool-drawer-sub">{{ SUBTITLES[item.key] }}</span>
                  </span>
                </button>

                <button
                  v-for="item in lifeAfterJungleRoutes"
                  :key="item.key"
                  type="button"
                  class="tool-drawer-item"
                  :class="{ 'is-active': item.key === current }"
                  @click="pick(item.key)"
                >
                  <span class="tool-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                      <path :d="ICONS[item.icon]" />
                    </svg>
                  </span>
                  <span class="tool-drawer-copy">
                    <span class="tool-drawer-label">{{ t(item.title) }}</span>
                    <span class="tool-drawer-sub">{{ SUBTITLES[item.key] }}</span>
                  </span>
                </button>

                <div class="tool-drawer-group is-sub">
                  <button
                    type="button"
                    class="tool-drawer-group-head"
                    :class="{ 'is-open': jungleOpen, 'is-active': inJungleGroup }"
                    :aria-expanded="jungleOpen"
                    @click="jungleOpen = !jungleOpen"
                  >
                    <span class="tool-drawer-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                        <path :d="ICONS.jungle" />
                      </svg>
                    </span>
                    <span class="tool-drawer-copy">
                      <span class="tool-drawer-label">{{ t("打野") }}</span>
                      <span class="tool-drawer-sub">Jungle</span>
                    </span>
                    <svg class="tool-drawer-group-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>

                  <div v-show="jungleOpen" class="tool-drawer-group-items">
                    <button
                      v-for="item in jungleRoutes"
                      :key="item.key"
                      type="button"
                      class="tool-drawer-item"
                      :class="{ 'is-active': item.key === current }"
                      @click="pick(item.key)"
                    >
                      <span class="tool-drawer-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                          <path :d="ICONS[item.icon]" />
                        </svg>
                      </span>
                      <span class="tool-drawer-copy">
                        <span class="tool-drawer-label">{{ t(item.title) }}</span>
                        <span class="tool-drawer-sub">{{ SUBTITLES[item.key] }}</span>
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="tool-drawer-group">
              <button
                type="button"
                class="tool-drawer-group-head"
                :class="{ 'is-open': combatOpen, 'is-active': inCombatGroup }"
                :aria-expanded="combatOpen"
                @click="combatOpen = !combatOpen"
              >
                <span class="tool-drawer-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                    <path :d="ICONS.combat" />
                  </svg>
                </span>
                <span class="tool-drawer-copy">
                  <span class="tool-drawer-label">{{ t("战斗向功能") }}</span>
                  <span class="tool-drawer-sub">Combat</span>
                </span>
                <svg class="tool-drawer-group-chevron" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              <div v-show="combatOpen" class="tool-drawer-group-items">
                <button
                  v-for="item in combatRoutes"
                  :key="item.key"
                  type="button"
                  class="tool-drawer-item"
                  :class="{ 'is-active': item.key === current }"
                  @click="pick(item.key)"
                >
                  <span class="tool-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                      <path :d="ICONS[item.icon]" />
                    </svg>
                  </span>
                  <span class="tool-drawer-copy">
                    <span class="tool-drawer-label">{{ t(item.title) }}</span>
                    <span class="tool-drawer-sub">{{ SUBTITLES[item.key] }}</span>
                  </span>
                </button>
              </div>
            </div>

            <button
              v-for="item in plainRoutes"
              :key="item.key"
              type="button"
              class="tool-drawer-item"
              :class="{ 'is-active': item.key === current }"
              @click="pick(item.key)"
            >
              <span class="tool-drawer-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                  <path :d="ICONS[item.icon]" />
                </svg>
              </span>
              <span class="tool-drawer-copy">
                <span class="tool-drawer-label">{{ t(item.title) }}</span>
                <span class="tool-drawer-sub">{{ SUBTITLES[item.key] }}</span>
              </span>
            </button>
          </nav>

          <footer class="tool-drawer-foot">
            <a href="https://rcl-license.pages.dev/" target="_blank" rel="noopener noreferrer">RCL-1.0</a>
            <span>© 2026 Xiangr</span>
          </footer>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>
