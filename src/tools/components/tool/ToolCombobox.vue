<script setup lang="ts">
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"

interface ToolComboboxOption {
  value: string
  label: string
  /** 可选项图标（物品 hrid）；给出时在文字前显示物品图标 */
  hrid?: string
}

/** 自绘搜索下拉：外观沿用站内 .tool-input，展开面板与 ToolSelect 一致，聚焦后可输入关键词过滤 */
const props = withDefaults(defineProps<{
  modelValue: string
  options: ToolComboboxOption[]
  placeholder?: string
  emptyText?: string
  moreText?: string
  ariaLabel?: string
  maxResults?: number
}>(), {
  maxResults: 60
})

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void
}>()

const open = ref(false)
const query = ref("")
const root = ref<HTMLElement | null>(null)

const selectedOption = computed(() => props.options.find(option => option.value === props.modelValue) || null)

/** 输入框前缀图标：搜索输入中隐藏，避免与匹配结果不一致 */
const displayedIconHrid = computed(() => {
  if (open.value && query.value.trim()) {
    return ""
  }
  return selectedOption.value?.hrid || ""
})

/** 展开时输入框承载搜索词，收起时回显当前选中项 */
const inputText = computed(() => (open.value ? query.value : (selectedOption.value?.label ?? "")))

const filteredOptions = computed(() => {
  const keyword = query.value.trim().toLocaleLowerCase()
  if (!keyword) {
    return props.options
  }
  return props.options.filter(option =>
    option.label.toLocaleLowerCase().includes(keyword) || option.value.toLocaleLowerCase().includes(keyword))
})

const visibleOptions = computed(() => filteredOptions.value.slice(0, props.maxResults))
const hiddenCount = computed(() => Math.max(0, filteredOptions.value.length - visibleOptions.value.length))

function openList() {
  if (open.value) {
    return
  }
  open.value = true
  query.value = ""
}

function closeList() {
  open.value = false
  query.value = ""
}

function onInput(event: Event) {
  query.value = (event.target as HTMLInputElement).value
  open.value = true
}

function select(value: string) {
  emit("update:modelValue", value)
  closeList()
}

/** 输入关键词后回车选中第一条匹配项 */
function onEnter() {
  if (!query.value.trim()) {
    return
  }
  const first = visibleOptions.value[0]
  if (first) {
    select(first.value)
  }
}

function onDocumentPointerDown(event: MouseEvent | TouchEvent) {
  if (!open.value) {
    return
  }
  if (root.value && !root.value.contains(event.target as Node)) {
    closeList()
  }
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    closeList()
  }
}

onMounted(() => {
  document.addEventListener("mousedown", onDocumentPointerDown)
  document.addEventListener("touchstart", onDocumentPointerDown, { passive: true })
  document.addEventListener("keydown", onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener("mousedown", onDocumentPointerDown)
  document.removeEventListener("touchstart", onDocumentPointerDown)
  document.removeEventListener("keydown", onDocumentKeydown)
})

watch(() => props.modelValue, () => {
  closeList()
})
</script>

<template>
  <div ref="root" class="tool-combo" :class="{ 'has-icon': Boolean(displayedIconHrid) }">
    <span v-if="displayedIconHrid" class="tool-combo-icon" aria-hidden="true">
      <ToolItemIcon :hrid="displayedIconHrid" :size="20" />
    </span>
    <input
      class="tool-input tool-combo-input"
      type="text"
      autocomplete="off"
      spellcheck="false"
      role="combobox"
      :aria-label="ariaLabel || placeholder"
      :aria-expanded="open"
      :value="inputText"
      :placeholder="placeholder"
      @focus="openList"
      @click="openList"
      @input="onInput"
      @keydown.enter.prevent="onEnter"
    >
    <ul v-if="open" class="tool-combo-menu" role="listbox">
      <li v-if="visibleOptions.length === 0">
        <span class="tool-combo-hint">{{ emptyText }}</span>
      </li>
      <li v-for="option in visibleOptions" :key="option.value">
        <button
          type="button"
          role="option"
          :aria-selected="option.value === modelValue"
          :class="{ 'is-active': option.value === modelValue }"
          @mousedown.prevent="select(option.value)"
        >
          <ToolItemIcon v-if="option.hrid" :hrid="option.hrid" :size="20" />
          <span class="tool-combo-option-label">{{ option.label }}</span>
        </button>
      </li>
      <li v-if="hiddenCount > 0">
        <span class="tool-combo-hint">{{ moreText }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.tool-combo {
  position: relative;
  width: 100%;
  min-width: 0;
}

.tool-combo-input {
  width: 100%;
}

.tool-combo.has-icon .tool-combo-input {
  padding-left: 36px;
}

.tool-combo-icon {
  position: absolute;
  top: 50%;
  left: 10px;
  display: grid;
  place-items: center;
  pointer-events: none;
  transform: translateY(-50%);
}

.tool-combo-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  left: 0;
  z-index: 40;
  max-height: 280px;
  padding: 4px;
  margin: 0;
  overflow: auto;
  list-style: none;
  background: var(--surface-2);
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.34);
}

.tool-combo-menu button {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 8px 10px;
  font-family: var(--font-ui);
  font-size: 13px;
  color: var(--text);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.tool-combo-option-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-combo-menu button:hover {
  background: color-mix(in srgb, var(--brass) 14%, transparent);
}

.tool-combo-menu button.is-active {
  color: var(--brass);
}

.tool-combo-hint {
  display: block;
  padding: 8px 10px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
