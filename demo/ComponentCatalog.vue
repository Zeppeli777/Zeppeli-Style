<script setup lang="ts">
import { computed, nextTick, ref, type Component } from 'vue'
import { ZpBadge, ZpButton, ZpCodeBlock, ZpEmptyState, ZpIconButton, ZpSelect, ZpSidebar, ZpTextField } from '../src'

const groups = ['操作与反馈', '导航', '内容与数据', '图标与装饰'] as const
const entries = [
  ['ZpProgress', '铁球进度条', '操作与反馈'],
  ['ZpButton', '按钮', '操作与反馈'],
  ['ZpIconButton', '图标按钮', '操作与反馈'],
  ['ZpTextField', '文本输入框', '操作与反馈'],
  ['ZpSelect', '选择框', '操作与反馈'],
  ['ZpCheckbox', '复选框', '操作与反馈'],
  ['ZpCheckboxGroup', '复选框组', '操作与反馈'],
  ['ZpMultiSelect', '下拉多选框', '操作与反馈'],
  ['ZpCalendar', '日历', '内容与数据'],
  ['ZpSidebar', '侧边栏', '导航'],
  ['ZpEmptyState', '空状态', '操作与反馈'],
  ['ZpNav', '导航栏', '导航'],
  ['ZpDrawer', '抽屉', '导航'],
  ['ZpTabs', '标签页', '导航'],
  ['ZpPanel', '内容面板', '内容与数据'],
  ['ZpChart', '图表', '内容与数据'],
  ['ZpTimeline', '赛段时间线', '内容与数据'],
  ['ZpCodeBlock', '代码块', '内容与数据'],
  ['ZpBadge', '徽章', '图标与装饰'],
  ['ZpIcon', '线性图标', '图标与装饰'],
  ['ZpSteelBall', '铁球图标', '图标与装饰'],
  ['ZpSteelBall3D', '三维铁球', '图标与装饰'],
  ['ZpAtmosphere', '西部映画氛围层', '图标与装饰'],
] as const
const examples = import.meta.glob<Component>('./examples/*.vue', { eager: true, import: 'default' })
const sources = import.meta.glob<string>('./examples/*.vue', { eager: true, query: '?raw', import: 'default' })
const options = [{ value: '', label: '全部分类' }, ...groups.map(label => ({ value: label, label }))]
const query = ref('')
const group = ref('')
const chosen = ref('ZpProgress')
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase()
  return entries.filter(([name, label, category]) =>
    (!group.value || group.value === category) && (name + ' ' + label).toLowerCase().includes(term))
})
const current = computed(() => filtered.value.find(([name]) => name === chosen.value) ?? filtered.value[0])
const sidebarItems = computed(() => filtered.value.map(([value, label]) => ({ value, label, detail: value })))
const path = computed(() => current.value ? './examples/' + current.value[0] + '.vue' : '')
const snippet = computed(() => sources[path.value]?.replace("from '../../src'", "from 'zeppeli-style'\nimport 'zeppeli-style/style.css'") ?? '')
const filters = ref<HTMLElement>()
const copyTip = ref('')
let tipTimer: ReturnType<typeof setTimeout> | undefined
const materialSpecs = [
  {
    name: '做旧栗棕马鞍压花皮',
    en: 'Distressed Saddle Leather',
    desc: '牛皮粒面浮雕、做旧擦色、手工蜡线缝针、四角黄铜铆钉与底部热压棋盘格',
    surfaceClass: 'zp-surface-leather',
    snippet: '<ZpPanel background="leather">...</ZpPanel>',
    token: '--zp-leather-texture',
    utility: '.zp-surface-leather',
  },
  {
    name: '那不勒斯深紫天鹅绒',
    en: 'Spin Vector Velvet',
    desc: '斜向丝绒褶皱光泽与绒毛颗粒，面板形态自带重铸古黄铜双框与球头铆钉',
    surfaceClass: 'zp-surface-velvet',
    snippet: '<ZpPanel background="velvet">...</ZpPanel>',
    token: '--zp-velvet-texture',
    utility: '.zp-surface-velvet',
  },
  {
    name: '做旧测绘羊皮纸',
    en: 'Surveyor Parchment',
    desc: '纸纤维凹凸浮雕、茶渍边缘暗晕与西部测绘十字坐标格，用于页面底景与卡片',
    surfaceClass: 'zp-surface-parchment',
    snippet: '<ZpPanel background="grid">...</ZpPanel>',
    token: '--zp-parchment-texture',
    utility: '.zp-surface-parchment',
  },
  {
    name: '敲打古金箔',
    en: 'Hammered Antique Gold',
    desc: '锤击凹坑金属光照纹理与铸造厚边，用于金色按钮、精选徽章与重点标识',
    surfaceClass: 'zp-surface-gold',
    snippet: '<ZpButton kind="gold">赞助赛事</ZpButton>',
    token: '--zp-hammered-gold',
    utility: '.zp-surface-gold',
  },
  {
    name: '氧化铜绿锻钢',
    en: 'Oxidized Forged Steel',
    desc: '锻打氧化铜绿钢纹与重型双层倒角，用于主操作按钮、进度轨与三维铁球',
    surfaceClass: 'zp-surface-steel',
    snippet: '<ZpButton>收藏手记</ZpButton>',
    token: '--zp-forged-steel',
    utility: '.zp-surface-steel',
  },
] as const
const intensityTokens = [
  { token: '--zp-grain-opacity', value: '0.34', desc: '35mm 胶片细颗粒叠加浓度' },
  { token: '--zp-rivet-opacity', value: '1', desc: '四角球头黄铜铆钉与马鞍皮压花带显隐强度' },
  { token: '--zp-dust-opacity', value: '1', desc: '午后斜阳浮尘与黄金角火星粒子层透明度' },
  { token: '--zp-vignette-opacity', value: '1', desc: '四角茶褐羊皮电影暗角浓度' },
] as const
async function copySpec(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value)
    copyTip.value = '已复制：' + label
  } catch {
    copyTip.value = '复制受限，请手动复制：' + value
  }
  clearTimeout(tipTimer)
  tipTimer = setTimeout(() => { copyTip.value = '' }, 2600)
}
function resetFilters() {
  query.value = ''
  group.value = ''
  nextTick(() => filters.value?.querySelector('input')?.focus())
}
</script>

