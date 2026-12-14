/** 折线平滑：单调三次 Hermite 插值（Fritsch–Carlson），不会越过数据极值 */

export interface Point {
  x: number
  y: number
}

export function monotonePath(points: Point[]) {
  const n = points.length
  if (n === 0) {
    return ""
  }
  if (n === 1) {
    return `M${round(points[0].x)} ${round(points[0].y)}`
  }
  if (n === 2) {
    return `M${round(points[0].x)} ${round(points[0].y)}L${round(points[1].x)} ${round(points[1].y)}`
  }

  // 每段的差商
  const delta: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1].x - points[i].x
    delta.push(dx === 0 ? 0 : (points[i + 1].y - points[i].y) / dx)
  }

  // 各节点处的切线斜率
  const slope: number[] = [delta[0]]
  for (let i = 1; i < n - 1; i++) {
    slope.push(delta[i - 1] * delta[i] <= 0 ? 0 : (delta[i - 1] + delta[i]) / 2)
  }
  slope.push(delta[n - 2])

  // 限制斜率，保证单调
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) {
      slope[i] = 0
      slope[i + 1] = 0
      continue
    }
    const a = slope[i] / delta[i]
    const b = slope[i + 1] / delta[i]
    const h = Math.hypot(a, b)
    if (h > 3) {
      const t = 3 / h
      slope[i] = t * a * delta[i]
      slope[i + 1] = t * b * delta[i]
    }
  }

  let d = `M${round(points[0].x)} ${round(points[0].y)}`
  for (let i = 0; i < n - 1; i++) {
    const dx = points[i + 1].x - points[i].x
    const c1x = points[i].x + dx / 3
    const c1y = points[i].y + (slope[i] * dx) / 3
    const c2x = points[i + 1].x - dx / 3
    const c2y = points[i + 1].y - (slope[i + 1] * dx) / 3
    d += `C${round(c1x)} ${round(c1y)},${round(c2x)} ${round(c2y)},${round(points[i + 1].x)} ${round(points[i + 1].y)}`
  }
  return d
}

function round(value: number) {
  return Math.round(value * 100) / 100
}
