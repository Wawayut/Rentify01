<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Bell, Check } from 'lucide-vue-next'
import { useRentalStore } from '../store'
import { errorMessage } from '../api'
import { dateLabel } from '../types'
const store=useRentalStore(), error=ref('')
async function act(id?:string) { try { if(id==='load') await store.loadNotifications(); else await store.read(id) } catch(e) { error.value=errorMessage(e) } }
onMounted(()=>void act('load'))
</script>
<template>
  <div><div class="page-heading"><div><div class="eyebrow">WORKSPACE</div><h1>Notifications</h1><p>Review rental updates and reminders.</p></div><button class="primary-button" @click="act()"><Check :size="17"/> Mark all read</button></div>
    <div v-if="error" class="error-banner">{{ error }}</div>
    <section class="surface"><div v-for="n in store.notifications" :key="n.id" class="notice-row"><div class="stat-icon"><Bell :size="20"/></div><div><b>{{ n.title }}</b><p>{{ n.message }}</p><small>{{ dateLabel(n.createdAt) }}</small></div><button v-if="!n.read" class="secondary-button" @click="act(n.id)">Mark read</button><span v-else class="badge">Read</span></div><p v-if="!store.notifications.length" class="empty">No notifications yet.</p></section>
  </div>
</template>
