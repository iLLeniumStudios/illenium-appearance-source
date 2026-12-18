<script lang="ts">
  import { CAMERA_POSES, clothingCart, type CameraKey, type CameraPose, type PedAppearance } from '@illenium-appearance/contract';
  import { store } from './lib/store.svelte';
  import { format } from './lib/format';
  import Creator from './screens/Creator.svelte';
  import Hair from './screens/Hair.svelte';
  import Clothing from './screens/Clothing.svelte';
  import Tattoos from './screens/Tattoos.svelte';
  import Outfits from './screens/Outfits.svelte';
  import Modal from './components/Modal.svelte';

  type ScreenId = 'creator' | 'hair' | 'clothing' | 'tattoos' | 'outfits';

  // Camera preset each section opens with (sub-tabs pick their own afterwards)
  const SECTION_CAMERA: Record<ScreenId, CameraKey> = {
    creator: 'default',
    hair: 'head',
    clothing: 'body',
    tattoos: 'body',
    outfits: 'default',
  };

  // Orbit sensitivity (feature orbitCamera)
  const YAW_PER_PIXEL = 0.4;
  const PITCH_PER_PIXEL = 0.25;
  const HEIGHT_PER_PIXEL = 0.004;

  const t = $derived(store.locales);

  const sections = $derived.by((): { id: ScreenId; label: string }[] => {
    const config = store.config;
    if (!config) return [];
    return [
      (config.ped || (store.isFreemode && (config.headBlend || config.faceFeatures))) && {
        id: 'creator' as const,
        label: config.ped ? t.ped.title : t.headBlend.title,
      },
      config.headOverlays && { id: 'hair' as const, label: t.headOverlays.title },
      (config.components || config.props) && { id: 'clothing' as const, label: t.components.title },
      store.isFreemode && config.tattoos && { id: 'tattoos' as const, label: t.tattoos.title },
      ((store.feature('outfitsInEditor') && config.components) || (store.feature('starterOutfits') && config.starterOutfits)) && {
        id: 'outfits' as const,
        label: t.outfits.title,
      },
    ].filter(section => !!section);
  });

  let screen = $state<ScreenId>();
  const current = $derived(sections.find(section => section.id === screen)?.id ?? sections[0]?.id);

  let modal = $state<'save' | 'exit'>();

  const clothingItems = $derived(store.feature('clothingItems') ? store.settings?.clothingItems : undefined);
  const cart = $derived(
    clothingItems && clothingItems.mode !== 'free' && store.data
      ? clothingCart(clothingItems, store.cartBase, $state.snapshot(store.data) as PedAppearance)
      : undefined,
  );

  const cameras: { key: CameraKey; label: string }[] = $derived([
    { key: 'head', label: t.editor.cameraHead },
    { key: 'body', label: t.editor.cameraBody },
    { key: 'bottom', label: t.editor.cameraBottom },
    { key: 'default', label: t.camera.resetView },
  ]);

  // ---- camera drag (feature orbitCamera; right button turns the ped with feature cameraTurnPed) ----
  let drag: { pointerId: number; x: number; y: number; turnPed: boolean } | undefined;

  function onPointerDown(event: PointerEvent) {
    if (!store.feature('orbitCamera') || event.target !== event.currentTarget || drag) return;
    if (event.button !== 0 && event.button !== 2) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, turnPed: event.button === 2 && store.feature('cameraTurnPed') };
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.turnPed) store.orbit({ pedYaw: dx * YAW_PER_PIXEL });
    else if (event.shiftKey) store.orbit({ height: dy * HEIGHT_PER_PIXEL });
    else store.orbit({ yaw: -dx * YAW_PER_PIXEL, pitch: dy * PITCH_PER_PIXEL });
  }

  function onWheel(event: WheelEvent) {
    if (!store.feature('orbitCamera') || event.target !== event.currentTarget || event.deltaY === 0) return;
    store.orbit({ zoom: Math.sign(event.deltaY) });
  }

  function onKeyDown(event: KeyboardEvent) {
    // Typing in a text field must not spin the ped (number inputs take no letters); a focused select takes letters as
    // typeahead
    const target = event.target;
    if (
      (target instanceof HTMLInputElement && target.type !== 'number') ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    )
      return;
    if (event.key === 'a') store.rotatePed('left');
    else if (event.key === 'd') store.rotatePed('right');
  }

  function confirm(accept: boolean) {
    if (accept && modal === 'save') store.save();
    else if (accept && modal === 'exit') store.exit();
    modal = undefined;
  }
