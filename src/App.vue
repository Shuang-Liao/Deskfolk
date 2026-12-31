<script setup lang="ts">
import Workspace from './workspace/Workspace.vue'
import StudioView from './views/StudioView.vue'
const desktop = !!window.studio?.workspace
</script>

<template>
  <Workspace v-if="desktop" />
  <StudioView v-else />
</template>
