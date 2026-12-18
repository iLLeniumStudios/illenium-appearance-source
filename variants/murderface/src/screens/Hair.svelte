<script lang="ts">
  import type { PedHeadOverlays } from '@illenium-appearance/contract';
  import { FADE_ZONE } from '@reference/components/Appearance/tattooList';
  import { store } from '../lib/store.svelte';
  import SubNav from '../components/SubNav.svelte';
  import Stepper from '../components/Stepper.svelte';
  import Slider from '../components/Slider.svelte';
  import ColorPicker from '../components/ColorPicker.svelte';

  type OverlayKey = keyof PedHeadOverlays;

  const t = $derived(store.locales);
  const config = $derived(store.config!);
  const settings = $derived(store.settings!);
  const data = $derived(store.data!);

  // Overlays grouped the way murderface's barber split them: facial hair, make-up, skin details
  const GROUPS: Record<string, OverlayKey[]> = {
    beard: ['beard', 'eyebrows', 'chestHair'],
    makeUp: ['makeUp', 'blush', 'lipstick'],
    skin: ['blemishes', 'ageing', 'complexion', 'sunDamage', 'moleAndFreckles', 'bodyBlemishes'],
  };

  const tabs = $derived(
    [
      { id: 'hair', label: t.headOverlays.hair.title },
      store.isFreemode && { id: 'beard', label: t.headOverlays.beard },
      store.isFreemode && { id: 'makeUp', label: t.headOverlays.makeUp },
      store.isFreemode && { id: 'skin', label: t.headOverlays.complexion },
      store.isFreemode && { id: 'eyes', label: t.headOverlays.eyeColor },
    ].filter(tab => !!tab),
  );

  let active = $state('hair');
  const current = $derived(tabs.find(tab => tab.id === active) ?? tabs[0]);

  const fades = $derived(settings.tattoos.items[FADE_ZONE] ?? []);
  const fadeIndex = $derived(Math.max(0, fades.findIndex(fade => fade.name === data.tattoos[FADE_ZONE]?.[0]?.name)));
</script>

<div class="screen">
  <SubNav
    {tabs}
    active={current.id}
    onselect={tab => {
      active = tab.id;
      store.setCamera('head');
    }}
  />

  <div class="section-content">
    {#if current.id === 'hair'}
      <div class="section-group">
        <h3 class="section-title">{t.headOverlays.hair.title}</h3>
        <div class="slider-card">
          <Stepper
            label={t.headOverlays.hair.style}
            value={data.hair.style}
            min={settings.hair.style.min}
            max={settings.hair.style.max}
            blacklisted={settings.hair.blacklist.drawables}
            onchange={value => store.changeHair('style', value)}
          />
          <Stepper
            label={t.headOverlays.hair.texture}
            value={data.hair.texture}
            min={settings.hair.texture.min}
            max={settings.hair.texture.max}
            blacklisted={settings.hair.blacklist.textures}
            onchange={value => store.changeHair('texture', value)}
          />
          {#if store.isFreemode && !config.automaticFade && fades.length > 0}
            <Stepper label={t.headOverlays.hair.fade} value={fadeIndex} min={0} max={fades.length - 1} onchange={value => store.changeFade(value)} />
          {/if}
        </div>
        {#if store.isFreemode}
          <ColorPicker label={t.headOverlays.hair.color} colors={settings.hair.color.items} value={data.hair.color} onchange={value => store.changeHair('color', value)} />
          <ColorPicker
            label={t.headOverlays.hair.highlight}
            colors={settings.hair.highlight.items}
            value={data.hair.highlight}
            onchange={value => store.changeHair('highlight', value)}
          />
        {/if}
      </div>
    {:else if current.id === 'eyes'}
      <div class="section-group">
        <h3 class="section-title">{t.headOverlays.eyeColor}</h3>
        <div class="eye-grid">
          {#each Array.from({ length: settings.eyeColor.max - settings.eyeColor.min + 1 }, (_, i) => settings.eyeColor.min + i) as color (color)}
            <button type="button" class="eye-btn" class:active={data.eyeColor === color} onclick={() => store.changeEyeColor(color)}>{color}</button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="section-group">
        <h3 class="section-title">{current.label}</h3>
        {#each GROUPS[current.id] as key (key)}
          {@const overlaySettings = settings.headOverlays[key]}
          {@const overlay = data.headOverlays[key]}
          <div class="slider-card">
            <span class="slider-card-label">{t.headOverlays[key]}</span>
            <Stepper
              label={t.headOverlays.style}
              value={overlay.style}
              min={overlaySettings.style.min}
              max={overlaySettings.style.max}
              onchange={value => store.changeHeadOverlay(key, 'style', value)}
            />
            <Slider
              label={t.headOverlays.opacity}
              value={overlay.opacity}
              min={overlaySettings.opacity.min}
              max={overlaySettings.opacity.max}
              step={overlaySettings.opacity.factor}
              percent
              accent
              onchange={value => store.changeHeadOverlay(key, 'opacity', value)}
            />
            {#if overlaySettings.color && overlay.color !== undefined}
              <ColorPicker
                label={t.headOverlays.color}
                colors={overlaySettings.color.items}
                value={overlay.color}
                onchange={value => store.changeHeadOverlay(key, 'color', value)}
              />
            {/if}
            {#if key === 'makeUp' && overlaySettings.color && overlay.secondColor !== undefined}
              <ColorPicker
                label={t.headOverlays.secondColor}
                colors={overlaySettings.color.items}
                value={overlay.secondColor}
                onchange={value => store.changeHeadOverlay(key, 'secondColor', value)}
              />
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .eye-grid {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 6px;
  }
  .eye-btn {
    padding: 8px 0;
    border-radius: var(--radius-sm);
    font-size: 12px;
    font-weight: 500;
    font-family: var(--font);
    color: var(--text-secondary);
    background: var(--bg-card);
    border: 1px solid var(--border);
    cursor: pointer;
    transition: all var(--transition);
  }
  .eye-btn:hover {
    color: var(--text-primary);
    border-color: var(--border-hover);
  }
  .eye-btn.active {
    color: var(--accent);
    background: var(--bg-card-selected);
    border-color: var(--accent-border);
    font-weight: 600;
  }
</style>
