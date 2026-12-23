<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { Download, Printer, ChartNoAxesCombined } from 'lucide-vue-next'
import { api, errorMessage } from '../api'
import { useRentalStore } from '../store'
import { money, human } from '../types'
import Chart from '../components/Chart.vue'
const props = defineProps<{summary?:boolean}>()
const store=useRentalStore()
const month=ref(new Date().toISOString().slice(0,7)), type=ref('monthly-income'), property=ref(''), tenant=ref(''), unit=ref(''), report=ref<any>(null), error=ref(''), loading=ref(false)
const types = ['monthly-income','tenant-history','overdue-payments','occupancy','vacant','lease-expiration','outstanding-balances','property-performance']
async function refresh() {
  loading.value=true; error.value=''
  try {
    if(props.summary) await store.dashboard(month.value)
    else report.value=(await api.get('/reports/'+type.value,{params:{month:month.value,property:property.value,tenant:tenant.value,unit:unit.value}})).data
  } catch(e) { error.value=errorMessage(e) } finally { loading.value=false }
}
watch(()=>props.summary,()=>{void refresh(); for(const r of ['properties','tenants','units'] as const) void store.load(r).catch(()=>{})},{immediate:true})
const s=computed(()=>props.summary?store.summary:report.value?.trend?report.value:null)
const rows=computed<any[]>(()=>Array.isArray(report.value)?report.value.map(x=>({
  Record:x.name || x.fullName || x.tenant?.fullName || x.lease?.tenant?.fullName || x.invoice?.lease?.tenant?.fullName || x.number || x.id,
  Detail:x.property?.name || x.unit?.number || x.lease?.unit?.number || x.status || '',
  Amount:x.amount ?? x.amountDue ?? x.monthlyRent ?? '',
  Balance:x.balance ?? ''
})):[])
const chart=computed(()=>({type:'bar' as const,data:{labels:s.value?.trend.map((t:any)=>t.month) || [],datasets:[
  {label:'Expected',data:s.value?.trend.map((t:any)=>Number(t.expected)) || [],backgroundColor:'#a7c957',borderRadius:4},
  {label:'Collected',data:s.value?.trend.map((t:any)=>Number(t.collected)) || [],backgroundColor:'#286743',borderRadius:4}
]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom' as const}},scales:{y:{beginAtZero:true}}}}))
function csv() {
  const data = s.value ? s.value.trend : rows.value
  if(!data.length) return
  const keys=Object.keys(data[0])
  const esc=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"'
  const blob=new Blob([[keys.map(esc).join(','),...data.map((r:any)=>keys.map(k=>esc(r[k])).join(','))].join('\n')],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(blob), a=document.createElement('a'); a.href=url; a.download='rentify-report.csv'; a.click(); URL.revokeObjectURL(url)
}
function printReport() { window.print() }
</script>
<template>
  <div>
    <div class="page-heading"><div><div class="eyebrow">INSIGHTS</div><h1>{{ summary?'Monthly summary':'Reports' }}</h1><p>{{ summary?'Track billing obligations and cash received.':'Explore rental operations using live records.' }}</p></div>
      <div class="row-actions"><button class="secondary-button" @click="csv"><Download :size="16"/> CSV</button><button class="secondary-button" @click="printReport"><Printer :size="16"/> Print / PDF</button></div>
    </div>
    <form class="report-controls" @submit.prevent="refresh">
      <input v-model="month" type="month" aria-label="Reporting month" required/>
      <template v-if="!summary">
        <select v-model="type" aria-label="Report type"><option v-for="t in types" :key="t" :value="t">{{ human(t.replaceAll('-',' ')) }}</option></select>
        <select v-model="property" aria-label="Property"><option value="">All properties</option><option v-for="p in store.records.properties" :key="p.id" :value="p.id">{{ p.name }}</option></select>
        <select v-model="tenant" aria-label="Tenant"><option value="">All tenants</option><option v-for="t in store.records.tenants" :key="t.id" :value="t.id">{{ t.fullName }}</option></select>
        <select v-model="unit" aria-label="Unit"><option value="">All units</option><option v-for="u in store.records.units" :key="u.id" :value="u.id">{{ u.number }}</option></select>
      </template>
      <button class="primary-button" :disabled="loading">Apply filters</button>
    </form>
    <div v-if="error || (summary && store.error)" class="error-banner">{{ error || store.error }}</div>
    <div v-if="loading" class="empty">Loading report…</div>
    <template v-if="s">
      <section class="stat-grid">
        <article v-for="item in [{label:'Expected rent',value:money(s.expected)},{label:'Cash collected',value:money(s.collected)},{label:'Outstanding',value:money(s.outstanding)},{label:'Collection rate',value:Number(s.rate).toFixed(1)+'%'}]" :key="item.label" class="stat-card">
          <div class="stat-icon"><ChartNoAxesCombined :size="21"/></div><div><span class="stat-label">{{ item.label }}</span><strong>{{ item.value }}</strong></div>
        </article>
      </section>
      <div class="report-grid">
        <section class="panel"><div class="panel-title"><h2>Expected vs. collected</h2></div><div class="chart-area"><Chart :config="chart"/></div></section>
        <section class="panel"><div class="panel-title"><h2>Invoice status</h2></div><div v-for="(count,label) in s.statusCounts" :key="label" class="financial-line"><span>{{ label }}</span><b>{{ count }}</b></div></section>
      </div>
      <p class="muted">Expected and outstanding amounts use the billing month. Cash collected uses the payment date and may include older invoices.</p>
    </template>
    <section v-else-if="report" class="surface"><div class="table-scroll"><table><thead><tr><th>Record</th><th>Detail</th><th>Amount</th><th>Balance</th></tr></thead><tbody><tr v-for="(r,i) in rows" :key="i"><td>{{ r.Record }}</td><td>{{ r.Detail }}</td><td>{{ r.Amount ? money(r.Amount) : '—' }}</td><td>{{ r.Balance ? money(r.Balance) : '—' }}</td></tr></tbody></table><p v-if="!rows.length" class="empty">No matching records.</p></div></section>
  </div>
</template>
