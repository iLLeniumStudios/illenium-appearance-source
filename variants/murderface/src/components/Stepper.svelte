<script lang="ts">
  import { allowedInput, stepAllowed } from '../lib/blacklist';

  interface Props {
    label: string;
    value: number;
    min: number;
    max: number;
    /** Values the arrows and typed input skip (blacklist / whitelist) */
    blacklisted?: number[];
    /** Small label above the arrows (detail bar) instead of beside them */
    stacked?: boolean;
    onchange: (value: number) => void;
  }

  let { label, value, min, max, blacklisted = [], stacked = false, onchange }: Props = $props();

  function step(direction: number) {
    const next = stepAllowed(value, direction, { min, max }, blacklisted);
    if (next !== undefined) onchange(next);
  }

  function typed(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const parsed = Number.parseInt(input.value, 10);
    const next = Number.isNaN(parsed) ? undefined : allowedInput(parsed, value, { min, max }, blacklisted);
    if (next !== undefined && next !== value) onchange(next);
    else input.value = String(value);
  }
</script>

<div class="stepper" class:stacked>
  <span class="stepper-label">{label}</span>
  <div class="step-arrows">
    <button type="button" class="step-btn" aria-label="-" onclick={() => step(-1)}>&#8249;</button>
    <input type="number" class="step-input" {min} {max} {value} onchange={typed} />
    <button type="button" class="step-btn" aria-label="+" onclick={() => step(1)}>&#8250;</button>
    <span class="step-max">/ {max}</span>
  </div>
</div>

<style>
  .stepper {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    color: var(--text-secondary);
  }
  .stepper.stacked {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .stacked .stepper-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    color: var(--accent);
    opacity: 0.8;
  }
  .stepper-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .step-max {
    font-size: 11px;
    color: var(--text-muted);
    min-width: 34px;
  }
</style>
