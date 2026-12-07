import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { UpdateProfileDto } from './dto/update-profile.dto';

/**
 * UsersService
 * Internal service — not exposed via HTTP directly.
 * Exposed through UsersController (/users/me) and consumed by AuthService.
 */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
  }

  /** User with the matching brand/influencer profile, password hash stripped. */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        brandProfile: true,
        influencerProfile: true,
      },
    });
    if (!user) return null;
    const { passwordHash: _hash, ...safe } = user;
    return safe;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();

    const data: {
      name?: string;
      brandProfile?: { update: Record<string, string> };
      influencerProfile?: { update: Record<string, string | null> };
    } = {};
    if (dto.name != null) data.name = dto.name.trim();

    if (user.role === UserRole.BRAND) {
      const brandUpdate: Record<string, string> = {};
      if (dto.companyName != null) brandUpdate.companyName = dto.companyName.trim();
      if (dto.industry != null) brandUpdate.industry = dto.industry.trim();
      if (dto.website != null) brandUpdate.website = dto.website;
      if (Object.keys(brandUpdate).length > 0) {
        data.brandProfile = { update: brandUpdate };
      }
    } else if (user.role === UserRole.INFLUENCER) {
      const infUpdate: Record<string, string | null> = {};
      if (dto.handle != null) infUpdate.handle = dto.handle.trim();
      if (dto.bio != null) infUpdate.bio = dto.bio.trim();
      if (dto.primaryPlatform != null) infUpdate.primaryPlatform = dto.primaryPlatform;
      if (Object.keys(infUpdate).length > 0) {
        data.influencerProfile = { update: infUpdate };
      }
    }

    await this.prisma.user.update({ where: { id: userId }, data });
    return this.getProfile(userId);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  async createUser(data: {
    email: string;
    passwordHash: string;
    name: string;
    role: UserRole;
    companyName?: string;
    bio?: string;
    primaryPlatform?: string;
    handle?: string;
  }): Promise<User> {
    const { email, passwordHash, name, role, companyName, bio, primaryPlatform, handle } = data;

    return this.prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        passwordHash,
        name: name.trim(),
        role,
        // Create the matching profile in the same transaction via nested write
        brandProfile:
          role === UserRole.BRAND
            ? {
                create: {
                  companyName: companyName ?? name.trim(),
                },
              }
            : undefined,
        influencerProfile:
          role === UserRole.INFLUENCER
            ? {
                create: {
                  bio: bio ?? null,
                  primaryPlatform: primaryPlatform ?? null,
                  handle: handle ?? null,
                },
              }
            : undefined,
      },
    });
  }
}
