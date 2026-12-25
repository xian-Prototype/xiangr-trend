/**
 * 异常报价识别与修正
 *
 * 市场上偶尔会出现人为抬价/压价的孤立挂单（例如把卖价挂到正常值的数万倍），
 * 这类数据一天只有一个点，直接画进曲线会把整段行情压平，顶部的“当前报价”
 * 也会显示成天文数字。这里用邻居中位数做基准判掉异常点，再用相邻的可信点
 * 估计该时刻的真实价格。
 *
 * 首尾两端同样参与判定：最新点恰好是异常报价时（数据还没到下一个快照），
 * 只有一侧有邻居，此时用最近一个可信点的报价作为估计值。
 */

export type PriceSeriesKey = "ask" | "bid"

export interface PriceSample {
  t: number
  /** 原始报价，0 表示该时刻没有报价 */
  raw: number
  /** 绘图取值：正常点等于原始报价，异常点替换为估计值 */
  value: number
  /** 异常点的估计值，正常点为 null */
  estimate: number | null
  /** 异常方向：up 抬价、down 压价、空字符串为正常 */
  spike: "" | "up" | "down"
}

/** 与邻居中位数偏离 2.4 倍以上才视为可疑报价 */
const SPIKE_LOG_RATIO = Math.log(2.4)
/** 取样窗口：前后各 4 个点，连续异常时也不会互相抬高基准 */
const SPIKE_WINDOW = 4
/** 长窗口：前后各 24 个点，用来判断可疑报价是否只是回到更大范围内的正常水平 */
const SPIKE_WIDE_WINDOW = 24
/** 判定轮次上限：异常集合不再变化就提前结束 */
const SPIKE_PASSES = 3
/** 同一价位的容差：一段报价的最高与最低值在此倍数以内才算“同一个价位” */
const RUN_LEVEL_RATIO = 1.2
/** 持续异常的最长认定时长：超过后视为新的正常价位，只标记前 12 小时 */
const RUN_MAX_SECONDS = 12 * 60 * 60

