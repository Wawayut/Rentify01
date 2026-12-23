<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LayoutDashboard, Building2, DoorOpen, UsersRound, FileText, ReceiptText, Wallet, ChartNoAxesCombined, ClipboardList, Bell, Menu, PanelLeftClose, PanelLeftOpen, Search, ChevronDown, ChevronRight, X, Leaf, House, Check, ArrowUpRight } from 'lucide-vue-next'
import BrandMark from './components/BrandMark.vue'
import { useRentalStore } from './store'
import { api } from './api'
const route = useRoute(), router = useRouter(), store = useRentalStore()
const collapsed = ref(false), drawer = ref(false), bellOpen = ref(false), search = ref(''), results = ref<any[]>([]), searching = ref(false)
const groups = [
  {label:'WORKSPACE',items:[{name:'Dashboard',path:'/',icon:LayoutDashboard}]},
  {label:'MANAGEMENT',items:[{name:'Properties',path:'/properties',icon:Building2},{name:'Rental Units',path:'/units',icon:DoorOpen},{name:'Tenants',path:'/tenants',icon:UsersRound},{name:'Leases',path:'/leases',icon:FileText},{name:'Invoices',path:'/invoices',icon:ReceiptText},{name:'Payments',path:'/payments',icon:Wallet}]},
  {label:'INSIGHTS',items:[{name:'Monthly Summary',path:'/summary',icon:ChartNoAxesCombined},{name:'Reports',path:'/reports',icon:ClipboardList},{name:'Notifications',path:'/notifications',icon:Bell}]}
]
const page = computed(()=>groups.flatMap(g=>g.items).find(i=>i.path===route.path)?.name || 'Dashboard')
const unread = computed(()=>store.notifications.filter(n=>!n.read).length)
async function find() {
  if (!search.value.trim()) return
  searching.value = true
  const q = search.value.trim()
  const kinds = ['properties','units','tenants','invoices','payments']
  const matches = await Promise.all(kinds.map(async kind => {
    try { return ((await api.get('/'+kind,{params:{q}})).data as any[]).slice(0,3).map(x=>({kind,label:x.fullName || x.name || x.number || x.lease?.tenant?.fullName || x.invoice?.lease?.tenant?.fullName || x.id})) }
    catch { return [] }
  }))
  results.value = matches.flat()
}
function go(kind:string) { results.value=[]; search.value=''; void router.push('/'+kind) }
function toggleNav() { if (window.innerWidth < 900) drawer.value=!drawer.value; else collapsed.value=!collapsed.value }
onMounted(()=>{ store.loadNotifications().catch(()=>{}) })
</script>
<template>
  <div class="app-shell" :class="{collapsed, 'drawer-open':drawer}">
    <div v-if="drawer" class="scrim" @click="drawer=false"></div>
    <aside class="sidebar">
      <div class="brand"><BrandMark/><div class="brand-copy"><strong>Rentify</strong><span>Track. Manage. Grow.</span></div></div>
      <nav aria-label="Main navigation">
        <section v-for="group in groups" :key="group.label" class="nav-group">
          <div class="nav-label">{{ group.label }}</div>
          <RouterLink v-for="item in group.items" :key="item.path" :to="item.path" :title="collapsed ? item.name : undefined" class="nav-link" :class="{active:route.path===item.path}" @click="drawer=false;bellOpen=false">
            <component :is="item.icon" :size="19" :stroke-width="1.9"/><span>{{ item.name }}</span>
          </RouterLink>
        </section>
      </nav>
      <div class="sidebar-foot"><Leaf :size="18"/><span>Rental workspace</span></div>
    </aside>
    <div class="main-area">
      <header class="topbar">
        <button class="icon-button nav-toggle" aria-label="Toggle navigation" @click="toggleNav"><Menu v-if="drawer"/><PanelLeftOpen v-else-if="collapsed"/><PanelLeftClose v-else/></button>
        <div class="crumb"><span>Workspace</span><ChevronRight :size="14"/><strong>{{ page }}</strong></div>
        <div class="top-actions">
          <div class="search-wrap">
            <form class="search-box" @submit.prevent="find"><Search :size="18"/><input v-model="search" placeholder="Search records..." aria-label="Search records" @input="results=[]"/><button v-if="search" type="button" aria-label="Clear search" @click="search='';results=[]"><X :size="15"/></button></form>
            <div v-if="searching && results.length" class="popover search-results">
              <button v-for="(r,i) in results" :key="i" @click="go(r.kind)"><span>{{ r.label }}</span><small>{{ r.kind }} <ArrowUpRight :size="12"/></small></button>
            </div>
          </div>
          <div class="popover-anchor">
            <button class="icon-button bell-button" aria-label="Notifications" :aria-expanded="bellOpen" @click="bellOpen=!bellOpen"><Bell :size="20"/><i v-if="unread"/></button>
            <div v-if="bellOpen" class="popover notification-pop">
              <div class="pop-head"><strong>Notifications</strong><button @click="store.read()">Read all</button></div>
              <p v-if="!store.notifications.length" class="muted">No notifications yet.</p>
              <button v-for="n in store.notifications.slice(0,5)" :key="n.id" class="notice-item" @click="store.read(n.id)"><span class="notice-dot" :class="{seen:n.read}"/><span><b>{{ n.title }}</b><small>{{ n.message }}</small></span><Check v-if="n.read" :size="14"/></button>
              <RouterLink to="/notifications" @click="bellOpen=false">View notification history <ChevronRight :size="14"/></RouterLink>
            </div>
          </div>
          <div class="workspace-user"><div class="avatar"><House :size="19"/></div><div><strong>Landlord</strong><small>Workspace</small></div></div>
        </div>
      </header>
      <main class="content"><RouterView/></main>
    </div>
  </div>
</template>
