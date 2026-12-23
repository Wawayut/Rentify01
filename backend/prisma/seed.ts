import 'dotenv/config'
import { PrismaClient, UnitType, TenantStatus, LeaseStatus, PaymentMethod } from '@prisma/client'
const db = new PrismaClient()
async function seed() {
  if (await db.property.count()) { console.log('Properties already exist. Seed skipped.'); return }
  const now = new Date()
  const month = (offset:number,day=1) => new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+offset,day))
  const properties = await Promise.all([
    db.property.create({data:{name:'Maple Grove Boarding House',address:'18 Mahogany Street, Brgy. San Isidro',city:'Quezon City',province:'Metro Manila',description:'Furnished rooms near the university district.'}}),
    db.property.create({data:{name:'Greenview Apartments',address:'42 Riverside Road, Brgy. Mabini',city:'Antipolo',province:'Rizal',description:'Quiet residential apartments with shared parking.'}})
  ])
  const names = ['Ana Reyes','Marco Dela Cruz','Liza Villanueva','Janelle Santos','Kenji Torres','Mika Bautista']
  const tenants = await Promise.all(names.map((fullName,i)=>db.tenant.create({data:{fullName,contactNumber:'0917123400'+i,email:'tenant'+(i+1)+'@example.com',status:i===5?TenantStatus.INACTIVE:TenantStatus.ACTIVE}})))
  const units = await Promise.all(Array.from({length:7},(_,i)=>db.unit.create({data:{propertyId:properties[i<4?0:1].id,number:i<4?'Room '+(101+i):'Unit '+(201+i-4),type:i<4?UnitType.BOARDING_ROOM:UnitType.APARTMENT,monthlyRent:[5000,5500,4500,5000,7500,8000,7000][i],amenities:i<4?['Wi-Fi','Shared kitchen']:['Wi-Fi','Parking']}})))
  for(let i=0;i<5;i++) {
    const lease = await db.lease.create({data:{tenantId:tenants[i].id,unitId:units[i].id,monthlyRent:units[i].monthlyRent,startDate:month(-5),endDate:month(7),status:LeaseStatus.ACTIVE,securityDeposit:units[i].monthlyRent}})
    for(let m=-4;m<=0;m++) {
      const invoice=await db.invoice.create({data:{leaseId:lease.id,billingMonth:month(m),dueDate:month(m,m===0 && i===3?5:m===0 && i===4?28:20),amountDue:lease.monthlyRent}})
      if(m<0 || i<2) await db.payment.create({data:{invoiceId:invoice.id,amount:lease.monthlyRent,paymentDate:month(m,15),method:i%2?PaymentMethod.GCASH:PaymentMethod.CASH}})
      else if(i===2) await db.payment.create({data:{invoiceId:invoice.id,amount:2000,paymentDate:month(m,10),method:PaymentMethod.GCASH}})
    }
  }
  await db.notification.create({data:{key:'seed:welcome',title:'Workspace ready',message:'Sample properties and rental records have been added.'}})
  console.log('Rental sample records created.')
}
seed().finally(()=>db.$disconnect())
