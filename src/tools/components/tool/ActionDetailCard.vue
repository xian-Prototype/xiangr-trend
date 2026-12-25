<script setup lang="ts">
import type Calculator from "@/tools/calculator"
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import { getItemDetailOf } from "@/tools/apis/game"
import * as Format from "@/tools/utils/format"

defineProps<{
  data: Calculator
  type: "ingredient" | "product"
  simple?: boolean
  workMultiplier?: number
}>()

const { t } = useI18n()

type PriceRowExtra = {
  rate?: number
  countPH?: number
  counterCountPH?: number
  source?: ProductSource
}

const SOURCE_LABEL = {
  main: "主掉落",
  essence: "精华掉落",
  rare: "稀有掉落",
  processing: "加工产出"
} as const
type ProductSource = keyof typeof SOURCE_LABEL

function getSource(row: unknown) {
  const source = (row as PriceRowExtra).source
  return source && source in SOURCE_LABEL ? source : undefined
}
function getRate(row: unknown) {
  return (row as PriceRowExtra).rate
}
function getCountPH(row: unknown) {
  return (row as PriceRowExtra).countPH ?? 0
}
function getCounterCountPH(row: unknown) {
  return (row as PriceRowExtra).counterCountPH ?? 0
}
</script>

<template>
  <div class="detail-card">
    <div class="detail-table-wrap">
      <table class="detail-table">
        <tbody>
          <tr v-for="row in data[`${type}ListWithPrice`]" :key="`${row.hrid}-${row.level ?? 0}`">
            <td class="detail-icon-cell">
              <ToolItemIcon :hrid="row.hrid" :size="26" />
            </td>
            <td class="detail-name-cell">
              <span>{{ t(getItemDetailOf(row.hrid).name) }}</span>
              <span v-if="row.level" class="detail-level">+{{ row.level }}</span>
            </td>
            <td v-if="!simple && type === 'product'" class="is-num">
              <span v-if="getSource(row)" class="detail-source" :class="`is-${getSource(row)}`">{{ t(SOURCE_LABEL[getSource(row)!]) }}</span>
              <template v-if="(getRate(row) ?? 1) < 1">
                <span class="detail-rate">{{ Math.floor((getRate(row) ?? 0) * 1000000) / 10000 }}%</span>
              </template>
            </td>
            <td v-if="!simple" class="is-num">
              <span>{{ Format.number(row.count, 3) }}{{ t("个") }}</span>
              <del v-if="row.counterCount" class="detail-counter">
                {{ Format.number((row.counterCount + row.count), 3) }}{{ t("个") }}
              </del>
            </td>
            <td class="is-num detail-price">
              <span v-if="type === 'ingredient'" :class="row.price < row.marketPrice ? row.price > row.marketPrice ? '' : 'red' : ''">
                ¥{{ Format.price(row.price) }}
              </span>
              <span v-else :class="row.price > row.marketPrice ? row.price < row.marketPrice ? '' : 'red' : ''">
                ¥{{ Format.price(row.price) }}
              </span>
            </td>
            <td class="is-num detail-count">
              <span>{{ Format.number(getCountPH(row) * (workMultiplier || 1), 3) }} / h</span>
              <del v-if="row.counterCountPH" class="detail-counter">
                {{ Format.number((getCounterCountPH(row) + getCountPH(row)) * (workMultiplier || 1), 3) }} / h
              </del>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="footer-wrapper">
      {{ type === 'ingredient' ? `${t('成本')}：${Format.money(data.result.costPH * (workMultiplier || 1))}` : `${t('收入')}：${Format.money(data.result.incomePH * (workMultiplier || 1))}` }} / h
    </div>
  </div>
</template>

<style scoped>
.detail-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: linear-gradient(158deg, color-mix(in srgb, var(--text) 4.4%, transparent), color-mix(in srgb, var(--text) 1.2%, transparent));
}

.detail-table-wrap {
  overflow-x: auto;
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
  white-space: nowrap;
}

.detail-table td {
  padding: 5px 8px;
  color: var(--text);
  vertical-align: middle;
}

.detail-table .is-num {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.detail-icon-cell {
  width: 36px;
  padding-left: 0;
}

.detail-name-cell {
  display: flex;
  gap: 4px;
  align-items: baseline;
  min-width: 80px;
}

.detail-level {
  color: var(--brass);
  font-family: var(--font-mono);
  font-size: 11px;
}

.detail-rate {
  color: var(--text-2);
}

/* 产出来源标签：主掉落 / 精华掉落 / 稀有掉落 / 加工产出 */
.detail-source {
  display: inline-block;
  margin-right: 6px;
  padding: 0 5px;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--text-3);
  font-size: 10.5px;
  line-height: 15px;
}

.detail-source.is-essence {
  border-color: color-mix(in srgb, #6f9fe8 45%, var(--line));
  color: color-mix(in srgb, #6f9fe8 72%, var(--text-3));
}

.detail-source.is-rare {
  border-color: color-mix(in srgb, var(--brass) 45%, var(--line));
  color: color-mix(in srgb, var(--brass) 78%, var(--text-3));
}

.detail-source.is-processing {
  border-style: dashed;
}

.detail-price {
  color: var(--text-2);
}

.detail-counter {
  margin-left: 6px;
  color: var(--text-3);
  font-size: 11px;
}

.green {
  color: var(--up);
}

.red {
  color: var(--down);
}

.footer-wrapper {
  padding-top: 8px;
  border-top: 1px solid var(--line);
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
</style>
