<script lang="ts">
  import type { CameraKey, Tattoo } from '@illenium-appearance/contract';
  import { SvelteMap } from 'svelte/reactivity';
  import { store } from '../lib/store.svelte';
  import SubNav from '../components/SubNav.svelte';
  import Slider from '../components/Slider.svelte';

  const BATCH = 60;
  // Opacity the default variant starts a tattoo at (one application in game/util.lua)
  const DEFAULT_OPACITY = 0.1;

  const t = $derived(store.locales);
  const data = $derived(store.data!);
  const opacityRange = $derived(store.settings!.tattoos.opacity);

  const zoneCamera = (zone: string): CameraKey => (zone === 'ZONE_HEAD' ? 'head' : zone.includes('LEG') ? 'bottom' : 'body');

  const tabs = $derived(Object.keys(store.shopTattoos).map(zone => ({ id: zone, label: t.tattoos.items[zone] ?? zone })));
  let activeZone = $state<string>();
  const zone = $derived(tabs.find(tab => tab.id === activeZone)?.id ?? tabs[0]?.id);

  let search = $state('');
  let expanded = $state<string>();
  let previewing = $state<string>();
  let limit = $state(BATCH);
  /** Opacity picked per tattoo (zone + name) before applying */
  const opacities = new SvelteMap<string, number>();

  const applied = $derived(zone ? (data.tattoos[zone] ?? []) : []);
  const list = $derived.by(() => {
    if (!zone) return [];
    const query = search.trim().toLowerCase();
    return (store.shopTattoos[zone] ?? []).filter(
      tattoo => !query || tattoo.label.toLowerCase().includes(query) || tattoo.name.toLowerCase().includes(query) || tattoo.collection.toLowerCase().includes(query),
    );
  });

  const appliedTattoo = (tattoo: Tattoo) => applied.find(item => item.name === tattoo.name);
  const opacityOf = (tattoo: Tattoo) => opacities.get(tattoo.zone + tattoo.name) ?? appliedTattoo(tattoo)?.opacity ?? Math.max(DEFAULT_OPACITY, opacityRange.min);

  function selectZone(id: string) {
    activeZone = id;
    expanded = undefined;
    previewing = undefined;
    limit = BATCH;
    store.setCamera(zoneCamera(id));
  }

  function preview(tattoo: Tattoo) {
    previewing = tattoo.name;
    store.previewTattoo(tattoo, opacityOf(tattoo));
  }

  /** Arrows step the preview through the (filtered) list and keep the previewed row in view */
  function stepPreview(direction: number) {
    if (list.length === 0) return;
    const index = list.findIndex(tattoo => tattoo.name === previewing);
    const next = index === -1 ? (direction > 0 ? 0 : list.length - 1) : (index + direction + list.length) % list.length;
    if (next >= limit) limit = next + BATCH;
    expanded = list[next].name;
    preview(list[next]);
    requestAnimationFrame(() => document.querySelector('.tattoo-item.previewing')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }

  function loadMore(node: HTMLElement) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) limit += BATCH;
    });
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }

  const previewIndex = $derived(list.findIndex(tattoo => tattoo.name === previewing));
</script>

