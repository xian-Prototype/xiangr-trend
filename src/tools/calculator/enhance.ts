import type { CalculatorConfig, Ingredient, IngredientWithPrice, Product } from "."
import * as Format from "@/tools/utils/format"
import type { ItemDetail } from "@/tools/types/game"
import { getEnhancelateCache, getEnhancementExp, getEnhanceTimeCost, getEnhancingEssenceDropTable, getEnhancingRareDropTable, getGameDataApi, getItemDetailOf, getPriceOf, setEnhancelateCache } from "@/tools/apis/game"
import { getBuffOf, getEnhanceSuccessRatio, getTeaIngredientList } from "@/tools/apis/player"
import { getTrans } from "@/locales"
import Calculator from "."
import { DecomposeCalculator } from "./alchemy"

export interface EnhancelateResult {
  actions: number
  protects: number
  targetRate: number
  leapRate: number
  escapeRate: number
  exp: number
}
export interface EnhanceCalculatorConfig extends CalculatorConfig {
  originLevel?: number
  escapeLevel?: number
  protectLevel: number
}

/**
 * 列主元高斯-约当消元，求解 A X = B
 * A: n×n，B: n×m，返回 X: n×m
 */
function solveLinearSystem(A: number[][], B: number[][]): number[][] {
  const n = A.length
  const m = B[0].length
  const width = n + m
  const mat: number[][] = A.map((row, i) => row.concat(B[i]))
  for (let col = 0; col < n; col++) {
    let pivot = col
    let maxAbs = Math.abs(mat[col][col])
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(mat[r][col])
      if (v > maxAbs) {
        maxAbs = v
        pivot = r
      }
    }
    if (pivot !== col) {
      const tmp = mat[col]
      mat[col] = mat[pivot]
      mat[pivot] = tmp
    }
    const pivotVal = mat[col][col]
    if (pivotVal === 0) continue
    const invPivot = 1 / pivotVal
    for (let c = col; c < width; c++) mat[col][c] *= invPivot
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = mat[r][col]
      if (factor === 0) continue
      for (let c = col; c < width; c++) mat[r][c] -= factor * mat[col][c]
    }
  }
  return mat.map(row => row.slice(n))
}

/**
 * 计算/读取某个 (itemLevel, enhanceLevel, protectLevel, escapeLevel) 下的强化期望矩阵缓存。
 * 转移矩阵只与 itemLevel 有关，与 originLevel 无关，因此多个 originLevel 共享同一次求解。
 */
export function getEnhancelateResult(
  item: ItemDetail,
  enhanceLevel: number,
  originLevel: number,
  escapeLevel: number,
  protectLevel: number
): EnhancelateResult {
  const params = {
    enhanceLevel,
    protectLevel,
    itemLevel: item.itemLevel,
    escapeLevel
  }
  let cache = getEnhancelateCache(params)
  if (!cache) {
    cache = createEnhancelateMatrixCache(item, enhanceLevel, protectLevel, escapeLevel)
    setEnhancelateCache(params, cache)
  }
  return cache.getResult(originLevel)
}

