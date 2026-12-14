/**
 * 物品雪碧图按需调度
 * 文件有数 MB，首屏不急着拉取：等首屏渲染完成后的空闲时间再挂载，
 * 全站只调度一次，列表里成百上千个图标共用同一个标记
 */
export const spriteReady = ref(false)

let scheduled = false

export function ensureSprite() {
  if (scheduled || spriteReady.value) {
    return
  }
  scheduled = true
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => {
      spriteReady.value = true
    }, { timeout: 1500 })
  } else {
    window.setTimeout(() => {
      spriteReady.value = true
    }, 600)
  }
}
