import { IsString, IsOptional, IsUUID, IsEnum, IsDateString, IsNumber, Min, IsBoolean, IsArray, IsEmail } from 'class-validator'
import { PartialType } from '@nestjs/swagger'
import { UnitType, TenantStatus, LeaseStatus, PaymentMethod } from '@prisma/client'
export class PropertyDto {
  @IsString() name!: string
  @IsString() address!: string
  @IsString() city!: string
  @IsString() province!: string
  @IsOptional() @IsString() description?: string
  @IsOptional() @IsBoolean() archived?: boolean
}
export class UnitDto {
  @IsUUID() propertyId!: string
  @IsString() number!: string
  @IsEnum(UnitType) type!: UnitType
  @IsNumber() @Min(0.01) monthlyRent!: number
  @IsOptional() @IsString() description?: string
  @IsOptional() @IsArray() @IsString({ each: true }) amenities?: string[]
  @IsOptional() @IsBoolean() maintenance?: boolean
  @IsOptional() @IsBoolean() archived?: boolean
}
export class TenantDto {
  @IsString() fullName!: string
  @IsString() contactNumber!: string
  @IsOptional() @IsEmail() email?: string
  @IsOptional() @IsString() homeAddress?: string
  @IsOptional() @IsString() emergencyName?: string
  @IsOptional() @IsString() emergencyNumber?: string
  @IsOptional() @IsEnum(TenantStatus) status?: TenantStatus
}
export class LeaseDto {
  @IsUUID() tenantId!: string
  @IsUUID() unitId!: string
  @IsNumber() @Min(0.01) monthlyRent!: number
  @IsOptional() @IsNumber() @Min(0) securityDeposit?: number
  @IsOptional() @IsNumber() @Min(0) advancePayment?: number
  @IsDateString() startDate!: string
  @IsDateString() endDate!: string
  @IsOptional() @IsEnum(LeaseStatus) status?: LeaseStatus
  @IsOptional() @IsString() notes?: string
}
export class InvoiceDto {
  @IsUUID() leaseId!: string
  @IsDateString() billingMonth!: string
  @IsDateString() dueDate!: string
}
export class PaymentDto {
  @IsUUID() invoiceId!: string
  @IsNumber() @Min(0.01) amount!: number
  @IsDateString() paymentDate!: string
  @IsEnum(PaymentMethod) method!: PaymentMethod
  @IsOptional() @IsString() reference?: string
  @IsOptional() @IsString() remarks?: string
}
export class PropertyPatch extends PartialType(PropertyDto) {}
export class UnitPatch extends PartialType(UnitDto) {}
export class TenantPatch extends PartialType(TenantDto) {}
export class LeasePatch extends PartialType(LeaseDto) {}
