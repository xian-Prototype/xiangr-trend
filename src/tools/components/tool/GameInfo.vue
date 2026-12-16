<script lang="ts" setup>
import { getMarketDataApi } from "@/tools/apis/game"
import { useGameStore } from "@/tools/stores/game"

const version = __APP_VERSION__
const { t } = useI18n()

/** 顶部版本与市场数据来源显示开关，暂时隐藏，需要时改回 true */
const SHOW_GAME_INFO = false
</script>

<template>
  <template v-if="SHOW_GAME_INFO">
    <span class="game-info-version">{{ t("Milkonomy") }} v{{ version }}</span>
    <span
      class="game-info-source"
      :class="{
        error: getMarketDataApi()?.timestamp * 1000 < Date.now() - 1000 * 60 * 120,
        success: getMarketDataApi()?.timestamp * 1000 > Date.now() - 1000 * 60 * 120,
      }"
    >
      <a href="https://www.milkywayidle.com/game_data/marketplace.json" target="_blank" rel="noopener noreferrer">{{ t('市场数据来源(MilkyWayIdle)') }} : {{ new Date(useGameStore().marketData?.timestamp! * 1000).toLocaleString() }}</a>
    </span>
  </template>
</template>

<style scoped>
.game-info-version {
  color: var(--text-2);
  font-family: var(--font-mono);
  font-size: 11px;
}

.game-info-source a {
  color: inherit;
  font-size: 11px;
}

.game-info-source a:hover {
  opacity: 0.8;
}

.error {
  color: var(--down);
}

.success {
  color: var(--up);
}
</style>
