<script lang="ts" generics="T extends { id: string; label: string }">
  interface Props {
    tabs: T[];
    active: string | undefined;
    onselect: (tab: T) => void;
  }

  let { tabs, active, onselect }: Props = $props();
  let nav: HTMLDivElement | undefined = $state();

  // The arrows step through the tabs (wrapping) and keep the active one in view
  function cycle(direction: number) {
    if (tabs.length === 0) return;
    const index = tabs.findIndex(tab => tab.id === active);
    onselect(tabs[(index + direction + tabs.length) % tabs.length]);
    requestAnimationFrame(() => nav?.querySelector('.section-tab.active')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }));
  }
</script>

{#if tabs.length > 1}
  <div class="sub-nav-wrap">
    <button type="button" class="nav-arrow" aria-label="previous" onclick={() => cycle(-1)}>&#8249;</button>
    <div class="sub-nav" bind:this={nav}>
      {#each tabs as tab (tab.id)}
        <button type="button" class="section-tab" class:active={active === tab.id} onclick={() => onselect(tab)}>{tab.label}</button>
      {/each}
    </div>
    <button type="button" class="nav-arrow" aria-label="next" onclick={() => cycle(1)}>&#8250;</button>
  </div>
{/if}
