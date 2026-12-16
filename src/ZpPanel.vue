<script setup lang="ts">
withDefaults(defineProps<{ background?: 'paper' | 'grid' | 'leather' }>(), { background: 'paper' })
</script>

<template>
  <div class="zp-panel" :class="{ 'zp-grid': background === 'grid', 'zp-leather': background === 'leather' }"><slot /></div>
</template>