function median(list: number[]) {
  if (list.length === 0) {
    return 0
  }
  const sorted = [...list].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/**
 * 识别孤立的高低报价：先取前后邻居的中位数作为基准，偏离超过 2.4 倍、
 * 且超出该序列自身波动（MAD）6 倍时判定为脏数据。
 * 每轮的邻居池会剔除上一轮判出的异常点：大额挂单若在窗口内占比过半，
 * 中位数会被抬到异常一侧、把正常报价反判成异常，剔除后基准回正即可自动撤销。
 */
function detectSpikes(samples: PriceSample[], indexes: number[]) {
  let spikes = new Set<number>()
  if (indexes.length < 5) {
    return spikes
  }
  for (let pass = 0; pass < SPIKE_PASSES; pass++) {
    const logs = new Map<number, number>()
    indexes.forEach((index, position) => {
      const neighbors: number[] = []
      for (let offset = 1; offset <= SPIKE_WINDOW; offset++) {
        const before = indexes[position - offset]
        const after = indexes[position + offset]
        if (before !== undefined && !spikes.has(before)) {
          neighbors.push(samples[before]!.raw)
        }
        if (after !== undefined && !spikes.has(after)) {
          neighbors.push(samples[after]!.raw)
        }
      }
      // 邻居太少说明附近异常过于密集，此时基准不可信，保持上一轮的结论
      if (neighbors.length < 2) {
        return
      }
      const reference = median(neighbors)
      if (reference <= 0) {
        return
      }
      logs.set(index, Math.log(samples[index]!.raw / reference))
    })
    const deviations = [...logs.values()]
    if (deviations.length < 3) {
      break
    }
    const center = median(deviations)
    const noise = median(deviations.map(value => Math.abs(value - center)))
    const threshold = Math.max(SPIKE_LOG_RATIO, noise * 6)
    const next = new Set<number>()
    logs.forEach((value, index) => {
      if (Math.abs(value - center) >= threshold) {
        next.add(index)
      }
    })
    // 本轮未参与判定的点沿用上一轮结论，避免因跳过而被误撤销
    spikes.forEach((index) => {
      if (!logs.has(index)) {
        next.add(index)
      }
    })
    if (next.size === spikes.size && [...next].every(index => spikes.has(index))) {
      break
    }
    spikes = next
  }
  return spikes
}

/**
 * 长窗口否决：一段持续的低价/高价会把局部基准钉在异常一侧（判定窗口只回看 4 个点），
 * 此后真正回到原价位的一两个点反而会被判成抬价/压价。
 * 只要该点与前后各 24 个可信点的中位数仍在 2.4 倍以内，说明它只是回到更大范围里的
 * 正常水平，撤销标记；孤立的极端报价与长窗口基准同样相差巨大，不受影响。
 */
function rejectNormalLevels(samples: PriceSample[], indexes: number[], spikes: Set<number>) {
  if (spikes.size === 0) {
    return spikes
  }
  const kept = new Set<number>()
  spikes.forEach((index) => {
    const position = indexes.indexOf(index)
    const neighbors: number[] = []
    for (let offset = 1; offset <= SPIKE_WIDE_WINDOW; offset++) {
      const before = indexes[position - offset]
      const after = indexes[position + offset]
      if (before !== undefined && !spikes.has(before)) {
        neighbors.push(samples[before]!.raw)
      }
      if (after !== undefined && !spikes.has(after)) {
        neighbors.push(samples[after]!.raw)
      }
    }
    // 长窗口邻居太少时基准不可信，保持原判定
    if (neighbors.length < 2) {
      kept.add(index)
      return
    }
    const reference = median(neighbors)
    if (reference <= 0) {
      kept.add(index)
      return
    }
    if (Math.abs(Math.log(samples[index]!.raw / reference)) >= SPIKE_LOG_RATIO) {
      kept.add(index)
    }
  })
  return kept
}

/**
 * 持续异常段：一段时间被同一笔恶意挂单占据时，段内各点互为邻居、局部基准被一起拉走，
 * 局部判定只会标出起点的过渡点，后面整段反被当成正常报价（例如连续数小时的低价买单）。
 * 这里把“最高最低相差不超过 1.2 倍”的连续报价合并成段，再拿段外邻居的中位数做基准：
 * 整段偏离基准 2.4 倍以上即判为异常段，段内从起点算起 12 小时以内的点全部标记；
 * 超过 12 小时说明该价位已经成为新的常态，只保留前 12 小时的标记。
 */
function detectPersistentRuns(samples: PriceSample[], indexes: number[], spikes: Set<number>) {
  const runs: Array<{ start: number, end: number }> = []
  let current: { start: number, end: number, low: number, high: number } | null = null
  for (const index of indexes) {
    const raw = samples[index]!.raw
    if (!current) {
      current = { start: index, end: index, low: raw, high: raw }
      continue
    }
    const low = Math.min(current.low, raw)
    const high = Math.max(current.high, raw)
    if (high / low <= RUN_LEVEL_RATIO) {
      current.end = index
      current.low = low
      current.high = high
      continue
    }
    runs.push({ start: current.start, end: current.end })
    current = { start: index, end: index, low: raw, high: raw }
  }
  if (current) {
    runs.push({ start: current.start, end: current.end })
  }

  runs.forEach((run) => {
    const startPosition = indexes.indexOf(run.start)
    const endPosition = indexes.indexOf(run.end)
    // 孤立的一个点交给局部判定，段内取值不足以构成“一段”
    if (endPosition - startPosition < 1) {
      return
    }
    const values: number[] = []
    for (let cursor = startPosition; cursor <= endPosition; cursor++) {
      values.push(samples[indexes[cursor]!]!.raw)
    }
    // 段首必须相对紧邻的上一个报价是跳变：缓慢下跌到新低再横盘属于真实行情，
    // 它前面每个点只跌了一小截，不能当成一段被恶意压价的报价
    const previousIndex = indexes[startPosition - 1]
    if (previousIndex === undefined) {
      return
    }
    const firstRaw = samples[run.start]!.raw
    const previousRaw = samples[previousIndex]!.raw
    if (Math.max(firstRaw, previousRaw) / Math.min(firstRaw, previousRaw) < 2.4) {
      return
    }
    const before: number[] = []
    for (let cursor = startPosition - 1; cursor >= 0 && before.length < SPIKE_WIDE_WINDOW; cursor--) {
      const index = indexes[cursor]!
      if (!spikes.has(index)) {
        before.push(samples[index]!.raw)
      }
    }
    const after: number[] = []
    for (let cursor = endPosition + 1; cursor < indexes.length && after.length < SPIKE_WIDE_WINDOW; cursor++) {
      const index = indexes[cursor]!
      if (!spikes.has(index)) {
        after.push(samples[index]!.raw)
      }
    }
    const neighbors = [...before, ...after]
    if (neighbors.length < 2) {
      return
    }
    const reference = median(neighbors)
    if (reference <= 0) {
      return
    }
    // 整段都停留在同一价位但没偏离外面的基准，属于正常行情
    if (Math.max(median(values), reference) / Math.min(median(values), reference) < 2.4) {
      return
    }
    // 12 小时以内标记为异常，超过的部分视为新常态并从异常集合中撤销
    const startTime = samples[run.start]!.t
    for (let cursor = startPosition; cursor <= endPosition; cursor++) {
      const index = indexes[cursor]!
      if (samples[index]!.t - startTime > RUN_MAX_SECONDS) {
        spikes.delete(index)
        continue
      }
      spikes.add(index)
    }
  })
  return spikes
}

/**
 * 异常点用前后最近的可信点做时间加权线性插值；连续异常一并修正。
 * 端点上只有一侧可信点，用该点报价作为估计值（等于把曲线接平），
 * 这样最新快照是异常报价时也不会显示成天文数字。
 */
function estimateSpikes(samples: PriceSample[], indexes: number[], spikes: Set<number>) {
  spikes.forEach((index) => {
    const position = indexes.indexOf(index)
    let prev: number | undefined
    for (let cursor = position - 1; cursor >= 0; cursor--) {
      if (!spikes.has(indexes[cursor]!)) {
        prev = indexes[cursor]
        break
      }
    }
    let next: number | undefined
    for (let cursor = position + 1; cursor < indexes.length; cursor++) {
      if (!spikes.has(indexes[cursor]!)) {
        next = indexes[cursor]
        break
      }
    }
    // 两侧都没有可信点（整段都是异常），无法估计，保留原始报价
    if (prev === undefined && next === undefined) {
      return
    }
    let estimate: number
    if (prev === undefined || next === undefined) {
      estimate = samples[(prev ?? next)!]!.raw
    }
    else {
      const left = samples[prev]!
      const right = samples[next]!
      const span = right.t - left.t
      const ratio = span > 0 ? (samples[index]!.t - left.t) / span : 0.5
      estimate = left.raw + (right.raw - left.raw) * Math.min(Math.max(ratio, 0), 1)
    }
    const sample = samples[index]!
    if (Math.abs(sample.raw - estimate) < 1e-6) {
      return
    }
    sample.estimate = estimate
    sample.value = estimate
    sample.spike = sample.raw > estimate ? "up" : "down"
  })
}

/** 对一条报价序列做异常识别，返回带修正取值的样本 */
export function analyzePriceSeries(points: { t: number, ask: number, bid: number }[], key: PriceSeriesKey): PriceSample[] {
  const samples: PriceSample[] = points.map((point) => {
    const raw = point[key] > 0 ? point[key] : 0
    return { t: point.t, raw, value: raw, estimate: null, spike: "" }
  })
  const indexes: number[] = []
  samples.forEach((sample, index) => {
    if (sample.raw > 0) {
      indexes.push(index)
    }
  })
  const spikes = detectPersistentRuns(samples, indexes, rejectNormalLevels(samples, indexes, detectSpikes(samples, indexes)))
  estimateSpikes(samples, indexes, spikes)
  return samples
}