function createEnhancelateMatrixCache(
  item: ItemDetail,
  enhanceLevel: number,
  protectLevel: number,
  escapeLevel: number
): { getResult: (originLevel: number) => EnhancelateResult } {
  const targetLevel = enhanceLevel
  const offset = escapeLevel + 1
  const size = targetLevel - offset
  const results: Record<number, EnhancelateResult> = {}

  if (size <= 0) {
    return {
      getResult: () => ({ actions: 0, protects: 0, targetRate: 0, leapRate: 0, escapeRate: 0, exp: 0 })
    }
  }

  const { success: successEnhance, levelUp, levelLeap, fail: failRate } = getEnhanceRateTable(item, targetLevel)

  // 构造 A = I - P_sub（删除 escapeLevel+1 之前的行列）
  const A: number[][] = Array.from({ length: size }, () => new Array<number>(size).fill(0))
  for (let i = 0; i < size; i++) A[i][i] = 1
  for (let i = 0; i < targetLevel; i++) {
    const row = i - offset
    if (row < 0) continue
    if (i < targetLevel - 1) {
      const col = i + 1 - offset
      if (col >= 0 && col < size) A[row][col] -= levelUp[i]
    }
    if (i < targetLevel - 2) {
      const col = i + 2 - offset
      if (col >= 0 && col < size) A[row][col] -= levelLeap[i]
    }
    const failTarget = i >= protectLevel ? i - 1 : 0
    const failCol = failTarget - offset
    if (failCol >= 0 && failCol < size) A[row][failCol] -= failRate[i]
  }

  // 5 个右端向量：期望次数、期望经验、垫子期望、以及逆矩阵最后两列
  const B: number[][] = Array.from({ length: size }, () => new Array<number>(5).fill(0))
  for (let r = 0; r < size; r++) {
    const level = r + offset
    const sr = successEnhance[level]
    B[r][0] = 1
    B[r][1] = (sr + 0.1 * (1 - sr)) * getEnhancementExp(item, level)
    B[r][2] = level >= protectLevel ? failRate[level] : 0
  }
  if (size > 1) B[size - 2][3] = 1
  B[size - 1][4] = 1

  const X = solveLinearSystem(A, B)
  const leapPrev = targetLevel >= 2 ? levelLeap[targetLevel - 2] : 0
  const upLast = levelUp[targetLevel - 1]
  const leapLast = levelLeap[targetLevel - 1]

  return {
    getResult: (originLevel: number) => {
      const cached = results[originLevel]
      if (cached) return cached
      const row = originLevel - offset
      if (row < 0 || row >= size) {
        const fallback = { actions: 0, protects: 0, targetRate: 0, leapRate: 0, escapeRate: 0, exp: 0 }
        results[originLevel] = fallback
        return fallback
      }
      const actions = X[row][0]
      const exp = X[row][1]
      const protects = X[row][2]
      const targetRate = leapPrev * (size > 1 ? X[row][3] : 0) + upLast * X[row][4]
      const leapRate = leapLast * X[row][4]
      let escapeRate = 1 - targetRate - leapRate
      escapeRate = Math.abs(escapeRate) < 1e-10 ? 0 : escapeRate
      const result = { actions, protects, targetRate, leapRate, escapeRate, exp }
      results[originLevel] = result
      return result
    }
  }
}

/**
 * 强化+分解
 */
export class EnhanceCalculator extends Calculator {
  get className() {
    return "EnhanceCalculator"
  }

  protectLevel: number
  originLevel: number
  escapeLevel: number
  protectionItem: IngredientWithPrice
  constructor(config: EnhanceCalculatorConfig) {
    super({ project: `${getTrans("强化")}+${config.enhanceLevel}`, action: "enhancing", ...config })
    this.enhanceLevel = config.enhanceLevel!
    this.protectLevel = config.protectLevel
    this.originLevel = config.originLevel ?? 0
    this.escapeLevel = config.escapeLevel ?? -1
    let protectionList = [{
      hrid: super.item.hrid,
      count: 1,
      marketPrice: getPriceOf(super.item.hrid).ask
    }]
    if (super.item.protectionItemHrids) {
      protectionList = super.item.protectionItemHrids!.map(hrid => ({
        hrid,
        count: 1,
        marketPrice: getPriceOf(hrid).ask
      }))
    }
    const list = super.handlePrice(
      protectionList.concat([{
        hrid: "/items/mirror_of_protection",
        count: 1,
        marketPrice: getPriceOf("/items/mirror_of_protection").ask
      }]),
      [],
      "ask"
    )
    this.protectionItem = list.reduce((min, item) => {
      if (min.price === -1) {
        return item
      }
      if (item.price === -1) {
        return min
      }
      return (item.price < min.price) ? item : min
    }, list[0])
  }

  get timeCost() {
    return getEnhanceTimeCost() / this.speed
  }

  get speed() {
    return super.speed + Math.max(0, this.playerLevel - this.actionLevel) * 0.01
  }

  get efficiency() {
    return 1
  }

  _ingredientList?: Ingredient[]
  get ingredientList(): Ingredient[] {
    if (!this._ingredientList) {
      // 为了与Calculator的设计理念一致，这里需要将成本和收益转换为单次成本和单次收益
      const { actions, protects } = this.enhancelate()
      this._ingredientList = [
        // 本体
        {
          hrid: this.item.hrid,
          count: 1 / actions,
          marketPrice: getPriceOf(this.item.hrid, this.originLevel).ask,
          level: this.originLevel
        },
        // 垫子
        {
          hrid: this.protectionItem.hrid,
          count: protects / actions,
          marketPrice: this.protectionItem.marketPrice
        }
      ].concat(
        // 强化材料
        this.item.enhancementCosts!.map(item => ({
          hrid: item.itemHrid,
          count: item.count,
          marketPrice: getPriceOf(item.itemHrid).ask
        }))
      )

      this._ingredientList = this._ingredientList.concat(getTeaIngredientList(this))
    }
    return this._ingredientList
  }

