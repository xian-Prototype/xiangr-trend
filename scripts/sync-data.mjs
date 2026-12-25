/**
 * 重建 public/data/items.json
 *
 * 数据来源
 * 1. scripts/data/client-items.json —— 由 scripts/dump-client-data.js 在已登录的游戏页面导出，
 *    含全量物品的英文名、物品等级（消耗品为 0）与是否可交易，是权威来源；
 * 2. 官方 Web 客户端的 JS 分块 —— 用 --locales 时读取，补齐各语言缺失的物品译名。
 *
 * 用法
 *   pnpm sync:data              仅重建物品目录
 *   pnpm sync:data --locales    同时补齐各语言物品译名
 *
 * 没有导出文件时不会破坏现有目录，只会提示需要先导出。
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DUMP_FILE = path.join(ROOT, "scripts/data/client-items.json")
const FULL_DATA_FILE = path.join(ROOT, "scripts/data/client-data.json")
const CATALOG_FILE = path.join(ROOT, "public/data/items.json")
const LANG_DIR = path.join(ROOT, "src/locales/lang")
const ORIGIN = "https://www.milkywayidle.com"

/** 官方客户端里语言分块名 -> 本站语言文件名 */
const LANG_FILES = {
  zh: "zh-cn",
  "zh-TW": "zh-tw",
  ja: "ja",
  ko: "ko",
  fr: "fr",
  es: "es",
  pt: "pt",
  ru: "ru"
}

const wantLocales = process.argv.includes("--locales")

async function fetchText(url) {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`请求失败 ${response.status}: ${url}`)
  }
  return response.text()
}

function parseChunkHashes(html) {
  const match = html.match(/\+\{([^}]+)\}\[e\]\+"\.chunk\.js"/)
  if (!match) {
    throw new Error("找不到 webpack 分块哈希表，官方站点结构可能变了")
  }
  const hashes = {}
  for (const chunk of match[1].split(",")) {
    const [id, hash] = chunk.split(":").map(text => text.trim().replace(/"/g, ""))
    hashes[id] = hash
  }
  return hashes
}

function parseLocaleChunks(mainJs) {
  const chunks = {}
  for (const match of mainJs.matchAll(/"\.\/([a-z-]+)\/index\.js":\[(\d+),(\d+)\]/gi)) {
    chunks[match[1]] = match[3]
  }
  return chunks
}

/** 从 JS 文本里截取 `key:{...}` 的对象字面量原文 */
function extractObject(js, key) {
  const start = js.indexOf(`${key}:{`)
  if (start === -1) {
    return ""
  }
  const begin = js.indexOf("{", start)
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = begin; i < js.length; i++) {
    const char = js[i]
    if (inString) {
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === "\"") inString = false
      continue
    }
    if (char === "\"") inString = true
    else if (char === "{") depth++
    else if (char === "}") {
      depth--
      if (depth === 0) return js.slice(begin + 1, i)
    }
  }
  return ""
}

function decodeJsString(text) {
  return text.replace(/\\(u[0-9a-f]{4}|x[0-9a-f]{2}|.)/gi, (_, esc) => {
    if (esc[0] === "u" || esc[0] === "x") return String.fromCharCode(Number.parseInt(esc.slice(1), 16))
    switch (esc) {
      case "n": return "\n"
      case "t": return "\t"
      case "r": return "\r"
      default: return esc
    }
  })
}

/** 解析 `"/items/x":"名称"` 形式的键值对 */
function parsePairs(source) {
  const result = {}
  for (const match of source.matchAll(/"(\/items\/[\w/]+|items\/[\w/]+)":"((?:[^"\\]|\\.)*)"/gi)) {
    result[match[1].replace(/^\/?items\//, "")] = decodeJsString(match[2])
  }
  return result
}

