import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  BeforeInsert,
  BeforeUpdate,
  OneToOne,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import * as bcrypt from 'bcryptjs';
import { Role } from './role.entity';
import { ScholarshipApplication } from '../../scholarship/entities/schol-application.entity';
import { SavedScholarship } from '../../scholarship/entities';
import { UserProfile } from '../../profiles/entities/user-profile.entity';
import { UserApplication } from '../../applications/entities/user-application.entity';
import { UserDocument } from '../../documents/entities/user-document.entity';
import { Document } from '../../documents/entities/document.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { Recommendation } from '../../recommendations/entities/recommendation.entity';
import { DeviceToken } from '../../notifications/entities/device-token.entity';
import { Notification } from '../../notifications/entities/notifications.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id: number;

  @Column({ name: 'role_id', type: 'bigint' })
  @Index('idx_users_role_id')
  roleId: number;

  @Column({ type: 'varchar', length: 255, unique: true })
  @Index('idx_users_email')
  email: string;

  @Column({ type: 'varchar', length: 255 })
  @Exclude({ toPlainOnly: true })
  password: string;

  @Column({ name: 'first_name', type: 'varchar', length: 100 })
  firstName: string;

  @Column({ name: 'last_name', type: 'varchar', length: 100 })
  lastName: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'phone_number', type: 'varchar', length: 20, nullable: true })
  phoneNumber: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  country: string | null;

  @Column({ name: 'email_verified_at', type: 'datetime', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({
    name: 'email_verification_token',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  @Exclude()
  emailVerificationToken: string | null;

  @Column({
    name: 'email_verification_expires_at',
    type: 'datetime',
    nullable: true,
  })
  @Exclude()
  emailVerificationExpiresAt: Date | null;

  @Column({
    name: 'reset_password_token',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  @Exclude()
  resetPasswordToken: string | null;

  @Column({
    name: 'reset_password_expires_at',
    type: 'datetime',
    nullable: true,
  })
  @Exclude()
  resetPasswordExpiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => Role, (role) => role.users, { eager: true })
  @JoinColumn({ name: 'role_id' })
  role: Role;

  @OneToMany(() => SavedScholarship, (saved) => saved.user)
  savedScholarships: SavedScholarship[];

  @OneToMany(() => ScholarshipApplication, (application) => application.user)
  applications: ScholarshipApplication[];

  @OneToOne(() => UserProfile, (profile) => profile.user, { cascade: true })
  profile: UserProfile;

  @OneToMany(() => UserApplication, (ua) => ua.user)
  userApplications: UserApplication[];

  @OneToMany(() => Document, (doc) => doc.user)
  documents: Document[];

  @OneToMany(() => UserDocument, (ud) => ud.user)
  userDocuments: UserDocument[];

  @OneToMany(() => Payment, (payment) => payment.user)
  payments: Payment[];

  @OneToMany(() => Recommendation, (rec) => rec.applicant)
  receivedRecommendations: Recommendation[];

  @OneToMany(() => Recommendation, (rec) => rec.recommender)
  givenRecommendations: Recommendation[];

  @OneToMany(() => DeviceToken, (dt) => dt.user)
  deviceTokens: DeviceToken[];

  @OneToMany(() => Notification, (n) => n.user)
  notifications: Notification[];

  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword() {
    if (this.password && !this.password.startsWith('$2')) {
      this.password = await bcrypt.hash(this.password, 10);
    }
  }

  async validatePassword(password: string): Promise<boolean> {
    if (!this.password) return false;
    return bcrypt.compare(password, this.password);
  }
}
