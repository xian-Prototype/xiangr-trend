/**
 * 重建本站用到的全部图标雪碧图
 *
 * 数据来源：官方 Web 客户端的雪碧图
 *   https://www.milkywayidle.com/static/media/<name>_sprite.<hash>.svg
 * 哈希每次发版都会变，所以先从官方主分块里解析出当前文件名。
 *
 * 产物
 *   sprites/items.svg          物品（只保留本站目录与游戏数据里出现过的）
 *   sprites/house_rooms.svg    房屋房间（misc_sprite 的 house_*，去掉前缀）
 *   sprites/guild_shrines.svg  公会神龛（misc_sprite 的 guild_shrine_*，去掉前缀）
 *   sprites/achievements.svg   成就（id 与 hrid 尾段一致）
 *   sprites/abilities.svg      技能（id 与 hrid 尾段一致）
 *   sprites/monsters.svg       怪物（id 与 hrid 尾段一致）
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

/** 官方主分块（含全部雪碧图文件名的内容哈希），只拉取一次 */
let cachedMainJs = null

async function getMainChunk() {
  if (cachedMainJs) {
    return cachedMainJs
  }
  const html = await fetchText(`${ORIGIN}/`)
  const mainMatch = html.match(/src="(\/static\/js\/main\.[a-z0-9]+\.chunk\.js)"/)
  if (!mainMatch) {
    throw new Error("找不到主分块，官方站点结构可能变了")
  }
  cachedMainJs = await fetchText(`${ORIGIN}${mainMatch[1]}`)
  return cachedMainJs
}

/** 雪碧图文件名带内容哈希，需从主分块里解析 */
async function resolveSpriteUrl(name) {
  const mainJs = await getMainChunk()
  const spriteMatch = mainJs.match(new RegExp(`static/media/${name}\\.[a-z0-9]+\\.svg`))
  if (!spriteMatch) {
    throw new Error(`主分块里找不到 ${name}，官方站点结构可能变了`)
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

const spriteUrl = await resolveSpriteUrl("items_sprite")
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

/* ------------------------- 房屋房间 / 公会神龛图标 ------------------------- */

/**
 * 房屋与神龛图标在官方 misc_sprite 里，id 形如 house_archery_range / guild_shrine_force
 * 本站按 hrid 拼接成 sprites/house_rooms.svg#archery_range、sprites/guild_shrines.svg#force，
 * 所以写入时去掉对应前缀
 */
const MISC_SPRITE_FILE = path.join(ROOT, "public/sprites/house_rooms.svg")
const SHRINE_SPRITE_FILE = path.join(ROOT, "public/sprites/guild_shrines.svg")

/** 从 misc_sprite 里抽出指定前缀的 symbol，并把 id 前缀去掉 */
function extractPrefixedSymbols(svg, prefix) {
  const pattern = new RegExp(`<symbol\\b[^>]*id="${prefix}[a-z_]+"[^>]*>[\\s\\S]*?</symbol>`, "g")
  return [...svg.matchAll(pattern)]
    .map(match => match[0].replace(new RegExp(`<symbol([^>]*)id="${prefix}([a-z_]+)"`), '<symbol$1id="$2"'))
    .sort()
}

const miscUrl = await resolveSpriteUrl("misc_sprite")
const miscSvg = await fetchText(miscUrl)
const defsBlock = miscSvg.match(/<defs[\s\S]*?<\/defs>/)?.[0] ?? ""

for (const [file, prefix, label] of [
  [MISC_SPRITE_FILE, "house_", "房屋"],
  [SHRINE_SPRITE_FILE, "guild_shrine_", "公会神龛"]
]) {
  const symbols = extractPrefixedSymbols(miscSvg, prefix)
  if (!symbols.length) {
    continue
  }
  fs.writeFileSync(file, `<?xml version="1.0" encoding="utf-8"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${defsBlock}${symbols.join("")}</svg>`)
  console.log(`已写入 ${path.relative(ROOT, file)}：${symbols.length} 个${label}图标`)
}

/* --------------------------- 成就 / 技能 / 怪物图标 --------------------------- */

/**
 * 这三类图标的 symbol id 与 hrid 尾段完全一致，
 * 本站按 hrid 拼成 sprites/achievements.svg#xxx 等，整份搬运即可
 */
for (const [spriteName, fileName, label] of [
  ["achievements_sprite", "achievements.svg", "成就"],
  ["abilities_sprite", "abilities.svg", "技能"],
  ["combat_monsters_sprite", "monsters.svg", "怪物"]
]) {
  const raw = await fetchText(await resolveSpriteUrl(spriteName))
  const defs = raw.match(/<defs[\s\S]*?<\/defs>/)?.[0] ?? ""
  const symbols = [...raw.matchAll(/<symbol\b[^>]*>[\s\S]*?<\/symbol>/g)].map(match => match[0])
  if (!symbols.length) {
    continue
  }
  const file = path.join(ROOT, "public/sprites", fileName)
  fs.writeFileSync(file, `<?xml version="1.0" encoding="utf-8"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${defs}${symbols.join("")}</svg>`)
  console.log(`已写入 ${path.relative(ROOT, file)}：${symbols.length} 个${label}图标`)
}

