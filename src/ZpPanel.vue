<script setup lang="ts">
withDefaults(
  defineProps<{ background?: 'paper' | 'grid' | 'leather' | 'velvet' }>(),
  { background: 'paper' },
)
</script>

<template>
  <div
    class="zp-panel"
    :class="{
      'zp-grid': background === 'grid',
      'zp-leather': background === 'leather',
      'zp-velvet': background === 'velvet',
    }"
  ><slot /></div>
</template>
