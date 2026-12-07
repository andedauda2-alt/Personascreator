import {
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  UseInterceptors,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { plainToInstance, ClassConstructor } from 'class-transformer';

/**
 * SerializeInterceptor
 *
 * Applied with @Serialize(SomeDtoClass) on a controller or route.
 * Strips any fields not decorated with @Expose() on the DTO,
 * which prevents fields like passwordHash and storagePath leaking.
 */
export class SerializeInterceptor implements NestInterceptor {
  constructor(private readonly dto: ClassConstructor<object>) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) =>
        plainToInstance(this.dto, data, {
          excludeExtraneousValues: true,
        }),
      ),
    );
  }
}

export function Serialize(dto: ClassConstructor<object>) {
  return UseInterceptors(new SerializeInterceptor(dto));
}
