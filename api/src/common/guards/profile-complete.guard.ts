import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserProfile } from '../../profiles/entities/user-profile.entity';

/**
 * Blocks actions (e.g. starting an application) until the student's profile is
 * complete. The profile is looked up here because the JWT strategy only loads
 * the user and role. Modules using this guard must register `UserProfile`.
 */
@Injectable()
export class ProfileCompleteGuard implements CanActivate {
  constructor(
    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    const profile = await this.profileRepo.findOne({
      where: { userId: user.id },
      select: ['id', 'isComplete'],
    });

    if (!profile?.isComplete) {
      throw new ForbiddenException(
        'Please complete your profile before creating an application',
      );
    }

    return true;
  }
}
