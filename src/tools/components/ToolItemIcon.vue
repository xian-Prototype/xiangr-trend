<script setup lang="ts">
import { getIconOf } from "@/tools/utils/game"

const props = withDefaults(defineProps<{
  hrid?: string
  size?: number
  width?: number
  height?: number
}>(), {
  hrid: ""
})

const w = computed(() => props.size ?? props.width ?? 28)
const h = computed(() => props.size ?? props.height ?? 28)
</script>

<template>
  <svg
    v-if="hrid"
    class="tool-item-svg"
    :width="w"
    :height="h"
    :style="{ width: `${w}px`, height: `${h}px` }"
    aria-hidden="true"
  >
    <use :xlink:href="getIconOf(hrid)" />
  </svg>
  <span
    v-else
    class="tool-item-icon-empty"
    :style="{ width: `${w}px`, height: `${h}px` }"
  />
</template>

<style scoped>
.tool-item-svg {
  display: inline-block;
  flex: none;
  vertical-align: middle;
}

.tool-item-icon-empty {
  display: inline-block;
  flex: none;
  border-radius: 50%;
  background: color-mix(in srgb, var(--text) 12%, transparent);
  vertical-align: middle;
}
</style>
