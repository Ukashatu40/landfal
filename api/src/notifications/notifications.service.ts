import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import {
  Notification,
  NotificationChannel,
  NotificationType,
} from './entities/notifications.entity';
import { DeviceToken } from './entities/device-token.entity';
import { FirebaseService, FcmPayload } from './firebase.service';
import { User } from '../user/entities/user.entity';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto';
import { SendNotificationDto } from '../notifications/dto/send-notification.dto';
import { QueryNotificationDto } from '../notifications/dto/query-notification.dto';

import { paginate } from '../common/utils/paginate.util';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
export interface CreateNotificationPayload {
  userId: number;
  type: NotificationType;
  title: string;
  body: string;
  channel?: NotificationChannel;
  imageUrl?: string;
  referenceId?: number;
  referenceType?: string;
  data?: Record<string, any>;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,

    @InjectRepository(DeviceToken)
    private readonly deviceTokenRepo: Repository<DeviceToken>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly firebaseService: FirebaseService,
  ) {}

  async registerDeviceToken(
    userId: number,
    dto: RegisterDeviceTokenDto,
  ): Promise<DeviceToken> {
    const existing = await this.deviceTokenRepo.findOne({
      where: { token: dto.token },
    });

    if (existing) {
      existing.userId = userId;
      existing.platform = dto.platform;
      existing.deviceName = dto.deviceName ?? null;
      existing.isActive = true;
      existing.lastUsedAt = new Date();
      return this.deviceTokenRepo.save(existing);
    }

    const deviceToken = this.deviceTokenRepo.create({
      userId,
      token: dto.token,
      platform: dto.platform,
      deviceName: dto.deviceName ?? null,
      isActive: true,
      lastUsedAt: new Date(),
    });

    return this.deviceTokenRepo.save(deviceToken);
  }

  async removeDeviceToken(
    userId: number,
    token: string,
  ): Promise<{ message: string }> {
    const deviceToken = await this.deviceTokenRepo.findOne({
      where: { userId, token },
    });

    if (!deviceToken) {
      throw new NotFoundException('Device token not found.');
    }

    await this.deviceTokenRepo.remove(deviceToken);
    return { message: 'Device token removed successfully.' };
  }

  async getMyDeviceTokens(userId: number): Promise<DeviceToken[]> {
    return this.deviceTokenRepo.find({
      where: { userId, isActive: true },
      order: { createdAt: 'DESC' },
    });
  }

  async findMyNotifications(
    userId: number,
    query: QueryNotificationDto,
  ): Promise<
    PaginatedResult<Notification> & { meta: { unreadCount: number } }
  > {
    const { type, isRead, page = 1, limit = 20 } = query;

    const qb = this.notificationRepo
      .createQueryBuilder('notif')
      .where('notif.user_id = :userId', { userId })
      .andWhere('notif.deleted_at IS NULL');

    if (type) qb.andWhere('notif.type = :type', { type });
    if (isRead !== undefined)
      qb.andWhere('notif.is_read = :isRead', { isRead });

    const [data, total] = await qb
      .orderBy('notif.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const unreadCount = await this.notificationRepo.count({
      where: { userId, isRead: false },
    });

    const result = paginate(data, total, page, limit);
    return { data: result.data, meta: { ...result.meta, unreadCount } };
  }

  async findOneNotification(id: number, userId: number): Promise<Notification> {
    const notification = await this.notificationRepo.findOne({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException(`Notification with id ${id} not found.`);
    }

    return notification;
  }

  async markAsRead(id: number, userId: number): Promise<Notification> {
    const notification = await this.findOneNotification(id, userId);

    if (notification.isRead) return notification;

    notification.isRead = true;
    notification.readAt = new Date();
    return this.notificationRepo.save(notification);
  }

  async markAllAsRead(
    userId: number,
  ): Promise<{ message: string; updated: number }> {
    const result = await this.notificationRepo
      .createQueryBuilder()
      .update(Notification)
      .set({ isRead: true, readAt: new Date() })
      .where('user_id = :userId', { userId })
      .andWhere('is_read = :isRead', { isRead: false })
      .andWhere('deleted_at IS NULL')
      .execute();

    return {
      message: 'All notifications marked as read.',
      updated: result.affected ?? 0,
    };
  }

  async deleteNotification(
    id: number,
    userId: number,
  ): Promise<{ message: string }> {
    const notification = await this.findOneNotification(id, userId);
    await this.notificationRepo.softDelete(notification.id);
    return { message: 'Notification deleted successfully.' };
  }

  async sendNotification(dto: SendNotificationDto): Promise<{
    message: string;
    sent: number;
    failed: number;
  }> {
    // An empty audience means "all active students" (as the API docs promise).
    const userIds = dto.userIds?.length
      ? dto.userIds
      : (
          await this.userRepo
            .createQueryBuilder('user')
            .innerJoin('user.role', 'role')
            .where('role.name = :role', { role: 'STUDENT' })
            .andWhere('user.isActive = true')
            .select('user.id', 'id')
            .getRawMany<{ id: string }>()
        ).map((r) => Number(r.id));

    return this.notify({
      userIds,
      type: dto.type,
      channel: dto.channel ?? NotificationChannel.BOTH,
      title: dto.title,
      body: dto.body,
      imageUrl: dto.imageUrl,
      referenceId: dto.referenceId,
      referenceType: dto.referenceType,
      data: dto.data,
    });
  }

  async findAllNotifications(
    query: QueryNotificationDto,
  ): Promise<PaginatedResult<Notification>> {
    const { type, isRead, page = 1, limit = 20 } = query;

    const qb = this.notificationRepo
      .createQueryBuilder('notif')
      .leftJoinAndSelect('notif.user', 'user')
      .where('notif.deletedAt IS NULL');

    if (type) qb.andWhere('notif.type = :type', { type });
    if (isRead !== undefined)
      qb.andWhere('notif.is_read = :isRead', { isRead });

    const [data, total] = await qb
      .orderBy('notif.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async adminDeleteNotification(id: number): Promise<{ message: string }> {
    const notification = await this.notificationRepo.findOne({ where: { id } });

    if (!notification) {
      throw new NotFoundException(`Notification with id ${id} not found.`);
    }

    await this.notificationRepo.softDelete(id);
    return { message: `Notification #${id} deleted successfully.` };
  }

  async notify(payload: {
    userIds: number[];
    type: NotificationType;
    channel?: NotificationChannel;
    title: string;
    body: string;
    imageUrl?: string;
    referenceId?: number;
    referenceType?: string;
    data?: Record<string, any>;
  }): Promise<{ message: string; sent: number; failed: number }> {
    const channel = payload.channel ?? NotificationChannel.BOTH;
    let sent = 0;
    let failed = 0;

    for (const userId of payload.userIds) {
      // 1. Always save in-app notification record
      const notification = this.notificationRepo.create({
        userId,
        type: payload.type,
        channel,
        title: payload.title,
        body: payload.body,
        imageUrl: payload.imageUrl ?? null,
        referenceId: payload.referenceId ?? null,
        referenceType: payload.referenceType ?? null,
        data: payload.data ?? null,
        isRead: false,
        isSent: false,
      });

      const saved = await this.notificationRepo.save(notification);
      if (
        channel === NotificationChannel.PUSH ||
        channel === NotificationChannel.BOTH
      ) {
        const tokens = await this.deviceTokenRepo.find({
          where: { userId, isActive: true },
          select: ['id', 'token'],
        });

        if (tokens.length > 0) {
          const fcmPayload: FcmPayload = {
            title: payload.title,
            body: payload.body,
            imageUrl: payload.imageUrl,
            data: this.buildFcmData(payload),
          };

          const results = await this.firebaseService.sendToMultipleTokens(
            tokens.map((t) => t.token),
            fcmPayload,
          );

          for (const result of results) {
            if (!result.success && result.error) {
              if (this.firebaseService.isInvalidTokenError(result.error)) {
                await this.deviceTokenRepo.update(
                  { token: result.token },
                  { isActive: false },
                );
                this.logger.warn(
                  `Deactivated invalid FCM token: ${result.token.substring(0, 20)}...`,
                );
              }
            }
          }

          const successCount = results.filter((r) => r.success).length;
          const failCount = results.filter((r) => !r.success).length;

          if (successCount > 0) {
            saved.isSent = true;
            saved.sentAt = new Date();
            await this.notificationRepo.save(saved);
            sent++;
          } else {
            saved.failureReason =
              results[0]?.error ?? 'No active device tokens';
            await this.notificationRepo.save(saved);
            failed += failCount;
          }
        } else {
          sent++;
        }
      } else {
        sent++;
      }
    }

    return {
      message: `Notification sent to ${sent} user(s). ${failed} failed.`,
      sent,
      failed,
    };
  }

  async notifyApplicationStatusChanged(
    userId: number,
    applicationId: number,
    newStatus: string,
  ): Promise<void> {
    await this.notify({
      userIds: [userId],
      type: NotificationType.APPLICATION_STATUS,
      title: 'Application Status Updated',
      body: `Your application status has been updated to "${newStatus.replace(/_/g, ' ')}".`,
      referenceId: applicationId,
      referenceType: 'application',
      data: {
        screen: 'ApplicationDetail',
        applicationId: String(applicationId),
      },
    });
  }

  async notifyDocumentReviewed(
    userId: number,
    documentId: number,
    documentType: string,
    status: 'approved' | 'rejected',
    remarks?: string,
  ): Promise<void> {
    const type =
      status === 'approved'
        ? NotificationType.DOCUMENT_APPROVED
        : NotificationType.DOCUMENT_REJECTED;

    const body =
      status === 'approved'
        ? `Your ${documentType.replace(/_/g, ' ')} has been approved.`
        : `Your ${documentType.replace(/_/g, ' ')} was rejected. ${remarks ? `Reason: ${remarks}` : 'Please re-upload.'}`;

    await this.notify({
      userIds: [userId],
      type,
      title: `Document ${status === 'approved' ? 'Approved' : 'Rejected'}`,
      body,
      referenceId: documentId,
      referenceType: 'document',
      data: { screen: 'DocumentDetail', documentId: String(documentId) },
    });
  }

  async notifyPaymentConfirmed(
    userId: number,
    paymentId: number,
    amount: number,
    currency: string,
  ): Promise<void> {
    await this.notify({
      userIds: [userId],
      type: NotificationType.PAYMENT_CONFIRMED,
      title: 'Payment Confirmed',
      body: `Your payment of ${(amount / 100).toFixed(2)} ${currency} has been confirmed.`,
      referenceId: paymentId,
      referenceType: 'payment',
      data: { screen: 'PaymentDetail', paymentId: String(paymentId) },
    });
  }

  async notifyPaymentFailed(userId: number, paymentId: number): Promise<void> {
    await this.notify({
      userIds: [userId],
      type: NotificationType.PAYMENT_FAILED,
      title: 'Payment Failed',
      body: 'Your payment could not be processed. Please try again or contact support.',
      referenceId: paymentId,
      referenceType: 'payment',
      data: { screen: 'PaymentDetail', paymentId: String(paymentId) },
    });
  }

  async notifyPaymentReminder(
    userId: number,
    applicationId: number,
  ): Promise<void> {
    await this.notify({
      userIds: [userId],
      type: NotificationType.PAYMENT_REMINDER,
      title: 'Payment Reminder',
      body: 'You have a pending payment for your application. Please complete it to proceed.',
      referenceId: applicationId,
      referenceType: 'application',
      data: {
        screen: 'ApplicationDetail',
        applicationId: String(applicationId),
      },
    });
  }

  async notifyRecommendationAdded(
    userId: number,
    recommendationId: number,
  ): Promise<void> {
    await this.notify({
      userIds: [userId],
      type: NotificationType.RECOMMENDATION_ADDED,
      title: 'New Recommendation',
      body: 'A new recommendation has been added to your application.',
      referenceId: recommendationId,
      referenceType: 'recommendation',
      data: {
        screen: 'RecommendationDetail',
        recommendationId: String(recommendationId),
      },
    });
  }

  private buildFcmData(payload: {
    type: NotificationType;
    referenceId?: number;
    referenceType?: string;
    data?: Record<string, any>;
  }): Record<string, string> {
    // FCM data payload must be string key-value pairs
    const base: Record<string, string> = {
      type: payload.type,
      referenceId: String(payload.referenceId ?? ''),
      referenceType: payload.referenceType ?? '',
    };

    if (payload.data) {
      for (const [key, value] of Object.entries(payload.data)) {
        base[key] = String(value);
      }
    }

    return base;
  }
}
