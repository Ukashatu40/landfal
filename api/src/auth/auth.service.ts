import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { StringValue } from 'ms';
import { User } from 'src/user/entities/user.entity';
import { Role } from 'src/user/entities/role.entity';
import { EmailService } from '../email/email.service';
import { RegisterUserDto } from './dto/register-user.dto';
import { SignupDto } from './dto/signup.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import {
  AuthResponse,
  TokenPayload,
} from 'src/common/interfaces/auth-response.interface';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { UserRole } from 'src/common/enums/user-role.enum';
import { UsersService } from 'src/user/user.service';

const RESET_CODE_TTL_MS = 10 * 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;
const GENERIC_RESET_MESSAGE =
  'If the email is registered, a 6-digit reset code has been sent.';

// Compared against when no account exists so login timing doesn't reveal
// which emails are registered.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('timing-equalizer', 10);

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,

    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly userService: UsersService,
  ) {}

  // ───────────────────────── Registration ─────────────────────────

  /**
   * Public self-registration. Always creates a STUDENT account; privileged
   * accounts are only created through {@link createUser}.
   */
  async signup(dto: SignupDto): Promise<AuthResponse> {
    await this.assertEmailAvailable(dto.email);

    const role = await this.roleRepository.findOne({
      where: { name: UserRole.STUDENT },
    });
    if (!role) {
      throw new NotFoundException(
        'Student role is not configured. Run the role seeder.',
      );
    }

    const saved = await this.userRepository.save(
      this.userRepository.create({ ...dto, role }),
    );

    // The verification email doubles as the welcome message for new students.
    await this.issueEmailVerification(saved);

    const user = await this.loadUserWithRole(saved.id);
    return { user, ...(await this.generateTokens(user)) };
  }

  /**
   * Bootstrap + admin provisioning. The first account ever created becomes
   * SUPER_ADMIN; after that only an active SUPER_ADMIN may create accounts.
   */
  async createUser(
    registerUserDto: RegisterUserDto,
    token?: string,
  ): Promise<User> {
    // Bootstrap mode lasts until a SUPER_ADMIN exists. Keying on "no users at
    // all" would be defeated by seeded demo users and blocks first-admin setup.
    const isBootstrap =
      (await this.userRepository
        .createQueryBuilder('user')
        .innerJoin('user.role', 'role')
        .where('role.name = :name', { name: UserRole.SUPER_ADMIN })
        .getCount()) === 0;

    if (!isBootstrap) {
      await this.assertActiveSuperAdmin(token);
    }

    await this.assertEmailAvailable(registerUserDto.email);

    const role = isBootstrap
      ? await this.roleRepository.findOne({
          where: { name: UserRole.SUPER_ADMIN },
        })
      : registerUserDto.roleId
        ? await this.roleRepository.findOne({
            where: { id: registerUserDto.roleId },
          })
        : null;

    if (!role) {
      throw new NotFoundException(
        isBootstrap
          ? 'SUPER_ADMIN role is not configured. Run the role seeder.'
          : 'A valid roleId is required.',
      );
    }

    // Accounts provisioned by a SUPER_ADMIN (or the bootstrap) are trusted.
    const { roleId: _ignored, ...rest } = registerUserDto;
    const savedUser = await this.userRepository.save(
      this.userRepository.create({
        ...rest,
        role,
        emailVerifiedAt: new Date(),
      }),
    );

    await this.emailService.sendWelcomeEmail(
      savedUser.email,
      savedUser.firstName,
    );

    return savedUser;
  }

  // ───────────────────────── Email verification ─────────────────────────

  async verifyEmail(dto: VerifyEmailDto): Promise<{ message: string }> {
    const invalid = new BadRequestException(
      'Invalid or expired verification link',
    );

    const user = await this.userRepository.findOne({
      where: { email: dto.email },
    });

    if (!user) throw invalid;
    if (user.emailVerifiedAt) return { message: 'Email already verified' };

    if (
      !user.emailVerificationToken ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt.getTime() < Date.now()
    ) {
      throw invalid;
    }

    const stored = Buffer.from(user.emailVerificationToken);
    const candidate = Buffer.from(this.sha256(dto.token));
    if (
      stored.length !== candidate.length ||
      !crypto.timingSafeEqual(stored, candidate)
    ) {
      throw invalid;
    }

    user.emailVerifiedAt = new Date();
    user.emailVerificationToken = null;
    user.emailVerificationExpiresAt = null;
    await this.userRepository.save(user);

    return { message: 'Email verified successfully' };
  }

  async resendVerification(
    dto: ResendVerificationDto,
  ): Promise<{ message: string }> {
    const user = await this.userRepository.findOne({
      where: { email: dto.email },
    });

    if (user && user.isActive && !user.emailVerifiedAt) {
      await this.issueEmailVerification(user);
    }

    // Same answer whether or not the address exists / is already verified.
    return {
      message:
        'If the account exists and is unverified, a new verification email has been sent.',
    };
  }

  private async issueEmailVerification(user: User): Promise<void> {
    const token = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = this.sha256(token);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 3600 * 1000);
    await this.userRepository.save(user);

    await this.emailService.sendVerificationEmail(
      user.email,
      user.firstName,
      token,
    );
  }

  // ───────────────────────── Sessions ─────────────────────────

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.userService.findByEmail(email);

    if (user && (await user.validatePassword(pass))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(loginDto: LoginDto): Promise<AuthResponse> {
    const user = await this.userRepository.findOne({
      where: { email: loginDto.email },
      relations: ['role'],
    });

    const passwordValid = await bcrypt.compare(
      loginDto.password,
      user?.password ?? DUMMY_PASSWORD_HASH,
    );

    // One message for unknown email, bad password and disabled account.
    if (!user || !user.isActive || !passwordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return { user, ...(await this.generateTokens(user)) };
  }

  async getMe(userId: number): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['role'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async refreshToken(refreshTokenDto: RefreshTokenDto): Promise<AuthResponse> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(
        refreshTokenDto.refreshToken,
        { secret: this.configService.get<string>('JWT_REFRESH_SECRET') },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.userRepository.findOne({
      where: { id: Number(payload.sub) },
      relations: ['role'],
    });

    if (
      payload.typ !== 'refresh' ||
      !user ||
      !user.isActive ||
      payload.pwd !== this.passwordFingerprint(user)
    ) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    return { user, ...(await this.generateTokens(user)) };
  }

  // ───────────────────────── Passwords ─────────────────────────

  async changePassword(userId: number, changePasswordDto: ChangePasswordDto) {
    const user = await this.loadUserWithRole(userId);

    const isPasswordValid = await user.validatePassword(
      changePasswordDto.currentPassword,
    );

    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (changePasswordDto.currentPassword === changePasswordDto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    user.password = changePasswordDto.newPassword;
    await this.userRepository.save(user);

    await this.emailService.sendPasswordChangedEmail(
      user.email,
      user.firstName,
    );

    // The password change revokes every previously issued token, so hand the
    // caller a fresh pair to keep their current session alive.
    return {
      message: 'Password changed successfully',
      ...(await this.generateTokens(user)),
    };
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const user = await this.userRepository.findOne({
      where: { email: forgotPasswordDto.email },
    });

    if (!user || !user.isActive) {
      return { message: GENERIC_RESET_MESSAGE };
    }

    const resetCode = crypto
      .randomInt(0, 1_000_000)
      .toString()
      .padStart(6, '0');

    // Stored as "<sha256>:<failed attempts>" so a guessed code can be
    // invalidated after a few misses without a schema change.
    user.resetPasswordToken = `${this.hashResetCode(resetCode)}:0`;
    user.resetPasswordExpiresAt = new Date(Date.now() + RESET_CODE_TTL_MS);
    await this.userRepository.save(user);

    await this.emailService.sendPasswordResetEmail(
      user.email,
      user.firstName,
      resetCode,
    );

    return { message: GENERIC_RESET_MESSAGE };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const invalid = new BadRequestException('Invalid or expired reset code');

    const user = await this.userRepository.findOne({
      where: { email: resetPasswordDto.email },
    });

    if (
      !user ||
      !user.resetPasswordToken ||
      !user.resetPasswordExpiresAt ||
      user.resetPasswordExpiresAt.getTime() < Date.now()
    ) {
      throw invalid;
    }

    const [storedHash, attemptsRaw] = user.resetPasswordToken.split(':');
    const attempts = Number(attemptsRaw ?? 0);
    const candidate = this.hashResetCode(resetPasswordDto.token);

    const matches =
      storedHash.length === candidate.length &&
      crypto.timingSafeEqual(Buffer.from(storedHash), Buffer.from(candidate));

    if (!matches) {
      const exhausted = attempts + 1 >= RESET_MAX_ATTEMPTS;
      user.resetPasswordToken = exhausted
        ? null
        : `${storedHash}:${attempts + 1}`;
      user.resetPasswordExpiresAt = exhausted
        ? null
        : user.resetPasswordExpiresAt;
      await this.userRepository.save(user);
      throw invalid;
    }

    user.password = resetPasswordDto.newPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpiresAt = null;
    await this.userRepository.save(user);

    await this.emailService.sendPasswordResetConfirmation(
      user.email,
      user.firstName,
    );

    return { message: 'Password reset successful' };
  }

  // ───────────────────────── Helpers ─────────────────────────

  private async assertEmailAvailable(email: string): Promise<void> {
    const existing = await this.userRepository.findOne({
      where: { email },
      withDeleted: true,
    });
    if (existing) {
      throw new ConflictException('Email already exists');
    }
  }

  /** Confirms the bearer is a currently active SUPER_ADMIN, checked against the DB. */
  private async assertActiveSuperAdmin(token?: string): Promise<void> {
    if (!token) {
      throw new UnauthorizedException(
        'System already initialized. A SUPER_ADMIN token is required.',
      );
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token.');
    }

    const actor = await this.userRepository.findOne({
      where: { id: Number(payload.sub) },
      relations: ['role'],
    });

    if (
      payload.typ !== 'access' ||
      !actor ||
      !actor.isActive ||
      payload.pwd !== this.passwordFingerprint(actor)
    ) {
      throw new UnauthorizedException('Invalid or expired token.');
    }

    if (actor.role?.name !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only a SUPER_ADMIN can register new users.',
      );
    }
  }

  private async loadUserWithRole(id: number): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['role'],
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private hashResetCode(code: string): string {
    return this.sha256(code);
  }

  private sha256(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex');
  }

  /** Short digest of the password hash, embedded in tokens to revoke them on password change. */
  passwordFingerprint(user: Pick<User, 'password'>): string {
    return crypto
      .createHash('sha256')
      .update(user.password ?? '')
      .digest('hex')
      .slice(0, 16);
  }

  private async generateTokens(
    user: User,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const role = typeof user.role === 'object' ? user.role?.name : user.role;
    const base = {
      sub: user.id,
      email: user.email,
      role,
      pwd: this.passwordFingerprint(user),
    };

    const accessPayload: TokenPayload = { ...base, typ: 'access' };
    const refreshPayload: TokenPayload = { ...base, typ: 'refresh' };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.get<string>('JWT_SECRET'),
        expiresIn: this.configService.get<string>(
          'JWT_EXPIRES_IN',
          '1h',
        ) as StringValue,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.get<string>(
          'JWT_REFRESH_EXPIRES_IN',
          '30d',
        ) as StringValue,
      }),
    ]);

    return { accessToken, refreshToken };
  }
}
