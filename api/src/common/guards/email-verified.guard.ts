import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

/**
 * Requires a verified email before money or applications are involved. The
 * JWT strategy already loads the full user, so no extra query is needed.
 */
@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest();

    if (!user?.emailVerifiedAt) {
      throw new ForbiddenException(
        'Please verify your email address to continue.',
      );
    }
    return true;
  }
}
