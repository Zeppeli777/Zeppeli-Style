<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { mountZeppeliAtmosphere, type ZpDustBurstOptions } from './spin-dust'

const props = withDefaults(defineProps<{
  scope?: 'page' | 'container'
  dust?: boolean
  grain?: boolean
  vignette?: boolean
  density?: number
}>(), {
  scope: 'page',
  dust: true,
  grain: true,
  vignette: true,
  density: 1,
})

const canvas = ref<HTMLCanvasElement>()
let engine: ReturnType<typeof mountZeppeliAtmosphere> | undefined

defineExpose({
  burst: (x: number, y: number, options?: ZpDustBurstOptions) => engine?.burst(x, y, options),
})

onMounted(() => {
  if (!canvas.value) return
  engine = mountZeppeliAtmosphere(canvas.value, { dust: props.dust, density: props.density })
})

onBeforeUnmount(() => {
  engine?.dispose()
  engine = undefined
})
</script>

<template>
  <div class="zp-atmosphere" :data-scope="scope" aria-hidden="true">
    <canvas ref="canvas" class="zp-atmosphere-canvas" />
    <div v-if="vignette" class="zp-atmosphere-vignette" />
    <div v-if="grain" class="zp-atmosphere-grain" />
  </div>
</template>
