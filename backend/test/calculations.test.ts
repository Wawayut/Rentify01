import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceState, monthStart } from '../src/calculations'
test('partial payments preserve exact balances',()=>{
  assert.deepEqual(invoiceState('100.10',[{amount:'30.05'},{amount:'20.05'}],new Date('2030-01-20'),new Date('2030-01-01')),{paid:'50.10',balance:'50.00',status:'Partially Paid'})
})
test('overdue invoices remain outstanding until paid',()=>{
  assert.equal(invoiceState('5000',[],new Date('2025-01-01'),new Date('2025-02-01')).status,'Overdue')
  assert.equal(invoiceState('5000',[{amount:'5000'}],new Date('2025-01-01'),new Date('2025-02-01')).status,'Paid')
})
test('billing months normalize to UTC month start',()=>assert.equal(monthStart('2026-12-23').toISOString(),'2026-12-01T00:00:00.000Z'))
