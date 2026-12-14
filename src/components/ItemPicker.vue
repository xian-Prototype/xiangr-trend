<script setup lang="ts">
import ItemSprite from "./ItemSprite.vue"
import { useTrans } from "@/locales"

export interface PickerItem {
  hrid: string
  label: string
  itemLevel: number
  known: boolean
}

const props = defineProps<{
  items: PickerItem[]
  current: string
}>()

const emit = defineEmits<{
  select: [hrid: string]
  close: []
}>()

const t = useTrans()

const query = ref("")
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement>()
const listRef = ref<HTMLElement>()

const results = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) {
    return props.items
  }
  return props.items.filter(item =>
    item.label.toLowerCase().includes(keyword) || item.hrid.toLowerCase().includes(keyword)
  )
})

watch(query, () => {
  activeIndex.value = 0
})

/** 高亮命中的片段 */
function highlight(label: string) {
  const keyword = query.value.trim()
  if (!keyword) {
    return [{ text: label, hit: false }]
  }
  const index = label.toLowerCase().indexOf(keyword.toLowerCase())
  if (index < 0) {
    return [{ text: label, hit: false }]
  }
  return [
    { text: label.slice(0, index), hit: false },
    { text: label.slice(index, index + keyword.length), hit: true },
    { text: label.slice(index + keyword.length), hit: false }
  ]
}

function ensureVisible() {
  nextTick(() => {
    const node = listRef.value?.children[activeIndex.value] as HTMLElement | undefined
    node?.scrollIntoView({ block: "nearest" })
  })
}

function move(step: number) {
  const total = results.value.length
  if (total === 0) {
    return
  }
  activeIndex.value = (activeIndex.value + step + total) % total
  ensureVisible()
}

function select(index: number) {
  const item = results.value[index]
  if (item) {
    emit("select", item.hrid)
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "ArrowDown") {
    event.preventDefault()
    move(1)
  } else if (event.key === "ArrowUp") {
    event.preventDefault()
    move(-1)
  } else if (event.key === "Enter") {
    event.preventDefault()
    select(activeIndex.value)
  } else if (event.key === "Escape") {
    emit("close")
  }
}

onMounted(() => {
  inputRef.value?.focus()
  document.documentElement.classList.add("is-locked")
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove("is-locked")
})
</script>

<template>
  <Teleport to="body">
    <div class="picker-layer" @pointerdown.self="emit('close')">
      <div class="picker" role="dialog" aria-modal="true">
        <div class="picker-head">
          <svg class="picker-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.6-3.6" stroke-linecap="round" />
          </svg>
          <input
            ref="inputRef"
            v-model="query"
            class="picker-input"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :placeholder="t('搜索物品')"
            @keydown="onKeydown"
          >
          <kbd class="picker-kbd">esc</kbd>
        </div>

        <div ref="listRef" class="picker-list">
          <button
            v-for="(item, index) in results"
            :key="item.hrid"
            type="button"
            class="picker-row"
            :class="{ 'is-active': index === activeIndex, 'is-current': item.hrid === current }"
            @pointermove="activeIndex = index"
            @click="select(index)"
          >
            <ItemSprite :hrid="item.hrid" :size="22" class="picker-sprite" />
            <span class="picker-name">
              <template v-for="(part, partIndex) in highlight(item.label)" :key="partIndex">
                <mark v-if="part.hit">{{ part.text }}</mark>
                <template v-else>{{ part.text }}</template>
              </template>
            </span>
            <span v-if="!item.known" class="picker-flag">{{ t("（未收录）") }}</span>
            <span class="picker-level num">{{ item.itemLevel }}</span>
          </button>
          <p v-if="results.length === 0" class="picker-empty">
            {{ t("无可匹配物品") }}
          </p>
        </div>

        <div class="picker-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd>{{ t("选择") }}</span>
          <span><kbd>⏎</kbd>{{ t("确认") }}</span>
          <span class="picker-count num">{{ results.length }}</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.picker-layer {
  position: fixed;
  inset: 0;
  z-index: var(--z-sheet);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: min(12vh, 110px) 16px 24px;
  background: color-mix(in srgb, #040508 74%, transparent);
  backdrop-filter: blur(10px);
  animation: layer-in 0.22s var(--ease-out);
}

@keyframes layer-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.picker {
  display: flex;
  flex-direction: column;
  width: min(620px, 100%);
  max-height: min(64vh, 560px);
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 18px;
  background: color-mix(in srgb, #0a0c12 96%, transparent);
  box-shadow: 0 40px 100px rgba(0, 0, 0, 0.7);
  animation: picker-in 0.28s var(--ease-spring);
}

@keyframes picker-in {
  from {
    opacity: 0;
    transform: translateY(-10px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.picker-head {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 16px 18px;
  border-bottom: 1px solid var(--line);
}

.picker-icon {
  color: var(--text-3);
}

.picker-input {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  letter-spacing: 0.01em;
}

.picker-input::placeholder {
  color: var(--text-4);
}

.picker-input:focus {
  outline: none;
}

.picker-kbd,
kbd {
  padding: 2px 6px;
  border: 1px solid var(--line);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 1.5;
}

.picker-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  overscroll-behavior: contain;
}

.picker-row {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  padding: 9px 10px;
  border-radius: 10px;
  text-align: left;
  /* 列表可能上千行，交给浏览器跳过视口外的渲染 */
  content-visibility: auto;
  contain-intrinsic-size: auto 40px;
  transition: background 0.16s var(--ease), color 0.16s var(--ease);
}

.picker-row.is-active {
  background: rgba(255, 255, 255, 0.066);
}

.picker-row.is-current .picker-name {
  color: var(--brass);
}

.picker-sprite {
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.5));
}

.picker-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-name mark {
  background: none;
  color: var(--brass);
}

.picker-flag {
  flex: none;
  color: var(--text-4);
  font-size: 11px;
}

.picker-level {
  flex: none;
  width: 26px;
  color: var(--text-4);
  font-size: 10px;
  text-align: right;
}

.picker-empty {
  padding: 30px 12px;
  color: var(--text-3);
  font-size: 13px;
  text-align: center;
}

.picker-foot {
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 10px 18px;
  border-top: 1px solid var(--line);
  color: var(--text-4);
  font-size: 11px;
}

.picker-foot span {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.picker-count {
  margin-left: auto;
}

@media (max-width: 600px) {
  .picker-layer {
    padding: 0;
    align-items: stretch;
  }

  .picker {
    width: 100%;
    max-height: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
  }

  .picker-row {
    padding: 11px 10px;
  }
}
</style>
