import { User } from 'src/user/entities/user.entity';
import { TokenType } from 'src/auth/interfaces/jwt-payload.interface';

export interface AuthResponse {
  user: Partial<User>;
  accessToken: string;
  refreshToken: string;
}

export interface TokenPayload {
  sub: number;
  email: string;
  role: string;
  typ: TokenType;
  pwd: string;
}
