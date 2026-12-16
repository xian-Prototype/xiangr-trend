import { translate } from "@/locales"
import { showToast } from "@/lib/toast"
import { useGameStoreOutside } from "@/tools/stores/game"

/**
 * 计算完成提示：显示耗时与行情数据更新时间
 * @param startTime 计算开始时间戳
 */
export function showCalcSuccessMessage(startTime: number) {
  const timestamp = useGameStoreOutside().marketData?.timestamp
  const updateTime = timestamp ? new Date(timestamp * 1000).toLocaleString() : "--"
  const cost = translate("计算完成，耗时{0}秒", [(Date.now() - startTime) / 1000])
  const updated = translate("数据更新于：{0}", [updateTime])
  showToast(`${cost} · ${updated}`, "success", 4000)
}
