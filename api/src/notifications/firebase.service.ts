import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

export interface FcmPayload {
  title: string;
  body: string;
  imageUrl?: string;
  data?: Record<string, string>;
}

export interface FcmSendResult {
  token: string;
  success: boolean;
  messageId?: string;
  error?: string;
}

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);
  private app?: admin.app.App;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    if (admin.apps.length > 0) {
      this.app = admin.apps[0]!;
      return;
    }

    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const rawKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

    if (!projectId || !clientEmail || !rawKey) {
      // Production must not silently run without push; elsewhere degrade so
      // developers can run the API without Firebase credentials.
      if (this.configService.get<string>('NODE_ENV') === 'production') {
        throw new Error(
          'FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are required in production.',
        );
      }
      this.logger.warn(
        'Firebase credentials missing — push notifications are disabled.',
      );
      return;
    }

    const privateKey = rawKey.replace(/\\n/g, '\n');

    this.app = admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });

    this.logger.log('Firebase Admin SDK initialized successfully.');
  }

  async sendToToken(
    token: string,
    payload: FcmPayload,
  ): Promise<FcmSendResult> {
    if (!this.app) {
      return {
        token,
        success: false,
        error: 'Push notifications are disabled',
      };
    }

    try {
      const message: admin.messaging.Message = {
        token,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data ?? {},
        android: {
          priority: 'high',
          notification: {
            sound: 'default',
            clickAction: 'FLUTTER_NOTIFICATION_CLICK',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
        webpush: {
          notification: {
            icon: 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png',
            badge: 'https://cdn-icons-png.flaticon.com/512/709/709790.png',
          },
          fcmOptions: {
            link: payload.data?.url,
          },
        },
      };

      const messageId = await admin.messaging(this.app).send(message);

      return { token, success: true, messageId };
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown FCM error';
      this.logger.error(
        `FCM send failed for token ${token.substring(0, 20)}...`,
        errorMessage,
      );
      return { token, success: false, error: errorMessage };
    }
  }

  async sendToMultipleTokens(
    tokens: string[],
    payload: FcmPayload,
  ): Promise<FcmSendResult[]> {
    if (!tokens.length) return [];

    if (!this.app) {
      return tokens.map((token) => ({
        token,
        success: false,
        error: 'Push notifications are disabled',
      }));
    }

    const BATCH_SIZE = 500;
    const results: FcmSendResult[] = [];

    for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
      const batch = tokens.slice(i, i + BATCH_SIZE);

      const message: admin.messaging.MulticastMessage = {
        tokens: batch,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        },
        data: payload.data ?? {},
        android: {
          priority: 'high',
          notification: {
            sound: 'default',
            clickAction: 'FLUTTER_NOTIFICATION_CLICK',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
        webpush: {
          notification: {
            icon: '/icons/notification-icon.png',
          },
        },
      };

      try {
        const response = await admin
          .messaging(this.app)
          .sendEachForMulticast(message);

        response.responses.forEach((res, index) => {
          results.push({
            token: batch[index],
            success: res.success,
            messageId: res.messageId,
            error: res.error?.message,
          });
        });
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown FCM batch error';
        this.logger.error('FCM batch send failed', errorMessage);

        batch.forEach((token) => {
          results.push({ token, success: false, error: errorMessage });
        });
      }
    }

    return results;
  }

  isInvalidTokenError(error: string): boolean {
    const invalidTokenErrors = [
      'registration-token-not-registered',
      'invalid-registration-token',
      'invalid-argument',
    ];
    return invalidTokenErrors.some((e) => error.toLowerCase().includes(e));
  }
}
