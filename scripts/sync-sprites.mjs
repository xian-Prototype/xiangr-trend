/**
 * 重建 public/sprites/items.svg
 *
 * 数据来源：官方 Web 客户端的物品雪碧图
 *   https://www.milkywayidle.com/static/media/items_sprite.<hash>.svg
 * 哈希每次发版都会变，所以先从官方主分块里解析出当前文件名。
 *
 * 只保留本站需要的图标：public/data/items.json 里的可交易物品，
 * 以及旧雪碧图里已有但目录没收录的（避免图标回退）。
 *
 * 用法
 *   pnpm sync:sprites
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const CATALOG_FILE = path.join(ROOT, "public/data/items.json")
const GAME_DATA_FILE = path.join(ROOT, "public/data/data.json")
const SPRITE_FILE = path.join(ROOT, "public/sprites/items.svg")
const ORIGIN = "https://www.milkywayidle.com"

async function fetchText(url) {
  const response = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } })
  if (!response.ok) {
    throw new Error(`请求失败 ${response.status}: ${url}`)
  }
  return response.text()
}

/** 官方雪碧图文件名带内容哈希，需从主分块里取 */
async function resolveSpriteUrl() {
  const html = await fetchText(`${ORIGIN}/`)
  const mainMatch = html.match(/src="(\/static\/js\/main\.[a-z0-9]+\.chunk\.js)"/)
  if (!mainMatch) {
    throw new Error("找不到主分块，官方站点结构可能变了")
  }
  const mainJs = await fetchText(`${ORIGIN}${mainMatch[1]}`)
  const spriteMatch = mainJs.match(/static\/media\/items_sprite\.[a-z0-9]+\.svg/)
  if (!spriteMatch) {
    throw new Error("主分块里找不到 items_sprite，官方站点结构可能变了")
  }
  return `${ORIGIN}/${spriteMatch[0]}`
}

function parseSymbols(svg) {
  const symbols = new Map()
  for (const match of svg.matchAll(/<symbol\b[^>]*\bid="([^"]+)"[^>]*>[\s\S]*?<\/symbol>/g)) {
    symbols.set(match[1], match[0])
  }
  return symbols
}

const spriteUrl = await resolveSpriteUrl()
const official = parseSymbols(await fetchText(spriteUrl))
console.log(`官方雪碧图 ${spriteUrl.replace(ORIGIN, "")}：${official.size} 个图标`)

const catalog = JSON.parse(fs.readFileSync(CATALOG_FILE, "utf8"))
const wanted = new Set(Object.keys(catalog.items).map(hrid => hrid.replace("/items/", "")))

// 游戏数据里的全部物品也纳入：地牢产出、代币等不可交易物品同样需要图标
if (fs.existsSync(GAME_DATA_FILE)) {
  const gameData = JSON.parse(fs.readFileSync(GAME_DATA_FILE, "utf8"))
  for (const hrid of Object.keys(gameData.itemDetailMap || {})) {
    wanted.add(hrid.replace("/items/", ""))
  }
}

const previous = fs.existsSync(SPRITE_FILE) ? parseSymbols(fs.readFileSync(SPRITE_FILE, "utf8")) : new Map()
for (const id of previous.keys()) {
  wanted.add(id)
}

const kept = [...wanted].filter(id => official.has(id)).sort()
const missing = [...wanted].filter(id => !official.has(id))
const added = kept.filter(id => !previous.has(id))
const dropped = [...previous.keys()].filter(id => !kept.includes(id))

const svg = `<?xml version="1.0" encoding="utf-8"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${kept.map(id => official.get(id)).join("")}</svg>`
fs.writeFileSync(SPRITE_FILE, svg)

console.log(`已写入 ${path.relative(ROOT, SPRITE_FILE)}：${kept.length} 个图标（新增 ${added.length}，移除 ${dropped.length}）`)
if (added.length) {
  console.log(`新增：${added.join(" ")}`)
}
if (missing.length) {
  console.log(`官方雪碧图里没有（保持无图标）：${missing.join(" ")}`)
}
if (dropped.length) {
  console.log(`移除：${dropped.join(" ")}`)
}
