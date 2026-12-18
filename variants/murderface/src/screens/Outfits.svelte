<script lang="ts">
  // Outfit manager (features outfitsInEditor / starterOutfits): murderface's list, rebuilt on the contract's outfit callbacks.
  // Its share codes, rename and delete have no counterpart in the contract and are left out.
  import type { EditorOutfit, EditorOutfitList, SaveOutfitResponse } from '@illenium-appearance/contract';
  import { store } from '../lib/store.svelte';
  import { post } from '../lib/nui';
  import { format } from '../lib/format';

  const t = $derived(store.locales);
  const config = $derived(store.config!);
  const showOutfits = $derived(store.feature('outfitsInEditor') && config.components);
  const showStarters = $derived(store.feature('starterOutfits') && !!config.starterOutfits);

  let list = $state<EditorOutfitList>();
  let starters = $state<EditorOutfit[]>([]);
  let loading = $state(true);
  let search = $state('');
  let wearing = $state<string>();
  let name = $state('');
  let message = $state<{ text: string; error: boolean }>();
  let confirmOverwrite = $state<string>();
  let busy = $state(false);
  // Lua saves what the ped wears: not while a clothes toggle has pieces off
  const stripped = $derived(store.stripped.head || store.stripped.body || store.stripped.bottom);

  // Outfits belong to the ped model: fetch again whenever it changes
  $effect(() => {
    void store.data?.model;
    let cancelled = false;
    loading = true;
    Promise.all([
      showOutfits ? post('appearance_get_outfits') : Promise.resolve(undefined),
      showStarters ? post('appearance_get_starter_outfits') : Promise.resolve(undefined),
    ])
      .then(([outfits, starterList]) => {
        if (cancelled) return;
        list = outfits;
        starters = starterList?.outfits ?? [];
      })
      .catch(error => console.error('[murderface] Failed to load outfits', error))
      .finally(() => {
        if (!cancelled) loading = false;
      });
    return () => {
      cancelled = true;
    };
  });

  const filtered = $derived.by(() => {
    const query = search.trim().toLowerCase();
    return (list?.outfits ?? []).filter(outfit => !query || outfit.name.toLowerCase().includes(query));
  });

  async function wear(outfit: EditorOutfit) {
    if (await store.applyOutfit(outfit.id)) wearing = outfit.id;
  }

  function report(response: SaveOutfitResponse, success: string) {
    list = response;
    message = response.success ? { text: success, error: false } : { text: t.outfits.errors[response.error ?? 'failed'], error: true };
  }

  async function saveNew() {
    if (busy || stripped) return;
    busy = true;
    try {
      const response = await post('appearance_save_outfit', { name: name.trim() });
      report(response, t.outfits.saved);
      if (response.success) name = '';
    } finally {
      busy = false;
    }
  }

  async function overwrite(outfit: EditorOutfit) {
    if (confirmOverwrite !== outfit.id) {
      confirmOverwrite = outfit.id;
      return;
    }
    confirmOverwrite = undefined;
    if (busy || stripped) return;
    busy = true;
    try {
      report(await post('appearance_save_outfit', { id: outfit.id }), t.outfits.updated);
    } finally {
      busy = false;
    }
  }
</script>

