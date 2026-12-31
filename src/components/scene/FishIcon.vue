<script setup lang="ts">
defineProps<{ color: string; locked?: boolean }>()
</script>
<template>
  <svg
    viewBox="0 0 20 14"
    width="50"
    height="35"
    shape-rendering="crispEdges"
    aria-hidden="true"
    :style="{ color: locked ? '#77707a' : color }"
  >
    <path
      fill="#39293f"
      d="M1 3h2v1h2v1h1V4h2V2h1V1h4v1h1v1h2v1h2v2h1v3h-2v1h-3v2h-4v-1H7v-1H5v1H3v1H1V8h1V7H1Z"
    />
    <path
      fill="currentColor"
      d="M2 4h1v1h2v1h2V5h1V4h2V2h3v2h3v1h1v1h1v2h-2v1h-3v2h-2v-1H8V9H6V8H5v2H3v1H2V9h1V6H2Z"
    />
    <g v-if="!locked">
      <path fill="#fff1ce" d="M8 8h8v1H9v1H8ZM9 4h4v1H9ZM4 6h1v2H4Z" />
      <path fill="#39293f" d="M14 5h2v2h-2ZM10 6h1v1h-1Z" />
    </g>
  </svg>
</template>
<style scoped>
svg {
  flex-shrink: 0;
  width: 50px;
  height: 35px;
}
</style>
