import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService, SafeUser } from './auth.service';

export const AUTH_COOKIE = 'pc_token';

export type JwtPayload = {
  sub: string;
  email: string;
  role: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly auth: AuthService) {
    super({
      // Token comes from the httpOnly cookie set at login/register,
      // with the Authorization header as a fallback for API clients.
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req) => req?.cookies?.[AUTH_COOKIE] ?? null,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET as string,
    });
  }

  async validate(payload: JwtPayload): Promise<SafeUser> {
    const user = await this.auth.validatePayload({ sub: payload.sub });
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
