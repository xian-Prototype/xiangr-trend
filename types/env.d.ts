/** 声明 vite 环境变量的类型（如果未声明则默认是 any） */
interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string
  readonly VITE_PUBLIC_PATH: string
  readonly VITE_BUILD_MODE: "public" | "private"
  /** 市场历史数据地址，指向数据仓库 history 目录 */
  readonly VITE_HISTORY_BASE_URL: string
  /** 历史数据镜像地址，主源不可用时切换 */
  readonly VITE_HISTORY_MIRROR_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare const __APP_VERSION__: string
