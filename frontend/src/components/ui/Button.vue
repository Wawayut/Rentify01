<script setup lang="ts">
import { Primitive, type PrimitiveProps } from 'reka-ui'
interface Props extends PrimitiveProps { variant?:'default'|'outline'; size?:'default'|'sm' }
withDefaults(defineProps<Props>(),{as:'button',variant:'default',size:'default'})
</script>
<template>
  <Primitive :as="as" :as-child="asChild" :class="[variant==='default'?'primary-button':'secondary-button',size==='sm' && 'button-sm']"><slot/></Primitive>
</template>
