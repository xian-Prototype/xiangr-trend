<script setup lang="ts">
import { ensureSprite, spriteReady } from "@/lib/sprite"

const props = defineProps<{
  hrid: string
  size?: number
}>()

const symbol = computed(() => props.hrid.split("/").filter(Boolean).pop() ?? "")
const href = computed(() => `${import.meta.env.BASE_URL}sprites/items.svg#${symbol.value}`)

onMounted(ensureSprite)
</script>

<template>
  <svg class="item-sprite" :width="size ?? 24" :height="size ?? 24" aria-hidden="true">
    <use v-if="spriteReady" :href="href" :xlink:href="href" />
  </svg>
</template>

<style scoped>
.item-sprite {
  flex: none;
  overflow: visible;
}
</style>
