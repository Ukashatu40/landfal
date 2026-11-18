import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { Role } from '../user/entities/role.entity';
import { CreateUserDto } from './dto/create-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { EmailService } from '../email/email.service';
import { UserRole } from '../common/enums/user-role.enum';

/** Roles that confer administrative power; only a SUPER_ADMIN may grant them. */
const PRIVILEGED_ROLES: string[] = [UserRole.SUPER_ADMIN, UserRole.ADMIN];

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
    private emailService: EmailService,
  ) {}

  async create(createUserDto: CreateUserDto, actor: User): Promise<User> {
    await this.assertEmailAvailable(createUserDto.email);

    const role = await this.roleRepository.findOne({
      where: { id: createUserDto.roleId },
    });
    if (!role) throw new NotFoundException('Role not found');

    this.assertCanAssignRole(actor, role);

    const savedUser = await this.userRepository.save(
      this.userRepository.create({
        ...createUserDto,
        role,
        emailVerifiedAt: new Date(),
      }),
    );

    // Delivery failures are logged by EmailService and must not fail creation.
    await this.emailService.sendWelcomeEmail(
      savedUser.email,
      savedUser.firstName,
    );

    return savedUser;
  }

  async findOne(id: number): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['role'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  async update(id: number, dto: UpdateUserDto, actor: User): Promise<User> {
    const user = await this.findOne(id);

    const isSelf = Number(actor.id) === Number(user.id);
    const actorRole = actor.role?.name;
    const isSuperAdmin = actorRole === UserRole.SUPER_ADMIN;
    const isAdmin = actorRole === UserRole.ADMIN;

    if (!isSelf) {
      if (!isSuperAdmin && !isAdmin) {
        throw new ForbiddenException('You can only update your own profile');
      }
      // Admins manage non-privileged accounts; peers and superiors are off limits.
      if (isAdmin && PRIVILEGED_ROLES.includes(user.role?.name)) {
        throw new ForbiddenException(
          'You cannot modify an administrator account',
        );
      }
    }

    const { roleId, email, ...profileFields } = dto;

    if (email !== undefined && email !== user.email) {
      await this.assertEmailAvailable(email);
      user.email = email;
    }

    if (roleId !== undefined && roleId !== Number(user.roleId)) {
      if (isSelf) {
        throw new ForbiddenException('You cannot change your own role');
      }
      const newRole = await this.roleRepository.findOne({
        where: { id: roleId },
      });
      if (!newRole) throw new NotFoundException('Role not found');
      this.assertCanAssignRole(actor, newRole);
      user.role = newRole;
      user.roleId = newRole.id;
    }

    Object.assign(user, profileFields);
    return this.userRepository.save(user);
  }

  async remove(id: number, actor: User): Promise<{ message: string }> {
    const user = await this.findOne(id);
    await this.assertCanDisable(actor, user);

    user.isActive = false;
    await this.userRepository.save(user);
    await this.userRepository.softDelete(id);
    return { message: `User with ID ${id} has been deactivated successfully` };
  }

  async hardDelete(id: number, actor: User): Promise<{ message: string }> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['role'],
      withDeleted: true,
    });

    if (!user) throw new NotFoundException(`User with ID ${id} not found`);
    await this.assertCanDisable(actor, user);

    await this.userRepository.remove(user);
    return { message: `User with ID ${id} has been permanently deleted` };
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
      relations: ['role'],
    });
  }

  async getCurrentProfile(id: number): Promise<User> {
    return this.findOne(id);
  }

  listRoles(): Promise<Role[]> {
    return this.roleRepository.find({ order: { id: 'ASC' } });
  }

  async getStatistics() {
    const [total, active, byRole] = await Promise.all([
      this.userRepository.count(),
      this.userRepository.count({ where: { isActive: true } }),
      this.userRepository
        .createQueryBuilder('user')
        .leftJoin('user.role', 'role')
        .select('role.name', 'role')
        .addSelect('COUNT(user.id)', 'count')
        .groupBy('role.name')
        .getRawMany<{ role: string; count: string }>(),
    ]);

    const roleCounts = Object.fromEntries(
      byRole.map((r) => [r.role, Number(r.count)]),
    );

    return {
      totalUsers: total,
      activeUsers: active,
      inactiveUsers: total - active,
      studentCount: roleCounts[UserRole.STUDENT] ?? 0,
      adminCount: Object.entries(roleCounts)
        .filter(([role]) => role !== UserRole.STUDENT)
        .reduce((sum, [, count]) => sum + count, 0),
      byRole: roleCounts,
    };
  }

  async findAll(query: QueryUsersDto) {
    const { page = 1, limit = 10, search, role, isActive } = query;

    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role');

    if (search) {
      qb.andWhere(
        '(user.email LIKE :search OR user.firstName LIKE :search OR user.lastName LIKE :search)',
        { search: `%${search}%` },
      );
    }
    if (role) qb.andWhere('role.name = :role', { role });
    if (isActive !== undefined)
      qb.andWhere('user.isActive = :isActive', { isActive });

    const [data, total] = await qb
      .orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ───────────────────────── Authorization rules ─────────────────────────

  private assertCanAssignRole(actor: User, role: Role): void {
    if (
      PRIVILEGED_ROLES.includes(role.name) &&
      actor.role?.name !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        `Only a SUPER_ADMIN can assign the ${role.name} role`,
      );
    }
  }

  /** Guards deactivation/deletion: no self-lockout, no touching peers, never the last SUPER_ADMIN. */
  private async assertCanDisable(actor: User, target: User): Promise<void> {
    if (Number(actor.id) === Number(target.id)) {
      throw new ForbiddenException('You cannot deactivate or delete yourself');
    }

    const targetRole = target.role?.name;
    if (
      PRIVILEGED_ROLES.includes(targetRole) &&
      actor.role?.name !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        'Only a SUPER_ADMIN can deactivate or delete an administrator',
      );
    }

    if (targetRole === UserRole.SUPER_ADMIN) {
      const remaining = await this.userRepository
        .createQueryBuilder('user')
        .innerJoin('user.role', 'role')
        .where('role.name = :name', { name: UserRole.SUPER_ADMIN })
        .andWhere('user.isActive = true')
        .andWhere('user.id != :id', { id: target.id })
        .getCount();
      if (remaining === 0) {
        throw new ForbiddenException('Cannot remove the last SUPER_ADMIN');
      }
    }
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    const existing = await this.userRepository.findOne({
      where: { email },
      withDeleted: true,
    });
    if (existing) throw new ConflictException('Email already exists');
  }
}
