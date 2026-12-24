import { resolve } from "node:path"
import vue from "@vitejs/plugin-vue"
import AutoImport from "unplugin-auto-import/vite"
import Components from "unplugin-vue-components/vite"
import { defineConfig, loadEnv } from "vite"

// Configuring Vite: https://cn.vite.dev/config
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "") as ImportMetaEnv
  const { VITE_PUBLIC_PATH, VITE_BUILD_MODE } = env
  console.log("VITE_BUILD_MODE:", VITE_BUILD_MODE)

  return {
    // 开发或打包构建时用到的公共基础路径
    base: VITE_PUBLIC_PATH,
    resolve: {
      alias: {
        // @ 符号指向 src 目录
        "@": resolve(__dirname, "src")
      }
    },
    // 开发环境服务器配置
    server: {
      host: true,
      port: 3333,
      strictPort: false,
      open: true,
      cors: true
    },
    // 生活技能路线计算跑在 Worker 里，需要在 Worker 内动态载入计算模块 → 用 ES 格式
    worker: {
      format: "es"
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (id.includes("node_modules") && (id.includes("vue") || id.includes("@vue"))) {
              return "vue"
            }
          }
        }
      },
      reportCompressedSize: true,
      chunkSizeWarningLimit: 1024
    },
    // 混淆器
    esbuild:
      mode === "public"
        ? {
            pure: ["console.log", "console.warn"],
            drop: ["debugger"],
            legalComments: "none"
          }
        : undefined,
    plugins: [
      vue(),
      // 自动按需导入 API
      AutoImport({
        imports: ["vue", "vue-i18n"],
        dts: "types/auto/auto-imports.d.ts"
      }),
      // 自动按需导入本地组件
      Components({
        dts: "types/auto/components.d.ts"
      })
    ],
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version)
    }
  }
})
