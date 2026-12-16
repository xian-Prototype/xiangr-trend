import { pinia } from "./pinia"
import { useGameStore } from "./stores/game"

/**
 * 游戏数据（data.json + 官方市场行情）的加载状态
 * 保持旧站逻辑：进入站点即拉取，失败重试 5 次，之后每 5 分钟刷新一次
 */
export const dataStatus = ref<"idle" | "loading" | "ready" | "error">("idle")

const store = () => useGameStore(pinia)

export const dataReady = computed(() => Boolean(store().gameData && store().marketData))

let running = false
let timer: number | undefined

async function syncData() {
  if (running) {
    return
  }
  running = true
  if (!dataReady.value) {
    dataStatus.value = "loading"
  }
  try {
    await store().tryFetchData()
    dataStatus.value = "ready"
  } catch (error) {
    console.error(error)
    dataStatus.value = dataReady.value ? "ready" : "error"
  } finally {
    running = false
  }
}

export function startDataSync() {
  syncData()
  if (timer === undefined) {
    timer = window.setInterval(syncData, 300000)
  }
}

/** 手动重试（数据加载失败时由界面调用） */
export function retryDataSync() {
  if (running) {
    return
  }
  syncData()
}
