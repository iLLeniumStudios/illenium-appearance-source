<script lang="ts">
  import type { PedFaceFeatures, PedHeadBlend } from '@illenium-appearance/contract';
  import { store } from '../lib/store.svelte';
  import SubNav from '../components/SubNav.svelte';
  import Stepper from '../components/Stepper.svelte';
  import Slider from '../components/Slider.svelte';
  import FaceCode from '../components/FaceCode.svelte';

  const FREEMODE = ['mp_m_freemode_01', 'mp_f_freemode_01'];

  const t = $derived(store.locales);
  const config = $derived(store.config!);
  const settings = $derived(store.settings!);
  const data = $derived(store.data!);

  const tabs = $derived(
    [
      config.ped && { id: 'model', label: t.ped.model, camera: 'default' as const },
      store.isFreemode && config.headBlend && { id: 'heritage', label: t.headBlend.title, camera: 'head' as const },
      store.isFreemode && config.faceFeatures && { id: 'face', label: t.faceFeatures.title, camera: 'head' as const },
      store.feature('faceImportExport') &&
        store.isFreemode &&
        config.headBlend &&
        config.faceFeatures && { id: 'faceCode', label: t.faceCode.title, camera: 'head' as const },
    ].filter(tab => !!tab),
  );

  let active = $state<string>();
  const current = $derived(tabs.find(tab => tab.id === active) ?? tabs[0]);

  // Only when the whole head is editable (new characters, ped menu): a random face is a starting point there
  const canRandomize = $derived(store.feature('randomize') && store.isFreemode && config.headBlend && config.faceFeatures && config.headOverlays);

  let pedSearch = $state('');
  const models = $derived(settings.ped.model.items);
  const freemodeModels = $derived(models.filter(model => FREEMODE.includes(model)));
  const otherModels = $derived.by(() => {
    const query = pedSearch.trim().toLowerCase();
    return models.filter(model => !FREEMODE.includes(model) && (!query || model.toLowerCase().includes(query)));
  });

  const blendCards: { title: string; rows: { key: keyof PedHeadBlend; label: string; mix?: boolean }[] }[] = $derived([
    {
      title: t.headBlend.shape.title,
      rows: [
        { key: 'shapeFirst', label: t.headBlend.shape.firstOption },
        { key: 'shapeSecond', label: t.headBlend.shape.secondOption },
        { key: 'shapeMix', label: t.headBlend.shape.mix, mix: true },
      ],
    },
    {
      title: t.headBlend.skin.title,
      rows: [
        { key: 'skinFirst', label: t.headBlend.skin.firstOption },
        { key: 'skinSecond', label: t.headBlend.skin.secondOption },
        { key: 'skinMix', label: t.headBlend.skin.mix, mix: true },
      ],
    },
    {
      title: t.headBlend.race.title,
      rows: [
        { key: 'shapeThird', label: t.headBlend.race.shape },
        { key: 'skinThird', label: t.headBlend.race.skin },
        { key: 'thirdMix', label: t.headBlend.race.mix, mix: true },
      ],
    },
  ]);

  const faceGroups: { title: string; rows: { key: keyof PedFaceFeatures; label: string }[] }[] = $derived([
    {
      title: t.faceFeatures.nose.title,
      rows: [
        { key: 'noseWidth', label: t.faceFeatures.nose.width },
        { key: 'nosePeakHigh', label: t.faceFeatures.nose.height },
        { key: 'nosePeakSize', label: t.faceFeatures.nose.size },
        { key: 'noseBoneHigh', label: t.faceFeatures.nose.boneHeight },
        { key: 'nosePeakLowering', label: t.faceFeatures.nose.peakHeight },
        { key: 'noseBoneTwist', label: t.faceFeatures.nose.boneTwist },
      ],
    },
    {
      title: t.faceFeatures.eyebrows.title,
      rows: [
        { key: 'eyeBrownHigh', label: t.faceFeatures.eyebrows.height },
        { key: 'eyeBrownForward', label: t.faceFeatures.eyebrows.depth },
      ],
    },
    {
      title: t.faceFeatures.cheeks.title,
      rows: [
        { key: 'cheeksBoneHigh', label: t.faceFeatures.cheeks.boneHeight },
        { key: 'cheeksBoneWidth', label: t.faceFeatures.cheeks.boneWidth },
        { key: 'cheeksWidth', label: t.faceFeatures.cheeks.width },
      ],
    },
    {
      title: t.faceFeatures.eyesAndMouth.title,
      rows: [
        { key: 'eyesOpening', label: t.faceFeatures.eyesAndMouth.eyesOpening },
        { key: 'lipsThickness', label: t.faceFeatures.eyesAndMouth.lipsThickness },
      ],
    },
    {
      title: t.faceFeatures.jaw.title,
      rows: [
        { key: 'jawBoneWidth', label: t.faceFeatures.jaw.width },
        { key: 'jawBoneBackSize', label: t.faceFeatures.jaw.size },
      ],
    },
    {
      title: t.faceFeatures.chin.title,
      rows: [
        { key: 'chinBoneLowering', label: t.faceFeatures.chin.lowering },
        { key: 'chinBoneLenght', label: t.faceFeatures.chin.length },
        { key: 'chinBoneSize', label: t.faceFeatures.chin.size },
        { key: 'chinHole', label: t.faceFeatures.chin.hole },
      ],
    },
    { title: t.faceFeatures.neck.title, rows: [{ key: 'neckThickness', label: t.faceFeatures.neck.thickness }] },
  ]);
