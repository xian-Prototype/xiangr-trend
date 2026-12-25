import type { CalculatorConfig, Ingredient, Product } from "."
import { getActionDetailOf, getGatheringActionHridOf, getItemDetailOf, getPriceOf, getProcessingProduct } from "@/tools/apis/game"
import { getBuffOf, getTeaIngredientList } from "@/tools/apis/player"
import { ACTION_ICON_KEYS } from "@/tools/utils/actionIconKeys"
import { getTrans } from "@/locales"
import Calculator from "."

export class GatherCalculator extends Calculator {
  get className() {
    return "GatherCalculator"
  }

  get actionLevel(): number {
    return this.actionItem.levelRequirement.level
  }

  get available(): boolean {
    return !!this.actionItem
  }

  constructor(config: CalculatorConfig) {
    super(config)
  }

  get actionItem() {
    // 按动作分行时，动作由行配置直接指定
    if (this.config.actionHrid) {
      return getActionDetailOf(this.config.actionHrid)
    }
    // 彩虹奶酪是特例
    if (this.item.hrid === "/items/rainbow_milk" && this.action === "milking") {
      return getActionDetailOf(`/actions/milking/unicow`)
    }
    // 动作名与产物不再一一对应（远古原木来自远古奥秘树），优先按掉落表反查
    const resolved = getGatheringActionHridOf(this.item.hrid)
    if (resolved) {
      return getActionDetailOf(resolved)
    }
    const actionKey = this.key?.replace(/milk$/, "cow").replace(/log$/, "tree")
    return getActionDetailOf(`/actions/${this.action}/${actionKey}`)
  }

  /** 按动作分行的行名是动作对象名（树 / 桦树 / 远古奥秘树…），不是产物名 */
  get displayName(): string {
    return this.config.actionHrid ? getTrans(this.actionItem.name) : super.displayName
  }

  /** 有官方动作图标的优先用动作图标，没有则回退到主产物图标 */
  get iconHrid(): string {
    if (!this.config.actionHrid) {
      return super.iconHrid
    }
    const actionKey = this.config.actionHrid.split("/").pop()!
    return ACTION_ICON_KEYS.has(actionKey) ? `/actions/${actionKey}` : super.iconHrid
  }

  /** 动作行的搜索文本要带上全部产物名，便于按产物找到对应动作 */
  get searchName(): string {
    if (!this.config.actionHrid) {
      return super.searchName
    }
    const productNames = this.productList.map(item => getTrans(getItemDetailOf(item.hrid).name))
    return [this.displayName, ...productNames].join(" ")
  }

  get timeCost(): number {
    return this.actionItem.baseTimeCost / this.speed
  }

  get ingredientList(): Ingredient[] {
    return getTeaIngredientList(this) || []
  }

  get productList(): Product[] {
    const gatheringBuff = getBuffOf(this.action, "Gathering")
    const processingBuff = getBuffOf(this.action, "Processing")
    const dropTable = this.actionItem.dropTable || []

    let list: Product[] = dropTable.map(output => ({
      hrid: output.itemHrid,
      // 采集茶补正
      count: (output.maxCount + output.minCount) / 2 * (1 - processingBuff) * (1 + gatheringBuff),
      // 主掉落表也可能带概率（远古原木 10%、星际带的多种矿石），必须一起乘
      rate: output.dropRate,
      source: "main" as const,
      marketPrice: getPriceOf(output.itemHrid).bid
    }))

    // 加工茶：每个主掉落都可能被转成对应的加工品（远古原木 -> 远古木板）
    if (processingBuff) {
      dropTable.forEach((output) => {
        const processingHrid = getProcessingProduct(output.itemHrid)
        if (!processingHrid) {
          return
        }
        list.push({
          hrid: processingHrid,
          count: (output.maxCount + output.minCount) / 2 * processingBuff * (1 + gatheringBuff),
          // 加工品来自概率掉落（永恒牛奶 10%、远古原木 10%）时必须继承该概率，否则收益会被放大
          rate: output.dropRate,
          source: "processing" as const,
          marketPrice: getPriceOf(processingHrid).bid
        })
      })
    }

    list = list.concat(this.actionItem.essenceDropTable?.map(essence => ({
      hrid: essence.itemHrid,
      count: essence.maxCount,
      rate: essence.dropRate * (1 + this.essenceRatio),
      source: "essence" as const,
      marketPrice: getPriceOf(essence.itemHrid).bid
    })) || [])
    list = list.concat(this.actionItem.rareDropTable?.map(rare => ({
      hrid: rare.itemHrid,
      count: rare.maxCount,
      rate: rare.dropRate * (1 + this.rareRatio),
      source: "rare" as const,
      marketPrice: getPriceOf(rare.itemHrid).bid
    })) || []
    )
    return list
  }
}
