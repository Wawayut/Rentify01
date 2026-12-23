<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { House, UsersRound, Wallet, Building2, DoorOpen, CircleDollarSign, CalendarDays, ArrowRight, PlusCircle, FileText, Zap, TrendingUp, Leaf, AlertCircle } from 'lucide-vue-next'
import { useRentalStore } from '../store'
import { money, dateLabel } from '../types'
import Chart from '../components/Chart.vue'
const store = useRentalStore()
const s = computed(()=>store.summary)
const cards = computed(()=>[
  {label:'Total properties',value:s.value?.properties ?? 0,icon:House,sub:'Managed locations'},
  {label:'Rental units',value:s.value?.units ?? 0,icon:Building2,sub:(s.value?.vacant ?? 0)+' vacant units'},
  {label:'Active tenants',value:s.value?.tenants ?? 0,icon:UsersRound,sub:(s.value?.occupied ?? 0)+' occupied units'},
  {label:'Collected this month',value:money(s.value?.collected),icon:Wallet,sub:'Cash received'}
])
const rows = computed(()=>{
  const month = s.value?.month
  return (store.records.invoices || []).filter(i=>String(i.billingMonth).startsWith(month || '')).slice(0,6)
})
const statusColors = ['#469654','#e8bb4a','#8cae69','#cb7054']
const donut = computed(()=>({type:'doughnut' as const,data:{labels:Object.keys(s.value?.statusCounts || {}),datasets:[{data:Object.values(s.value?.statusCounts || {}),backgroundColor:statusColors,borderWidth:0,hoverOffset:2}]},options:{responsive:true,maintainAspectRatio:false,cutout:'73%',plugins:{legend:{display:false}}}}))
const occupancy = computed(()=>({type:'doughnut' as const,data:{labels:['Occupied','Vacant','Maintenance'],datasets:[{data:[s.value?.occupied || 0,s.value?.vacant || 0,Math.max(0,(s.value?.units || 0)-(s.value?.occupied || 0)-(s.value?.vacant || 0))],backgroundColor:['#469654','#a7c957','#d5d8cc'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:'73%',plugins:{legend:{display:false}}}}))
const comparison = computed(()=>{
  const t=s.value?.trend || [], last=Number(t.at(-1)?.collected || 0), previous=Number(t.at(-2)?.collected || 0)
  return previous ? ((last-previous)/previous*100).toFixed(1)+'% vs. last month' : 'No prior-month comparison'
})
const trend = computed(()=>({type:'line' as const,data:{labels:s.value?.trend.map(t=>t.month) || [],datasets:[
  {label:'Expected',data:s.value?.trend.map(t=>Number(t.expected)) || [],borderColor:'#759b56',backgroundColor:'#e6efda',tension:.35,fill:true},
  {label:'Collected',data:s.value?.trend.map(t=>Number(t.collected)) || [],borderColor:'#205b39',backgroundColor:'#205b39',tension:.35}
]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom' as const}},scales:{y:{beginAtZero:true,grid:{color:'#e4e9dd'}}}}}))
onMounted(()=>{void store.dashboard(); void store.load('invoices').catch(()=>{})})
const actions = [
  {name:'Add tenant',icon:PlusCircle,to:'/tenants?new=1'},
  {name:'Add property',icon:House,to:'/properties?new=1'},
  {name:'Record payment',icon:Wallet,to:'/payments?new=1'},
  {name:'Generate invoice',icon:FileText,to:'/invoices?new=1'}
]
</script>
<template>
  <div class="dashboard">
    <section class="welcome">
      <div><div class="eyebrow"><Leaf :size="14"/> RENTAL WORKSPACE</div><h1>Welcome back, Landlord!</h1><p>Here’s your rental overview for today.</p></div>
      <img src="/landscape.svg" alt="" class="landscape"/>
    </section>
    <div v-if="store.error" class="error-banner"><AlertCircle :size="18"/> {{ store.error }} <button @click="store.dashboard()">Retry</button></div>
    <div v-if="store.loading && !s" class="empty">Loading rental overview…</div>
    <template v-if="s">
      <section class="stat-grid" aria-label="Rental statistics">
        <article v-for="c in cards" :key="c.label" class="stat-card">
          <div class="stat-icon"><component :is="c.icon" :size="25" :stroke-width="2.2"/></div>
          <div><span class="stat-label">{{ c.label }}</span><strong>{{ c.value }}</strong><small>{{ c.sub }}</small></div>
        </article>
      </section>
      <div class="dashboard-grid">
        <div class="dashboard-primary">
          <section class="panel">
            <div class="panel-title"><div><UsersRound :size="20"/><h2>Tenants overview</h2></div><RouterLink to="/tenants">View all <ArrowRight :size="16"/></RouterLink></div>
            <div class="table-scroll"><table><thead><tr><th>Tenant</th><th>Unit</th><th>Monthly rent</th><th>Due date</th><th>Status</th></tr></thead>
              <tbody><tr v-for="i in rows" :key="i.id">
                <td><span class="person-cell"><span class="mini-avatar">{{ i.lease.tenant.fullName.charAt(0) }}</span><b>{{ i.lease.tenant.fullName }}</b></span></td>
                <td>{{ i.lease.unit.number }}</td><td>{{ money(i.amountDue) }}</td><td>{{ dateLabel(i.dueDate) }}</td>
                <td><span class="badge" :class="i.status.toLowerCase().replaceAll(' ','-')">{{ i.status }}</span></td>
              </tr></tbody></table><p v-if="!rows.length" class="empty">No invoices for this billing month.</p></div>
          </section>
          <section class="quick-panel">
            <h2><Zap :size="19" fill="currentColor"/> Quick actions</h2>
            <div class="quick-grid"><RouterLink v-for="a in actions" :key="a.name" :to="a.to"><component :is="a.icon" :size="23"/><span>{{ a.name }}</span></RouterLink></div>
          </section>
          <section class="panel trend-panel">
            <div class="panel-title"><div><TrendingUp :size="20"/><h2>Rental income trend</h2></div><RouterLink to="/summary">Summary <ArrowRight :size="16"/></RouterLink></div>
            <div class="chart-area"><Chart :config="trend"/></div>
            <p class="muted">{{ comparison }}</p>
          </section>
          <section class="panel">
            <div class="panel-title"><div><UsersRound :size="20"/><h2>Recent activity</h2></div></div>
            <div class="upcoming-list">
              <div v-for="t in s.recentTenants" :key="t.id" class="upcoming-item"><div><b>{{ t.fullName }}</b><small>Tenant registered · {{ dateLabel(t.createdAt) }}</small></div></div>
              <div v-for="p in s.recentPayments" :key="p.id" class="upcoming-item"><div><b>{{ p.invoice?.lease?.tenant?.fullName }}</b><small>Payment recorded · {{ dateLabel(p.paymentDate) }}</small></div><strong>{{ money(p.amount) }}</strong></div>
            </div>
          </section>
        </div>
        <div class="dashboard-secondary">
          <section class="panel">
            <div class="panel-title"><div><CircleDollarSign :size="20"/><h2>Rent status</h2></div></div>
            <div class="status-chart"><div class="donut"><Chart :config="donut"/><div class="donut-label"><strong>{{ Object.values(s.statusCounts).reduce((a,b)=>a+b,0) }}</strong><small>Invoices</small></div></div>
              <div class="legend"><div v-for="(count,label,i) in s.statusCounts" :key="label"><i :style="{background:statusColors[i]}"/><span>{{ label }}</span><b>{{ count }}</b></div></div>
            </div>
            <div class="financial-line"><span>Expected rent</span><b>{{ money(s.expected) }}</b></div>
            <div class="financial-line"><span>Outstanding</span><b>{{ money(s.outstanding) }}</b></div>
          </section>
          <section class="panel">
            <div class="panel-title"><div><CalendarDays :size="20"/><h2>Upcoming payments</h2></div></div>
            <div class="upcoming-list">
              <div v-for="i in s.upcoming" :key="i.id" class="upcoming-item"><div><b>{{ i.lease.tenant.fullName }}</b><small>{{ dateLabel(i.dueDate) }} · {{ i.lease.unit.number }}</small></div><strong>{{ money(i.balance) }}</strong></div>
              <p v-if="!s.upcoming.length" class="empty">No outstanding payments.</p>
            </div>
            <RouterLink class="panel-link" to="/invoices">View invoices <ArrowRight :size="15"/></RouterLink>
          </section>
          <section class="panel">
            <div class="panel-title"><div><DoorOpen :size="20"/><h2>Unit occupancy</h2></div></div>
            <div class="status-chart"><div class="donut"><Chart :config="occupancy"/><div class="donut-label"><strong>{{ s.units ? Math.round(s.occupied/s.units*100) : 0 }}%</strong><small>Occupied</small></div></div>
              <div class="legend"><div><i style="background:#469654"/>Occupied <b>{{ s.occupied }}</b></div><div><i style="background:#a7c957"/>Vacant <b>{{ s.vacant }}</b></div></div>
            </div>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
