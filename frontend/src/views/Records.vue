<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, Search, Eye, Pencil, Archive, X, Printer, CircleCheck } from 'lucide-vue-next'
import { useRentalStore } from '../store'
import { api, errorMessage } from '../api'
import { type Resource, money, dateLabel, human } from '../types'
import Button from '../components/ui/Button.vue'
const props = defineProps<{resource:Resource}>()
const store = useRentalStore(), route = useRoute(), router = useRouter()
type Field = {key:string;label:string;type?:string;options?:string[];source?:Resource;optional?:boolean}
const types = ['BOARDING_ROOM','APARTMENT','STUDIO','CONDOMINIUM','HOUSE','DORMITORY']
const fields:Record<Resource,Field[]> = {
  properties:[{key:'name',label:'Property name'},{key:'address',label:'Street address'},{key:'city',label:'City'},{key:'province',label:'Province'},{key:'description',label:'Description',optional:true,type:'textarea'}],
  units:[{key:'propertyId',label:'Property',source:'properties'},{key:'number',label:'Unit number'},{key:'type',label:'Unit type',options:types},{key:'monthlyRent',label:'Monthly rent (₱)',type:'number'},{key:'description',label:'Description',optional:true,type:'textarea'},{key:'amenities',label:'Amenities, separated by commas',optional:true},{key:'maintenance',label:'Under maintenance',type:'checkbox',optional:true}],
  tenants:[{key:'fullName',label:'Full name'},{key:'contactNumber',label:'Contact number',type:'tel'},{key:'email',label:'Email address',type:'email',optional:true},{key:'homeAddress',label:'Home address',optional:true},{key:'emergencyName',label:'Emergency contact name',optional:true},{key:'emergencyNumber',label:'Emergency contact number',type:'tel',optional:true},{key:'status',label:'Status',options:['ACTIVE','INACTIVE','ARCHIVED']}],
  leases:[{key:'tenantId',label:'Tenant',source:'tenants'},{key:'unitId',label:'Rental unit',source:'units'},{key:'startDate',label:'Start date',type:'date'},{key:'endDate',label:'End date',type:'date'},{key:'monthlyRent',label:'Monthly rent (₱)',type:'number'},{key:'securityDeposit',label:'Security deposit (₱)',type:'number',optional:true},{key:'advancePayment',label:'Advance payment (₱)',type:'number',optional:true},{key:'status',label:'Status',options:['ACTIVE','PENDING']},{key:'notes',label:'Agreement notes',type:'textarea',optional:true}],
  invoices:[{key:'leaseId',label:'Active lease',source:'leases'},{key:'billingMonth',label:'Billing month',type:'month'},{key:'dueDate',label:'Due date',type:'date'}],
  payments:[{key:'invoiceId',label:'Outstanding invoice',source:'invoices'},{key:'amount',label:'Amount paid (₱)',type:'number'},{key:'paymentDate',label:'Payment date',type:'date'},{key:'method',label:'Payment method',options:['CASH','GCASH','BANK_TRANSFER','MAYA','OTHER']},{key:'reference',label:'Reference number',optional:true},{key:'remarks',label:'Remarks',type:'textarea',optional:true}]
}
const titles:Record<Resource,string> = {properties:'Properties',units:'Rental units',tenants:'Tenants',leases:'Leases',invoices:'Invoices',payments:'Payments'}
const singular:Record<Resource,string> = {properties:'property',units:'rental unit',tenants:'tenant',leases:'lease',invoices:'invoice',payments:'payment'}
const query = ref(''), filter = ref(''), modal = ref<'form'|'detail'|'archive'|null>(null), selected = ref<any>(null), form = ref<Record<string,any>>({}), error = ref(''), toast = ref(''), busy = ref(false), editing = ref(false)
const sourceLoading = ref(false), sourceError = ref('')
const batch = ref(false), batchMonth = ref(new Date().toISOString().slice(0,7)), batchDue = ref(new Date().toISOString().slice(0,10))
const selectedInvoice = computed(()=>(store.records.invoices || []).find(x=>x.id===form.value.invoiceId))
const records = computed(()=>store.records[props.resource] || [])
const filtered = computed(()=>records.value.filter(x=>JSON.stringify(x).toLowerCase().includes(query.value.toLowerCase()) && (!filter.value || x.status === filter.value || x.method === filter.value)))
const filterOptions = computed(()=>[...new Set(records.value.map(x=>x.status || x.method).filter(Boolean))] as string[])
function label(r:Resource,x:any):string {
  if(r==='properties') return x.name+' · '+[x.city,x.province].filter(Boolean).join(', ')
  if(r==='units') return x.number+' · '+(x.property?.name || '')
  if(r==='tenants') return x.fullName
  if(r==='leases') return [x.tenant?.fullName,x.unit?.number,x.unit?.property?.name,money(x.monthlyRent)].filter(Boolean).join(' · ')
  if(r==='invoices') return [x.lease?.tenant?.fullName,x.lease?.unit?.number,String(x.billingMonth).slice(0,7),'Balance '+money(x.balance)].filter(Boolean).join(' · ')
  return (x.invoice?.lease?.tenant?.fullName || '')+' · '+money(x.amount)
}
function options(r:Resource) {
  return (store.records[r] || []).filter(x=>{
    if(r==='units') return x.status==='Vacant' && !x.archived && !x.property?.archived
    if(r==='tenants') return x.status==='ACTIVE'
    if(r==='leases') {
      const month=String(form.value.billingMonth || '').slice(0,7)
      return x.status==='ACTIVE' && (!month || (String(x.startDate).slice(0,7)<=month && String(x.endDate).slice(0,7)>=month)) && !(store.records.invoices || []).some(i=>i.leaseId===x.id && String(i.billingMonth).startsWith(month))
    }
    if(r==='invoices') return Number(x.balance)>0
    return !x.archived
  })
}
async function loadSources() {
  sourceLoading.value=true; sourceError.value=''
  try {
    const sources=fields[props.resource].filter(f=>f.source).map(f=>f.source!)
    if(props.resource==='invoices') sources.push('invoices')
    await Promise.all(sources.map(r=>store.load(r)))
  }
  catch(e) { sourceError.value=errorMessage(e) }
  finally { sourceLoading.value=false }
}
function sourceHint(r:Resource) {
  if(r==='properties') return 'Add a property under Properties first.'
  if(r==='leases') return 'No unbilled active leases cover this month. Check lease dates or existing invoices.'
  if(r==='invoices') return 'No invoices have an outstanding balance. Generate an invoice first.'
  if(r==='units') return 'No vacant units are available.'
  return 'No active tenants are available.'
}
watch(()=>form.value.invoiceId, id=>{
  if(props.resource==='payments' && id) {
    const invoice=(store.records.invoices || []).find(x=>x.id===id)
    if(invoice) form.value.amount=Number(invoice.balance)
  }
})
watch(()=>form.value.billingMonth, (month,old)=>{
  if(props.resource!=='invoices' || editing.value || !month) return
  if(!form.value.dueDate || String(form.value.dueDate).startsWith(String(old))) form.value.dueDate=month+'-20'
  if(form.value.leaseId && !options('leases').some(x=>x.id===form.value.leaseId)) form.value.leaseId=''
})
async function openForm(row?:any) {
  selected.value=row || null; editing.value=!!row; error.value=''
  form.value = {}
  for(const f of fields[props.resource]) {
    let value = row?.[f.key] ?? (f.type==='checkbox' ? false : f.type==='number' ? '' : f.options?.[0] || '')
    if(f.type==='date' || f.type==='month') value = String(value || new Date().toISOString()).slice(0,f.type==='month'?7:10)
    if(Array.isArray(value)) value=value.join(', ')
    form.value[f.key]=value
  }
  if(!row && props.resource==='invoices') form.value.dueDate=form.value.billingMonth+'-20'
  modal.value='form'
  await loadSources()
}
async function reload() {
  modal.value=null; query.value=''; filter.value=''; error.value=''; toast.value=''
  try { await store.load(props.resource) } catch(e) { error.value=errorMessage(e) }
  if(route.query.new) { await openForm(); void router.replace({path:route.path}) }
}
watch(()=>props.resource, reload,{immediate:true})
async function submit() {
  error.value=''; busy.value=true
  try {
    const data:Record<string,any> = {}
    for(const f of fields[props.resource]) {
      if(editing.value && props.resource==='leases' && ['tenantId','unitId','startDate','endDate','status'].includes(f.key)) continue
      const v=form.value[f.key]
      if(f.optional && (v==='' || v===null)) continue
      data[f.key]=f.key==='amenities' ? String(v).split(',').map(s=>s.trim()).filter(Boolean) : f.type==='number' ? Number(v) : f.type==='month' ? v+'-01' : v
    }
    await store.save(props.resource,data,editing.value ? selected.value.id : undefined)
    modal.value=null; toast.value=human(singular[props.resource])+' saved successfully.'
  } catch(e) { error.value=errorMessage(e) }
  finally { busy.value=false }
}
async function archive() {
  busy.value=true; error.value=''
  try { await store.archive(props.resource,selected.value.id); modal.value=null; toast.value='Record archived.' }
  catch(e) { error.value=errorMessage(e) } finally { busy.value=false }
}
async function changeLease(row:any, status:string) {
  busy.value=true; error.value=''
  try { await store.save('leases',{status},row.id); modal.value=null; toast.value=status==='ACTIVE'?'Lease activated.':'Lease terminated.' }
  catch(e) { error.value=errorMessage(e) } finally { busy.value=false }
}
function detail(row:any) { selected.value=row; error.value=''; modal.value='detail' }
function columns(x:any):string[] {
  switch(props.resource) {
    case 'properties': return [x.name,x.city+', '+x.province,String(x.units?.length || 0)+' units',x.archived?'Archived':'Active']
    case 'units': return [x.number,x.property?.name,human(x.type),money(x.monthlyRent),x.status]
    case 'tenants': return [x.fullName,x.contactNumber,x.email || '—',human(x.status)]
    case 'leases': return [x.tenant?.fullName,x.unit?.number,dateLabel(x.endDate),money(x.monthlyRent),human(x.status)]
    case 'invoices': return [x.lease?.tenant?.fullName,x.lease?.unit?.number,String(x.billingMonth).slice(0,7),money(x.balance),x.status]
    case 'payments': return [x.invoice?.lease?.tenant?.fullName,dateLabel(x.paymentDate),money(x.amount),human(x.method)]
  }
}
const headings:Record<Resource,string[]> = {properties:['Property','Location','Units','Status'],units:['Unit','Property','Type','Monthly rent','Status'],tenants:['Tenant','Contact','Email','Status'],leases:['Tenant','Unit','Ends','Monthly rent','Status'],invoices:['Tenant','Unit','Billing month','Balance','Status'],payments:['Tenant','Date','Amount','Method']}
function badge(s:string) { return String(s).toLowerCase().replaceAll(' ','-') }
function print() { window.print() }
async function generate() {
  busy.value=true; error.value=''
  try {
    const res=await api.post('/invoices/generate',{month:batchMonth.value+'-01',dueDate:batchDue.value})
    await store.load('invoices'); batch.value=false
    toast.value=res.data.created+' invoices generated. Existing invoices were preserved.'
  } catch(e) { error.value=errorMessage(e) } finally { busy.value=false }
}
</script>
<template>
  <div>
    <div class="page-heading"><div><div class="eyebrow">MANAGEMENT</div><h1>{{ titles[resource] }}</h1><p>Manage and review your rental {{ resource }}.</p></div>
      <div class="row-actions"><button v-if="resource==='invoices'" class="secondary-button" @click="batch=true;error=''">Generate month</button>
      <Button @click="openForm()"><Plus :size="18"/> {{ resource==='invoices'?'Generate invoice':resource==='payments'?'Record payment':'Add '+singular[resource] }}</Button></div>
    </div>
    <div v-if="toast" class="success-banner"><CircleCheck :size="18"/> {{ toast }}</div>
    <div v-if="error && !modal" class="error-banner">{{ error }}</div>
    <section class="surface">
      <div class="table-tools"><div class="search-box"><Search :size="17"/><input v-model="query" :placeholder="'Search '+titles[resource].toLowerCase()+'...'" /></div>
        <select v-if="filterOptions.length" v-model="filter" aria-label="Filter by status"><option value="">All statuses</option><option v-for="o in filterOptions" :key="o" :value="o">{{ human(o) }}</option></select>
        <span class="record-count">{{ filtered.length }} records</span>
      </div>
      <div class="table-scroll"><table><thead><tr><th v-for="h in headings[resource]" :key="h">{{ h }}</th><th>Actions</th></tr></thead>
        <tbody><tr v-for="x in filtered" :key="x.id"><td v-for="(v,i) in columns(x)" :key="i"><span v-if="i===headings[resource].length-1 && headings[resource][i]==='Status'" class="badge" :class="badge(v)">{{ v }}</span><b v-else-if="i===0">{{ v }}</b><template v-else>{{ v }}</template></td>
          <td><div class="row-actions"><button aria-label="View details" @click="detail(x)"><Eye :size="17"/></button><button v-if="!['invoices','payments'].includes(resource)" aria-label="Edit record" @click="openForm(x)"><Pencil :size="16"/></button><button v-if="['properties','units','tenants'].includes(resource)" aria-label="Archive record" @click="selected=x;error='';modal='archive'"><Archive :size="16"/></button></div></td>
        </tr></tbody></table><p v-if="!filtered.length" class="empty">No records found. Add a record or adjust your search.</p>
      </div>
    </section>
    <div v-if="batch" class="modal-backdrop" @click.self="batch=false"><section class="dialog" role="dialog" aria-modal="true" aria-label="Generate monthly invoices">
      <div class="dialog-head"><h2>Generate monthly invoices</h2><button class="icon-button" aria-label="Close" @click="batch=false"><X :size="19"/></button></div>
      <p v-if="error" class="error-banner">{{ error }}</p>
      <form @submit.prevent="generate"><div class="form-grid"><label>Billing month<input v-model="batchMonth" type="month" required/></label><label>Due date<input v-model="batchDue" type="date" required/></label></div>
      <div class="dialog-actions"><button type="button" class="secondary-button" @click="batch=false">Cancel</button><button class="primary-button" :disabled="busy">Generate invoices</button></div></form>
    </section></div>
    <div v-if="modal" class="modal-backdrop" @click.self="modal=null">
      <section class="dialog" role="dialog" aria-modal="true" :aria-label="modal+' '+singular[resource]">
        <div class="dialog-head"><h2>{{ modal==='form' ? (editing?'Edit ':resource==='payments'?'Record ':resource==='invoices'?'Generate ':'Add ')+singular[resource] : modal==='archive'?'Archive record':human(singular[resource])+' details' }}</h2><button class="icon-button" aria-label="Close" @click="modal=null"><X :size="19"/></button></div>
        <div v-if="error" class="error-banner">{{ error }}</div>
        <form v-if="modal==='form'" @submit.prevent="submit">
          <div class="form-grid"><label v-for="f in fields[resource]" :key="f.key" :class="{wide:f.type==='textarea'}">
            <span>{{ f.label }}</span>
            <select v-if="f.source || f.options" v-model="form[f.key]" :required="!f.optional" :disabled="(!!f.source && sourceLoading) || (editing && resource==='leases') || (!!f.source && !!sourceError)">
              <option v-if="f.source" value="">{{ sourceLoading?'Loading…':'Select '+singular[f.source] }}</option>
              <template v-if="f.source"><option v-for="o in options(f.source)" :key="o.id" :value="o.id">{{ label(f.source,o) }}</option></template>
              <template v-else><option v-for="o in f.options" :key="o" :value="o">{{ human(o) }}</option></template>
            </select>
            <small v-if="f.key==='invoiceId' && selectedInvoice" class="field-hint">Outstanding balance · {{ money(selectedInvoice.balance) }} · Due {{ dateLabel(selectedInvoice.dueDate) }}</small>
            <small v-if="f.source && !sourceLoading && !sourceError && !options(f.source).length" class="field-hint">{{ sourceHint(f.source) }}</small>
            <textarea v-if="f.type==='textarea'" v-model="form[f.key]" rows="3"/>
            <input v-else-if="!f.source && !f.options" v-model="form[f.key]" :type="f.type || 'text'" :required="!f.optional" :min="f.type==='number' ? (['securityDeposit','advancePayment'].includes(f.key)?0:0.01) : undefined" :step="f.type==='number'?0.01:undefined" :max="f.key==='amount' && selectedInvoice ? Number(selectedInvoice.balance) : undefined" :disabled="editing && resource==='leases' && ['startDate','endDate'].includes(f.key)"/>
          </label></div>
          <div v-if="sourceError" class="error-banner">{{ sourceError }} <button type="button" class="secondary-button" @click="loadSources">Retry</button></div>
          <div class="dialog-actions"><button type="button" class="secondary-button" @click="modal=null">Cancel</button><button class="primary-button" :disabled="busy || sourceLoading || !!sourceError">{{ busy?'Saving…':'Save record' }}</button></div>
        </form>
        <template v-else-if="modal==='detail'">
          <div class="detail-print"><h3>{{ label(resource,selected) }}</h3>
            <dl><template v-for="(v,i) in columns(selected)" :key="i"><dt>{{ headings[resource][i] }}</dt><dd>{{ v }}</dd></template>
              <template v-for="f in fields[resource].filter(f=>!f.source && selected[f.key] !== null && selected[f.key] !== undefined && selected[f.key] !== '')" :key="f.key"><dt>{{ f.label }}</dt><dd>{{ Array.isArray(selected[f.key])?selected[f.key].join(', '):f.type==='date'?dateLabel(selected[f.key]):selected[f.key] }}</dd></template>
            </dl>
            <div v-if="resource==='tenants'"><h3>Lease history</h3><p v-for="l in selected.leases" :key="l.id">{{ l.unit.number }} · {{ dateLabel(l.startDate) }} – {{ dateLabel(l.endDate) }} · {{ human(l.status) }}</p></div>
            <div v-if="resource==='invoices'"><h3>Payments</h3><p v-for="p in selected.payments" :key="p.id">{{ dateLabel(p.paymentDate) }} · {{ money(p.amount) }}</p></div>
          </div>
          <div class="dialog-actions"><button v-if="resource==='leases' && selected.status==='ACTIVE'" class="secondary-button" :disabled="busy" @click="changeLease(selected,'TERMINATED')">Terminate lease</button><button v-if="resource==='leases' && selected.status==='PENDING'" class="secondary-button" :disabled="busy" @click="changeLease(selected,'ACTIVE')">Activate lease</button><button v-if="['invoices','payments'].includes(resource)" class="secondary-button" @click="print"><Printer :size="16"/> Print</button><button class="primary-button" @click="modal=null">Close</button></div>
        </template>
        <template v-else><p>Archive this record? Historical leases and payments will be preserved.</p><div class="dialog-actions"><button class="secondary-button" @click="modal=null">Cancel</button><button class="primary-button" :disabled="busy" @click="archive">Archive</button></div></template>
      </section>
    </div>
  </div>
</template>
