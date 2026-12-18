<script lang="ts">
  import {
    clothingPieceStatus,
    clothingSlotPrice,
    clothingSlotRule,
    isFreeClothingPiece,
    ownedClothingDrawables,
    thumbnailUrl,
    type ClothesKey,
    type ClothingPieceStatus,
  } from '@illenium-appearance/contract';
  import { SvelteSet } from 'svelte/reactivity';
  import { store } from '../lib/store.svelte';
  import { buildCategories, categoryDrawables, type Category } from '../lib/categories';
  import { allowedValues } from '../lib/blacklist';
  import { format } from '../lib/format';
  import Stepper from '../components/Stepper.svelte';

  // Cards are rendered in batches as the grid scrolls (a slot can have hundreds of drawables)
  const BATCH = 48;

  const t = $derived(store.locales);
  const config = $derived(store.config!);
  const settings = $derived(store.settings!);
  const data = $derived(store.data!);

  const categories = $derived(buildCategories(config, settings, t, store.isFreemode, store.feature('clothingGroups')));
  let activeId = $state<string>();
  const active = $derived(categories.find(category => category.id === activeId) ?? categories[0]);

  let search = $state('');
  let ownedOnly = $state(false);
  let limit = $state(BATCH);

  const thumbnails = $derived(store.feature('thumbnails') ? settings.thumbnails : undefined);
  const clothingItems = $derived(store.feature('clothingItems') ? settings.clothingItems : undefined);
  /** Image URLs that failed to load: those cards show their number instead */
  const failed = new SvelteSet<string>();

  function slotOf(category: Category) {
    return category.kind === 'component'
      ? { worn: data.components.find(c => c.component_id === category.slot), settings: store.componentSettings(category.slot) }
      : { worn: data.props.find(p => p.prop_id === category.slot), settings: store.propSettings(category.slot) };
  }

  /** The slot's piece when the menu opened (same model): it is worn, so neither charged nor hidden by "owned only" */
  function startOf(category: Category) {
    const base = store.cartBase;
    if (!base || base.model !== data.model) return undefined;
    return category.kind === 'component'
      ? base.components.find(c => c.component_id === category.slot)
      : base.props.find(p => p.prop_id === category.slot);
  }

  function drawablesOf(category: Category): number[] {
    const drawables = categoryDrawables(category, settings);
    // Free-for-all slots (e.g. arms) have nothing to own
    if (!ownedOnly || !clothingItems || clothingItems.mode === 'free' || clothingSlotRule(clothingItems, category.kind, category.slot)?.all)
      return drawables;
    const owned = new Set(ownedClothingDrawables(clothingItems, category.kind, category.slot));
    const start = startOf(category);
    if (start) owned.add(start.drawable);
    return drawables.filter(drawable => owned.has(drawable));
  }

  const items = $derived.by(() => {
    if (!active) return [];
    const query = search.trim().toLowerCase();
    return drawablesOf(active).filter(drawable => !query || String(drawable).includes(query) || active.label.toLowerCase().includes(query));
  });

  const slot = $derived(active ? slotOf(active) : undefined);

  function select(category: Category) {
    activeId = category.id;
    limit = BATCH;
    store.setCamera(category.camera);
  }

  function cycle(direction: number) {
    if (categories.length === 0) return;
    const index = categories.findIndex(category => category.id === active?.id);
    select(categories[(index + direction + categories.length) % categories.length]);
  }

  function wear(drawable: number) {
    if (!active) return;
    if (active.kind === 'component') store.changeComponentDrawable(active.slot, drawable);
    else store.changePropDrawable(active.slot, drawable);
  }

  function setTexture(texture: number) {
    if (!active) return;
    if (active.kind === 'component') store.changeComponentTexture(active.slot, texture);
    else store.changePropTexture(active.slot, texture);
  }

  /** Drawable arrows step through the grid's list (blacklist and clothing group applied), wrapping */
  function stepDrawable(direction: number) {
    if (!slot?.worn || items.length === 0) return;
    const index = items.indexOf(slot.worn.drawable);
    const next = index === -1 ? items[direction > 0 ? 0 : items.length - 1] : items[(index + direction + items.length) % items.length];
    if (next !== slot.worn.drawable) wear(next);
  }

  function typedDrawable(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const value = Number.parseInt(input.value, 10);
    if (items.includes(value) && value !== slot?.worn?.drawable) wear(value);
    else input.value = String(slot?.worn?.drawable ?? '');
  }

  function status(category: Category, drawable: number, texture: number): ClothingPieceStatus | undefined {
    if (!clothingItems) return undefined;
    const piece = { kind: category.kind, id: category.slot, drawable, texture };
    const start = startOf(category);
    const unchanged = !!start && start.drawable === drawable && (drawable < 0 || start.texture === texture);
    return unchanged && !isFreeClothingPiece(clothingItems, piece) ? 'worn' : clothingPieceStatus(clothingItems, piece);
  }

  const takeOffTo = $derived.by(() => {
    if (!active || !slot?.worn) return undefined;
    if (active.kind === 'prop') return slot.worn.drawable >= 0 ? -1 : undefined;
    const target = clothingItems ? clothingSlotRule(clothingItems, active.kind, active.slot)?.takeOff : undefined;
    return target !== undefined && target !== slot.worn.drawable ? target : undefined;
  });

  const toggles: { key: ClothesKey; label: string }[] = $derived([
    { key: 'head', label: t.editor.clothesHead },
    { key: 'body', label: t.editor.clothesBody },
    { key: 'bottom', label: t.editor.clothesBottom },
  ]);

  function loadMore(node: HTMLElement) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) limit += BATCH;
    });
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }

  function imageUrl(category: Category, drawable: number, texture: number): string | undefined {
    if (!thumbnails) return undefined;
    const url = thumbnailUrl(thumbnails, category.kind, category.slot, drawable, texture);
    return url && !failed.has(url) ? url : undefined;
  }
