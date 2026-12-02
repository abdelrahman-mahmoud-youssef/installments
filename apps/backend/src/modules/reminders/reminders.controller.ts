import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RemindersService } from './reminders.service';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('reminders')
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Post('test')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(Role.ADMIN)
  sendTest(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.remindersService.sendTestReminder(user.tenantId);
  }
}
