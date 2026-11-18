import type { Request } from 'express';
import type { User } from 'src/user/entities/user.entity';

/** A request that passed JwtAuthGuard: `user` is the loaded User entity (use `.id`, never `.sub`). */
export interface AuthenticatedRequest extends Request {
  user: User;
}
