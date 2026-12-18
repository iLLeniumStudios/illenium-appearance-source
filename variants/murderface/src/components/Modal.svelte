<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    description: string;
    accept: string;
    decline: string;
    onresult: (accepted: boolean) => void;
    children?: Snippet;
  }

  let { title, description, accept, decline, onresult, children }: Props = $props();
</script>

<div class="modal-overlay" role="presentation" onpointerdown={event => event.target === event.currentTarget && onresult(false)}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={title}>
    <h3 class="modal-title">{title}</h3>
    <p class="modal-description">{description}</p>
    {@render children?.()}
    <div class="modal-actions">
      <button type="button" class="modal-btn primary" onclick={() => onresult(true)}>{accept}</button>
      <button type="button" class="modal-btn cancel" onclick={() => onresult(false)}>{decline}</button>
    </div>
  </div>
</div>

<style>
  .modal-overlay {
    position: fixed;
    inset: 0;
    z-index: 10;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    backdrop-filter: blur(4px);
  }
  .modal {
    width: 360px;
    padding: 24px;
    background: rgba(var(--panel-rgb), 0.98);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
  }
  .modal-title {
    font-size: 18px;
    font-weight: 700;
    margin-bottom: 8px;
  }
  .modal-description {
    font-size: 13px;
    color: var(--text-secondary);
  }
  .modal-actions {
    display: flex;
    gap: 8px;
    margin-top: 20px;
  }
  .modal-btn {
    flex: 1;
    padding: 10px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    font-weight: 600;
    font-family: var(--font);
    cursor: pointer;
    border: 1px solid transparent;
  }
  .modal-btn.primary {
    background: var(--accent-dim);
    color: var(--accent);
    border-color: var(--accent-border);
  }
  .modal-btn.cancel {
    background: var(--bg-input);
    color: var(--text-secondary);
    border-color: var(--border);
  }
</style>
