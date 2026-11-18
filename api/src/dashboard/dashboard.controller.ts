import {
  Controller,
  Get,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DashboardService } from './dashboard.service';
import { StudentDashboardDto, AdminDashboardDto } from './dto/dashboard.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '../user/entities/user.entity';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@ApiTags('Dashboard')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  // ─────────────────────────────────────────────────────────────
  // STUDENT DASHBOARD
  // ─────────────────────────────────────────────────────────────

  @Get('student')
  @Roles(UserRole.STUDENT)
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Get student dashboard',
    description:
      'Returns a complete dashboard summary for the authenticated student — profile, application stats, document checklist, payment summary, unread notification count, recent applications and recent notifications. All data is fetched in parallel for performance.',
  })
  @ApiResponse({
    status: 200,
    description: 'Student dashboard data.',
    type: StudentDashboardDto,
  })
  @ApiResponse({ status: 404, description: 'User not found.' })
  getStudentDashboard(@CurrentUser() user: User): Promise<StudentDashboardDto> {
    return this.dashboardService.getStudentDashboard(Number(user.id));
  }

  // ─────────────────────────────────────────────────────────────
  // ADMIN DASHBOARD
  // ─────────────────────────────────────────────────────────────

  @Get('admin')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.APPLICATION_MANAGER,
    UserRole.FINANCE_ADMIN,
  )
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: '[Admin] Get admin dashboard',
    description:
      'Returns platform-wide analytics — user stats, application breakdown by status, payment revenue by currency, document review queue, recommendation stats, and a recent activity feed. All queries run in parallel.',
  })
  @ApiResponse({
    status: 200,
    description: 'Admin dashboard analytics.',
    type: AdminDashboardDto,
  })
  getAdminDashboard(): Promise<AdminDashboardDto> {
    return this.dashboardService.getAdminDashboard();
  }
}
