import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from './prisma'
import { invoiceState, monthStart } from './calculations'
import { LeaseDto, PaymentDto, InvoiceDto } from './dto'

export const resources = ['properties','units','tenants','leases','invoices','payments'] as const
export type Resource = typeof resources[number]
const model: Record<Resource,string> = { properties:'property', units:'unit', tenants:'tenant', leases:'lease', invoices:'invoice', payments:'payment' }
const includes: Record<Resource,object> = {
  properties: { units: true },
  units: { property: true, leases: { include: { tenant: true } } },
  tenants: { leases: { include: { unit: { include: { property: true } }, invoices: { include: { payments: true } } } } },
  leases: { tenant: true, unit: { include: { property: true } } },
  invoices: { lease: { include: { tenant: true, unit: { include: { property: true } } } }, payments: true },
  payments: { invoice: { include: { lease: { include: { tenant: true, unit: true } } } } }
}
@Injectable()
export class RentalsService {
  constructor(@Inject(PrismaService) private db: PrismaService) {}
  private delegate(r: Resource) { return (this.db as any)[model[r]] }
  private decorate(r: Resource, row: any): any {
    if (r === 'invoices') return { ...row, ...invoiceState(row.amountDue,row.payments,row.dueDate) }
    if (r === 'units') return { ...row, status: row.maintenance ? 'Maintenance' : row.leases.some((l:any) => l.status === 'ACTIVE') ? 'Occupied' : 'Vacant' }
    return row
  }
  async list(r: Resource, q = '', status = '', month = '') {
    if (r === 'units' || r === 'leases') {
      const today = new Date()
      today.setUTCHours(0,0,0,0)
      await this.db.lease.updateMany({where:{status:'ACTIVE',endDate:{lt:today}},data:{status:'EXPIRED'}})
    }
    const rows = await this.delegate(r).findMany({ include: includes[r], orderBy: { createdAt: 'desc' } })
    return rows.map((x:any) => this.decorate(r,x)).filter((x:any) =>
      (!q || JSON.stringify(x).toLowerCase().includes(q.toLowerCase())) &&
      (!status || String(x.status ?? x.method ?? '').toLowerCase() === status.toLowerCase()) &&
      (!month || String(x.billingMonth ?? x.paymentDate ?? '').startsWith(month)))
  }
  async get(r: Resource, id: string) {
    const row = await this.delegate(r).findUnique({ where: { id }, include: includes[r] })
    if (!row) throw new NotFoundException('Record not found')
    return this.decorate(r,row)
  }
  async create(r: Resource, data: any) {
    if (r === 'leases') return this.createLease(data)
    if (r === 'invoices') return this.createInvoice(data)
    if (r === 'payments') return this.recordPayment(data)
    const row = await this.delegate(r).create({ data })
    await this.notify(r + ':' + row.id, r === 'tenants' ? 'New tenant registered' : 'New ' + r.slice(0,-1), row.fullName ?? row.name ?? row.number)
    return this.get(r,row.id)
  }
  async update(r: Resource, id: string, data: any) {
    if (r === 'payments' || r === 'invoices') throw new BadRequestException('Financial history is preserved')
    if (r === 'leases') {
      if (data.unitId || data.tenantId || data.startDate || data.endDate) throw new BadRequestException('Create a new lease to change the assignment or dates')
      if (data.status === 'ACTIVE') {
        await this.db.$transaction(async tx => {
          const lease = await tx.lease.findUnique({where:{id},include:{unit:{include:{property:true}},tenant:true}})
          if (!lease) throw new NotFoundException('Lease not found')
          await tx.$queryRaw`SELECT id FROM "Unit" WHERE id = ${lease.unitId}::uuid FOR UPDATE`
          if (lease.unit.archived || lease.unit.maintenance || lease.unit.property.archived || lease.tenant.status !== 'ACTIVE' || +lease.endDate < Date.now())
            throw new ConflictException('This lease cannot be activated')
          if (await tx.lease.count({where:{unitId:lease.unitId,status:'ACTIVE',id:{not:id}}})) throw new ConflictException('Unit already has an active lease')
          await tx.lease.update({where:{id},data})
        })
        return this.get(r,id)
      }
    }
    if (r === 'tenants' && data.status && data.status !== 'ACTIVE' && await this.db.lease.count({where:{tenantId:id,status:'ACTIVE'}}))
      throw new ConflictException('End the active lease before archiving this tenant')
    if (r === 'units' && data.maintenance && await this.db.lease.count({where:{unitId:id,status:'ACTIVE'}}))
      throw new ConflictException('End the active lease before setting maintenance')
    await this.delegate(r).update({where:{id},data})
    if (r === 'leases' && ['TERMINATED','EXPIRED'].includes(data.status)) {
      const lease = await this.db.lease.findUnique({where:{id},include:{unit:true,tenant:true}})
      if (lease) await this.notify('vacant:'+id,'Unit available',lease.unit.number+' is now available')
    }
    return this.get(r,id)
  }
  async archive(r: Resource, id: string) {
    if (r === 'tenants') return this.update(r,id,{status:'ARCHIVED'})
    if (r === 'properties' || r === 'units') {
      const count = await this.db.lease.count({where:{status:'ACTIVE', ...(r === 'units' ? {unitId:id} : {unit:{propertyId:id}})}})
      if (count) throw new ConflictException('End active leases before archiving')
      return this.update(r,id,{archived:true})
    }
    throw new BadRequestException('This record cannot be archived')
  }
  private async createLease(d: LeaseDto) {
    if (new Date(d.endDate) <= new Date(d.startDate)) throw new BadRequestException('End date must follow start date')
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Unit" WHERE id = ${d.unitId}::uuid FOR UPDATE`
      const unit = await tx.unit.findUnique({where:{id:d.unitId},include:{property:true}})
      const tenant = await tx.tenant.findUnique({where:{id:d.tenantId}})
      if (!unit || unit.archived || unit.property.archived || unit.maintenance || !tenant || tenant.status !== 'ACTIVE') throw new BadRequestException('Choose an available unit and active tenant')
      const status = d.status ?? 'ACTIVE'
      if (status === 'ACTIVE' && await tx.lease.count({where:{unitId:d.unitId,status:'ACTIVE'}})) throw new ConflictException('Unit already has an active lease')
      return tx.lease.create({data:{...d,status,startDate:new Date(d.startDate),endDate:new Date(d.endDate)}})
    })
  }
  private async createInvoice(d: InvoiceDto) {
    const month = monthStart(d.billingMonth)
    const next = new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1))
    const lease = await this.db.lease.findUnique({where:{id:d.leaseId}})
    if (!lease || lease.status !== 'ACTIVE' || lease.startDate >= next || lease.endDate < month) throw new BadRequestException('Lease does not cover this billing month')
    return this.db.invoice.create({data:{leaseId:d.leaseId,billingMonth:month,dueDate:new Date(d.dueDate),amountDue:lease.monthlyRent}})
  }
  async generateMonth(value:string, due:string) {
    const month = monthStart(value), dueDate = new Date(due)
    if (Number.isNaN(+month) || Number.isNaN(+dueDate)) throw new BadRequestException('Provide a valid billing month and due date')
    const next = new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1))
    const leases = await this.db.lease.findMany({where:{status:'ACTIVE',startDate:{lt:next},endDate:{gte:month}}})
    let created = 0
    for (const lease of leases) {
      const result = await this.db.invoice.createMany({data:[{leaseId:lease.id,billingMonth:month,dueDate,amountDue:lease.monthlyRent}],skipDuplicates:true})
      created += result.count
    }
    return {created}
  }
  private async recordPayment(d: PaymentDto) {
    const payment = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${d.invoiceId}::uuid FOR UPDATE`
      const invoice = await tx.invoice.findUnique({where:{id:d.invoiceId},include:{payments:true}})
      if (!invoice) throw new NotFoundException('Invoice not found')
      const state = invoiceState(invoice.amountDue,invoice.payments,invoice.dueDate)
      const amount = new Prisma.Decimal(d.amount)
      if (amount.decimalPlaces() > 2 || amount.gt(state.balance)) throw new BadRequestException('Payment must not exceed the remaining balance and must have at most two decimal places')
      const recorded = await tx.payment.create({data:{...d,amount,paymentDate:new Date(d.paymentDate)}})
      await tx.notification.create({data:{key:'payment:'+recorded.id,title:'Payment recorded',message:'A rental payment has been recorded.'}})
      return recorded
    })
    return payment
  }
  async notify(key: string, title: string, message: string) {
    return this.db.notification.upsert({where:{key},create:{key,title,message},update:{}})
  }
  async notifications() {
    const invoices = await this.list('invoices')
    for (const i of invoices.filter((x:any) => x.status === 'Overdue')) await this.notify('overdue:'+i.id,'Overdue rent',i.lease.tenant.fullName + ' has an outstanding balance')
    const leases = await this.list('leases')
    const limit = Date.now()+30*86400000
    for (const l of leases.filter((x:any) => x.status === 'ACTIVE' && +new Date(x.endDate) >= Date.now() && +new Date(x.endDate) <= limit)) await this.notify('expiry:'+l.id,'Lease ending soon',l.tenant.fullName)
    for (const i of invoices.filter((x:any) => x.status !== 'Paid' && +new Date(x.dueDate) >= Date.now() && +new Date(x.dueDate) <= Date.now()+7*86400000)) await this.notify('due:'+i.id,'Rent due soon',i.lease.tenant.fullName)
    return this.db.notification.findMany({orderBy:{createdAt:'desc'}})
  }
  async summary(month = new Date().toISOString().slice(0,7), filters: {property?:string;tenant?:string;unit?:string} = {}) {
    const start = monthStart(month+'-01')
    if (Number.isNaN(+start)) throw new BadRequestException('Invalid month')
    const end = new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,1))
    const [allProperties,allUnits,allTenants,allInvoices,allPayments] = await Promise.all([this.list('properties'),this.list('units'),this.list('tenants'),this.list('invoices'),this.list('payments')])
    const matches = (l:any) => (!filters.property || l?.unit?.propertyId===filters.property) && (!filters.tenant || l?.tenantId===filters.tenant) && (!filters.unit || l?.unitId===filters.unit)
    const invoices = allInvoices.filter((i:any)=>matches(i.lease))
    const payments = allPayments.filter((p:any)=>matches(p.invoice?.lease))
    const units = allUnits.filter((u:any)=>(!filters.property || u.propertyId===filters.property) && (!filters.unit || u.id===filters.unit) && (!filters.tenant || u.leases.some((l:any)=>l.tenantId===filters.tenant)))
    const properties = allProperties.filter((p:any)=>(!filters.property || p.id===filters.property) && (!filters.unit || p.units.some((u:any)=>u.id===filters.unit)) && (!filters.tenant || units.some((u:any)=>u.propertyId===p.id)))
    const tenants = allTenants.filter((t:any)=>(!filters.tenant || t.id===filters.tenant) && ((!filters.property && !filters.unit) || units.some((u:any)=>u.leases.some((l:any)=>l.tenantId===t.id))))
    const current = invoices.filter((i:any) => +new Date(i.billingMonth) >= +start && +new Date(i.billingMonth) < +end)
    const sum = (a:any[],k:string) => a.reduce((s,x) => s.plus(x[k]),new Prisma.Decimal(0))
    const expected = sum(current,'amountDue'), outstanding = sum(current,'balance')
    const cash = payments.filter((p:any) => +new Date(p.paymentDate) >= +start && +new Date(p.paymentDate) < +end)
    const collected = sum(cash,'amount')
    const trend = Array.from({length:6},(_,n) => {
      const m = new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()-5+n,1)).toISOString().slice(0,7)
      const inv = invoices.filter((i:any) => String(i.billingMonth).startsWith(m))
      return {month:m,expected:sum(inv,'amountDue').toFixed(2),collected:sum(payments.filter((p:any) => String(p.paymentDate).startsWith(m)),'amount').toFixed(2),outstanding:sum(inv,'balance').toFixed(2)}
    })
    return {month,properties:properties.filter((p:any)=>!p.archived).length,units:units.filter((u:any)=>!u.archived).length,occupied:units.filter((u:any)=>!u.archived && u.status==='Occupied').length,vacant:units.filter((u:any)=>!u.archived && u.status==='Vacant').length,tenants:tenants.filter((t:any)=>t.status==='ACTIVE').length,expected:expected.toFixed(2),collected:collected.toFixed(2),outstanding:outstanding.toFixed(2),rate:expected.isZero()?0:collected.div(expected).times(100).toNumber(),statusCounts:Object.fromEntries(['Paid','Pending','Partially Paid','Overdue'].map(s=>[s,current.filter((i:any)=>i.status===s).length])),upcoming:invoices.filter((i:any)=>i.status!=='Paid').sort((a:any,b:any)=>+new Date(a.dueDate)-+new Date(b.dueDate)).slice(0,5),recentTenants:tenants.slice(0,4),recentPayments:payments.slice(0,4),trend}
  }
}
