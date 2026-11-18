import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from 'src/user/entities/role.entity';
import { UserRole } from 'src/common/enums/user-role.enum';

/**
 * Every role referenced by a @Roles() guard must exist, otherwise those
 * endpoints can never be reached. Roles are matched by name; ids are assigned
 * by the database, so clients must look them up (GET /roles), never hard-code.
 */
const ROLES: { name: UserRole; description: string }[] = [
  { name: UserRole.STUDENT, description: 'Standard student/user' },
  { name: UserRole.ADMIN, description: 'Platform administrator' },
  { name: UserRole.SUPER_ADMIN, description: 'System owner' },
  {
    name: UserRole.CONTENT_ADMIN,
    description: 'Manages schools, programs, scholarships and blog content',
  },
  {
    name: UserRole.APPLICATION_MANAGER,
    description: 'Reviews applications, documents and recommendations',
  },
  {
    name: UserRole.FINANCE_ADMIN,
    description: 'Manages and verifies payments',
  },
];

@Injectable()
export class RoleSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(RoleSeeder.name);

  constructor(
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
  ) {}

  async onApplicationBootstrap() {
    await this.seed();
  }

  async seed() {
    for (const roleData of ROLES) {
      const exists = await this.roleRepository.findOne({
        where: { name: roleData.name },
      });

      if (!exists) {
        await this.roleRepository.save(this.roleRepository.create(roleData));
        this.logger.log(`Seeded role ${roleData.name}`);
      }
    }
  }
}
