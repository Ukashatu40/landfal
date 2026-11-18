import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationController } from './applications.controller';
import { ApplicationsService } from './applications.service';
import { Application } from './entities/applications.entity';
import { UserApplication } from './entities/user-application.entity';
import { Scholarship } from '../scholarship/entities/scholarship.entity';
import { Program } from '../programs/entities/program.entity';
import { UserProfile } from '../profiles/entities/user-profile.entity';
import { Document } from '../documents/entities/document.entity';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Application,
      UserApplication,
      Scholarship,
      Program,
      UserProfile,
      Document,
    ]),
    NotificationsModule,
  ],
  controllers: [ApplicationController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
