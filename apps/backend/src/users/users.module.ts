import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';

/**
 * UsersModule
 * Exposes authenticated profile endpoints (/users/me) and provides
 * UsersService to AuthModule and feature modules.
 *
 * Note: does NOT import AuthModule (AuthModule imports this module).
 * JwtAuthGuard is used by value on the controller — it has no injected
 * dependencies, and the passport 'jwt' strategy registers globally
 * when AuthModule initialises.
 */
@Module({
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
