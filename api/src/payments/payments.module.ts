import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaystackService } from './paystack.service';
import { StripeService } from './stripes.service';
import { Payment } from './entities/payment.entity';
import { User } from '../user/entities/user.entity';
import { UserApplication } from '../applications/entities/user-application.entity';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, UserApplication, User]),
    NotificationsModule,
    CloudinaryModule,
    ConfigModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaystackService, StripeService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