  _targetRate?: number
  get targetRate() {
    return this._targetRate
  }

  _productList?: Product[]
  get productList(): Product[] {
    if (!this._productList) {
      // 为了与Calculator的设计理念一致，这里需要将成本和收益转换为单次成本和单次收益
      const { actions, escapeRate, targetRate, leapRate } = this.enhancelate()
      // 暂不计算最终祝福茶狗叫的额外收益
      const successRate = targetRate + leapRate
      this._targetRate = successRate

      this._productList = [
      // 强化后的本体
        {
          hrid: this.item.hrid,
          count: 1 / actions * successRate,
          marketPrice: getPriceOf(this.item.hrid, this.enhanceLevel).bid,
          level: this.enhanceLevel
        }
      ]

      // 如果有逃逸可能，则加上逃逸的收益
      if (escapeRate > 0) {
        this._productList.push({
          hrid: this.item.hrid,
          count: 1 / actions * escapeRate,
          marketPrice: getPriceOf(this.item.hrid, this.realEscapeLevel).bid,
          level: this.realEscapeLevel
        })
      }

      this._productList = this._productList.concat(getEnhancingRareDropTable(this.item, getEnhanceTimeCost()).map(drop => ({
        hrid: drop.itemHrid,
        rate: drop.dropRate * (1 + this.rareRatio),
        count: (drop.minCount + drop.maxCount) / 2,
        marketPrice: getPriceOf(drop.itemHrid).bid
      }))).concat(getEnhancingEssenceDropTable(this.item, getEnhanceTimeCost()).map(drop => ({
        hrid: drop.itemHrid,
        count: (drop.minCount + drop.maxCount) / 2,
        rate: drop.dropRate * (1 + this.essenceRatio),
        marketPrice: getPriceOf(drop.itemHrid).bid
      })))
    }
    return this._productList
  }

  get profitable(): boolean {
    return !!this.item.enhancementCosts && this.maxProfitApproximate > 0
  }

  get available(): boolean {
    return !!this.item.enhancementCosts
      && this.originLevel < this.enhanceLevel
      && this.escapeLevel < this.originLevel
      && this.protectLevel <= this.enhanceLevel
  }

  get isEnhance(): boolean {
    return !!this.item.enhancementCosts
  }

  get actionLevel(): number {
    return this.item.itemLevel
  }

  get exp(): number {
    const { exp, actions } = this.enhancelate()
    const totalExp = exp * (1 + getBuffOf(this.action, "Experience"))
    return totalExp / actions
  }

  run() {
    super.run()
    // 0->1 的成功率显示出来
    const successRate = this.successRateEnhance(getGameDataApi().enhancementLevelSuccessRateTable[0])
    this.result.successRate = successRate
    this.result.successRateFormat = Format.percent(successRate)
    this.result.targetRateFormat = Format.percent(this.targetRate!)
    return this
  }

  get realEscapeLevel() {
    if (this.escapeLevel === -1) {
      return -1
    }
    /**
     * 当保护等级大于等于逃逸等级+1时
     * 如果此时装备低于保护等级，则失败会掉到0级，不会在逃逸等级逃逸
     */
    return this.protectLevel > this.escapeLevel + 1 ? 0 : this.escapeLevel
  }

  // #region 项目特有属性

