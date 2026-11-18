import { User } from '../../user/entities/user.entity';

/** The only user fields safe to show other people (names, never contact details). */
export interface PublicUser {
  id: number;
  firstName: string;
  lastName: string;
}

export function toPublicUser(user?: Partial<User> | null): PublicUser | null {
  if (!user) return null;
  return { id: user.id, firstName: user.firstName, lastName: user.lastName };
}