<div class="screen">
  <SubNav {tabs} active={zone} onselect={tab => selectZone(tab.id)} />

  {#if zone}
    <div class="search-wrap pad">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
      <input
        class="search-input"
        type="text"
        placeholder={t.editor.search}
        bind:value={search}
        oninput={() => {
          limit = BATCH;
          previewing = undefined;
        }}
      />
    </div>

    <div class="preview-nav">
      <button type="button" class="step-btn" aria-label="previous" onclick={() => stepPreview(-1)}>&#8249;</button>
      <span class="preview-count">{previewIndex >= 0 ? `${previewIndex + 1} / ${list.length}` : list.length}</span>
      <button type="button" class="step-btn" aria-label="next" onclick={() => stepPreview(1)}>&#8250;</button>
    </div>

    <div class="tattoo-list">
      {#each list.slice(0, limit) as tattoo, index (tattoo.name)}
        {@const isApplied = !!appliedTattoo(tattoo)}
        {@const open = expanded === tattoo.name || isApplied}
        {#if index === 0 || list[index - 1].collection !== tattoo.collection}
          <div class="collection-header">{tattoo.collection}</div>
        {/if}
        <div class="tattoo-item" class:applied={isApplied} class:previewing={previewing === tattoo.name}>
          <div class="tattoo-row">
            <button type="button" class="tattoo-name" onclick={() => (expanded = expanded === tattoo.name ? undefined : tattoo.name)}>
              {tattoo.label}
            </button>
            <div class="tattoo-actions">
              {#if !isApplied}
                <button type="button" class="tat-btn preview" onclick={() => preview(tattoo)}>{t.tattoos.preview}</button>
              {/if}
              <button type="button" class="tat-btn apply" onclick={() => store.applyTattoo(tattoo, opacityOf(tattoo))}>{t.tattoos.apply}</button>
              {#if isApplied}
                <button type="button" class="tat-btn remove" onclick={() => store.deleteTattoo(tattoo)}>{t.tattoos.delete}</button>
              {/if}
            </div>
          </div>
          {#if open}
            <Slider
              label={t.tattoos.opacity}
              value={opacityOf(tattoo)}
              min={opacityRange.min}
              max={opacityRange.max}
              step={opacityRange.factor}
              accent
              onchange={value => {
                opacities.set(tattoo.zone + tattoo.name, value);
                preview(tattoo);
              }}
            />
          {/if}
        </div>
      {:else}
        <p class="empty-state">{t.editor.noResults}</p>
      {/each}
      {#if list.length > limit}
        <div class="load-more" use:loadMore></div>
      {/if}
    </div>
  {:else}
    <p class="empty-state">{t.editor.noResults}</p>
  {/if}

  <div class="tattoo-footer">
    <button type="button" class="reset-btn wide" onclick={() => store.clearTattoos()}>{t.tattoos.deleteAll}</button>
  </div>
</div>

<style>
  .pad {
    padding: 0 16px;
  }
  .preview-nav {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 16px 6px;
  }
  .preview-count {
    flex: 1;
    text-align: center;
    font-size: 12px;
    color: var(--text-muted);
  }
  .tattoo-list {
    flex: 1;
    overflow-y: auto;
    padding: 0 16px 12px;
    min-height: 0;
  }
  .collection-header {
    font-size: 10px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--text-muted);
    padding: 10px 0 4px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 4px;
  }
  .tattoo-item {
    padding: 8px 12px;
    margin-bottom: 4px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    transition: all var(--transition);
  }
  .tattoo-item:hover {
    border-color: var(--border-hover);
    background: var(--bg-card-hover);
  }
  .tattoo-item.applied {
    border-color: var(--accent-border);
    background: var(--accent-tint);
  }
  .tattoo-item.previewing {
    border-color: var(--gold-border);
    box-shadow: 0 0 12px var(--gold-dim);
  }
  .tattoo-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .tattoo-name {
    flex: 1;
    min-width: 0;
    text-align: left;
    background: none;
    border: none;
    padding: 4px 0;
    cursor: pointer;
    font-family: var(--font);
    font-size: 13px;
    font-weight: 600;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tattoo-actions {
    display: flex;
    gap: 4px;
  }
  .tat-btn {
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    font-family: var(--font);
    cursor: pointer;
    border: 1px solid transparent;
    transition: all var(--transition);
  }
  .tat-btn.preview {
    background: var(--bg-input);
    color: var(--text-secondary);
    border-color: var(--border);
  }
  .tat-btn.apply {
    background: var(--accent-dim);
    color: var(--accent);
    border-color: var(--accent-border);
  }
  .tat-btn.remove {
    background: var(--red-dim);
    color: var(--red);
    border-color: var(--red-border);
  }
  .load-more {
    height: 1px;
  }
  .tattoo-footer {
    padding: 8px 16px 0;
    flex-shrink: 0;
  }
  .wide {
    width: 100%;
    justify-content: center;
  }
</style>
