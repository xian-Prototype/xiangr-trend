import { PriceStatus, useGameStoreOutside } from "@/tools/stores/game"
import { useMemory } from "./useMemory"

/** 买价/卖价档位选择（逻辑与旧站一致，仅去除 vue-router 路由钩子） */
export function usePriceStatus(key: string, defaultValue?: { buyStatus?: PriceStatus, sellStatus?: PriceStatus }) {
  const priceStatus = useMemory(key, {
    buyStatus: defaultValue?.buyStatus || PriceStatus.ASK,
    sellStatus: defaultValue?.sellStatus || PriceStatus.BID
  }, 0)

  onBeforeMount(() => {
    useGameStoreOutside().buyStatus = priceStatus.value.buyStatus
    useGameStoreOutside().sellStatus = priceStatus.value.sellStatus
  })

  onBeforeUnmount(() => {
    useGameStoreOutside().resetPriceStatus()
  })

  function onChange() {
    priceStatus.value = {
      buyStatus: useGameStoreOutside().buyStatus,
      sellStatus: useGameStoreOutside().sellStatus
    }
  }
  return onChange
}
