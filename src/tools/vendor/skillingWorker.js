/**
 * 生活技能路线计算 Worker：参考实现（MWICombatSimulator）的规划器是同步重计算，
 * 放到 Worker 里跑避免卡住页面，同时可以随参数变化直接 terminate 取消。
 */
import { bindGameData } from './dataBinding.js'

self.onmessage = async (event) => {
  const message = event.data || {}
  if (message.type !== 'plan') {
    return
  }
  try {
    bindGameData(message.data)
    // Worker 里的费率是独立模块实例，需按页面设置同步一次再开始规划
    const { setDefaultMarketSaleFeeRate } = await import('./marketPriceService.js')
    setDefaultMarketSaleFeeRate(message.data?.saleTaxRate)
    const { planSkillingUpgrades } = await import('./skillingPlanner.js')
    const result = planSkillingUpgrades({
      ...message.payload,
      onProgress: (progress) => self.postMessage({ type: 'progress', progress }),
    })
    self.postMessage({ type: 'result', result })
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error?.message || error) })
  }
}
