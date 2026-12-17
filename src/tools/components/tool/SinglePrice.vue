<script setup lang="ts">
import type { StoragePriceItem } from "@/tools/stores/price"
import { setSinglePriceApi } from "@/tools/apis/price"

const props = defineProps<{
  data?: StoragePriceItem
}>()

const emit = defineEmits(["confirm"])

interface SinglePriceForm {
  ask: {
    manual: boolean
    manualPrice?: number
  }
  bid: {
    manual: boolean
    manualPrice?: number
  }
}

const form = ref<SinglePriceForm>({
  ask: {
    manual: false,
    manualPrice: undefined
  },
  bid: {
    manual: false,
    manualPrice: undefined
  }
})

const open = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})

function onShow() {
  Object.assign(form.value.ask, props.data?.ask)
  Object.assign(form.value.bid, props.data?.bid)
}

function close() {
  open.value = false
}

function updatePosition() {
  if (!triggerRef.value) return
  const rect = triggerRef.value.getBoundingClientRect()
  const panelWidth = 300
  const panelHeight = 220
  let left = rect.right + 10
  if (left + panelWidth > window.innerWidth - 8) {
    left = Math.max(8, rect.left - panelWidth - 10)
  }
  const top = Math.max(8, Math.min(rect.top, window.innerHeight - panelHeight - 8))
  panelStyle.value = {
    top: `${top}px`,
    left: `${left}px`
  }
}

function onToggle() {
  if (open.value) {
    close()
    return
  }
  onShow()
  open.value = true
  nextTick(updatePosition)
}

function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target as Node | null
  if (!target) return
  if (panelRef.value?.contains(target) || triggerRef.value?.contains(target)) return
  close()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") close()
}

watch(open, (value) => {
  if (value) {
    document.addEventListener("pointerdown", onDocumentPointerDown)
    document.addEventListener("keydown", onKeydown)
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)
  } else {
    document.removeEventListener("pointerdown", onDocumentPointerDown)
    document.removeEventListener("keydown", onKeydown)
    window.removeEventListener("resize", updatePosition)
    window.removeEventListener("scroll", updatePosition, true)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocumentPointerDown)
  document.removeEventListener("keydown", onKeydown)
  window.removeEventListener("resize", updatePosition)
  window.removeEventListener("scroll", updatePosition, true)
})

function onConfirm() {
  setSinglePriceApi({ ...form.value, hrid: props.data!.hrid, level: props.data!.level })
  close()
  emit("confirm")
}
const { t } = useI18n()
</script>

<template>
  <div class="single-price">
    <div ref="triggerRef" class="single-price-trigger" @click.stop="onToggle">
      <slot>
        <span class="single-price-default">{{ t("设置价格") }}</span>
      </slot>
    </div>
    <Teleport to="body">
      <div v-if="open" ref="panelRef" class="single-price-panel" :style="panelStyle" role="dialog">
        <div class="single-price-grid">
          <div class="single-price-row">
            <span class="tool-label single-price-label">{{ t("买") }}</span>
            <label class="single-price-switch">
              <input v-model="form.ask.manual" type="checkbox" class="single-price-check">
              <span class="single-price-track" :class="{ 'is-on': form.ask.manual }">
                <span class="single-price-thumb" />
              </span>
              <span class="single-price-state">{{ form.ask.manual ? t("自定义") : t("市场价") }}</span>
            </label>
            <input
              v-if="form.ask.manual"
              v-model.number="form.ask.manualPrice"
              type="number"
              class="tool-input is-sm is-num single-price-input"
            >
          </div>
          <div class="single-price-row">
            <span class="tool-label single-price-label">{{ t("卖") }}</span>
            <label class="single-price-switch">
              <input v-model="form.bid.manual" type="checkbox" class="single-price-check">
              <span class="single-price-track" :class="{ 'is-on': form.bid.manual }">
                <span class="single-price-thumb" />
              </span>
              <span class="single-price-state">{{ form.bid.manual ? t("自定义") : t("市场价") }}</span>
            </label>
            <input
              v-if="form.bid.manual"
              v-model.number="form.bid.manualPrice"
              type="number"
              class="tool-input is-sm is-num single-price-input"
            >
          </div>
        </div>
        <button type="button" class="tool-btn is-primary is-sm single-price-save" @click="onConfirm">
          {{ t("保存") }}
        </button>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.single-price {
  display: inline-block;
}

.single-price-trigger {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.single-price-default {
  color: var(--brass);
  font-size: 12px;
  text-decoration: underline dotted;
}

.single-price-panel {
  position: fixed;
  z-index: 4000;
  width: 300px;
  padding: 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--surface-3);
  box-shadow:
    var(--shadow-2),
    0 0 0 1px color-mix(in srgb, var(--text) 2%, transparent) inset;
  color: var(--text);
}

.single-price-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.single-price-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.single-price-label {
  min-width: 24px;
}

.single-price-switch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  user-select: none;
}

.single-price-check {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.single-price-track {
  position: relative;
  display: inline-block;
  width: 34px;
  height: 18px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--sunken);
  transition: background 0.18s ease, border-color 0.18s ease;
}

.single-price-track.is-on {
  border-color: color-mix(in srgb, var(--brass) 65%, transparent);
  background: color-mix(in srgb, var(--brass) 28%, transparent);
}

.single-price-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--text-2);
  transition: transform 0.18s ease, background 0.18s ease;
}

.single-price-track.is-on .single-price-thumb {
  background: var(--brass);
  transform: translateX(16px);
}

.single-price-state {
  color: var(--text-2);
  font-size: 11.5px;
}

.single-price-input {
  width: 92px;
}

.single-price-input::-webkit-inner-spin-button,
.single-price-input::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.single-price-save {
  display: block;
  width: 100%;
  margin-top: 14px;
}
</style>
