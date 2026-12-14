<script lang="ts" setup>
import Globalization from "@@/components/Globalization/index.vue"
import en from "element-plus/es/locale/lang/en"
import es from "element-plus/es/locale/lang/es"
import fr from "element-plus/es/locale/lang/fr"
import ja from "element-plus/es/locale/lang/ja"
import ko from "element-plus/es/locale/lang/ko"
import pt from "element-plus/es/locale/lang/pt"
import ru from "element-plus/es/locale/lang/ru"
import zhCn from "element-plus/es/locale/lang/zh-cn"
import zhTw from "element-plus/es/locale/lang/zh-tw"
import PriceTrend from "@/pages/pricetrend/index.vue"

const { t, locale } = useI18n()

const elLocale = computed(() => {
  switch (locale.value) {
    case "zhCn":
      return zhCn
    case "zhTw":
      return zhTw
    case "ja":
      return ja
    case "ko":
      return ko
    case "fr":
      return fr
    case "es":
      return es
    case "pt":
      return pt
    case "ru":
      return ru
    default:
      return en
  }
})
</script>

<template>
  <el-config-provider :locale="elLocale">
    <div class="app-shell">
      <header class="app-header">
        <div class="brand">
          <span class="brand-name">Xiangr</span>
          <span class="brand-sub">{{ t('价格走势') }}</span>
        </div>
        <Globalization />
      </header>
      <main class="app-main">
        <PriceTrend />
      </main>
      <footer class="app-footer">
        MIT License © 2025
        <a href="https://github.com/luyh7/milkonomy" target="_blank" rel="noopener noreferrer">luyh7</a>
        © 2026
        <a href="https://github.com/xian-Prototype/Xiangr/" target="_blank" rel="noopener noreferrer">Xiangr</a>
      </footer>
    </div>
  </el-config-provider>
</template>

<style lang="scss" scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--el-bg-color-page);
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 56px;
  padding: 0 20px;
  background: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.brand-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--el-color-primary);
}

.brand-sub {
  font-size: 14px;
  color: var(--el-text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-main {
  flex: 1;
  min-height: 0;
}

.app-footer {
  padding: 10px 0 14px;
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-placeholder);

  a {
    color: inherit;
    text-decoration: none;

    &:hover {
      color: var(--el-color-primary);
      text-decoration: underline;
    }
  }
}

@media (max-width: 576px) {
  .app-header {
    padding: 0 12px;
  }

  .brand-sub {
    display: none;
  }
}
</style>
