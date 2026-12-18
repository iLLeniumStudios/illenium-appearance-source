<script lang="ts">
  // Face code export / import (feature faceImportExport): the contract's shared format, applied through the change callbacks
  import { createFaceCode, parseFaceCode, type PedAppearance } from '@illenium-appearance/contract';
  import { store } from '../lib/store.svelte';

  const t = $derived(store.locales);
  const code = $derived(createFaceCode($state.snapshot(store.data!) as PedAppearance));

  let text = $state('');
  let status = $state<{ text: string; error: boolean }>();
  let exportArea: HTMLTextAreaElement | undefined = $state();

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // CEF may refuse the async clipboard; selecting and copying works there
      exportArea?.select();
      document.execCommand('copy');
    }
    status = { text: t.faceCode.copied, error: false };
  }

  async function apply() {
    const result = parseFaceCode(text, $state.snapshot(store.settings!) as NonNullable<typeof store.settings>);
    if (!result.ok) {
      status = { text: `${t.faceCode.errors[result.error]}${result.field ? ` (${result.field})` : ''}`, error: true };
      return;
    }
    await store.importFace(result.face);
    text = '';
    status = { text: t.faceCode.imported, error: false };
  }
</script>

<div class="slider-card face-code">
  <span class="slider-card-label">{t.faceCode.export}</span>
  <textarea class="code" readonly rows="2" bind:this={exportArea} value={code}></textarea>
  <button type="button" class="reset-btn" onclick={copy}>{t.faceCode.copy}</button>

  <span class="slider-card-label">{t.faceCode.import}</span>
  <textarea class="code" rows="2" placeholder={t.faceCode.placeholder} bind:value={text}></textarea>
  <button type="button" class="reset-btn" disabled={text.trim() === ''} onclick={apply}>{t.faceCode.apply}</button>

  {#if status}<p class="status" class:error={status.error}>{status.text}</p>{/if}
</div>

<style>
  .face-code {
    gap: 6px;
  }
  .code {
    width: 100%;
    resize: none;
    padding: 6px 8px;
    background: var(--bg-input);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    color: var(--text-secondary);
    font-family: ui-monospace, Consolas, monospace;
    font-size: 11px;
    outline: none;
  }
  .code:focus {
    border-color: var(--accent-border);
  }
  .reset-btn {
    align-self: flex-end;
  }
  .reset-btn:disabled {
    opacity: 0.4;
  }
  .status {
    font-size: 12px;
    color: var(--green);
  }
  .status.error {
    color: var(--red);
  }
</style>
