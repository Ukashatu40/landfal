import { Expose } from 'class-transformer';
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
import { User } from '../../user/entities/user.entity';

export enum RecommendationStatus {
  PENDING = 'pending',
  SUBMITTED = 'submitted',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
}

export enum RecommendationType {
  ACADEMIC = 'academic',
  PROFESSIONAL = 'professional',
  CHARACTER = 'character',
  OTHER = 'other',
}

@Entity('recommendations')
@Index('idx_recommendations_applicant', ['applicantId'])
@Index('idx_recommendations_recommender', ['recommenderId'])
@Index('idx_recommendations_application', ['applicationId'])
@Index('idx_recommendations_status', ['status'])
export class Recommendation {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;
  @Column({ name: 'applicant_id', type: 'bigint' })
  applicantId: number;

  @Column({ name: 'recommender_id', type: 'bigint' })
  recommenderId: number;

  // Optional — link to a specific application
  @Column({ name: 'application_id', type: 'bigint', nullable: true })
  applicationId: number | null;

  @Column({
    name: 'recommendation_type',
    type: 'enum',
    enum: RecommendationType,
    default: RecommendationType.ACADEMIC,
  })
  recommendationType: RecommendationType;

  @Column({
    type: 'enum',
    enum: RecommendationStatus,
    default: RecommendationStatus.PENDING,
  })
  status: RecommendationStatus;

  @Column({ type: 'text' })
  note: string;

  @Column({ name: 'visible_to_student', type: 'boolean', default: true })
  visibleToStudent: boolean;

  @Column({ name: 'submitted_at', type: 'timestamp', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'accepted_at', type: 'timestamp', nullable: true })
  acceptedAt: Date | null;

  @Column({ name: 'rejected_at', type: 'timestamp', nullable: true })
  rejectedAt: Date | null;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason: string | null;

  @Column({ name: 'admin_notes', type: 'text', nullable: true })
  @Expose({ groups: ['admin'] }) // internal: only serialized on admin routes
  adminNotes: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => User, (user) => user.receivedRecommendations)
  @JoinColumn({ name: 'applicant_id' })
  applicant: User;

  @ManyToOne(() => User, (user) => user.givenRecommendations)
  @JoinColumn({ name: 'recommender_id' })
  recommender: User;
}
