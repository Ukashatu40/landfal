import { Injectable, BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosError } from 'axios';
import * as crypto from 'crypto';
import {
  PaystackInitializeResponse,
  PaystackVerifyResponse,
} from 'src/common/interfaces/paystack.interface';

import {
  isIntegrationConfigured,
  requireIntegration,
} from 'src/common/utils/integration';

@Injectable()
export class PaystackService {
  private readonly logger = new Logger(PaystackService.name);
  private readonly client: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    this.client = axios.create({
      baseURL: 'https://api.paystack.co',
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async initializeTransaction(params: {
    email: string;
    amount: number;
    currency: string;
    reference: string;
    metadata?: Record<string, any>;
    callback_url?: string;
  }): Promise<PaystackInitializeResponse['data']> {
    const auth = this.authHeader();
    try {
      const response = await this.client.post<PaystackInitializeResponse>(
        '/transaction/initialize',
        params,
        auth,
      );

      if (!response.data.status) {
        throw new BadGatewayException(
          `Paystack initialization failed: ${response.data.message}`,
        );
      }

      return response.data.data;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        this.logger.error(
          'Paystack initialize error',
          (error as AxiosError).response?.data ?? error.message,
        );
      } else if (error instanceof Error) {
        this.logger.error('Paystack initialize error', error.message);
      }
      throw new BadGatewayException(
        'Failed to initialize payment with Paystack. Please try again.',
      );
    }
  }

  async verifyTransaction(
    reference: string,
  ): Promise<PaystackVerifyResponse['data']> {
    const auth = this.authHeader();
    try {
      const response = await this.client.get<PaystackVerifyResponse>(
        `/transaction/verify/${encodeURIComponent(reference)}`,
        auth,
      );

      if (!response.data.status) {
        throw new BadGatewayException(
          `Paystack verification failed: ${response.data.message}`,
        );
      }

      return response.data.data;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        this.logger.error(
          'Paystack verify error',
          (error as AxiosError).response?.data ?? error.message,
        );
      } else if (error instanceof Error) {
        this.logger.error('Paystack verify error', error.message);
      }
      throw new BadGatewayException(
        'Failed to verify payment with Paystack. Please try again.',
      );
    }
  }

  validateWebhookSignature(payload: string, signature?: string): boolean {
    const secretKey = this.configService.get<string>('PAYSTACK_SECRET_KEY');
    if (!signature || !isIntegrationConfigured(secretKey)) return false;
    const expected = Buffer.from(
      crypto.createHmac('sha512', secretKey).update(payload).digest('hex'),
    );
    const received = Buffer.from(signature);

    return (
      expected.length === received.length &&
      crypto.timingSafeEqual(expected, received)
    );
  }

  /** Read per request so the API boots without Paystack credentials in development. */
  private authHeader() {
    const key = requireIntegration(
      this.configService.get<string>('PAYSTACK_SECRET_KEY'),
      'Paystack payments',
    );
    return { headers: { Authorization: `Bearer ${key}` } };
  }

  generateReference(): string {
    return `lf_pst_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
  }
}