<template>
  <main class="catalog">
    <h1>组件目录</h1>
    <div ref="filters" class="catalog-filters" role="search" aria-label="筛选组件">
      <ZpTextField v-model="query" type="search" label="搜索组件" placeholder="中文名称或组件名" />
      <ZpSelect v-model="group" label="分类" :options="options" />
      <ZpIconButton icon="close" label="清除筛选" :disabled="!query && !group" @click="resetFilters" />
    </div>
    <p class="catalog-count" role="status">{{ filtered.length }} 个组件</p>
    <div v-if="current" class="catalog-layout">
      <ZpSidebar label="组件列表" :items="sidebarItems" :model-value="current[0]"
        @update:model-value="chosen = $event ?? ''" />
      <section class="catalog-detail" aria-labelledby="catalog-title">
        <div class="catalog-heading"><h2 id="catalog-title">{{ current[1] }}</h2><ZpBadge tone="purple">{{ current[2] }}</ZpBadge></div>
        <div class="catalog-preview"><component :is="examples[path]" :key="path" /></div>
        <ZpCodeBlock :title="current[0] + ' · Vue'" :code="snippet" />
      </section>
    </div>
    <ZpEmptyState v-else title="没有符合条件的组件" description="可更换关键词，或清除筛选查看全部组件。">
      <ZpButton @click="resetFilters">显示全部组件</ZpButton>
    </ZpEmptyState>
    <section class="material-board" aria-labelledby="material-board-title">
      <div class="material-board-head">
        <h2 id="material-board-title">开箱材质与 CSS 设计变量</h2>
        <span v-if="copyTip" class="material-copy-tip" role="status">{{ copyTip }}</span>
      </div>
      <p class="material-board-desc">
        通过 <code>&lt;ZpPanel background="paper | grid | leather | velvet"&gt;</code>、通用材质类
        <code>.zp-surface-*</code> 或下方 CSS 变量即可直接复刻马鞍皮、深紫丝绒、测绘羊皮纸、敲打古金箔与氧化锻钢质感；点击标签即可复制。
      </p>
      <div class="material-cards">
        <article v-for="m in materialSpecs" :key="m.token" class="material-card">
          <div class="material-swatch" :class="m.surfaceClass">
            <small>{{ m.en }}</small>
            <strong>{{ m.name }}</strong>
          </div>
          <div class="material-body">
            <p>{{ m.desc }}</p>
            <div class="material-chips">
              <button type="button" @click="copySpec(m.snippet, m.name + ' 组件写法')">{{ m.snippet }}</button>
              <button type="button" @click="copySpec('var(' + m.token + ')', m.token)">{{ m.token }}</button>
              <button type="button" @click="copySpec(m.utility, m.utility)">{{ m.utility }}</button>
            </div>
          </div>
        </article>
      </div>
      <div class="intensity-list">
        <button
          v-for="item in intensityTokens"
          :key="item.token"
          type="button"
          class="intensity-row"
          @click="copySpec(item.token + ': ' + item.value + ';', item.token)"
        >
          <span class="intensity-token">{{ item.token }}</span>
          <span class="intensity-desc">{{ item.desc }}</span>
          <span class="intensity-val">默认 {{ item.value }}</span>
        </button>
      </div>
    </section>
  </main>
