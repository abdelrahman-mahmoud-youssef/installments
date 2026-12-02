import { CustomerKind } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { MAX_CUSTOMER_ID_UPLOAD_BYTES, MAX_CUSTOMER_PHOTO_UPLOAD_BYTES } from '../../../common/constants';
import { normalizeCustomerName, normalizeCustomerPhone, normalizeWhenString } from '../customer-input';

export class CreateCustomerDto {
  @IsOptional()
  @IsEnum(CustomerKind)
  kind?: CustomerKind;

  @Transform(normalizeWhenString(normalizeCustomerName))
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @Transform(normalizeWhenString(normalizeCustomerPhone))
  @IsString()
  @Matches(/^\+?\d+$/, { message: 'Enter a phone number with digits.' })
  @MaxLength(30)
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(Math.ceil((MAX_CUSTOMER_PHOTO_UPLOAD_BYTES * 4) / 3))
  photo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(Math.ceil((MAX_CUSTOMER_ID_UPLOAD_BYTES * 4) / 3))
  idImageFront?: string;

  @IsOptional()
  @IsString()
  @MaxLength(Math.ceil((MAX_CUSTOMER_ID_UPLOAD_BYTES * 4) / 3))
  idImageBack?: string;
}
