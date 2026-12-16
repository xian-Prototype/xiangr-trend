<script setup lang="ts">
import { ensureSprite, spriteReady } from "@/lib/sprite"

const props = defineProps<{
  hrid: string
  size?: number
}>()

const symbol = computed(() => props.hrid.split("/").filter(Boolean).pop() ?? "")
/** 雪碧图内容更新后递增版本号，避免浏览器沿用旧缓存 */
const SPRITE_VERSION = "2"

const href = computed(() => `${import.meta.env.BASE_URL}sprites/items.svg?v=${SPRITE_VERSION}#${symbol.value}`)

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
