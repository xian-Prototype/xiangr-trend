/**
 * 主线程 / Worker 两侧共用的游戏数据绑定点。
 * vendor 计算模块在导入时读取这里的快照，因此调用方必须先 bindGameData 再动态导入
 * 计算模块（见 src/tools/vendor/load.ts 与 skillingWorker.js）。
 */
let boundGameData = null

export function bindGameData(data) {
  boundGameData = data || null
}

export function getBoundGameData() {
  return boundGameData
}
