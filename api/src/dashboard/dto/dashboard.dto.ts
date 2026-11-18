import { ApiProperty } from '@nestjs/swagger';

export class StudentProfileSummaryDto {
  @ApiProperty() firstName: string;
  @ApiProperty() lastName: string;
  @ApiProperty() email: string;
  @ApiProperty() profilePictureUrl: string | null;
  @ApiProperty() isProfileComplete: boolean;
  @ApiProperty() country: string | null;
}

export class ApplicationSummaryDto {
  @ApiProperty() total: number;
  @ApiProperty() draft: number;
  @ApiProperty() submitted: number;
  @ApiProperty() underReview: number;
  @ApiProperty() accepted: number;
  @ApiProperty() rejected: number;
  @ApiProperty() withdrawn: number;
}

export class DocumentChecklistDto {
  @ApiProperty() total: number;
  @ApiProperty() approved: number;
  @ApiProperty() pending: number;
  @ApiProperty() rejected: number;
  @ApiProperty() completionPercentage: number;
}

export class PaymentSummaryDto {
  @ApiProperty() total: number;
  @ApiProperty() paid: number;
  @ApiProperty() pending: number;
  @ApiProperty() failed: number;
  @ApiProperty() totalAmountPaid: number;
}

export class RecentApplicationDto {
  @ApiProperty() id: number;
  @ApiProperty() status: string;
  @ApiProperty() scholarshipId: number;
  @ApiProperty() programId: number;
  @ApiProperty() completionPercentage: number;
  @ApiProperty() createdAt: Date;
}

export class RecentNotificationDto {
  @ApiProperty() id: number;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty() type: string;
  @ApiProperty() isRead: boolean;
  @ApiProperty() createdAt: Date;
}

export class StudentDashboardDto {
  @ApiProperty() profile: StudentProfileSummaryDto;
  @ApiProperty() applications: ApplicationSummaryDto;
  @ApiProperty() documents: DocumentChecklistDto;
  @ApiProperty() payments: PaymentSummaryDto;
  @ApiProperty() unreadNotifications: number;
  @ApiProperty({ type: [RecentApplicationDto] })
  recentApplications: RecentApplicationDto[];
  @ApiProperty({ type: [RecentNotificationDto] })
  recentNotifications: RecentNotificationDto[];
}

export class UserStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() active: number;
  @ApiProperty() inactive: number;
  @ApiProperty() newThisMonth: number;
}

export class AdminApplicationStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() draft: number;
  @ApiProperty() submitted: number;
  @ApiProperty() underReview: number;
  @ApiProperty() shortlisted: number;
  @ApiProperty() interviewScheduled: number;
  @ApiProperty() accepted: number;
  @ApiProperty() rejected: number;
  @ApiProperty() withdrawn: number;
}

export class AdminPaymentStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() paid: number;
  @ApiProperty() pending: number;
  @ApiProperty() failed: number;
  @ApiProperty() refunded: number;
  @ApiProperty() totalRevenueNgn: number;
  @ApiProperty() totalRevenueUsd: number;
  @ApiProperty() totalRevenueGbp: number;
  @ApiProperty() totalRevenueEur: number;
}

export class AdminDocumentStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() pendingReview: number;
  @ApiProperty() approved: number;
  @ApiProperty() rejected: number;
}

export class AdminRecommendationStatsDto {
  @ApiProperty() total: number;
  @ApiProperty() pending: number;
  @ApiProperty() submitted: number;
  @ApiProperty() accepted: number;
  @ApiProperty() rejected: number;
}

export class RecentActivityDto {
  @ApiProperty() type: string;
  @ApiProperty() description: string;
  @ApiProperty() userId: number;
  @ApiProperty() referenceId: number;
  @ApiProperty() createdAt: Date;
}

export class AdminDashboardDto {
  @ApiProperty() users: UserStatsDto;
  @ApiProperty() applications: AdminApplicationStatsDto;
  @ApiProperty() payments: AdminPaymentStatsDto;
  @ApiProperty() documents: AdminDocumentStatsDto;
  @ApiProperty() recommendations: AdminRecommendationStatsDto;
  @ApiProperty({ type: [RecentActivityDto] })
  recentActivity: RecentActivityDto[];
}