</script>

<div class="screen">
  <div class="clothing-toggles">
    {#each toggles as toggle (toggle.key)}
      <button type="button" class="toggle-btn" class:stripped={store.stripped[toggle.key]} onclick={() => store.toggleClothes(toggle.key)}>
        {toggle.label}
      </button>
    {/each}
    {#if store.feature('randomOutfit')}
      <button type="button" class="toggle-btn random" onclick={() => store.randomOutfit()}>{t.randomOutfit}</button>
    {/if}
  </div>

  <div class="search-row">
    <div class="search-wrap">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
      <input class="search-input" type="text" placeholder={t.editor.search} bind:value={search} oninput={() => (limit = BATCH)} />
    </div>
    {#if clothingItems && clothingItems.mode !== 'free'}
      <label class="owned-toggle">
        <input type="checkbox" bind:checked={ownedOnly} onchange={() => (limit = BATCH)} />
        <span>{t.clothingItems.ownedOnly}</span>
      </label>
    {/if}
  </div>

  <div class="tabs-wrapper">
    <button type="button" class="nav-arrow" aria-label="previous" onclick={() => cycle(-1)}>&#8249;</button>
    <div class="tabs">
      {#each categories as category (category.id)}
        <button type="button" class="tab" class:active={active?.id === category.id} onclick={() => select(category)}>
          {category.label}
          <span class="tab-count">{drawablesOf(category).length}</span>
        </button>
      {/each}
    </div>
    <button type="button" class="nav-arrow" aria-label="next" onclick={() => cycle(1)}>&#8250;</button>
  </div>

  {#if active && slot?.worn}
    {@const worn = slot.worn}
    <div class="grid" class:thumbs={!!thumbnails}>
      {#each items.slice(0, limit) as drawable (drawable)}
        {@const selected = worn.drawable === drawable}
        {@const texture = selected ? worn.texture : 0}
        {@const url = imageUrl(active, drawable, texture)}
        {@const pieceStatus = status(active, drawable, texture)}
        <button type="button" class="card" class:selected class:missing={pieceStatus === 'missing'} onclick={() => wear(drawable)}>
          <div class="card-image">
            {#if url}
              <img
                class="card-img"
                src={url}
                alt={String(drawable)}
                loading="lazy"
                decoding="async"
                onerror={() => failed.add(url)}
              />
            {:else}
              <span class="card-number">{drawable < 0 ? t.editor.none : drawable}</span>
            {/if}
          </div>
          <div class="card-info">
            <span class="card-label">{url ? `#${drawable}` : ''}</span>
            {#if pieceStatus === 'worn'}
              <span class="badge">{t.clothingItems.worn}</span>
            {:else if pieceStatus === 'owned'}
              <span class="badge">{t.clothingItems.owned}</span>
            {:else if pieceStatus === 'buy'}
              <span class="badge buy">{format(t.clothingItems.buy, clothingSlotPrice(clothingItems!, active.kind, active.slot))}</span>
            {:else if pieceStatus === 'missing'}
              <span class="badge warn">{t.clothingItems.missing}</span>
            {/if}
          </div>
        </button>
      {:else}
        <p class="empty-state">{t.editor.noResults}</p>
      {/each}
      {#if items.length > limit}
        <div class="load-more" use:loadMore></div>
      {/if}
    </div>

    <div class="detail-bar">
      <div class="detail-info">
        <span class="detail-label">{active.label}</span>
        <div class="control-nav">
          <button type="button" class="tex-btn" aria-label="-" onclick={() => stepDrawable(-1)}>&#8249;</button>
          <input class="drawable-input" type="number" value={worn.drawable} aria-label={t.components.drawable} onchange={typedDrawable} />
          <button type="button" class="tex-btn" aria-label="+" onclick={() => stepDrawable(1)}>&#8250;</button>
        </div>
      </div>
      {#if slot.settings && worn.drawable >= 0}
        {@const textureRange = { min: Math.max(slot.settings.texture.min, 0), max: slot.settings.texture.max }}
        {#if allowedValues(textureRange, slot.settings.blacklist.textures).length > 1}
          <div class="detail-textures">
            <Stepper
              label={t.components.texture}
              value={worn.texture}
              min={textureRange.min}
              max={textureRange.max}
              blacklisted={slot.settings.blacklist.textures}
              stacked
              onchange={setTexture}
            />
          </div>
        {/if}
      {/if}
      {#if takeOffTo !== undefined}
        <button type="button" class="remove-btn" title={clothingItems ? t.clothingItems.takeOff : t.editor.none} onclick={() => wear(takeOffTo!)}>✕</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .clothing-toggles {
    display: flex;
    gap: 6px;
    padding: 0 16px 8px;
    flex-shrink: 0;
  }
  .toggle-btn {
    flex: 1;
    padding: 7px 0;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    font-family: var(--font);
    color: var(--text-secondary);
    background: var(--bg-card);
    border: 1px solid var(--border);
    cursor: pointer;
    transition: all var(--transition);
  }
  .toggle-btn:hover {
    color: var(--text-primary);
    border-color: var(--border-hover);
  }
  .toggle-btn.stripped {
    color: var(--red);
    border-color: var(--red-border);
    background: var(--red-dim);
  }
  .toggle-btn.random {
    color: var(--gold);
    border-color: var(--gold-border);
  }
  .search-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
  }
  .search-row .search-wrap {
    flex: 1;
  }
  .owned-toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--text-secondary);
    white-space: nowrap;
    cursor: pointer;
  }
  .owned-toggle input {
    accent-color: var(--accent);
  }
  .tabs-wrapper {
    display: flex;
    align-items: center;
    padding: 4px 8px 12px;
    flex-shrink: 0;
    gap: 4px;
  }
  .tabs {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    flex: 1;
    min-width: 0;
    scroll-behavior: smooth;
    scrollbar-width: none;
  }
  .tabs::-webkit-scrollbar {
    display: none;
  }
  .tab {
    padding: 8px 14px;
    border-radius: var(--radius-pill);
    font-size: 13px;
    font-weight: 500;
    font-family: var(--font);
    color: var(--text-secondary);
    background: var(--bg-card);
    border: 1px solid var(--border);
    cursor: pointer;
    white-space: nowrap;
    transition: all var(--transition);
  }
  .tab:hover {
    color: var(--text-primary);
    border-color: var(--border-hover);
  }
  .tab.active {
    color: var(--accent);
    font-weight: 600;
    background: var(--accent-tint);
    border-color: var(--accent-border);
  }
  .tab-count {
    font-size: 10px;
    opacity: 0.5;
    margin-left: 3px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    grid-auto-rows: 78px;
    gap: 8px;
    padding: 2px 16px;
    overflow-y: auto;
    flex: 1;
    min-height: 0;
    align-content: start;
  }
  .grid.thumbs {
    grid-template-columns: repeat(3, 1fr);
    grid-auto-rows: 150px;
  }
  .card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: all var(--transition);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    font-family: var(--font);
    padding: 0;
  }
  .card:hover {
    background: var(--bg-card-hover);
    border-color: var(--accent-border);
    transform: scale(var(--hover-scale));
    box-shadow: 0 0 12px var(--accent-glow);
  }
  .card.selected {
    background: var(--bg-card-selected);
    border: 2px solid var(--accent-border);
    box-shadow:
      0 0 20px var(--accent-glow),
      inset 0 0 20px var(--accent-glow);
  }
  .card.missing {
    opacity: 0.55;
  }
  .card-image {
    flex: 1;
    min-height: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-card-image);
  }
  .card-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .card-number {
    font-size: 20px;
    font-weight: 700;
    color: var(--text-secondary);
  }
  .card.selected .card-number {
    color: var(--accent);
  }
  .card-info {
    padding: 4px 8px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 4px;
    min-height: 22px;
  }
  .card-label {
    font-size: 11px;
    font-weight: 600;
    color: var(--text-muted);
  }
  .badge {
    font-size: 9px;
    font-weight: 700;
    color: var(--accent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .badge.buy {
    color: var(--green);
  }
  .badge.warn {
    color: var(--red);
  }
  .load-more {
    grid-column: 1 / -1;
    height: 1px;
  }
  .detail-bar {
    margin: 12px 16px 8px;
    padding: 12px 14px;
    background: var(--accent-tint);
    border: 1px solid var(--accent-border);
    border-radius: var(--radius-md);
    display: flex;
    align-items: center;
    gap: 14px;
    flex-shrink: 0;
  }
  .detail-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .detail-label {
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
    opacity: 0.8;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }
  .detail-textures {
    flex: 1;
    min-width: 0;
  }
  .control-nav {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .tex-btn {
    width: 32px;
    height: 32px;
    border-radius: 6px;
    background: var(--accent-dim);
    border: 1px solid var(--accent-border);
    color: var(--accent);
    font-size: 18px;
    cursor: pointer;
    font-family: var(--font);
  }
  .drawable-input {
    width: 56px;
    text-align: center;
    padding: 4px 6px;
    min-height: 32px;
    background: var(--bg-input);
    border: 1px solid var(--border);
    border-radius: 6px;
    color: var(--accent);
    font-size: 16px;
    font-family: var(--font);
    font-weight: 700;
    outline: none;
  }
  .remove-btn {
    margin-left: auto;
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    background: var(--red-dim);
    border: 1px solid var(--red-border);
    color: var(--red);
    font-size: 16px;
    cursor: pointer;
    flex-shrink: 0;
  }
</style>
