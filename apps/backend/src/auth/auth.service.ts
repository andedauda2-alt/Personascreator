import { Injectable, ConflictException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { User, UserRole } from '@prisma/client';
import { RegisterDto } from './dto/auth.dto';

export type SafeUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
};

export function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<{ user: SafeUser; token: string }> {
    // Service-layer backstop: SUPER_ADMIN cannot be created via public registration.
    if (dto.role === UserRole.SUPER_ADMIN) {
      throw new BadRequestException('Invalid role');
    }
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.users.createUser({
      email: dto.email,
      passwordHash,
      name: dto.name,
      role: dto.role,
      companyName: dto.companyName,
      handle: dto.handle,
      bio: dto.bio,
    });
    return { user: toSafeUser(user), token: this.issueToken(user) };
  }

  async login(email: string, password: string): Promise<{ user: SafeUser; token: string }> {
    const user = await this.users.findByEmail(email);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return { user: toSafeUser(user), token: this.issueToken(user) };
  }

  async validatePayload(payload: { sub: string }): Promise<SafeUser | null> {
    const user = await this.users.findById(payload.sub);
    if (!user || !user.isActive) return null;
    return toSafeUser(user);
  }

  private issueToken(user: User): string {
    return this.jwt.sign({ sub: user.id, email: user.email, role: user.role });
  }
}
