import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { normalizeCustomerName, normalizeCustomerPhone, normalizeWhenString } from '../customer-input';

export class CustomerDuplicatesQueryDto {
  @IsOptional()
  @Transform(normalizeWhenString(normalizeCustomerName))
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @Transform(normalizeWhenString(normalizeCustomerPhone))
  @IsString()
  @MaxLength(30)
  phone?: string;
}
