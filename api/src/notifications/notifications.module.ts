import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { FirebaseService } from './firebase.service';
import { User } from '../user/entities/user.entity';
import { Notification } from './entities/notifications.entity';
import { DeviceToken } from './entities/device-token.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, DeviceToken, User]),
    ConfigModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, FirebaseService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