</script>

<div class="screen">
  <SubNav
    {tabs}
    active={current?.id}
    onselect={tab => {
      active = tab.id;
      store.setCamera(tab.camera);
    }}
  />

  <div class="section-content">
    {#if canRandomize}
      <button type="button" class="section-tab randomize" onclick={() => store.randomize()}>{t.randomize}</button>
    {/if}
    {#if current?.id === 'model'}
      <div class="section-group">
        <h3 class="section-title">{t.ped.title}</h3>
        {#if freemodeModels.length > 0}
          <div class="model-buttons">
            {#each freemodeModels as model, index (index)}
              <button type="button" class="model-btn" class:active={data.model === model} onclick={() => store.changeModel(model)}>
                <span class="model-icon">{model === 'mp_f_freemode_01' ? '♀' : '♂'}</span>
                <span>{model}</span>
              </button>
            {/each}
          </div>
        {/if}

        {#if models.length > freemodeModels.length}
          <div class="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input class="search-input" type="text" placeholder={t.editor.search} bind:value={pedSearch} />
          </div>
          <div class="ped-grid">
            {#each otherModels as model, index (index)}
              <button type="button" class="ped-card" class:active={data.model === model} title={model} onclick={() => store.changeModel(model)}>
                <span class="ped-name">{model}</span>
              </button>
            {:else}
              <p class="empty-state">{t.editor.noResults}</p>
            {/each}
          </div>
        {/if}
      </div>
    {:else if current?.id === 'heritage'}
      <div class="section-group">
        <h3 class="section-title">{t.headBlend.title}</h3>
        {#each blendCards as card (card.title)}
          <div class="slider-card">
            <span class="slider-card-label">{card.title}</span>
            {#each card.rows as row (row.key)}
              {@const range = settings.headBlend[row.key]}
              {#if row.mix && 'factor' in range}
                <Slider
                  label={row.label}
                  value={data.headBlend[row.key]}
                  min={range.min}
                  max={range.max}
                  step={range.factor}
                  percent
                  onchange={value => store.changeHeadBlend(row.key, value)}
                />
              {:else}
                <Stepper
                  label={row.label}
                  value={data.headBlend[row.key]}
                  min={range.min}
                  max={range.max}
                  onchange={value => store.changeHeadBlend(row.key, value)}
                />
              {/if}
            {/each}
          </div>
        {/each}
      </div>
    {:else if current?.id === 'faceCode'}
      <div class="section-group">
        <h3 class="section-title">{t.faceCode.title}</h3>
        <FaceCode />
      </div>
    {:else if current?.id === 'face'}
      <div class="section-group">
        <h3 class="section-title">{t.faceFeatures.title}</h3>
        {#each faceGroups as group (group.title)}
          <div class="slider-card">
            <span class="slider-card-label">{group.title}</span>
            {#each group.rows as row (row.key)}
              {@const range = settings.faceFeatures[row.key]}
              <Slider
                label={row.label}
                value={data.faceFeatures[row.key]}
                min={range.min}
                max={range.max}
                step={range.factor}
                onchange={value => store.changeFaceFeature(row.key, value)}
              />
            {/each}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .model-buttons {
    display: flex;
    gap: 12px;
  }
  .model-btn {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 14px 12px;
    border-radius: var(--radius-md);
    background: var(--bg-card);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    cursor: pointer;
    font-family: var(--font);
    font-size: 12px;
    transition: all var(--transition);
  }
  .model-btn:hover {
    border-color: var(--border-hover);
    background: var(--bg-card-hover);
  }
  .model-btn.active {
    background: var(--bg-card-selected);
    border-color: var(--accent-border);
    color: var(--accent);
    box-shadow: 0 0 16px var(--accent-glow);
  }
  .model-icon {
    font-size: 26px;
  }
  .ped-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
  }
  .ped-card {
    padding: 10px 8px;
    border-radius: var(--radius-sm);
    background: var(--bg-card);
    border: 1px solid var(--border);
    cursor: pointer;
    font-family: var(--font);
    transition: all var(--transition);
    overflow: hidden;
  }
  .ped-card:hover {
    border-color: var(--border-hover);
    background: var(--bg-card-hover);
  }
  .ped-card.active {
    border-color: var(--accent-border);
    background: var(--bg-card-selected);
  }
  .ped-name {
    display: block;
    font-size: 12px;
    font-weight: 500;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ped-card.active .ped-name {
    color: var(--accent);
    font-weight: 600;
  }
</style>
