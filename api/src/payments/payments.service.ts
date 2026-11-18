import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import {
  Payment,
  PaymentGateway,
  PaymentMethod,
  PaymentStatus,
  PaymentCurrency,
  PAYSTACK_CURRENCIES,
  STRIPE_CURRENCIES,
} from './entities/payment.entity';
import { PaystackService } from './paystack.service';
import { StripeService } from './stripes.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { SubmitBankTransferDto } from './dto/submit-bank-transfer.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { UpdateManualPaymentStatusDto } from './dto/update-manual-payment-status.dto';
import { QueryPaymentDto } from './dto/query-payment.dto';
import { PaystackWebhookEvent } from '../common/interfaces/paystack.interface';
import Stripe from 'stripe';
import { NotificationsService } from '../notifications/notifications.service';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { assertFileSignature } from '../common/utils/file-signature.util';
import { ConfigService } from '@nestjs/config';
import { User } from '../user/entities/user.entity';
import { UserRole } from '../common/enums/user-role.enum';
import { NotificationType } from '../notifications/entities/notifications.entity';
import { UserApplication } from '../applications/entities/user-application.entity';

import { paginate } from '../common/utils/paginate.util';
import { PaginatedResult } from '../common/interfaces/paginated-result.interface';
const PROOF_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,

    @InjectRepository(UserApplication)
    private readonly userApplicationRepo: Repository<UserApplication>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    private readonly configService: ConfigService,

    private readonly paystackService: PaystackService,
    private readonly stripeService: StripeService,
    private readonly notificationsService: NotificationsService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // INVOICES — staff set the amount, the student pays it
  // ─────────────────────────────────────────────────────────────

  /**
   * Raises a payment request (invoice) for a student. The amount is decided by
   * staff, never by the payer, so a fee can't be underpaid or mispriced.
   */
  async createInvoice(
    dto: CreateInvoiceDto,
    staffId: number,
  ): Promise<Payment> {
    const student = await this.userRepo.findOne({
      where: { id: dto.userId },
      relations: ['role'],
    });
    if (!student || student.role?.name !== UserRole.STUDENT) {
      throw new NotFoundException('Student not found.');
    }

    await this.assertApplicationOwnedBy(dto.userId, dto.applicationId);

    const invoice = await this.paymentRepo.save(
      this.paymentRepo.create({
        userId: dto.userId,
        applicationId: dto.applicationId ?? null,
        paymentType: dto.paymentType,
        paymentMethod: PaymentMethod.ONLINE,
        gateway: PaymentGateway.NONE,
        status: PaymentStatus.PENDING,
        currency: dto.currency,
        amount: dto.amount,
        description: dto.description ?? null,
        verifiedBy: staffId,
      }),
    );

    await this.notificationsService.notify({
      userIds: [dto.userId],
      type: NotificationType.PAYMENT_REMINDER,
      title: 'Payment requested',
      body: `${dto.description ?? 'A payment'} of ${(dto.amount / 100).toFixed(2)} ${dto.currency} is ready to pay.`,
      referenceId: Number(invoice.id),
      referenceType: 'payment',
      data: { screen: 'PaymentDetail', paymentId: String(invoice.id) },
    });

    return invoice;
  }

  /** Starts an online payment for an invoice the student owns. Safe to call again to retry. */
  async payInvoice(userId: number, userEmail: string, paymentId: number) {
    const payment = await this.findPayableInvoice(userId, paymentId);
    const gateway = this.resolveGateway(payment.currency);

    return gateway === PaymentGateway.PAYSTACK
      ? this.startPaystack(payment, userEmail)
      : this.startStripe(payment);
  }

  /** Records a bank transfer against an invoice; finance confirms it later. */
  async submitBankTransfer(
    userId: number,
    paymentId: number,
    dto: SubmitBankTransferDto,
    proof?: Express.Multer.File,
  ): Promise<Payment> {
    const payment = await this.findPayableInvoice(userId, paymentId);

    const clash = await this.paymentRepo.findOne({
      where: { manualReference: dto.manualReference },
    });
    if (clash && Number(clash.id) !== Number(payment.id)) {
      throw new ConflictException(
        `A payment with reference "${dto.manualReference}" already exists.`,
      );
    }

    // Upload before mutating so a failed upload leaves the invoice untouched.
    const stored = await this.storeProof(proof);

    payment.paymentMethod = PaymentMethod.MANUAL;
    payment.gateway = PaymentGateway.NONE;
    payment.manualReference = dto.manualReference;
    payment.bankName = dto.bankName ?? null;
    Object.assign(payment, stored);

    // Stays PENDING until finance approves via PATCH /payments/admin/:id/status.
    return this.paymentRepo.save(payment);
  }

  private async findPayableInvoice(
    userId: number,
    id: number,
  ): Promise<Payment> {
    const payment = await this.findOneOrFail(id);

    if (Number(payment.userId) !== Number(userId)) {
      throw new ForbiddenException('You do not have access to this payment.');
    }
    if (payment.status === PaymentStatus.PAID) {
      throw new ConflictException('This payment has already been settled.');
    }
    if (
      ![
        PaymentStatus.PENDING,
        PaymentStatus.FAILED,
        PaymentStatus.ABANDONED,
      ].includes(payment.status)
    ) {
      throw new ConflictException(`This payment is ${payment.status}.`);
    }
    return payment;
  }

  // ─────────────────────────────────────────────────────────────
  // VERIFY ONLINE PAYMENT
  // ─────────────────────────────────────────────────────────────

  async verifyOnlinePayment(
    userId: number,
    dto: VerifyPaymentDto,
  ): Promise<Payment> {
    const payment = await this.paymentRepo.findOne({
      where: [
        { paystackReference: dto.reference },
        { stripePaymentIntentId: dto.reference },
      ],
    });

    if (!payment) {
      throw new NotFoundException(
        `No payment found with reference "${dto.reference}".`,
      );
    }

    if (payment.userId !== userId) {
      throw new ForbiddenException('You do not have access to this payment.');
    }

    if (payment.status === PaymentStatus.PAID) {
      return payment;
    }

    if (payment.gateway === PaymentGateway.PAYSTACK) {
      return this.verifyPaystack(payment, dto.reference);
    }

    return this.verifyStripe(payment, dto.reference);
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Student)
  // ─────────────────────────────────────────────────────────────

  async findMyPayments(
    userId: number,
    query: QueryPaymentDto,
  ): Promise<PaginatedResult<Payment>> {
    const {
      status,
      paymentType,
      paymentMethod,
      gateway,
      currency,
      applicationId,
      page = 1,
      limit = 10,
    } = query;

    const qb = this.paymentRepo
      .createQueryBuilder('pay')
      .where('pay.user_id = :userId', { userId })
      .andWhere('pay.deleted_at IS NULL');

    if (status) qb.andWhere('pay.status = :status', { status });
    if (paymentType)
      qb.andWhere('pay.payment_type = :paymentType', { paymentType });
    if (paymentMethod)
      qb.andWhere('pay.payment_method = :paymentMethod', { paymentMethod });
    if (gateway) qb.andWhere('pay.gateway = :gateway', { gateway });
    if (currency) qb.andWhere('pay.currency = :currency', { currency });
    if (applicationId)
      qb.andWhere('pay.application_id = :applicationId', { applicationId });

    const [data, total] = await qb
      .orderBy('pay.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findMyPayment(id: number, userId: number): Promise<Payment> {
    const payment = await this.findOneOrFail(id);

    if (payment.userId !== userId) {
      throw new ForbiddenException('You do not have access to this payment.');
    }

    return payment;
  }

  /** Signed, short-lived link to the proof of payment (owner). */
  async getMyProofUrl(id: number, userId: number) {
    const payment = await this.findMyPayment(id, userId);
    return this.signedProofUrl(payment);
  }

  /** Signed, short-lived link to the proof of payment (finance/admin). */
  async getAdminProofUrl(id: number) {
    return this.signedProofUrl(await this.findOneOrFail(id));
  }

  private signedProofUrl(payment: Payment) {
    if (!payment.proofPublicId) {
      throw new NotFoundException('No proof of payment was uploaded.');
    }
    return this.cloudinaryService.getDocumentDownloadUrl(
      payment.proofPublicId,
      payment.proofMimeType,
    );
  }

  private async storeProof(
    proof?: Express.Multer.File,
  ): Promise<Partial<Payment>> {
    if (!proof) {
      return { proofUrl: null, proofPublicId: null, proofMimeType: null };
    }

    if (!PROOF_MIME_TYPES.includes(proof.mimetype)) {
      throw new BadRequestException(
        'Proof of payment must be a PDF, JPEG or PNG file.',
      );
    }
    assertFileSignature(proof);

    const uploaded = await this.cloudinaryService.uploadDocument(
      proof,
      'user_payment_proofs',
    );
    return {
      proofUrl: uploaded.url,
      proofPublicId: uploaded.publicId,
      proofMimeType: proof.mimetype,
    };
  }

  async getMyReceipt(id: number, userId: number) {
    const payment = await this.findMyPayment(id, userId);

    if (payment.status !== PaymentStatus.PAID) {
      throw new BadRequestException(
        'A receipt is only available for paid payments.',
      );
    }

    return {
      receiptNumber: payment.receiptNumber,
      paymentId: payment.id,
      paymentType: payment.paymentType,
      description: payment.description,
      currency: payment.currency,
      amountPaid: Number(payment.amountPaid),
      method: payment.paymentMethod,
      gateway: payment.gateway,
      reference:
        payment.paystackReference ??
        payment.stripePaymentIntentId ??
        payment.manualReference,
      paidAt: payment.paidAt,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // READ (Admin)
  // ─────────────────────────────────────────────────────────────

  async findAll(query: QueryPaymentDto): Promise<PaginatedResult<Payment>> {
    const {
      status,
      paymentType,
      paymentMethod,
      gateway,
      currency,
      applicationId,
      userId,
      page = 1,
      limit = 10,
    } = query;

    const qb = this.paymentRepo
      .createQueryBuilder('pay')
      .leftJoinAndSelect('pay.user', 'user')
      .where('pay.deleted_at IS NULL');

    if (status) qb.andWhere('pay.status = :status', { status });
    if (paymentType)
      qb.andWhere('pay.payment_type = :paymentType', { paymentType });
    if (paymentMethod)
      qb.andWhere('pay.payment_method = :paymentMethod', { paymentMethod });
    if (gateway) qb.andWhere('pay.gateway = :gateway', { gateway });
    if (currency) qb.andWhere('pay.currency = :currency', { currency });
    if (applicationId)
      qb.andWhere('pay.application_id = :applicationId', { applicationId });
    if (userId) qb.andWhere('pay.user_id = :userId', { userId });

    const [data, total] = await qb
      .orderBy('pay.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return paginate(data, total, page, limit);
  }

  async findOneAdmin(id: number): Promise<Payment> {
    return this.findOneOrFail(id, true);
  }

  // ─────────────────────────────────────────────────────────────
  // APPROVE / REJECT MANUAL PAYMENT (Admin)
  // ─────────────────────────────────────────────────────────────

  async updateManualPaymentStatus(
    id: number,
    dto: UpdateManualPaymentStatusDto,
    adminId: number,
  ): Promise<Payment> {
    const payment = await this.findOneOrFail(id);

    if (payment.paymentMethod !== PaymentMethod.MANUAL) {
      throw new BadRequestException(
        'Only manual payments can be approved or rejected via this endpoint.',
      );
    }

    if (payment.status === PaymentStatus.PAID) {
      throw new ConflictException(
        'This payment has already been marked as PAID.',
      );
    }

    payment.status = dto.status;
    payment.verifiedBy = adminId;
    payment.adminNotes = dto.adminNotes ?? null;

    if (dto.status === PaymentStatus.PAID) {
      payment.amountPaid = payment.amount;
      payment.paidAt = new Date();
      payment.receiptNumber = this.generateReceiptNumber();
      payment.receiptUrl = this.generateReceiptUrl(payment.id);
    }

    if (dto.status === PaymentStatus.FAILED) payment.failedAt = new Date();
    if (dto.status === PaymentStatus.REFUNDED) payment.refundedAt = new Date();

    // Always save before notifying
    const saved = await this.paymentRepo.save(payment);

    if (saved.status === PaymentStatus.PAID) {
      await this.notificationsService.notifyPaymentConfirmed(
        saved.userId,
        saved.id,
        saved.amountPaid,
        saved.currency,
      );
    }

    if (saved.status === PaymentStatus.FAILED) {
      await this.notificationsService.notifyPaymentFailed(
        saved.userId,
        saved.id,
      );
    }

    return saved;
  }

  // ─────────────────────────────────────────────────────────────
  // SOFT DELETE (Admin)
  // ─────────────────────────────────────────────────────────────

  async remove(id: number): Promise<{ message: string }> {
    await this.findOneOrFail(id);
    await this.paymentRepo.softDelete(id);
    return { message: `Payment #${id} deleted successfully.` };
  }

  // ─────────────────────────────────────────────────────────────
  // PAYSTACK WEBHOOK
  // ─────────────────────────────────────────────────────────────

  async handlePaystackWebhook(
    payload: string,
    signature: string,
  ): Promise<{ received: boolean }> {
    const isValid = this.paystackService.validateWebhookSignature(
      payload,
      signature,
    );

    if (!isValid) {
      throw new ForbiddenException('Invalid Paystack webhook signature.');
    }

    let event: PaystackWebhookEvent;

    try {
      event = JSON.parse(payload) as PaystackWebhookEvent;
    } catch {
      throw new BadRequestException('Invalid Paystack webhook payload.');
    }

    this.logger.log(`Paystack webhook event received: ${event.event}`);

    switch (event.event) {
      case 'charge.success':
        await this.handlePaystackChargeSuccess(event);
        break;
      case 'charge.failed':
        await this.handlePaystackChargeFailed(event);
        break;
      default:
        this.logger.log(`Unhandled Paystack event: ${event.event}`);
    }

    return { received: true };
  }

  // ─────────────────────────────────────────────────────────────
  // STRIPE WEBHOOK
  // ─────────────────────────────────────────────────────────────

  async handleStripeWebhook(
    payload: Buffer,
    signature: string,
  ): Promise<{ received: boolean }> {
    let event: Stripe.Event;

    try {
      event = this.stripeService.constructWebhookEvent(payload, signature);
    } catch {
      throw new ForbiddenException('Invalid Stripe webhook signature.');
    }

    this.logger.log(`Stripe webhook event received: ${event.type}`);

    const data = event.data.object as Record<string, any>;

    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handleStripePaymentSucceeded(data);
        break;
      case 'payment_intent.payment_failed':
        await this.handleStripePaymentFailed(data);
        break;
      case 'charge.refunded':
        await this.handleStripeChargeRefunded(data);
        break;
      default:
        this.logger.log(`Unhandled Stripe event: ${event.type}`);
    }

    return { received: true };
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE — PAYSTACK INIT & VERIFY
  // ─────────────────────────────────────────────────────────────

  /** The web app's public URL, where Paystack sends the customer back after paying. */
  private get webUrl(): string {
    const first = (this.configService.get<string>('FRONTEND_URL') ?? '')
      .split(',')[0]
      .trim();
    return (first || 'http://localhost:3000').replace(/\/$/, '');
  }

  private async startPaystack(payment: Payment, userEmail: string) {
    // A fresh reference per attempt: Paystack rejects re-used references.
    const reference = this.paystackService.generateReference();

    const paystackData = await this.paystackService.initializeTransaction({
      email: userEmail,
      amount: Number(payment.amount),
      currency: payment.currency,
      reference,
      callback_url: `${this.webUrl}/portal/payments/callback`,
      metadata: {
        paymentId: String(payment.id),
        userId: String(payment.userId),
        paymentType: payment.paymentType,
        applicationId: payment.applicationId
          ? String(payment.applicationId)
          : null,
      },
    });

    payment.paymentMethod = PaymentMethod.ONLINE;
    payment.gateway = PaymentGateway.PAYSTACK;
    payment.status = PaymentStatus.PENDING;
    payment.paystackReference = reference;
    payment.paystackAccessCode = paystackData.access_code;
    payment.paystackAuthorizationUrl = paystackData.authorization_url;
    const saved = await this.paymentRepo.save(payment);

    return {
      payment: saved,
      gateway: PaymentGateway.PAYSTACK,
      authorizationUrl: paystackData.authorization_url,
      accessCode: paystackData.access_code,
      paystackReference: reference,
    };
  }

  private async startStripe(payment: Payment) {
    const intent = await this.stripeService.createPaymentIntent({
      amount: Number(payment.amount),
      currency: payment.currency,
      description: payment.description ?? undefined,
      metadata: {
        paymentId: String(payment.id),
        userId: String(payment.userId),
        paymentType: payment.paymentType,
        applicationId: payment.applicationId
          ? String(payment.applicationId)
          : '',
      },
    });

    payment.paymentMethod = PaymentMethod.ONLINE;
    payment.gateway = PaymentGateway.STRIPE;
    payment.status = PaymentStatus.PENDING;
    payment.stripePaymentIntentId = intent.id;
    payment.stripeClientSecret = intent.client_secret;
    const saved = await this.paymentRepo.save(payment);

    return {
      payment: saved,
      gateway: PaymentGateway.STRIPE,
      clientSecret: intent.client_secret,
      stripePaymentIntentId: intent.id,
    };
  }

  private async verifyPaystack(
    payment: Payment,
    reference: string,
  ): Promise<Payment> {
    const data = await this.paystackService.verifyTransaction(reference);

    if (data.status === 'success') {
      this.assertGatewayAmountMatches(
        payment,
        data.amount,
        data.currency,
        'Paystack',
      );
      return this.markPaid(payment, {
        amountPaid: data.amount,
        paystackChannel: data.channel,
        paystackIpAddress: data.ip_address,
        receiptNumber: data.receipt_number ?? this.generateReceiptNumber(),
        bankName: data.authorization?.bank ?? null,
        paidAt: data.paid_at ? new Date(data.paid_at) : new Date(),
        metadata: data.metadata ?? null,
        receiptUrl: this.generateReceiptUrl(payment.id),
      });
    }

    if (data.status === 'failed') {
      return this.markFailed(payment);
    }

    if (data.status === 'abandoned') {
      payment.status = PaymentStatus.ABANDONED;
      return this.paymentRepo.save(payment);
    }

    // Still pending at the gateway — nothing to settle yet.
    return payment;
  }

  private async verifyStripe(
    payment: Payment,
    paymentIntentId: string,
  ): Promise<Payment> {
    const intent =
      await this.stripeService.retrievePaymentIntent(paymentIntentId);

    if (intent.status === 'succeeded') {
      this.assertGatewayAmountMatches(
        payment,
        intent.amount_received,
        intent.currency,
        'Stripe',
      );
      return this.markPaid(payment, {
        amountPaid: intent.amount_received,
        stripePaymentMethodId: intent.payment_method ?? null,
        receiptNumber: this.generateReceiptNumber(),
        paidAt: new Date(),
        metadata: intent.metadata ?? null,
        receiptUrl: this.generateReceiptUrl(payment.id),
      });
    }

    // `requires_payment_method` is simply the initial state of an intent the
    // customer has not paid yet, so only an explicit cancellation is a failure.
    if (intent.status === 'canceled') {
      return this.markFailed(payment);
    }

    return payment;
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE — SETTLEMENT
  // ─────────────────────────────────────────────────────────────

  /**
   * Moves a payment to PAID exactly once. The conditional UPDATE makes the
   * transition atomic, so when the webhook and a client `verify` call race,
   * only the winner sends the confirmation notification.
   */
  private async markPaid(
    payment: Payment,
    details: Partial<Payment>,
  ): Promise<Payment> {
    const result = await this.paymentRepo
      .createQueryBuilder()
      .update(Payment)
      .set({ ...details, status: PaymentStatus.PAID } as any)
      .where('id = :id AND status != :paid', {
        id: payment.id,
        paid: PaymentStatus.PAID,
      })
      .execute();

    const saved = await this.findOneOrFail(payment.id);

    if (result.affected) {
      await this.notificationsService.notifyPaymentConfirmed(
        saved.userId,
        saved.id,
        saved.amountPaid,
        saved.currency,
      );
      this.logger.log(`Payment #${saved.id} marked PAID.`);
    }

    return saved;
  }

  private async markFailed(payment: Payment): Promise<Payment> {
    if (payment.status === PaymentStatus.PAID) return payment;

    const result = await this.paymentRepo.update(
      { id: payment.id, status: Not(PaymentStatus.PAID) },
      { status: PaymentStatus.FAILED, failedAt: new Date() },
    );

    const saved = await this.findOneOrFail(payment.id);

    if (result.affected && payment.status !== PaymentStatus.FAILED) {
      await this.notificationsService.notifyPaymentFailed(
        saved.userId,
        saved.id,
      );
      this.logger.log(`Payment #${saved.id} marked FAILED.`);
    }

    return saved;
  }

  /**
   * Defence in depth: the gateway amount is fixed server-side at initialization,
   * but never mark a payment PAID if what was actually collected differs.
   */
  private assertGatewayAmountMatches(
    payment: Payment,
    paidAmount: number,
    paidCurrency: string,
    gateway: string,
  ): void {
    const amountOk = Number(paidAmount) === Number(payment.amount);
    const currencyOk =
      String(paidCurrency ?? '').toUpperCase() === payment.currency;

    if (!amountOk || !currencyOk) {
      this.logger.error(
        `${gateway} amount mismatch on payment #${payment.id}: expected ${payment.amount} ${payment.currency}, got ${paidAmount} ${paidCurrency}`,
      );
      throw new ConflictException(
        'The amount collected by the gateway does not match this payment. It has been flagged for review.',
      );
    }
  }

  private async assertApplicationOwnedBy(
    userId: number,
    applicationId?: number | null,
  ): Promise<void> {
    if (!applicationId) return;

    const link = await this.userApplicationRepo.findOne({
      where: { userId, applicationId },
    });
    if (!link) {
      throw new ForbiddenException(
        'You can only make payments for your own applications.',
      );
    }
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE — WEBHOOK HANDLERS
  // ─────────────────────────────────────────────────────────────

  private async handlePaystackChargeSuccess(
    event: PaystackWebhookEvent,
  ): Promise<void> {
    const payment = await this.paymentRepo.findOne({
      where: { paystackReference: event.data.reference },
    });

    if (!payment || payment.status === PaymentStatus.PAID) return;

    try {
      this.assertGatewayAmountMatches(
        payment,
        event.data.amount,
        event.data.currency,
        'Paystack',
      );
    } catch {
      return; // already logged; acknowledge so the gateway doesn't retry forever
    }

    await this.markPaid(payment, {
      amountPaid: event.data.amount,
      paystackChannel: event.data.channel,
      paystackIpAddress: event.data.ip_address,
      receiptNumber: event.data.receipt_number ?? this.generateReceiptNumber(),
      bankName: event.data.authorization?.bank ?? null,
      paidAt: event.data.paid_at ? new Date(event.data.paid_at) : new Date(),
      metadata: event.data.metadata ?? null,
      receiptUrl: this.generateReceiptUrl(payment.id),
    });
  }

  private async handlePaystackChargeFailed(
    event: PaystackWebhookEvent,
  ): Promise<void> {
    const payment = await this.paymentRepo.findOne({
      where: { paystackReference: event.data.reference },
    });

    if (!payment) return;
    await this.markFailed(payment);
  }

  private async handleStripePaymentSucceeded(
    data: Record<string, any>,
  ): Promise<void> {
    const payment = await this.paymentRepo.findOne({
      where: { stripePaymentIntentId: data.id as string },
    });

    if (!payment || payment.status === PaymentStatus.PAID) return;

    try {
      this.assertGatewayAmountMatches(
        payment,
        data.amount_received as number,
        data.currency as string,
        'Stripe',
      );
    } catch {
      return;
    }

    await this.markPaid(payment, {
      amountPaid: data.amount_received as number,
      stripePaymentMethodId: (data.payment_method as string) ?? null,
      stripeChargeId: (data.latest_charge as string) ?? null,
      receiptNumber: this.generateReceiptNumber(),
      paidAt: new Date(),
      metadata: (data.metadata as Record<string, any>) ?? null,
      receiptUrl: this.generateReceiptUrl(payment.id),
    });
  }

  private async handleStripePaymentFailed(
    data: Record<string, any>,
  ): Promise<void> {
    const payment = await this.paymentRepo.findOne({
      where: { stripePaymentIntentId: data.id as string },
    });

    if (!payment) return;
    await this.markFailed(payment);
  }

  private async handleStripeChargeRefunded(
    data: Record<string, any>,
  ): Promise<void> {
    // A Charge object: it links back to our payment through its PaymentIntent.
    const payment = await this.paymentRepo.findOne({
      where: { stripePaymentIntentId: data.payment_intent as string },
    });

    if (!payment || payment.status !== PaymentStatus.PAID) return;

    payment.status = PaymentStatus.REFUNDED;
    payment.refundedAt = new Date();
    payment.stripeChargeId = (data.id as string) ?? payment.stripeChargeId;

    await this.paymentRepo.save(payment);
    this.logger.log(
      `Payment #${payment.id} marked REFUNDED via Stripe webhook.`,
    );
  }

  // ─────────────────────────────────────────────────────────────
  // PRIVATE — HELPERS
  // ─────────────────────────────────────────────────────────────

  private resolveGateway(currency: PaymentCurrency): PaymentGateway {
    if (PAYSTACK_CURRENCIES.includes(currency)) return PaymentGateway.PAYSTACK;
    if (STRIPE_CURRENCIES.includes(currency)) return PaymentGateway.STRIPE;
    return PaymentGateway.PAYSTACK;
  }

  private async findOneOrFail(
    id: number,
    withRelations = false,
  ): Promise<Payment> {
    const qb = this.paymentRepo
      .createQueryBuilder('pay')
      .where('pay.id = :id', { id })
      .andWhere('pay.deleted_at IS NULL');

    if (withRelations) {
      qb.leftJoinAndSelect('pay.user', 'user');
    }

    const payment = await qb.getOne();

    if (!payment) {
      throw new NotFoundException(`Payment with id ${id} not found.`);
    }

    return payment;
  }

  private generateReceiptNumber(): string {
    return `RCP-${Date.now()}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  private generateReceiptUrl(paymentId: number): string {
    return `/api/v1/payments/my/${paymentId}/receipt`;
  }
}