async function loadOfficialBundle() {
  const html = await fetchText(`${ORIGIN}/`)
  const hashes = parseChunkHashes(html)
  const mainMatch = html.match(/src="(\/static\/js\/main\.[a-z0-9]+\.chunk\.js)"/)
  if (!mainMatch) {
    throw new Error("找不到主分块，官方站点结构可能变了")
  }
  const mainJs = await fetchText(`${ORIGIN}${mainMatch[1]}`)
  return {
    hashes,
    chunks: parseLocaleChunks(mainJs),
    names: parsePairs(extractObject(mainJs, "itemNames"))
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"))
}

function buildCatalog() {
  // 优先用完整的游戏数据（dump-full-client-data.js 导出），它包含全部物品的等级与可交易标记
  if (fs.existsSync(FULL_DATA_FILE)) {
    const full = readJson(FULL_DATA_FILE)
    const items = {}
    let skipped = 0
    for (const [hrid, detail] of Object.entries(full.itemDetailMap || {})) {
      if (!detail?.isTradable || !detail?.name) {
        skipped++
        continue
      }
      items[hrid] = [detail.name, detail.itemLevel ?? 0]
    }
    const sorted = Object.fromEntries(Object.keys(items).sort().map(key => [key, items[key]]))
    return {
      version: full.gameVersion ?? null,
      versionTimestamp: full.versionTimestamp ?? null,
      items: sorted,
      skipped
    }
  }
  if (!fs.existsSync(DUMP_FILE)) {
    console.warn(`缺少 ${path.relative(ROOT, DUMP_FILE)}`)
    console.warn("请先在已登录的游戏页面控制台运行 scripts/dump-client-data.js，把导出的文件放到该路径")
    return null
  }
  const dump = readJson(DUMP_FILE)
  const items = {}
  let skipped = 0
  for (const [key, [name, level, tradable]] of Object.entries(dump.items)) {
    if (!tradable || !name) {
      skipped++
      continue
    }
    items[`/items/${key}`] = [name, level ?? 0]
  }
  const sorted = Object.fromEntries(Object.keys(items).sort().map(hrid => [hrid, items[hrid]]))
  return {
    version: dump.version ?? null,
    versionTimestamp: dump.versionTimestamp ?? null,
    items: sorted,
    skipped
  }
}

async function fillLocales(catalog) {
  const bundle = await loadOfficialBundle()
  console.log(`官方主分块物品名 ${Object.keys(bundle.names).length} 条，语言分块 ${Object.keys(bundle.chunks).join(" / ")}`)

  for (const [chunkName, fileName] of Object.entries(LANG_FILES)) {
    const chunkId = bundle.chunks[chunkName]
    if (!chunkId || !bundle.hashes[chunkId]) {
      console.log(`${fileName}: 官方无此语言分块，跳过`)
      continue
    }
    const chunkJs = await fetchText(`${ORIGIN}/static/js/${chunkId}.${bundle.hashes[chunkId]}.chunk.js`)
    const localized = parsePairs(extractObject(chunkJs, "itemNames"))

    const target = path.join(LANG_DIR, `${fileName}.ts`)
    if (!fs.existsSync(target)) {
      console.log(`${fileName}: 本地没有语言文件，跳过`)
      continue
    }
    let content = fs.readFileSync(target, "utf8")
    const additions = []
    for (const hrid of Object.keys(catalog.items)) {
      const key = hrid.replace("/items/", "")
      const en = catalog.items[hrid][0]
      const local = localized[key]
      if (!local || local === en) {
        continue
      }
      if (!content.includes(`${JSON.stringify(en)}:`)) {
        additions.push([en, local])
      }
    }
    if (additions.length === 0) {
      console.log(`${fileName}: 无需补充`)
      continue
    }
    const head = content.slice(0, content.lastIndexOf("}")).replace(/\s*$/, "").replace(/,$/, "")
    const body = additions.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n")
    fs.writeFileSync(target, `${head},\n${body}\n}\n`)
    console.log(`${fileName}: 补充 ${additions.length} 条物品译名`)
  }
}

const catalog = buildCatalog()
if (!catalog) {
  process.exit(1)
}

fs.writeFileSync(CATALOG_FILE, JSON.stringify({
  version: catalog.version,
  versionTimestamp: catalog.versionTimestamp,
  items: catalog.items
}))

const total = Object.keys(catalog.items).length
const noLevel = Object.values(catalog.items).filter(([, level]) => !level).length
console.log(`已写入 ${path.relative(ROOT, CATALOG_FILE)}：${total} 个可交易物品，其中 ${noLevel} 个没有物品等级，跳过 ${catalog.skipped} 个不可交易物品`)
console.log(`游戏版本 ${catalog.version}（${catalog.versionTimestamp}）`)

if (wantLocales) {
  await fillLocales(catalog)
}
