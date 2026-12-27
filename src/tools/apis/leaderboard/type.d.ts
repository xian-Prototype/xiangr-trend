export interface Sort {
  prop?: string
  order?: "ascending" | "descending" | null
}
import type Calculator from "@/tools/calculator"

export interface RequestData {
  /** 当前页码 */
  currentPage: number
  /** 查询条数 */
  size: number
  /** 查询参数：名称 */
  name?: string
  /** 查询参数：项目 */
  project?: string
  /** 查询参数：利润率% */
  profitRate?: number
  /** 查询参数：排除装备 */
  banEquipment?: boolean
  enhanposer?: boolean
  sort?: Sort
  actionLevel?: number
  /** 使用导入的角色快照（装备、等级、成就、房屋等）重新计算 */
  personalized?: boolean
  /** 隐藏要求等级高于当前职业等级的行动（计入饮料等级加成与要求变化） */
  hideInaccessible?: boolean
}

export type ResponseData = ApiResponseData<{
  list: LeaderboardData[]
  total: number
}>

export interface LeaderboardData {
  calculator: Calculator
  // todo
  calculatorList?: Calculator[]
  resultList?: any[]
  workMultiplier?: number[]

  hrid: string
  name: string
  project: string
  successRate: number
  costPH: number
  consumePH: number
  gainPH: number
  incomePH: number
  profitPH: number
  profitRate: number

  costPHFormat: string
  incomePHFormat: string
  profitPHFormat: string
  profitPDFormat: string
  profitRateFormat: string
  efficiencyFormat: string
  timeCostFormat: string
  successRateFormat: string

}
