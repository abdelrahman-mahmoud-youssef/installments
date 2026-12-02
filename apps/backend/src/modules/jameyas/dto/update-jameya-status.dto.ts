import { JameyaStatus } from '@prisma/client';
import { IsIn } from 'class-validator';

export class UpdateJameyaStatusDto {
  @IsIn([JameyaStatus.CANCELLED])
  status!: JameyaStatus;
}