  /**
   * 预估强化->分解最大利润
   * 最大利润小于0时，不可用
   */
  _maxProfitApproximate?: number
  /** 可选的共享分解计算器，用于批量计算时避免重复构造 */
  decomposeCalOverride?: DecomposeCalculator
  get maxProfitApproximate() {
    if (this._maxProfitApproximate !== undefined) {
      return this._maxProfitApproximate
    }
    const decomposeCal = this.decomposeCalOverride ?? new DecomposeCalculator({
      hrid: this.item.hrid,
      /** 催化剂 1普通 2主要催化剂 */
      catalystRank: 2,
      enhanceLevel: this.enhanceLevel
    })
    if (!decomposeCal.available) {
      this._maxProfitApproximate = -1
      return this._maxProfitApproximate
    }
    const { actions } = this.enhancelate()

    // 以完整消耗一个初始装备为单位计算利润
    const cost = this.ingredientListWithPrice.reduce((acc, item) => acc + item.price * item.count * actions, 0)
    const income = this.productListWithPrice.slice(1).reduce((acc, item) => acc + item.price * item.count * actions * (item.rate || 1), 0)

    const decomposeIncome = decomposeCal.successRate * decomposeCal.productListWithPrice.reduce((acc, item) => acc + item.price * item.count * (item.rate || 1), 0)
    const decomposeCost = decomposeCal.ingredientListWithPrice.slice(1).reduce((acc, item) => acc + item.price * item.count, 0)
    this._maxProfitApproximate = (decomposeIncome * (this._targetRate || 1) + income) * 0.98 - cost - decomposeCost * (this._targetRate || 1)
    return this._maxProfitApproximate
  }

  /**
   * 用马尔科夫链计算从originLevel级强化到目标等级的期望次数
   * 其中protectLevel表示从几级开始保护，如果使用保护道具，则失败只会下降1级，否则会下降到0级
   * escapeLevel表示降到几级就逃跑，逃跑后不会再强化
   */
  enhancelate(): EnhancelateResult {
    return getEnhancelateResult(this.item, this.enhanceLevel, this.originLevel, this.escapeLevel, this.protectLevel)
  }

  successRateEnhance(rate: number): number {
    return rate * (1 + getEnhanceSuccessRatio(this.item))
  }

  levelUpRate(rate: number): number {
    const successRate = this.successRateEnhance(rate) * (1 - getBuffOf(this.action, "Blessed"))
    return Math.min(1, successRate)
  }

  levelLeapRate(rate: number): number {
    return this.successRateEnhance(rate) * getBuffOf(this.action, "Blessed")
  }

  failRate(rate: number): number {
    return 1 - this.successRateEnhance(rate)
  }

  // #endregion
}

/** 强化的每级概率表（已计入强化成功率加成与祝福茶跳级） */
export interface EnhanceRateTable {
  /** 计入加成后的成功率 */
  success: number[]
  /** 成功且不跳级时升级 1 级的概率 */
  levelUp: number[]
  /** 跳升 2 级的概率 */
  levelLeap: number[]
  /** 失败概率 */
  fail: number[]
}

export function getEnhanceRateTable(item: ItemDetail, targetLevel: number): EnhanceRateTable {
  const successRateTable = getGameDataApi().enhancementLevelSuccessRateTable
  const successRatio = getEnhanceSuccessRatio(item)
  const blessed = getBuffOf("enhancing", "Blessed")
  const success: number[] = []
  const levelUp: number[] = []
  const levelLeap: number[] = []
  const fail: number[] = []
  for (let i = 0; i < targetLevel; i++) {
    const sr = (successRateTable[i] ?? 0) * (1 + successRatio)
    success.push(sr)
    levelUp.push(Math.min(1, sr * (1 - blessed)))
    levelLeap.push(sr * blessed)
    fail.push(1 - sr)
  }
  return { success, levelUp, levelLeap, fail }
}

// #region 成本分布（蒙特卡洛）

export interface EnhanceSimulationOptions {
  hrid: string
  enhanceLevel: number
  originLevel: number
  escapeLevel: number
  protectLevel: number
  /** 每次行动的材料费 */
  matCostPerAction: number
  /** 每次行动折算的工时费 */
  hourlyPerAction: number
  /** 每个保护物的价格 */
  protectCost: number
  /** 初始物品成本 */
  itemCost: number
  /** 总成本系数（溢价率 / 税率） */
  multiplier: number
  /** 模拟次数 */
  samples?: number
}

export interface EnhanceCostSimulation {
  /** 实际模拟次数，0 表示无法模拟 */
  samples: number
  /** 升序排列的每轮总成本，可直接取分位 */
  costs: number[]
  /** 平均总成本 */
  mean: number
  /** 平均行动次数 */
  actions: number
  /** 平均保护物消耗 */
  protects: number
  /** 达成目标等级的比例 */
  successRate: number
}

