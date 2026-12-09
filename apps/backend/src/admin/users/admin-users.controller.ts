import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { CurrentUser } from '../../auth/current-user.decorator';
import { SafeUser } from '../../auth/auth.service';
import { AdminUsersService } from './admin-users.service';
import { ListUsersQueryDto, SuspendUserDto } from './dto/admin-users.dto';

/**
 * AdminUsersController — platform-wide user management.
 *
 * All routes require SUPER_ADMIN authentication.
 *
 * GET    /api/v1/admin/users            — paginated list (filterable by role/search)
 * GET    /api/v1/admin/users/:id        — single user detail
 * POST   /api/v1/admin/users/:id/verify — mark account as verified
 * POST   /api/v1/admin/users/:id/suspend       — suspend with reason
 * Post   /api/v1/admin/users/:id/reactivate    — lift suspension
 */
@Controller('admin/users')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminUsersController {
  constructor(private readonly adminUsers: AdminUsersService) {}

  @Get()
  async listUsers(@Query() query: ListUsersQueryDto) {
    return this.adminUsers.listUsers(query);
  }

  @Get(':id')
  async getUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminUsers.getUser(id);
  }

  @Post(':id/verify')
  @HttpCode(200)
  async verifyUser(
    @CurrentUser() admin: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.adminUsers.verifyUser(admin, id, req.ip);
  }

  @Post(':id/suspend')
  @HttpCode(200)
  async suspendUser(
    @CurrentUser() admin: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SuspendUserDto,
    @Req() req: Request,
  ) {
    return this.adminUsers.suspendUser(admin, id, dto, req.ip);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  async reactivateUser(
    @CurrentUser() admin: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.adminUsers.reactivateUser(admin, id, req.ip);
  }
}
