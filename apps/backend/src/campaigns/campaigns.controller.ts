import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { SafeUser } from '../auth/auth.service';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { UpdateStatusDto } from './dto/status.dto';

@Controller('campaigns')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Post()
  @Roles(UserRole.BRAND)
  async create(
    @CurrentUser() user: SafeUser,
    @Body() dto: CreateCampaignDto,
  ) {
    return this.campaigns.create(user, dto);
  }

  @Get()
  async list(@CurrentUser() user: SafeUser) {
    return this.campaigns.listForUser(user);
  }

  @Get(':id')
  async get(@CurrentUser() user: SafeUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.campaigns.get(user, id);
  }

  @Patch(':id')
  @Roles(UserRole.BRAND)
  async update(
    @CurrentUser() user: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCampaignDto,
  ) {
    return this.campaigns.update(user, id, dto);
  }

  @Post(':id/status')
  @Roles(UserRole.BRAND)
  async updateStatus(
    @CurrentUser() user: SafeUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.campaigns.updateStatus(user, id, dto.status);
  }
}
