<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZpSteelBall from './ZpSteelBall.vue'
import { emitZeppeliDust } from './spin-dust'

const props = withDefaults(defineProps<{
  label: string
  value?: number
  variant?: 'solid' | 'checker'
}>(), { variant: 'solid' })

const percent = computed(() => Number.isFinite(props.value)
  ? Math.min(100, Math.max(0, props.value!))
  : undefined)

const fillEl = ref<HTMLElement>()

watch(percent, (next, prev) => {
  if (next === undefined || prev === undefined || next === prev) return
  const rect = fillEl.value?.getBoundingClientRect()
  if (!rect || rect.width === 0) return
  emitZeppeliDust(rect.right, rect.top + rect.height / 2, {
    count: next === 100 ? 28 : 8,
    palette: next === 100
      ? ['#f4d06a', '#fff1b8', '#7fb8a2', '#e3a81c']
      : ['#f4d06a', '#7fb8a2'],
    spiral: next === 100,
  })
})
</script>

<template>
  <div class="zp-progress" role="progressbar" :aria-label="label"
    :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100">
    <div class="zp-progress-label"><span>{{ label }}</span><b>{{ percent === undefined ? '加载中' : percent + '%' }}</b></div>
    <div class="zp-track">
      <div ref="fillEl" class="zp-fill" :class="{ 'zp-loading': percent === undefined, 'zp-fill-checker': variant === 'checker' }"
        :style="{ width: (percent ?? 30) + '%', '--zp-ball-angle': ((percent ?? 0) * 7.2) + 'deg' }">
        <ZpSteelBall :size="22" />
      </div>
    </div>
  </div>
</template>
