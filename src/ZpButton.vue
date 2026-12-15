<script setup lang="ts">
import { computed } from 'vue'
import ZpSteelBall from './ZpSteelBall.vue'
import { emitZeppeliDust } from './spin-dust'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  kind?: 'primary' | 'secondary' | 'gold' | 'ghost' | 'dark'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  /** 已废弃：请改用 kind（outline 等同 secondary） */
  variant?: 'primary' | 'outline'
  type?: 'button' | 'submit' | 'reset'
}>(), { size: 'md', type: 'button' })
const resolvedKind = computed(() => props.kind ?? (props.variant === 'outline' ? 'secondary' : 'primary'))

function onClick(event: MouseEvent) {
  if (props.loading || resolvedKind.value === 'ghost' || resolvedKind.value === 'secondary') return
  const target = event.currentTarget as HTMLElement | null
  const rect = target?.getBoundingClientRect()
  if (!rect) return
  const x = event.clientX || rect.left + rect.width / 2
  const y = event.clientY || rect.top + rect.height / 2
  emitZeppeliDust(x, y, {
    count: 14,
    palette: resolvedKind.value === 'gold'
      ? ['#f4d06a', '#fff1b8', '#e3a81c']
      : ['#f4d06a', '#7fb8a2', '#e3a81c'],
    spiral: true,
  })
}
</script>

<template>
  <button v-bind="$attrs" :type="type" class="zp-action"
    :class="['zp-action-' + resolvedKind, size !== 'md' && 'zp-action-' + size, loading && 'zp-action-loading']"
    :disabled="loading || ($attrs.disabled as boolean | undefined)" :aria-busy="loading || undefined"
    @click="onClick">
    <ZpSteelBall v-if="loading" :size="18" class="zp-spin" />
    <slot />
  </button>
</template>
