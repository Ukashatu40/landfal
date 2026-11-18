export type TokenType = 'access' | 'refresh';

export interface JwtPayload {
  sub: number | string;
  email: string;
  role: string;
  /** Distinguishes access from refresh tokens so one can't stand in for the other. */
  typ?: TokenType;
  /** Fingerprint of the password hash; changes whenever the password does. */
  pwd?: string;
  iat?: number;
  exp?: number;
}
