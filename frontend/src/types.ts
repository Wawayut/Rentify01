export type Resource = 'properties'|'units'|'tenants'|'leases'|'invoices'|'payments'
export interface Summary {
  month:string; properties:number; units:number; occupied:number; vacant:number; tenants:number
  expected:string; collected:string; outstanding:string; rate:number
  statusCounts:Record<string,number>
  upcoming:any[]; recentTenants:any[]; recentPayments:any[]
  trend:{month:string;expected:string;collected:string;outstanding:string}[]
}
export const money = (value: unknown) => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(value || 0))
export const dateLabel = (value:string) => value ? new Date(value).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}) : '—'
export const human = (s:string) => s.toLowerCase().replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())
