<script setup lang="ts">
import ToolItemIcon from "@/tools/components/ToolItemIcon.vue"
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"

interface ToolSelectOption {
  value: string
  label: string
  /** 可选项图标（物品 hrid）；给出时在文字前显示物品图标 */
  hrid?: string
}

/** 自绘下拉：外观沿用站内 .tool-select，展开面板与站内弹层风格一致 */
const props = defineProps<{
  modelValue: string
  options: ToolSelectOption[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void
}>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

const currentOption = computed(() => props.options.find(option => option.value === props.modelValue) || null)

function toggle() {
  if (props.disabled) {
    return
  }
  open.value = !open.value
}

function select(value: string) {
  emit("update:modelValue", value)
  open.value = false
}

function onDocumentPointerDown(event: MouseEvent | TouchEvent) {
  if (!open.value) {
    return
  }
  if (root.value && !root.value.contains(event.target as Node)) {
    open.value = false
  }
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    open.value = false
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
  open.value = false
})
</script>

<template>
  <div ref="root" class="tool-dropdown" :class="{ 'is-open': open, 'is-disabled': disabled }">
    <button
      type="button"
      class="tool-select is-dropdown-trigger"
      :disabled="disabled"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <span class="tool-dropdown-value">
        <ToolItemIcon v-if="currentOption?.hrid" :hrid="currentOption.hrid" :size="20" />
        <span class="tool-dropdown-label">{{ currentOption?.label ?? "" }}</span>
      </span>
    </button>
    <ul v-if="open" class="tool-dropdown-menu" role="listbox">
      <li v-for="option in options" :key="option.value">
        <button
          type="button"
          role="option"
          :aria-selected="option.value === modelValue"
          :class="{ 'is-active': option.value === modelValue }"
          @click="select(option.value)"
        >
          <ToolItemIcon v-if="option.hrid" :hrid="option.hrid" :size="20" />
          <span class="tool-dropdown-option-label">{{ option.label }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.tool-dropdown {
  position: relative;
  width: 100%;
}

.is-dropdown-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
}

.tool-dropdown-value {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.tool-dropdown-label,
.tool-dropdown-option-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-dropdown-menu {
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

.tool-dropdown-menu button {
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

.tool-dropdown-menu button:hover {
  background: color-mix(in srgb, var(--brass) 14%, transparent);
}

.tool-dropdown-menu button.is-active {
  color: var(--brass);
}
</style>
