<script lang="ts">
  interface Props {
    label: string;
    /** RGB triples from the game (settings `color.items`); the index is the colour id */
    colors: number[][];
    value: number;
    onchange: (value: number) => void;
  }

  let { label, colors, value, onchange }: Props = $props();
</script>

<div class="slider-group">
  <div class="slider-label">
    <span>{label}</span>
    <span class="slider-value">{value}</span>
  </div>
  <div class="color-picker">
    {#each colors as rgb, index (index)}
      <button
        type="button"
        class="color-dot"
        class:active={value === index}
        aria-label="{label} {index}"
        style="background: rgb({rgb[0]}, {rgb[1]}, {rgb[2]})"
        onclick={() => onchange(index)}
      ></button>
    {/each}
  </div>
</div>