</template>

<style>
.catalog { padding-top: 1.5rem; }
.catalog-filters { display: grid; grid-template-columns: minmax(0, 24rem) minmax(8rem, 12rem) auto; align-items: end; justify-content: start; gap: .7rem; }
.catalog-count { margin: 1.25rem 0 .65rem; color: var(--zp-brown); font-size: .9rem; }
.catalog-layout { display: grid; grid-template-columns: minmax(12rem, .75fr) minmax(0, 2fr); border-block: 1px solid var(--zp-line); }
.catalog-layout > .zp-sidebar { border-right: 1px solid var(--zp-line); }
@media (min-width: 681px) {
  .catalog-layout:has(> .zp-sidebar > [aria-expanded='false']) { grid-template-columns: 8rem minmax(0, 1fr); }
}
.catalog-detail { min-width: 0; padding: 1.25rem clamp(.8rem, 3vw, 2rem); }
.catalog-heading { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; margin-bottom: 1rem; }
.catalog-heading h2 { margin: 0; font-size: 1.65rem; }
.catalog-preview { padding: 1.25rem; background: #fff9eb; border: 1px solid var(--zp-line); }
.catalog-preview > .zp-icon-button { margin-right: .5rem; }
.catalog-preview > svg + svg { margin-left: .7rem; }
.material-board { margin-top: 2.5rem; padding-top: 1.75rem; border-top: 1.5px solid var(--zp-line); }
.material-board-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem; }
.material-board h2 { margin: 0; font-size: 1.45rem; font-family: var(--zp-font-heading); }
.material-copy-tip { font: 700 .8rem/1.4 var(--zp-font-label); color: var(--zp-brand-primary-hover); }
.material-board-desc { margin: .5rem 0 1.1rem; color: var(--zp-text-secondary); }
.material-board-desc code { font-family: var(--zp-font-label); font-size: .85em; }
.material-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 1rem; }
.material-card {
  border: 1.5px solid var(--zp-border-default);
  border-radius: var(--zp-radius-md);
  overflow: hidden;
  background: var(--zp-surface-card);
  box-shadow: var(--zp-shadow-card);
  min-width: 0;
}
.material-swatch {
  min-height: 86px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: .2rem;
  border-bottom: 1.5px solid var(--zp-border-default);
}
.material-swatch.zp-surface-gold {
  text-shadow: 0 1px 0 rgb(255 250 222 / .86);
}
.material-swatch small { font: 700 .7rem/1.2 var(--zp-font-label); letter-spacing: .08em; text-transform: uppercase; opacity: .82; }
.material-swatch strong { font-size: 1rem; }
.material-body { padding: .85rem .95rem 1rem; display: grid; gap: .65rem; }
.material-body p { margin: 0; font-size: .86rem; color: var(--zp-text-secondary); line-height: 1.5; }
.material-chips { display: flex; flex-wrap: wrap; gap: .4rem; }
.material-chips button {
  max-width: 100%;
  padding: .28rem .5rem;
  border: 1px solid var(--zp-border-default);
  border-radius: var(--zp-radius-sm);
  background: var(--zp-paper-100);
  color: var(--zp-text-primary);
  font: 600 .72rem/1.35 var(--zp-font-label);
  cursor: pointer;
  text-align: left;
  overflow-wrap: anywhere;
  transition: border-color .12s ease, transform .12s ease;
}
.material-chips button:hover { border-color: var(--zp-brand-accent); transform: translateY(-1px); }
.intensity-list { display: grid; gap: .45rem; margin-top: 1rem; }
.intensity-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .4rem .9rem;
  width: 100%;
  padding: .6rem .85rem;
  border: 1px solid var(--zp-border-default);
  border-radius: var(--zp-radius-sm);
  background: var(--zp-surface-card);
  color: var(--zp-text-primary);
  cursor: pointer;
  text-align: left;
}
.intensity-row:hover { border-color: var(--zp-brand-accent); }
.intensity-token { font: 700 .8rem/1.3 var(--zp-font-label); }
.intensity-desc { flex: 1 1 180px; font-size: .85rem; color: var(--zp-text-secondary); }
.intensity-val { font: 700 .76rem/1.3 var(--zp-font-label); color: var(--zp-gold-700); }
@media (max-width: 680px) {
  .catalog-filters { grid-template-columns: minmax(0, 1fr) auto; }
  .catalog-filters > .zp-field:first-child { grid-column: 1 / -1; }
  .catalog-layout { grid-template-columns: minmax(0, 1fr); }
  .catalog-layout > .zp-sidebar { border-right: 0; border-bottom: 1px solid var(--zp-line); }
  .catalog-detail { padding: 1rem 0; }
}
</style>
