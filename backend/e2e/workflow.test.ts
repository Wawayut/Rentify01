import test from 'node:test'
import assert from 'node:assert/strict'
const base = process.env.TEST_API_URL || 'http://localhost:3000/api'
async function request(path:string, method='GET', data?:unknown) {
  const response = await fetch(base+path,{method,headers:data===undefined?undefined:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)})
  const body = await response.json()
  assert.ok(response.ok,JSON.stringify(body))
  return body as any
}
test('rental lifecycle and partial payment',async()=>{
  const month = new Date().toISOString().slice(0,7), suffix = String(Date.now())
  const p = await request('/properties','POST',{name:'Workflow '+suffix,address:'1 Test Street',city:'Quezon City',province:'Metro Manila'})
  const u = await request('/units','POST',{propertyId:p.id,number:'101',type:'APARTMENT',monthlyRent:5000})
  const t = await request('/tenants','POST',{fullName:'Test Tenant '+suffix,contactNumber:'09171234567'})
  const l = await request('/leases','POST',{tenantId:t.id,unitId:u.id,monthlyRent:5000,startDate:month+'-01',endDate:(Number(month.slice(0,4))+1)+'-12-31',status:'ACTIVE'})
  const i = await request('/invoices','POST',{leaseId:l.id,billingMonth:month+'-01',dueDate:month+'-28'})
  await request('/payments','POST',{invoiceId:i.id,amount:2000,paymentDate:month+'-15',method:'CASH'})
  const partial = await request('/invoices/'+i.id)
  assert.equal(partial.balance,'3000.00')
  await request('/payments','POST',{invoiceId:i.id,amount:3000,paymentDate:month+'-16',method:'GCASH'})
  assert.equal((await request('/invoices/'+i.id)).status,'Paid')
  const summary = await request('/dashboard/summary?month='+month)
  assert.ok(Number(summary.expected)>=5000)
  await request('/leases/'+l.id,'PATCH',{status:'TERMINATED'})
  await request('/tenants/'+t.id,'DELETE')
  await request('/units/'+u.id,'DELETE')
  await request('/properties/'+p.id,'DELETE')
})
