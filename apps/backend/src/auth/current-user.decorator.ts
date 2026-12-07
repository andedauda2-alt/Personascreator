import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { SafeUser } from './auth.service';

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): SafeUser => ctx.switchToHttp().getRequest().user,
);
