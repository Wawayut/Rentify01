<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { Chart, registerables, type ChartConfiguration } from 'chart.js'
Chart.register(...registerables)
const props = defineProps<{config:ChartConfiguration}>()
const canvas = ref<HTMLCanvasElement|null>(null)
let chart:Chart|null = null
function render() { chart?.destroy(); if(canvas.value) chart = new Chart(canvas.value,props.config) }
onMounted(render)
watch(()=>props.config,render,{deep:true})
onBeforeUnmount(()=>chart?.destroy())
</script>
<template><canvas ref="canvas" role="img" aria-label="Rental analytics chart"></canvas></template>
