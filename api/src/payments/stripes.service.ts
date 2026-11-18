import { Injectable, BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { randomBytes } from 'crypto';
import { requireIntegration } from 'src/common/utils/integration';
import { StripePaymentIntentResponse } from 'src/common/interfaces/stripes.interface';

@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private client?: Stripe;

  constructor(private readonly configService: ConfigService) {}

  /** Created on first use so the API boots without Stripe credentials in development. */
  private get stripe(): Stripe {
    this.client ??= new Stripe(
      requireIntegration(
        this.configService.get<string>('STRIPE_SECRET_KEY'),
        'Card payments (Stripe)',
      ),
      { apiVersion: '2026-03-25.dahlia' },
    );
    return this.client;
  }

  async createPaymentIntent(params: {
    amount: number;
    currency: string;
    metadata?: Record<string, string>;
    description?: string;
  }): Promise<StripePaymentIntentResponse> {
    try {
      const intent = await this.stripe.paymentIntents.create({
        amount: params.amount,
        currency: params.currency.toLowerCase(),
        metadata: params.metadata ?? {},
        description: params.description,
        automatic_payment_methods: { enabled: true },
      });

      return intent as unknown as StripePaymentIntentResponse;
    } catch (error: unknown) {
      if (error instanceof Stripe.errors.StripeError) {
        this.logger.error(
          `Stripe createPaymentIntent error [${error.type}]`,
          error.message,
        );
      } else if (error instanceof Error) {
        this.logger.error('Stripe createPaymentIntent error', error.message);
      }
      throw new BadGatewayException(
        'Failed to initialize payment with Stripe. Please try again.',
      );
    }
  }

  async retrievePaymentIntent(
    paymentIntentId: string,
  ): Promise<StripePaymentIntentResponse> {
    try {
      const intent = await this.stripe.paymentIntents.retrieve(
        paymentIntentId,
        { expand: ['latest_charge'] },
      );

      return intent as unknown as StripePaymentIntentResponse;
    } catch (error: unknown) {
      if (error instanceof Stripe.errors.StripeError) {
        this.logger.error(
          `Stripe retrievePaymentIntent error [${error.type}]`,
          error.message,
        );
      } else if (error instanceof Error) {
        this.logger.error('Stripe retrievePaymentIntent error', error.message);
      }
      throw new BadGatewayException(
        'Failed to retrieve payment from Stripe. Please try again.',
      );
    }
  }

  constructWebhookEvent(payload: Buffer, signature: string): Stripe.Event {
    const webhookSecret = requireIntegration(
      this.configService.get<string>('STRIPE_WEBHOOK_SECRET'),
      'Stripe webhooks',
    );

    try {
      return this.stripe.webhooks.constructEvent(
        payload,
        signature,
        webhookSecret,
      );
    } catch (error: unknown) {
      if (error instanceof Stripe.errors.StripeSignatureVerificationError) {
        this.logger.error(
          'Stripe webhook signature verification failed',
          error.message,
        );
      } else if (error instanceof Error) {
        this.logger.error('Stripe webhook error', error.message);
      }
      throw new BadGatewayException('Invalid Stripe webhook signature.');
    }
  }

  generateIdempotencyKey(): string {
    return `lf_str_${Date.now()}_${randomBytes(5).toString('hex')}`;
  }
}
