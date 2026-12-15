<script setup lang="ts">
import { ref } from 'vue'
import { ZpAtmosphere } from '../../src'

const atmosphere = ref<InstanceType<typeof ZpAtmosphere>>()
const stage = ref<HTMLElement>()

function triggerBurst(event: MouseEvent) {
  const rect = stage.value?.getBoundingClientRect()
  if (!rect) return
  const x = event.clientX || rect.left + rect.width / 2
  const y = event.clientY || rect.top + rect.height / 2
  atmosphere.value?.burst(x, y, { count: 24, spiral: true })
}
</script>

<template>
  <div ref="stage" class="zp-panel zp-grid" style="position: relative; overflow: hidden; min-height: 9rem;">
    <ZpAtmosphere ref="atmosphere" scope="container" />
    <p style="margin: 0 0 .9rem;">午后斜阳浮尘、35mm 胶片细颗粒与 137.5° 黄金角回转火星。</p>
    <button class="zp-action zp-action-gold" type="button" @click="triggerBurst">
      点按撒出黄金火星
    </button>
  </div>
</template>