</script>

<svelte:window onkeydown={store.visible ? onKeyDown : undefined} />

{#if store.visible}
  <div
    class="app"
    role="application"
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onlostpointercapture={() => (drag = undefined)}
    onwheel={onWheel}
    oncontextmenu={event => event.target === event.currentTarget && event.preventDefault()}
  >
    <div class="panel">
      <div class="panel-glow"></div>

      <div class="header">
        <div class="header-left">
          <h1 class="title">{t.editor.title}</h1>
          <span class="store-name">{t.editor.subtitle}</span>
        </div>
        {#if cart && clothingItems?.mode === 'shop'}
          <div class="header-right">
            <div class="money-section">
              <span class="money-label">{t.clothingItems.total}</span>
              <span class="money-value">${cart.total.toLocaleString()}</span>
            </div>
            <div class="money-section">
              <span class="money-label">{t.clothingItems.storeFee}</span>
              <span class="money-value dim">${clothingItems.basePrice.toLocaleString()}</span>
            </div>
          </div>
        {/if}
      </div>

      <div class="divider"></div>

      {#if store.loadFailed}
        <div class="screen">
          <p class="empty-state">{t.editor.loadFailed}</p>
        </div>
      {:else if !store.ready}
        <div class="screen"><div class="spinner"></div></div>
      {:else}
        {#if sections.length > 1}
          <div class="section-nav">
            {#each sections as section (section.id)}
              <button
                type="button"
                class="section-btn"
                class:active={current === section.id}
                onclick={() => {
                  screen = section.id;
                  store.setCamera(SECTION_CAMERA[section.id]);
                }}>{section.label}</button
              >
            {/each}
          </div>
        {/if}

        {#if current === 'creator'}
          <Creator />
        {:else if current === 'hair'}
          <Hair />
        {:else if current === 'clothing'}
          <Clothing />
        {:else if current === 'tattoos'}
          <Tattoos />
        {:else if current === 'outfits'}
          <Outfits />
        {/if}
      {/if}

      {#if cart && cart.missing > 0}
        <p class="cart-warning">{format(t.clothingItems.missingWarning, cart.missing)}</p>
      {/if}

      <div class="action-bar">
        {#if store.ready}
          <button type="button" class="btn btn-primary" onclick={() => (modal = 'save')}>{t.editor.confirm}</button>
        {/if}
        {#if store.loadFailed || store.config?.enableExit}
          <button type="button" class="btn btn-exit" onclick={() => (store.loadFailed ? store.exit() : (modal = 'exit'))}>{t.editor.exit}</button>
        {/if}
      </div>

      {#if store.notice}
        <button type="button" class="notice" onclick={() => (store.notice = undefined)} title={t.editor.dismiss}>{store.notice}</button>
      {/if}
    </div>

    {#if store.ready}
      <div class="camera-pill">
        {#each cameras as camera (camera.key)}
          <button type="button" class="cam-btn" class:active={store.camera === camera.key} onclick={() => store.setCamera(camera.key)}>
            {#if store.camera === camera.key}<span class="cam-dot"></span>{/if}
            {camera.label}
          </button>
        {/each}
        <div class="cam-row">
          <button type="button" class="cam-icon" title={t.editor.rotateLeft} onclick={() => store.rotatePed('left')}>⟲</button>
          <button type="button" class="cam-icon" title={t.editor.rotateRight} onclick={() => store.rotatePed('right')}>⟳</button>
        </div>
        <button type="button" class="cam-btn small" onclick={() => store.turnAround()}>{t.editor.turnAround}</button>
        {#if store.feature('cameraLight')}
          <button type="button" class="cam-btn small" class:active={store.light} onclick={() => store.setLight(!store.light)}>{t.camera.light}</button>
        {/if}
        {#if store.feature('cameraPoses')}
          <label class="pose">
            <span>{t.camera.pose}</span>
            <select
              value={store.pose}
              onchange={event => {
                const select = event.currentTarget as HTMLSelectElement;
                store.setPose(select.value as CameraPose);
                // Give A / D back to the ped: a focused select would take them as typeahead
                select.blur();
              }}
            >
              {#each CAMERA_POSES as pose (pose)}
                <option value={pose}>{t.camera.poses[pose]}</option>
              {/each}
            </select>
          </label>
        {/if}
      </div>

      {#if store.feature('orbitCamera')}
        <p class="camera-hint">{t.camera.hint}{store.feature('cameraTurnPed') ? ` · ${t.camera.hintTurnPed}` : ''}</p>
      {/if}
    {/if}

    {#if modal}
      <Modal
        title={modal === 'save' ? t.modal.save.title : t.modal.exit.title}
        description={modal === 'save' ? t.modal.save.description : t.modal.exit.description}
        accept={t.modal.accept}
        decline={t.modal.decline}
        onresult={confirm}
      >
        {#if modal === 'save' && cart}
          <div class="cart">
            <span class="cart-title">{t.clothingItems.cart}</span>
            {#each cart.lines as line (`${line.piece.kind}-${line.piece.id}`)}
              <div class="cart-line" class:warn={line.status === 'missing'}>
                <span>{line.piece.kind === 'prop' ? t.props.title : t.components.title} {line.piece.id} · #{line.piece.drawable}/{line.piece.texture}</span>
                <span>
                  {line.status === 'buy' ? `$${line.price}` : line.status === 'owned' ? t.clothingItems.fromInventory : t.clothingItems.missing}
                </span>
              </div>
            {:else}
              <div class="cart-line">{t.clothingItems.cartEmpty}</div>
            {/each}
            {#if clothingItems?.mode === 'shop'}
              <div class="cart-line total"><span>{t.clothingItems.total}</span><span>${cart.total}</span></div>
            {/if}
          </div>
        {/if}
      </Modal>
    {/if}
  </div>
{/if}

<style>
  .app {
    width: 100vw;
    height: 100vh;
    display: flex;
    position: relative;
  }
  .panel {
    width: 440px;
    height: calc(100vh - 40px);
    margin: 20px;
    border-radius: var(--radius-lg);
    background: var(--bg-panel);
    backdrop-filter: blur(20px);
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }
  .panel-glow {
    height: 2px;
    background: linear-gradient(90deg, transparent 0%, var(--accent) 25%, var(--accent) 75%, transparent 100%);
    opacity: 0.5;
    flex-shrink: 0;
  }
  .header {
    display: flex;
    justify-content: space-between;
    padding: 20px 20px 16px;
    background: var(--bg-header);
    flex-shrink: 0;
  }
  .title {
    font-size: 24px;
    font-weight: 800;
    letter-spacing: 4px;
    margin-bottom: 6px;
    text-transform: uppercase;
  }
  .store-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--accent);
    opacity: 0.9;
  }
  .header-right {
    text-align: right;
  }
  .money-section {
    margin-bottom: 4px;
  }
  .money-label {
    display: block;
    font-size: 10px;
    font-weight: 500;
    color: var(--text-muted);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .money-value {
    font-size: 20px;
    font-weight: 700;
  }
  .money-value.dim {
    font-size: 14px;
    font-weight: 500;
    color: var(--text-secondary);
  }
  .divider {
    height: 1px;
    margin: 0 16px;
    background: var(--border);
    flex-shrink: 0;
  }
  .section-nav {
    display: flex;
    gap: 4px;
    padding: 8px 16px;
    flex-shrink: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .section-nav::-webkit-scrollbar {
    display: none;
  }
  .section-btn {
    flex: 1 1 0;
    min-width: 0;
    padding: 10px 4px;
    min-height: 38px;
    border-radius: var(--radius-sm);
    font-size: 11px;
    font-weight: 600;
    font-family: var(--font);
    letter-spacing: 0.3px;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--text-secondary);
    background: var(--bg-card);
    border: 1px solid var(--border);
    cursor: pointer;
    transition: all var(--transition);
    text-transform: uppercase;
    white-space: nowrap;
  }
  .section-btn:hover {
    color: var(--text-hover);
    border-color: var(--border-hover);
  }
  .section-btn.active {
    color: var(--accent);
    background: var(--accent-tint);
    border-color: var(--accent-border);
  }
  .spinner {
    width: 28px;
    height: 28px;
    margin: 60px auto;
    border-radius: 50%;
    border: 3px solid var(--accent-dim);
    border-top-color: var(--accent);
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .cart-warning {
    margin: 0 16px 6px;
    font-size: 12px;
    color: var(--red);
  }
  .action-bar {
    display: flex;
    gap: 8px;
    padding: 12px 16px 16px;
    border-top: 1px solid var(--border);
    flex-shrink: 0;
  }
  .btn {
    padding: 12px 0;
    border-radius: var(--radius-sm);
    font-size: 14px;
    font-weight: 600;
    font-family: var(--font);
    cursor: pointer;
    transition: all var(--transition);
    border: 1px solid transparent;
  }
  .btn-primary {
    flex: 2;
    background: var(--accent-dim);
    border-color: var(--accent-border);
    color: var(--accent);
  }
  .btn-primary:hover {
    background: rgba(var(--accent-rgb), 0.28);
  }
  .btn-exit {
    flex: 1;
    background: var(--red-dim);
    border-color: var(--red-border);
    color: var(--red);
  }
  .notice {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 84px;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background: rgba(40, 14, 14, 0.95);
    border: 1px solid var(--red-border);
    color: var(--text-primary);
    font-family: var(--font);
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }
  .camera-pill {
    position: fixed;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    width: 104px;
    background: rgba(var(--panel-rgb), 0.88);
    backdrop-filter: blur(12px);
    border: 1px solid var(--border);
    border-radius: 44px;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 18px 0;
    gap: 6px;
  }
  .cam-btn {
    width: 88px;
    padding: 10px 0;
    min-height: 38px;
    background: none;
    border: none;
    color: var(--text-secondary);
    font-size: 14px;
    font-weight: 500;
    font-family: var(--font);
    cursor: pointer;
    position: relative;
    transition: all var(--transition);
    border-radius: 8px;
  }
  .cam-btn:hover {
    color: var(--text-hover);
    background: rgba(255, 255, 255, 0.04);
  }
  .cam-btn.active {
    color: var(--accent);
    font-weight: 600;
    background: var(--accent-glow);
  }
  .cam-btn.small {
    font-size: 11px;
    min-height: 30px;
    padding: 6px 0;
  }
  .cam-dot {
    position: absolute;
    left: 4px;
    top: 50%;
    transform: translateY(-50%);
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 8px var(--accent);
  }
  .cam-row {
    display: flex;
    gap: 6px;
    border-top: 1px solid var(--border);
    padding-top: 8px;
    margin-top: 4px;
  }
  .cam-icon {
    width: 36px;
    height: 32px;
    border-radius: 8px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    font-size: 16px;
    cursor: pointer;
  }
  .cam-icon:hover {
    color: var(--accent);
    border-color: var(--accent-border);
  }
  .pose {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .pose select {
    width: 88px;
    padding: 4px;
    border-radius: 6px;
    background: var(--bg-input);
    color: var(--text-primary);
    border: 1px solid var(--border);
    font-family: var(--font);
    font-size: 11px;
  }
  .camera-hint {
    position: fixed;
    right: 20px;
    bottom: 20px;
    padding: 6px 12px;
    border-radius: var(--radius-pill);
    background: rgba(var(--panel-rgb), 0.7);
    color: var(--text-muted);
    font-size: 11px;
    pointer-events: none;
  }
  .cart {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 12px;
    font-size: 12px;
  }
  .cart-title {
    font-size: 10px;
    font-weight: 700;
    color: var(--accent);
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .cart-line {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    color: var(--text-secondary);
  }
  .cart-line.warn {
    color: var(--red);
  }
  .cart-line.total {
    border-top: 1px solid var(--border);
    padding-top: 4px;
    font-weight: 700;
    color: var(--text-primary);
  }
</style>
