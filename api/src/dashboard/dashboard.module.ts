import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { User } from '../user/entities/user.entity';
import { UserProfile } from '../profiles/entities/user-profile.entity';
import { Application } from '../applications/entities/applications.entity';
import { Document } from '../documents/entities/document.entity';
import { Payment } from '../payments/entities/payment.entity';
import { Recommendation } from '../recommendations/entities/recommendation.entity';
import { Notification } from '../notifications/entities/notifications.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      UserProfile,
      Application,
      Document,
      Payment,
      Recommendation,
      Notification,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
