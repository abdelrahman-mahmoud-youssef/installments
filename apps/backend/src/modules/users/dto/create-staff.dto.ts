import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ACCESS_PRESETS, AccessPreset } from '../../staff-access/staff-access';

export class CreateStaffDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsIn(ACCESS_PRESETS)
  preset?: AccessPreset;
}
