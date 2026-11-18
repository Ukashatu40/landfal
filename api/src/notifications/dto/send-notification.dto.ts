import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  NotificationChannel,
  NotificationType,
} from '../entities/notifications.entity';

export class SendNotificationDto {
  @ApiProperty({
    description:
      'User IDs to send the notification to. Send to all users if empty.',
    type: [Number],
    example: [1, 2, 3],
  })
  @IsArray()
  @IsNumber({}, { each: true })
  userIds: number[];

  @ApiProperty({
    enum: NotificationType,
    description: 'Type of notification',
    example: NotificationType.GENERAL_ANNOUNCEMENT,
  })
  @IsEnum(NotificationType)
  type: NotificationType;

  @ApiPropertyOptional({
    enum: NotificationChannel,
    description: 'Delivery channel — push, in_app, or both',
    default: NotificationChannel.BOTH,
  })
  @IsOptional()
  @IsEnum(NotificationChannel)
  channel?: NotificationChannel;

  @ApiProperty({
    description: 'Notification title',
    example: 'New Scholarship Available',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  title: string;

  @ApiProperty({
    description: 'Notification body message',
    example: 'A new fully-funded scholarship has been added. Apply now!',
  })
  @IsString()
  body: string;

  @ApiPropertyOptional({
    description: 'Image URL to show in the notification',
    example: 'https://cdn.example.com/announcements/banner.png',
  })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'Reference ID linking to a specific entity',
    example: 1,
  })
  @IsOptional()
  @IsNumber()
  referenceId?: number;

  @ApiPropertyOptional({
    description: 'Reference type for deep linking',
    example: 'application',
  })
  @IsOptional()
  @IsString()
  referenceType?: string;

  @ApiPropertyOptional({
    description: 'Extra data payload for mobile deep linking',
    example: { screen: 'ApplicationDetail', applicationId: '5' },
  })
  @IsOptional()
  data?: Record<string, any>;
}
