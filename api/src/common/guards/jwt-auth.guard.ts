import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  private isPublic(context: ExecutionContext): boolean {
    return !!this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.isPublic(context)) {
      // Public routes never reject, but when a valid bearer token is sent the
      // user is still attached to the request so handlers can tailor the
      // response (e.g. admins seeing draft posts on an otherwise public list).
      const request = context.switchToHttp().getRequest();
      if (request.headers?.authorization) {
        try {
          await super.canActivate(context);
        } catch {
          // Invalid/expired token on a public route: treat as anonymous.
        }
      }
      return true;
    }

    return (await super.canActivate(context)) as boolean;
  }

  handleRequest(err: any, user: any, _info: any, context: ExecutionContext) {
    if (err || !user) {
      if (this.isPublic(context)) return null;
      throw err || new UnauthorizedException('Invalid or expired token');
    }
    return user;
  }
}
