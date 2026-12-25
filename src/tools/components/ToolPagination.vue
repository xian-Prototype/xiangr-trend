<script setup lang="ts">
import { useTrans } from "@/locales"
import ToolSelect from "@/tools/components/tool/ToolSelect.vue"

const props = withDefaults(defineProps<{
  total: number
  currentPage: number
  pageSize: number
  pageSizes?: number[]
}>(), {
  pageSizes: () => [10, 20, 50]
})

const emit = defineEmits<{
  (e: "update:currentPage", value: number): void
  (e: "update:pageSize", value: number): void
}>()

const t = useTrans()

const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

const pages = computed(() => {
  const count = pageCount.value
  const current = props.currentPage
  if (count <= 7) {
    return Array.from({ length: count }, (_, index) => index + 1)
  }
  const result: (number | "…")[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(count - 1, current + 1)
  if (start > 2) result.push("…")
  for (let i = start; i <= end; i++) result.push(i)
  if (end < count - 1) result.push("…")
  result.push(count)
  return result
})

function go(page: number) {
  const next = Math.min(pageCount.value, Math.max(1, page))
  if (next !== props.currentPage) {
    emit("update:currentPage", next)
  }
}

const sizeOptions = computed(() => props.pageSizes.map(size => ({
  value: String(size),
  label: `${size} ${t("条/页")}`
})))

function onJump(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) {
    go(Math.floor(value))
  }
}
</script>

<template>
  <div class="tool-pagination">
    <span class="tool-pagination-total">{{ t("共 {0} 条", [total]) }}</span>
    <label class="tool-pagination-size">
      <ToolSelect
        :model-value="String(pageSize)"
        :options="sizeOptions"
        @update:model-value="emit('update:pageSize', Number($event))"
      />
    </label>
    <div class="tool-pagination-pages">
      <button type="button" class="tool-page-btn" :disabled="currentPage <= 1" :aria-label="t('上一页')" @click="go(currentPage - 1)">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m15 6-6 6 6 6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <template v-for="(page, index) in pages" :key="`${page}-${index}`">
        <span v-if="page === '…'" class="tool-page-ellipsis">…</span>
        <button
          v-else
          type="button"
          class="tool-page-btn"
          :class="{ 'is-active': page === currentPage }"
          @click="go(page)"
        >
          {{ page }}
        </button>
      </template>
      <button type="button" class="tool-page-btn" :disabled="currentPage >= pageCount" :aria-label="t('下一页')" @click="go(currentPage + 1)">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m9 6 6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </div>
    <label class="tool-pagination-jump">
      <span>{{ t("前往") }}</span>
      <input class="tool-input is-sm" type="number" min="1" :max="pageCount" :value="currentPage" @change="onJump">
      <span>{{ t("页") }}</span>
    </label>
  </div>
</template>
