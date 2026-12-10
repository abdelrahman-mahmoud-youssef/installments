import { CalculationMethod, RecurrenceType } from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  CONTRACT_MAX_AMOUNT,
  CONTRACT_MAX_INSTALLMENTS,
  CONTRACT_MAX_INTERVAL_DAYS,
  CONTRACT_MAX_MARKUP_PERCENT,
  CONTRACT_PRODUCT_NAME_MAX_LENGTH,
  MAX_CONTRACT_IMAGE_UPLOAD_BYTES,
} from '../../../common/constants';

export class CreateContractDto {
  @IsString()
  customerId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(CONTRACT_PRODUCT_NAME_MAX_LENGTH)
  productName!: string;

  @IsInt()
  @IsPositive()
  @Max(CONTRACT_MAX_AMOUNT)
  productPrice!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(CONTRACT_MAX_AMOUNT)
  costPrice?: number;

  @IsInt()
  @Min(0)
  @Max(CONTRACT_MAX_AMOUNT)
  downPayment!: number;

  @IsEnum(CalculationMethod)
  calculationMethod!: CalculationMethod;

  @ValidateIf((dto: CreateContractDto) => dto.calculationMethod === CalculationMethod.MARKUP_PERCENT)
  @IsPositive()
  @Max(CONTRACT_MAX_MARKUP_PERCENT)
  markupPercent?: number;

  @ValidateIf(
    (dto: CreateContractDto) =>
      dto.calculationMethod === CalculationMethod.FIXED_COUNT ||
      dto.calculationMethod === CalculationMethod.MARKUP_PERCENT,
  )
  @IsInt()
  @IsPositive()
  @Max(CONTRACT_MAX_INSTALLMENTS)
  installmentCount?: number;

  @ValidateIf((dto: CreateContractDto) => dto.calculationMethod === CalculationMethod.FIXED_AMOUNT)
  @IsInt()
  @IsPositive()
  @Max(CONTRACT_MAX_AMOUNT)
  fixedInstallmentAmount?: number;

  @IsEnum(RecurrenceType)
  recurrenceType!: RecurrenceType;

  @ValidateIf((dto: CreateContractDto) => dto.recurrenceType === RecurrenceType.EVERY_X_DAYS)
  @IsInt()
  @IsPositive()
  @Max(CONTRACT_MAX_INTERVAL_DAYS)
  intervalDays?: number;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  firstPaymentDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  tag?: string;

  @IsOptional()
  @IsString()
  @MaxLength(Math.ceil((MAX_CONTRACT_IMAGE_UPLOAD_BYTES * 4) / 3))
  image?: string;
}
