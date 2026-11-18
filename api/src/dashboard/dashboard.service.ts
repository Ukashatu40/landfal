import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { UserProfile } from '../profiles/entities/user-profile.entity';
import {
  Application,
  ApplicationStatus,
} from '../applications/entities/applications.entity';
import {
  Document,
  DocumentStatus,
} from '../documents/entities/document.entity';
import {
  Payment,
  PaymentStatus,
  PaymentCurrency,
} from '../payments/entities/payment.entity';
import {
  Recommendation,
  RecommendationStatus,
} from '../recommendations/entities/recommendation.entity';
import { Notification } from '../notifications/entities/notifications.entity';
import {
  StudentDashboardDto,
  AdminDashboardDto,
  StudentProfileSummaryDto,
  ApplicationSummaryDto,
  DocumentChecklistDto,
  PaymentSummaryDto,
  RecentApplicationDto,
  RecentNotificationDto,
  UserStatsDto,
  AdminApplicationStatsDto,
  AdminPaymentStatsDto,
  AdminDocumentStatsDto,
  AdminRecommendationStatsDto,
  RecentActivityDto,
} from './dto/dashboard.dto';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,

    @InjectRepository(Application)
    private readonly applicationRepo: Repository<Application>,

    @InjectRepository(Document)
    private readonly documentRepo: Repository<Document>,

    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,

    @InjectRepository(Recommendation)
    private readonly recommendationRepo: Repository<Recommendation>,

    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // STUDENT DASHBOARD
  // ─────────────────────────────────────────────────────────────

  async getStudentDashboard(userId: number): Promise<StudentDashboardDto> {
    // An undefined id would make TypeORM drop the `where` clause and return
    // another user's (or everyone's) data, so refuse loudly instead.
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new NotFoundException('User not found.');
    }

    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['profile'],
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const [
      profile,
      applicationStats,
      documentStats,
      paymentStats,
      recentApplications,
      recentNotifications,
      unreadNotifications,
    ] = await Promise.all([
      this.getStudentProfileSummary(user),
      this.getStudentApplicationStats(userId),
      this.getStudentDocumentStats(userId),
      this.getStudentPaymentStats(userId),
      this.getRecentApplications(userId),
      this.getRecentNotifications(userId),
      this.getUnreadNotificationCount(userId),
    ]);

    return {
      profile,
      applications: applicationStats,
      documents: documentStats,
      payments: paymentStats,
      unreadNotifications,
      recentApplications,
      recentNotifications,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // ADMIN DASHBOARD
  // ─────────────────────────────────────────────────────────────

  async getAdminDashboard(): Promise<AdminDashboardDto> {
    const [
      users,
      applications,
      payments,
      documents,
      recommendations,
      recentActivity,
    ] = await Promise.all([
      this.getAdminUserStats(),
      this.getAdminApplicationStats(),
      this.getAdminPaymentStats(),
      this.getAdminDocumentStats(),
      this.getAdminRecommendationStats(),
      this.getRecentActivity(),
    ]);

    return {
      users,
      applications,
      payments,
      documents,
      recommendations,
      recentActivity,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE — STUDENT HELPERS
  // ─────────────────────────────────────────────────────────────

  private getStudentProfileSummary(user: User): StudentProfileSummaryDto {
    const profile = user.profile;

    return {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      profilePictureUrl: profile?.profilePictureUrl ?? null,
      isProfileComplete: profile?.isComplete ?? false,
      country: user.country,
    };
  }

  private async getStudentApplicationStats(
    userId: number,
  ): Promise<ApplicationSummaryDto> {
    const applications = await this.applicationRepo.find({
      where: { userId },
      select: ['status'],
    });

    const count = (status: ApplicationStatus) =>
      applications.filter((a) => a.status === status).length;

    return {
      total: applications.length,
      draft: count(ApplicationStatus.DRAFT),
      submitted: count(ApplicationStatus.SUBMITTED),
      underReview: count(ApplicationStatus.UNDER_REVIEW),
      accepted: count(ApplicationStatus.ACCEPTED),
      rejected: count(ApplicationStatus.REJECTED),
      withdrawn: count(ApplicationStatus.WITHDRAWN),
    };
  }

  private async getStudentDocumentStats(
    userId: number,
  ): Promise<DocumentChecklistDto> {
    const documents = await this.documentRepo.find({
      where: { userId },
      select: ['status'],
    });

    const total = documents.length;
    const approved = documents.filter(
      (d) => d.status === DocumentStatus.APPROVED,
    ).length;
    const pending = documents.filter(
      (d) => d.status === DocumentStatus.PENDING,
    ).length;
    const rejected = documents.filter(
      (d) => d.status === DocumentStatus.REJECTED,
    ).length;

    const completionPercentage =
      total > 0 ? Math.round((approved / total) * 100) : 0;

    return { total, approved, pending, rejected, completionPercentage };
  }

  private async getStudentPaymentStats(
    userId: number,
  ): Promise<PaymentSummaryDto> {
    const payments = await this.paymentRepo.find({
      where: { userId },
      select: ['status', 'amountPaid', 'currency'],
    });

    const paid = payments.filter((p) => p.status === PaymentStatus.PAID);

    return {
      total: payments.length,
      paid: paid.length,
      pending: payments.filter((p) => p.status === PaymentStatus.PENDING)
        .length,
      failed: payments.filter((p) => p.status === PaymentStatus.FAILED).length,
      totalAmountPaid: paid.reduce(
        (sum, p) => sum + Number(p.amountPaid ?? 0),
        0,
      ),
    };
  }

  private async getRecentApplications(
    userId: number,
  ): Promise<RecentApplicationDto[]> {
    const applications = await this.applicationRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 5,
      select: [
        'id',
        'status',
        'scholarshipId',
        'programId',
        'completionPercentage',
        'createdAt',
      ],
    });

    return applications.map((a) => ({
      id: a.id,
      status: a.status,
      scholarshipId: a.scholarshipId,
      programId: a.programId,
      completionPercentage: a.completionPercentage,
      createdAt: a.createdAt,
    }));
  }

  private async getRecentNotifications(
    userId: number,
  ): Promise<RecentNotificationDto[]> {
    const notifications = await this.notificationRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 5,
      select: ['id', 'title', 'body', 'type', 'isRead', 'createdAt'],
    });

    return notifications.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      type: n.type,
      isRead: n.isRead,
      createdAt: n.createdAt,
    }));
  }

  private async getUnreadNotificationCount(userId: number): Promise<number> {
    return this.notificationRepo.count({
      where: { userId, isRead: false },
    });
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE — ADMIN HELPERS
  // ─────────────────────────────────────────────────────────────

  private async getAdminUserStats(): Promise<UserStatsDto> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [total, inactive, newThisMonth] = await Promise.all([
      this.userRepo.count({ where: { deletedAt: null as any } }),
      this.userRepo.count({
        where: { isActive: false, deletedAt: null as any },
      }),
      this.userRepo
        .createQueryBuilder('user')
        .where('user.created_at >= :startOfMonth', { startOfMonth })
        .andWhere('user.deleted_at IS NULL')
        .getCount(),
    ]);

    return {
      total,
      active: total - inactive,
      inactive,
      newThisMonth,
    };
  }

  private async getAdminApplicationStats(): Promise<AdminApplicationStatsDto> {
    const results = await this.applicationRepo
      .createQueryBuilder('app')
      .select('app.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('app.deleted_at IS NULL')
      .groupBy('app.status')
      .getRawMany();

    const map = new Map<string, number>(
      results.map((r) => [r.status, Number(r.count)]),
    );

    const get = (status: string) => map.get(status) ?? 0;
    const total = results.reduce((sum, r) => sum + Number(r.count), 0);

    return {
      total,
      draft: get(ApplicationStatus.DRAFT),
      submitted: get(ApplicationStatus.SUBMITTED),
      underReview: get(ApplicationStatus.UNDER_REVIEW),
      shortlisted: get(ApplicationStatus.SHORTLISTED),
      interviewScheduled: get(ApplicationStatus.INTERVIEW_SCHEDULED),
      accepted: get(ApplicationStatus.ACCEPTED),
      rejected: get(ApplicationStatus.REJECTED),
      withdrawn: get(ApplicationStatus.WITHDRAWN),
    };
  }

  private async getAdminPaymentStats(): Promise<AdminPaymentStatsDto> {
    const results = await this.paymentRepo
      .createQueryBuilder('pay')
      .select('pay.status', 'status')
      .addSelect('pay.currency', 'currency')
      .addSelect('SUM(pay.amount_paid)', 'totalPaid')
      .addSelect('COUNT(*)', 'count')
      .where('pay.deleted_at IS NULL')
      .groupBy('pay.status')
      .addGroupBy('pay.currency')
      .getRawMany();

    const statusCount = new Map<string, number>();
    const revenueMap = new Map<string, number>();

    for (const r of results) {
      const existing = statusCount.get(r.status) ?? 0;
      statusCount.set(r.status, existing + Number(r.count));

      if (r.status === PaymentStatus.PAID) {
        const key = r.currency as string;
        const existing = revenueMap.get(key) ?? 0;
        revenueMap.set(key, existing + Number(r.totalPaid ?? 0));
      }
    }

    const total = [...statusCount.values()].reduce((a, b) => a + b, 0);

    return {
      total,
      paid: statusCount.get(PaymentStatus.PAID) ?? 0,
      pending: statusCount.get(PaymentStatus.PENDING) ?? 0,
      failed: statusCount.get(PaymentStatus.FAILED) ?? 0,
      refunded: statusCount.get(PaymentStatus.REFUNDED) ?? 0,
      totalRevenueNgn: revenueMap.get(PaymentCurrency.NGN) ?? 0,
      totalRevenueUsd: revenueMap.get(PaymentCurrency.USD) ?? 0,
      totalRevenueGbp: revenueMap.get(PaymentCurrency.GBP) ?? 0,
      totalRevenueEur: revenueMap.get(PaymentCurrency.EUR) ?? 0,
    };
  }

  private async getAdminDocumentStats(): Promise<AdminDocumentStatsDto> {
    const results = await this.documentRepo
      .createQueryBuilder('doc')
      .select('doc.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('doc.deleted_at IS NULL')
      .groupBy('doc.status')
      .getRawMany();

    const map = new Map<string, number>(
      results.map((r) => [r.status, Number(r.count)]),
    );

    const total = results.reduce((sum, r) => sum + Number(r.count), 0);

    return {
      total,
      pendingReview: map.get(DocumentStatus.PENDING) ?? 0,
      approved: map.get(DocumentStatus.APPROVED) ?? 0,
      rejected: map.get(DocumentStatus.REJECTED) ?? 0,
    };
  }

  private async getAdminRecommendationStats(): Promise<AdminRecommendationStatsDto> {
    const results = await this.recommendationRepo
      .createQueryBuilder('rec')
      .select('rec.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('rec.deleted_at IS NULL')
      .groupBy('rec.status')
      .getRawMany();

    const map = new Map<string, number>(
      results.map((r) => [r.status, Number(r.count)]),
    );

    const total = results.reduce((sum, r) => sum + Number(r.count), 0);

    return {
      total,
      pending: map.get(RecommendationStatus.PENDING) ?? 0,
      submitted: map.get(RecommendationStatus.SUBMITTED) ?? 0,
      accepted: map.get(RecommendationStatus.ACCEPTED) ?? 0,
      rejected: map.get(RecommendationStatus.REJECTED) ?? 0,
    };
  }

  private async getRecentActivity(): Promise<RecentActivityDto[]> {
    const activity: RecentActivityDto[] = [];

    // Recent applications
    const recentApplications = await this.applicationRepo.find({
      order: { createdAt: 'DESC' },
      take: 5,
      select: ['id', 'userId', 'status', 'createdAt'],
    });

    for (const app of recentApplications) {
      activity.push({
        type: 'application',
        description: `Application #${app.id} — status: ${app.status}`,
        userId: app.userId,
        referenceId: app.id,
        createdAt: app.createdAt,
      });
    }

    // Recent payments
    const recentPayments = await this.paymentRepo.find({
      order: { createdAt: 'DESC' },
      take: 5,
      select: ['id', 'userId', 'status', 'currency', 'amount', 'createdAt'],
    });

    for (const pay of recentPayments) {
      activity.push({
        type: 'payment',
        description: `Payment #${pay.id} — ${pay.currency} ${(Number(pay.amount) / 100).toFixed(2)} — ${pay.status}`,
        userId: pay.userId,
        referenceId: pay.id,
        createdAt: pay.createdAt,
      });
    }

    // Recent documents pending review
    const recentDocuments = await this.documentRepo.find({
      where: { status: DocumentStatus.PENDING },
      order: { createdAt: 'DESC' },
      take: 5,
      select: ['id', 'userId', 'documentType', 'createdAt'],
    });

    for (const doc of recentDocuments) {
      activity.push({
        type: 'document',
        description: `Document #${doc.id} — ${doc.documentType} awaiting review`,
        userId: doc.userId,
        referenceId: doc.id,
        createdAt: doc.createdAt,
      });
    }

    // Sort all activity by date descending and return top 15
    return activity
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 15);
  }
}
