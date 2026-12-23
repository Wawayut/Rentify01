import { Prisma } from '@prisma/client'
export function invoiceState(due: Prisma.Decimal.Value, payments: { amount: Prisma.Decimal.Value }[], dueDate: Date, today = new Date()) {
  const paid = payments.reduce((sum, p) => sum.plus(p.amount), new Prisma.Decimal(0))
  const balance = new Prisma.Decimal(due).minus(paid)
  const day = (d: Date) => d.toISOString().slice(0, 10)
  const status = balance.lte(0) ? 'Paid' : day(dueDate) < day(today) ? 'Overdue' : paid.gt(0) ? 'Partially Paid' : 'Pending'
  return { paid: paid.toFixed(2), balance: balance.toFixed(2), status }
}
export function monthStart(value: string | Date) {
  const d = new Date(value)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
}
