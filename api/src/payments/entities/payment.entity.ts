import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Exclude, Expose } from 'class-transformer';
import { User } from '../../user/entities/user.entity';

export enum PaymentType {
  APPLICATION_FEE = 'application_fee',
  TUITION_FEE = 'tuition_fee',
  PROCESSING_FEE = 'processing_fee',
  OTHER = 'other',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  ABANDONED = 'abandoned',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
}

export enum PaymentMethod {
  ONLINE = 'online',
  MANUAL = 'manual',
}

export enum PaymentGateway {
  PAYSTACK = 'paystack',
  STRIPE = 'stripe',
  NONE = 'none',
}

export enum PaymentCurrency {
  NGN = 'NGN',
  USD = 'USD',
  GBP = 'GBP',
  EUR = 'EUR',
  CAD = 'CAD',
  AUD = 'AUD',
}

export const PAYSTACK_CURRENCIES: PaymentCurrency[] = [PaymentCurrency.NGN];

export const STRIPE_CURRENCIES: PaymentCurrency[] = [
  PaymentCurrency.USD,
  PaymentCurrency.GBP,
  PaymentCurrency.EUR,
  PaymentCurrency.CAD,
  PaymentCurrency.AUD,
];

@Entity('payments')
@Index('idx_payments_user', ['userId'])
@Index('idx_payments_application', ['applicationId'])
@Index('idx_payments_status', ['status'])
@Index('idx_payments_gateway', ['gateway'])
@Index('idx_payments_paystack_ref', ['paystackReference'], {
  unique: true,
  sparse: true,
})
@Index('idx_payments_stripe_intent', ['stripePaymentIntentId'], {
  unique: true,
  sparse: true,
})
export class Payment {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ name: 'user_id', type: 'bigint' })
  userId: number;

  @Column({ name: 'application_id', type: 'bigint', nullable: true })
  applicationId: number | null;

  @Column({
    name: 'payment_type',
    type: 'enum',
    enum: PaymentType,
  })
  paymentType: PaymentType;

  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.ONLINE,
  })
  paymentMethod: PaymentMethod;

  @Column({
    type: 'enum',
    enum: PaymentGateway,
    default: PaymentGateway.NONE,
  })
  gateway: PaymentGateway;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status: PaymentStatus;

  @Column({
    type: 'enum',
    enum: PaymentCurrency,
    default: PaymentCurrency.NGN,
  })
  currency: PaymentCurrency;

  @Column({ type: 'bigint' })
  amount: number;

  @Column({ name: 'amount_paid', type: 'bigint', nullable: true })
  amountPaid: number | null;

  @Column({
    name: 'paystack_reference',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  paystackReference: string | null;

  @Column({
    name: 'paystack_access_code',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  paystackAccessCode: string | null;

  @Column({
    name: 'paystack_authorization_url',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  paystackAuthorizationUrl: string | null;

  @Column({
    name: 'paystack_channel',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  paystackChannel: string | null;

  @Column({
    name: 'paystack_ip_address',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  paystackIpAddress: string | null;

  @Column({
    name: 'stripe_payment_intent_id',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  stripePaymentIntentId: string | null;

  @Column({
    name: 'stripe_client_secret',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  @Exclude({ toPlainOnly: true })
  stripeClientSecret: string | null;

  @Column({
    name: 'stripe_charge_id',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  stripeChargeId: string | null;

  @Column({
    name: 'stripe_payment_method_id',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  stripePaymentMethodId: string | null;

  @Column({
    name: 'manual_reference',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  manualReference: string | null;

  @Column({ name: 'bank_name', type: 'varchar', length: 100, nullable: true })
  bankName: string | null;

  @Column({ name: 'proof_url', type: 'varchar', length: 500, nullable: true })
  proofUrl: string | null;

  // Proofs are private Cloudinary assets: the key + type let us mint signed links.
  @Column({
    name: 'proof_public_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  @Exclude({ toPlainOnly: true })
  proofPublicId: string | null;

  @Column({
    name: 'proof_mime_type',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  @Exclude({ toPlainOnly: true })
  proofMimeType: string | null;

  @Column({ name: 'receipt_url', type: 'varchar', length: 500, nullable: true })
  receiptUrl: string | null;

  @Column({
    name: 'receipt_number',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  receiptNumber: string | null;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'admin_notes', type: 'text', nullable: true })
  @Expose({ groups: ['admin'] }) // internal: only serialized on admin routes
  adminNotes: string | null;

  @Column({ name: 'verified_by', type: 'bigint', nullable: true })
  verifiedBy: number | null;

  @Column({ name: 'paid_at', type: 'timestamp', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'failed_at', type: 'timestamp', nullable: true })
  failedAt: Date | null;

  @Column({ name: 'refunded_at', type: 'timestamp', nullable: true })
  refundedAt: Date | null;

  @Column({ name: 'metadata', type: 'json', nullable: true })
  metadata: Record<string, any> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => User, (user) => user.payments)
  @JoinColumn({ name: 'user_id' })
  user: User;
}
