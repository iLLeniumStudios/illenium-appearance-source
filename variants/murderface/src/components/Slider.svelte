<script lang="ts">
  interface Props {
    label: string;
    value: number;
    min: number;
    max: number;
    /** Step size (settings `factor`) */
    step?: number;
    /** Show the value as a percentage of the range instead of the raw number */
    percent?: boolean;
    accent?: boolean;
    onchange: (value: number) => void;
  }

  let { label, value, min, max, step = 1, percent = false, accent = false, onchange }: Props = $props();

  // Values are multiples of the step: round away float noise (0.30000000000000004)
  const decimals = $derived((String(step).split('.')[1] ?? '').length);
  const fill = $derived(max > min ? ((value - min) / (max - min)) * 100 : 0);
</script>

<div class="slider-group">
  <div class="slider-label">
    <span>{label}</span>
    <span class="slider-value">{percent ? `${Math.round(fill)}%` : value.toFixed(decimals)}</span>
  </div>
  <input
    type="range"
    class="slider"
    class:accent
    {min}
    {max}
    {step}
    {value}
    aria-label={label}
    style="--fill: {fill}%"
    oninput={event => onchange(Number(Number((event.currentTarget as HTMLInputElement).value).toFixed(decimals)))}
  />
</div>