const DEFAULT_SIMULATION_SAMPLES = 10000
/** 单轮模拟的行动次数上限，防止成功率极低时陷入长循环 */
const MAX_SIMULATION_ACTIONS = 100000
/** 每次统计的总步数预算：期望次数越高样本越少，保证高等级/低成功率下也不卡顿 */
const SIMULATION_STEP_BUDGET = 2000000
const MIN_SIMULATION_SAMPLES = 150

/** 固定种子的伪随机数，保证同样的输入得到同样的分布 */
function mulberry32(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashString(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/**
 * 蒙特卡洛模拟一次完整强化过程的总成本分布
 */
export function simulateEnhanceCost(options: EnhanceSimulationOptions): EnhanceCostSimulation {
  const empty: EnhanceCostSimulation = { samples: 0, costs: [], mean: 0, actions: 0, protects: 0, successRate: 0 }
  const item = getItemDetailOf(options.hrid)
  const target = options.enhanceLevel
  if (!item || !item.enhancementCosts || target <= options.originLevel) {
    return empty
  }
  // 期望次数越高（保护等级过高导致频繁跌回）时自动减少样本数，使单次统计耗时保持稳定
  const expectedActions = getEnhancelateResult(item, target, options.originLevel, options.escapeLevel, options.protectLevel).actions
  const sampleLimit = Number.isFinite(expectedActions) && expectedActions > 0
    ? Math.floor(SIMULATION_STEP_BUDGET / expectedActions)
    : DEFAULT_SIMULATION_SAMPLES
  const samples = Math.max(
    MIN_SIMULATION_SAMPLES,
    Math.min(Math.floor(options.samples ?? DEFAULT_SIMULATION_SAMPLES), sampleLimit)
  )
  const rates = getEnhanceRateTable(item, target)
  const seed = hashString(`${options.hrid}|${target}|${options.originLevel}|${options.escapeLevel}|${options.protectLevel}`)
  const random = mulberry32(seed)
  const costs = new Array<number>(samples)
  let totalCost = 0
  let totalActions = 0
  let totalProtects = 0
  let successCount = 0
  // 循环内的量全部提到局部变量，减少逐次属性读取
  const actionCost = options.matCostPerAction + options.hourlyPerAction
  const originLevel = options.originLevel
  const escapeLevel = options.escapeLevel
  const protectLevel = options.protectLevel
  const protectCost = options.protectCost
  const itemCost = options.itemCost
  const multiplier = options.multiplier
  const levelUp = rates.levelUp
  const levelLeap = rates.levelLeap

  for (let sample = 0; sample < samples; sample++) {
    let level = originLevel
    let spend = 0
    let actions = 0
    let protects = 0
    while (level < target && level > escapeLevel) {
      if (actions >= MAX_SIMULATION_ACTIONS) {
        break
      }
      actions++
      spend += actionCost
      const value = random()
      const leap = levelLeap[level]
      const up = levelUp[level]
      if (value < leap) {
        level = Math.min(target, level + 2)
      } else if (value < leap + up) {
        level++
      } else if (level >= protectLevel) {
        protects++
        spend += protectCost
        level--
      } else {
        level = 0
      }
    }
    if (level >= target) {
      successCount++
    }
    const cost = (spend + itemCost) * multiplier
    costs[sample] = cost
    totalCost += cost
    totalActions += actions
    totalProtects += protects
  }

  costs.sort((a, b) => a - b)
  return {
    samples,
    costs,
    mean: totalCost / samples,
    actions: totalActions / samples,
    protects: totalProtects / samples,
    successRate: successCount / samples
  }
}

/** 取升序数组的分位数 */
export function getQuantile(sortedValues: number[], quantile: number): number {
  if (!sortedValues.length) {
    return 0
  }
  const index = Math.round((sortedValues.length - 1) * Math.min(1, Math.max(0, quantile)))
  return sortedValues[index]
}

/** 预算之内完成强化的样本比例 */
export function getBudgetRate(sortedCosts: number[], budget: number): number {
  if (!sortedCosts.length) {
    return 0
  }
  let low = 0
  let high = sortedCosts.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (sortedCosts[mid] <= budget) {
      low = mid + 1
    } else {
      high = mid
    }
  }
  return low / sortedCosts.length
}

// #endregion
