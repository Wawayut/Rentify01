<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { Download, Printer, ChartNoAxesCombined } from 'lucide-vue-next'
import { api, errorMessage } from '../api'
import { useRentalStore } from '../store'
import { money, human, dateLabel } from '../types'
import Chart from '../components/Chart.vue'
const props = defineProps<{summary?:boolean}>()
const store = useRentalStore()
const month = ref(new Date().toISOString().slice(0,7))
const type = ref('monthly-income')
const property = ref(''), tenant = ref(''), unit = ref('')
const report = ref<any>(null), error = ref(''), loading = ref(false)
const applied = ref({month:month.value,type:type.value,property:'',tenant:'',unit:''})
const types = ['monthly-income','tenant-history','overdue-payments','occupancy','vacant','lease-expiration','outstanding-balances','property-performance']
const title = (v:string) => human(v.replaceAll('-',' '))
async function refresh() {
  if (loading.value) return
  loading.value = true; error.value = ''
  const filters = {month:month.value,type:type.value,property:property.value,tenant:tenant.value,unit:unit.value}
  try {
    const result = props.summary
      ? (await api.get('/dashboard/summary',{params:{month:filters.month}})).data
      : (await api.get('/reports/'+filters.type,{params:filters})).data
    report.value = result
    applied.value = filters
  } catch(e) { error.value = errorMessage(e); report.value = null }
  finally { loading.value = false }
}
onMounted(() => {
  void refresh()
  for (const r of ['properties','tenants','units'] as const) void store.load(r).catch(e=>{error.value=errorMessage(e)})
})
watch(()=>props.summary,()=>{ report.value=null; resetFilters(); void refresh() })
const summaryData = computed(() => report.value && Array.isArray(report.value.trend) ? report.value : null)
const rows = computed<any[]>(() => Array.isArray(report.value) ? report.value.map(x=>({
  Record: x.name || x.fullName || x.tenant?.fullName || x.lease?.tenant?.fullName || x.invoice?.lease?.tenant?.fullName || x.number || 'Record',
  Detail: x.property?.name || x.unit?.number || x.lease?.unit?.number || x.invoice?.lease?.unit?.number || (x.endDate ? dateLabel(x.endDate) : '') || x.status || '—',
  Amount: x.amount ?? x.amountDue ?? x.monthlyRent ?? null,
  Balance: x.balance ?? null
})) : [])
const chart = computed(()=>({type:'bar' as const,data:{labels:summaryData.value?.trend.map((t:any)=>t.month) || [],datasets:[
  {label:'Expected',data:summaryData.value?.trend.map((t:any)=>Number(t.expected)) || [],backgroundColor:'#a7c957',borderRadius:4},
  {label:'Collected',data:summaryData.value?.trend.map((t:any)=>Number(t.collected)) || [],backgroundColor:'#286743',borderRadius:4}
]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom' as const}},scales:{y:{beginAtZero:true}}}}))
function csv() {
  const data = summaryData.value ? summaryData.value.trend : rows.value
  if (!data.length) return
  const keys = Object.keys(data[0])
  const esc = (v:unknown) => '"'+String(v ?? '').replaceAll('"','""')+'"'
  const blob = new Blob([[keys.map(esc).join(','),...data.map((r:any)=>keys.map(k=>esc(r[k])).join(','))].join('\n')],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(blob), a=document.createElement('a')
  a.href=url; a.download='rentify-'+applied.value.month+'.csv'; a.click(); URL.revokeObjectURL(url)
}
function printReport() { window.print() }
function resetFilters() { property.value=''; tenant.value=''; unit.value='' }
</script>
<template>
  <div class="insights-page">
    <div class="page-heading insights-heading">
      <div><div class="eyebrow">INSIGHTS</div><h1>{{ summary?'Monthly summary':'Reports' }}</h1><p>{{ summary?'Track billing obligations and cash received.':'Explore rental operations using live records.' }}</p></div>
      <div class="report-actions">
        <button class="secondary-button" :disabled="!report || loading" @click="csv"><Download :size="16"/> CSV</button>
        <button class="secondary-button" :disabled="!report || loading" @click="printReport"><Printer :size="16"/> Print / PDF</button>
      </div>
    </div>
    <form class="report-filter-panel" @submit.prevent="refresh">
      <div class="report-filter-grid">
        <label>Reporting month<input v-model="month" type="month" required/></label>
        <template v-if="!summary">
          <label>Report type<select v-model="type"><option v-for="t in types" :key="t" :value="t">{{ title(t) }}</option></select></label>
          <label>Property<select v-model="property" @change="unit=''"><option value="">All properties</option><option v-for="p in store.records.properties" :key="p.id" :value="p.id">{{ p.name }}</option></select></label>
          <label>Tenant<select v-model="tenant"><option value="">All tenants</option><option v-for="t in store.records.tenants" :key="t.id" :value="t.id">{{ t.fullName }}</option></select></label>
          <label>Unit<select v-model="unit"><option value="">All units</option><option v-for="u in (store.records.units || []).filter(u=>!property || u.propertyId===property)" :key="u.id" :value="u.id">{{ u.number }} · {{ u.property?.name }}</option></select></label>
        </template>
      </div>
      <div class="report-filter-actions"><button v-if="!summary" type="button" class="secondary-button" @click="resetFilters">Clear filters</button><button class="primary-button" :disabled="loading">{{ loading?'Loading…':'Apply filters' }}</button></div>
    </form>
    <p v-if="error" class="error-banner">{{ error }}</p>
    <div class="report-caption">{{ summary?'Monthly summary':title(applied.type) }} · {{ applied.month }}</div>
    <template v-if="summaryData">
      <section class="stat-grid">
        <article v-for="item in [{label:'Expected rent',value:money(summaryData.expected)},{label:'Cash collected',value:money(summaryData.collected)},{label:'Outstanding',value:money(summaryData.outstanding)},{label:'Collection rate',value:Number(summaryData.rate).toFixed(1)+'%'}]" :key="item.label" class="stat-card">
          <div class="stat-icon"><ChartNoAxesCombined :size="21"/></div><div><span class="stat-label">{{ item.label }}</span><strong>{{ item.value }}</strong></div>
        </article>
      </section>
      <div class="report-grid">
        <section class="panel"><div class="panel-title"><h2>Expected vs. collected</h2></div><div class="chart-area"><Chart :config="chart"/></div></section>
        <section class="panel"><div class="panel-title"><h2>Invoice status</h2></div><div v-for="(count,label) in summaryData.statusCounts" :key="label" class="financial-line"><span>{{ label }}</span><b>{{ count }}</b></div></section>
      </div>
      <section class="print-only">
        <h2>Monthly trend</h2>
        <table><thead><tr><th>Month</th><th>Expected</th><th>Collected</th><th>Outstanding</th></tr></thead>
        <tbody><tr v-for="t in summaryData.trend" :key="t.month"><td>{{ t.month }}</td><td>{{ money(t.expected) }}</td><td>{{ money(t.collected) }}</td><td>{{ money(t.outstanding) }}</td></tr></tbody></table>
      </section>
      <p class="muted">Expected and outstanding amounts use the billing month. Cash collected uses the payment date and may include older invoices.</p>
    </template>
    <section v-else-if="report" class="surface">
      <div class="table-scroll"><table><thead><tr><th>Record</th><th>Detail</th><th>Amount</th><th>Balance</th></tr></thead>
        <tbody><tr v-for="(r,i) in rows" :key="i"><td>{{ r.Record }}</td><td>{{ r.Detail }}</td><td>{{ r.Amount===null?'—':money(r.Amount) }}</td><td>{{ r.Balance===null?'—':money(r.Balance) }}</td></tr></tbody>
      </table><p v-if="!rows.length" class="empty">No matching records. Try changing the filters.</p></div>
    </section>
  </div>
</template>