<div class="screen">
  {#if showOutfits}
    <form
      class="save-row"
      onsubmit={event => {
        event.preventDefault();
        saveNew();
      }}
    >
      <input class="search-input plain" type="text" maxlength="50" placeholder={t.outfits.namePlaceholder} bind:value={name} />
      <button type="submit" class="outfit-action-btn" disabled={busy || stripped || name.trim() === ''}>+ {t.outfits.save}</button>
    </form>
    {#if list}
      <div class="outfit-count">
        <span>{format(t.outfits.count, list.saved, list.max)}</span>
        {#if message}<span class:error={message.error} class="outfit-message">{message.text}</span>{/if}
      </div>
    {/if}
    {#if (list?.outfits.length ?? 0) >= 4}
      <div class="search-wrap pad">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        <input class="search-input" type="text" placeholder={t.editor.search} bind:value={search} />
      </div>
    {/if}
  {/if}

  <div class="outfit-list">
    {#if showStarters && starters.length > 0}
      <div class="collection-header">{t.starterOutfits.title}</div>
      <p class="section-desc">{t.starterOutfits.description}</p>
      {#each starters as outfit (outfit.id)}
        <div class="outfit-card" class:active={wearing === outfit.id}>
          <div class="outfit-info">
            <span class="outfit-name">{outfit.name}</span>
            <span class="outfit-source">{t.outfits.sources.starter}</span>
          </div>
          <button type="button" class="o-btn wear" onclick={() => wear(outfit)}>{t.outfits.apply}</button>
        </div>
      {/each}
    {/if}

    {#if showOutfits}
      {#if showStarters && starters.length > 0}<div class="collection-header">{t.outfits.title}</div>{/if}
      {#each filtered as outfit (outfit.id)}
        <div class="outfit-card" class:active={wearing === outfit.id}>
          <div class="outfit-info">
            <span class="outfit-name">
              {outfit.name}
              {#if wearing === outfit.id}<span class="wearing-badge">{t.clothingItems.worn}</span>{/if}
            </span>
            <span class="outfit-source">{t.outfits.sources[outfit.source]}</span>
          </div>
          <div class="outfit-btns">
            <button type="button" class="o-btn wear" onclick={() => wear(outfit)}>{t.outfits.apply}</button>
            {#if outfit.source === 'player'}
              <button
                type="button"
                class="o-btn share"
                class:confirming={confirmOverwrite === outfit.id}
                title={t.outfits.update}
                disabled={stripped}
                onclick={() => overwrite(outfit)}
              >
                {confirmOverwrite === outfit.id ? t.editor.confirm : '⟳'}
              </button>
            {/if}
          </div>
        </div>
      {:else}
        {#if !loading}<p class="empty-state">{search ? t.editor.noResults : t.outfits.empty}</p>{/if}
      {/each}
    {/if}
  </div>
</div>

<style>
  .pad {
    padding: 0 16px;
  }
  .save-row {
    display: flex;
    gap: 8px;
    padding: 4px 16px 8px;
    flex-shrink: 0;
  }
  .plain {
    padding-left: 12px;
    flex: 1;
  }
  .outfit-action-btn {
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    font-size: 12px;
    font-weight: 600;
    font-family: var(--font);
    cursor: pointer;
    white-space: nowrap;
    background: var(--accent-dim);
    color: var(--accent);
    border: 1px solid var(--accent-border);
  }
  .outfit-action-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .outfit-count {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 0 16px 8px;
    font-size: 11px;
    font-weight: 500;
    color: var(--text-muted);
    flex-shrink: 0;
  }
  .outfit-message {
    color: var(--green);
  }
  .outfit-message.error {
    color: var(--red);
  }
  .outfit-list {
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
    margin-bottom: 6px;
  }
  .outfit-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    margin-bottom: 8px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    transition: all var(--transition);
  }
  .outfit-card:hover {
    border-color: var(--border-hover);
    background: var(--bg-card-hover);
  }
  .outfit-card.active {
    border-color: var(--accent-border);
    background: var(--accent-tint);
    border-left: 3px solid var(--accent);
  }
  .outfit-info {
    min-width: 0;
  }
  .outfit-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .outfit-source {
    font-size: 11px;
    color: var(--text-muted);
  }
  .wearing-badge {
    font-size: 9px;
    font-weight: 600;
    color: var(--accent);
    background: var(--accent-dim);
    border: 1px solid var(--accent-border);
    padding: 1px 6px;
    border-radius: var(--radius-pill);
    margin-left: 6px;
  }
  .outfit-btns {
    display: flex;
    gap: 6px;
  }
  .o-btn {
    padding: 6px 10px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    font-family: var(--font);
    cursor: pointer;
    border: 1px solid transparent;
    transition: all var(--transition);
  }
  .o-btn.wear {
    background: var(--accent-dim);
    color: var(--accent);
    border-color: var(--accent-border);
    font-weight: 700;
  }
  .o-btn.share {
    background: var(--bg-input);
    color: var(--text-secondary);
    border-color: var(--border);
  }
  .o-btn.share.confirming {
    color: var(--gold);
    border-color: var(--gold-border);
  }
</style>
