import 'reflect-metadata'
import 'dotenv/config'
import { Body, Catch, Inject, ArgumentsHost, ExceptionFilter, Controller, Delete, Get, Module, Param, Patch, Post, Query, ValidationPipe, BadRequestException } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { Prisma } from '@prisma/client'
import { PrismaService } from './prisma'
import { RentalsService, resources, Resource } from './rentals.service'
import { PropertyDto, UnitDto, TenantDto, LeaseDto, InvoiceDto, PaymentDto, PropertyPatch, UnitPatch, TenantPatch, LeasePatch } from './dto'

const createTypes = {properties:PropertyDto,units:UnitDto,tenants:TenantDto,leases:LeaseDto,invoices:InvoiceDto,payments:PaymentDto}
const patchTypes = {properties:PropertyPatch,units:UnitPatch,tenants:TenantPatch,leases:LeasePatch}
function resource(s: string): Resource {
  if (!(resources as readonly string[]).includes(s)) throw new BadRequestException('Unknown resource')
  return s as Resource
}
async function parse(body: unknown, type: new (...args:any[]) => object) {
  return new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true,expectedType:type}).transform(body,{type:'body'})
}
@Controller()
class RentalController {
  constructor(@Inject(RentalsService) private rentals: RentalsService, @Inject(PrismaService) private db: PrismaService) {}
  @Get('dashboard/summary') summary(@Query('month') month?: string) { return this.rentals.summary(month) }
  @Get('reports/:type') async report(@Param('type') type:string,@Query('month') month?:string,@Query('property') property?:string,@Query('tenant') tenant?:string,@Query('unit') unit?:string) {
    if (type === 'monthly-income') return this.rentals.summary(month,{property,tenant,unit})
    if (type === 'occupancy' || type === 'vacant') {
      const rows = await this.rentals.list('units')
      return rows.filter((x:any) => (!property || x.propertyId === property) && (!unit || x.id === unit) && (!tenant || x.leases.some((l:any)=>l.tenantId===tenant && l.status==='ACTIVE')) && (type !== 'vacant' || x.status === 'Vacant'))
    }
    if (type === 'lease-expiration') return (await this.rentals.list('leases')).filter((x:any)=>
      x.status==='ACTIVE' && (!month || String(x.endDate).startsWith(month)) &&
      (!property || x.unit.propertyId===property) && (!tenant || x.tenantId===tenant) && (!unit || x.unitId===unit))
    if (type === 'property-performance') {
      const [properties,invoices] = await Promise.all([this.rentals.list('properties'),this.rentals.list('invoices','','',month)])
      return properties.filter((p:any)=>!property || p.id===property).map((p:any)=>{
        const items=invoices.filter((i:any)=>i.lease.unit.propertyId===p.id && (!tenant || i.lease.tenantId===tenant) && (!unit || i.lease.unitId===unit))
        const total=(key:string)=>items.reduce((sum:number,i:any)=>sum+Number(i[key]),0).toFixed(2)
        return {id:p.id,name:p.name,amountDue:total('amountDue'),balance:total('balance')}
      })
    }
    if (!['overdue-payments','tenant-history','outstanding-balances'].includes(type)) throw new BadRequestException('Unknown report')
    const rows = await this.rentals.list(type === 'tenant-history' ? 'payments' : 'invoices', '', '', month)
    return rows.filter((x:any) => {
      const lease = x.lease ?? x.invoice?.lease
      return (!tenant || lease?.tenantId === tenant) && (!unit || lease?.unitId === unit) && (!property || lease?.unit?.propertyId === property) &&
        (type !== 'overdue-payments' || x.status === 'Overdue') && (type !== 'outstanding-balances' || Number(x.balance)>0)
    })
  }
  @Get('notifications') notifications() { return this.rentals.notifications() }
  @Patch('notifications/read-all') readAll() { return this.db.notification.updateMany({data:{read:true}}) }
  @Patch('notifications/:id/read') read(@Param('id') id:string) { return this.db.notification.update({where:{id},data:{read:true}}) }
  @Post('invoices/generate') generate(@Body() body: {month:string;dueDate:string}) {
    return this.rentals.generateMonth(body.month,body.dueDate)
  }
  @Get(':resource') list(@Param('resource') r:string,@Query('q') q?:string,@Query('status') status?:string,@Query('month') month?:string) { return this.rentals.list(resource(r),q,status,month) }
  @Get(':resource/:id') get(@Param('resource') r:string,@Param('id') id:string) { return this.rentals.get(resource(r),id) }
  @Post(':resource') async create(@Param('resource') r:string,@Body() body:unknown) {
    const key = resource(r)
    return this.rentals.create(key,await parse(body,createTypes[key]))
  }
  @Patch(':resource/:id') async update(@Param('resource') r:string,@Param('id') id:string,@Body() body:unknown) {
    const key = resource(r)
    if (!(key in patchTypes)) throw new BadRequestException('This record cannot be edited')
    return this.rentals.update(key,id,await parse(body,patchTypes[key as keyof typeof patchTypes]))
  }
  @Delete(':resource/:id') archive(@Param('resource') r:string,@Param('id') id:string) { return this.rentals.archive(resource(r),id) }
}
@Catch(Prisma.PrismaClientKnownRequestError)
class DatabaseErrorFilter implements ExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const status = e.code === 'P2002' ? 409 : e.code === 'P2025' ? 404 : 400
    host.switchToHttp().getResponse().status(status).send({statusCode:status,message:e.code === 'P2002' ? 'A record with these details already exists' : 'The referenced record could not be saved or found'})
  }
}
@Module({controllers:[RentalController],providers:[PrismaService,RentalsService]})
class AppModule {}
async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(AppModule,new FastifyAdapter())
  app.setGlobalPrefix('api')
  app.useGlobalFilters(new DatabaseErrorFilter())
  const doc = SwaggerModule.createDocument(app,new DocumentBuilder().setTitle('Rentify API').setVersion('1.0').build())
  SwaggerModule.setup('docs',app,doc)
  await app.listen(Number(process.env.PORT || 3000),'127.0.0.1')
}
void bootstrap()
