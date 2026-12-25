<script setup lang="ts">
import { ZpPanel } from '../../src'
</script>

<template>
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 1rem;">
    <ZpPanel>
      <strong>羊皮手稿纸</strong>
      <p style="margin: .4rem 0 0;">默认 background="paper"，含纸纤维浮雕与四角黄铜暗钉。</p>
    </ZpPanel>
    <ZpPanel background="grid">
      <strong>测绘坐标格</strong>
      <p style="margin: .4rem 0 0;">background="grid"，适合路线草图、进度与数据面板。</p>
    </ZpPanel>
    <ZpPanel background="leather">
      <strong>做旧栗棕马鞍压花皮</strong>
      <p style="margin: .4rem 0 0;">background="leather"，自带牛皮粒面、双道蜡线缝针、铜铆钉与热压棋盘格带。</p>
    </ZpPanel>
    <ZpPanel background="velvet">
      <strong>那不勒斯深紫天鹅绒</strong>
      <p style="margin: .4rem 0 0;">background="velvet"，复刻首页同款深紫丝绒褶皱与重铸古黄铜双框。</p>
    </ZpPanel>
  </div>
</template>
