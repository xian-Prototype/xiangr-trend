/**
 * 用游戏页面导出的 client-data.json 重建 public/data/data.json。
 *
 * 用法：
 *   1. 在已登录的游戏页面控制台运行 scripts/dump-full-client-data.js，下载 client-data.json
 *   2. 把文件放到 scripts/data/client-data.json
 *   3. npm run sync:game-data
 *
 * 只做一件事：把整份数据表原样写成 public/data/data.json（2 空格缩进），
 * 并打印版本与新增物品/动作清单，便于确认同步结果。
 */
import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { resolve } from "node:path"

const ROOT = resolve(import.meta.dirname, "..")
const SOURCE = resolve(ROOT, "scripts/data/client-data.json")
const TARGET = resolve(ROOT, "public/data/data.json")
const ITEMS = resolve(ROOT, "public/data/items.json")

/** 缺任何一张表都说明导出不完整，直接终止，避免写坏线上数据 */
const REQUIRED_KEYS = [
  "itemDetailMap",
  "actionDetailMap",
  "itemCategoryDetailMap",
  "levelExperienceTable",
  "skillDetailMap",
  "equipmentTypeDetailMap"
]

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"))
}

function describe(mapName, map) {
  return `${mapName}: ${Object.keys(map || {}).length}`
}

async function main() {
  if (!existsSync(SOURCE)) {
    console.error(`缺少 ${SOURCE}`)
    console.error("请先在已登录的游戏页面控制台运行 scripts/dump-full-client-data.js，把下载到的文件放到 scripts/data/client-data.json")
    process.exit(1)
  }

  const next = await readJson(SOURCE)
  const missing = REQUIRED_KEYS.filter((key) => !next[key] || typeof next[key] !== "object")
  if (missing.length > 0) {
    console.error(`client-data.json 缺少必要数据表：${missing.join(", ")}`)
    process.exit(1)
  }

  const current = existsSync(TARGET) ? await readJson(TARGET) : {}
  const currentItems = current.itemDetailMap || {}
  const nextItems = next.itemDetailMap
  const added = Object.keys(nextItems).filter((hrid) => !currentItems[hrid])
  const removed = Object.keys(currentItems).filter((hrid) => !nextItems[hrid])

  console.log(`旧数据版本：${current.gameVersion || "(无)"}  物品 ${Object.keys(currentItems).length}`)
  console.log(`新数据版本：${next.gameVersion || "(无)"}  物品 ${Object.keys(nextItems).length}`)
  console.log(describe("动作表", next.actionDetailMap))
  console.log(describe("分类表", next.itemCategoryDetailMap))
  console.log(`新增物品 ${added.length} 件${added.length > 0 ? "：" + added.slice(0, 20).join(", ") : ""}`)
  if (added.length > 20) {
    console.log(`  ……另有 ${added.length - 20} 件`)
  }
  if (removed.length > 0) {
    console.log(`移除物品 ${removed.length} 件：${removed.slice(0, 20).join(", ")}`)
  }

  await writeFile(TARGET, `${JSON.stringify(next, null, 2)}\n`, "utf8")
  console.log(`已写入 ${TARGET}`)

  if (existsSync(ITEMS)) {
    const catalog = await readJson(ITEMS)
    const catalogKeys = Object.keys(catalog.items || {})
    const notInCatalog = Object.keys(nextItems).filter((hrid) => !catalog.items[hrid])
    console.log(`items.json：${catalog.version}  物品 ${catalogKeys.length}`)
    if (notInCatalog.length > 0) {
      console.log(`提示：有 ${notInCatalog.length} 个新物品还没进 items.json，需要再跑 npm run sync:data 与 sync:locales`)
    }
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
