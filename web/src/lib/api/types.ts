/** Shapes returned by the Landfall API (after the response envelope is unwrapped). */

export type Role =
  | 'STUDENT'
  | 'ADMIN'
  | 'SUPER_ADMIN'
  | 'CONTENT_ADMIN'
  | 'APPLICATION_MANAGER'
  | 'FINANCE_ADMIN';

export const STAFF_ROLES: Role[] = [
  'ADMIN',
  'SUPER_ADMIN',
  'CONTENT_ADMIN',
  'APPLICATION_MANAGER',
  'FINANCE_ADMIN',
];

export interface Meta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  unreadCount?: number;
}

export interface Paginated<T> {
  data: T[];
  meta: Meta;
}

export interface RoleRecord {
  id: number | string;
  name: Role;
  description: string | null;
}

export interface User {
  id: number | string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  country: string | null;
  isActive: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
  role: RoleRecord;
}

export interface Session {
  user: User;
}

export interface Country {
  id: number;
  name: string;
  code: string;
}
export interface DegreeType {
  id: number;
  name: string;
}
export interface FieldOfStudy {
  id: number;
  name: string;
}

export interface School {
  id: number | string;
  name: string;
  slug: string | null;
  city: string | null;
  websiteUrl: string | null;
  description: string | null;
  logoUrl: string | null;
  ranking: number | null;
  partnerStatus: 'partner' | 'non_partner';
  isActive: boolean;
  country?: Country;
}

export interface Program {
  id: number | string;
  courseName: string;
  duration: string | null;
  intakePeriods: string[] | null;
  applicationDeadline: string | null;
  languageRequirements: string | null;
  tuitionFee: number | string | null;
  currency: string | null;
  paymentPlanOptions: string[] | null;
  isActive: boolean;
  school?: School;
  degreeType?: DegreeType;
}

export type ScholarshipStatus = 'open' | 'closed' | 'upcoming';
export type FundingType = 'full' | 'partial' | 'unknown';

export interface Scholarship {
  id: number | string;
  title: string;
  slug: string;
  description: string | null;
  eligibility: string | null;
  fundingType: FundingType;
  coverage: string[] | null;
  applicationUrl: string | null;
  status: ScholarshipStatus;
  amount: number | string | null;
  discountedAmount: number | string | null;
  currency: string | null;
  deadline: string | null;
  isPublished: boolean;
  isFeatured: boolean;
  hostCountries?: Country[];
  eligibleCountries?: Country[];
  degreeTypes?: DegreeType[];
  fieldsOfStudy?: FieldOfStudy[];
  programs?: Program[];
}

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'accepted'
  | 'rejected'
  | 'withdrawn';

export interface Application {
  id: number | string;
  userId: number | string;
  scholarshipId: number | string | null;
  programId: number | string;
  status: ApplicationStatus;
  personalStatement: string | null;
  currentGpa: number | string | null;
  intendedMajor: string | null;
  documents: { documentId: number | string; name: string; type: string }[] | null;
  references:
    | { name: string; email: string; institution: string; relationship: string }[]
    | null;
  additionalAnswers: Record<string, string> | null;
  completionPercentage: number;
  isComplete: boolean;
  submittedAt: string | null;
  reviewedAt: string | null;
  decisionAt: string | null;
  rejectionReason: string | null;
  reviewerNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  scholarship?: Scholarship;
  program?: Program;
  user?: User;
}

export type DocumentType =
  | 'passport'
  | 'academic_transcript'
  | 'cv'
  | 'statement_of_purpose'
  | 'recommendation_letter'
  | 'birth_certificate'
  | 'language_certificate'
  | 'financial_statement'
  | 'other';
export type DocumentStatus = 'pending' | 'approved' | 'rejected';

export interface DocumentRecord {
  id: number | string;
  userId: number | string;
  documentType: DocumentType;
  customLabel: string | null;
  originalName: string;
  mimeType: string;
  fileSize: number | string;
  status: DocumentStatus;
  adminRemarks: string | null;
  reviewedAt: string | null;
  expiryDate: string | null;
  createdAt: string;
  user?: User;
}

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'failed'
  | 'abandoned'
  | 'cancelled'
  | 'refunded';
export type PaymentType = 'application_fee' | 'tuition_fee' | 'processing_fee' | 'other';
export type PaymentCurrency = 'NGN' | 'USD' | 'GBP' | 'EUR' | 'CAD' | 'AUD';

export interface Payment {
  id: number | string;
  userId: number | string;
  applicationId: number | string | null;
  paymentType: PaymentType;
  paymentMethod: 'online' | 'manual';
  gateway: 'paystack' | 'stripe' | 'none';
  status: PaymentStatus;
  currency: PaymentCurrency;
  amount: number | string;
  amountPaid: number | string | null;
  description: string | null;
  manualReference: string | null;
  paystackReference: string | null;
  stripePaymentIntentId: string | null;
  proofUrl: string | null;
  receiptNumber: string | null;
  paidAt: string | null;
  adminNotes?: string | null;
  createdAt: string;
  user?: User;
}

export interface InitializedPayment {
  payment: Payment;
  gateway: 'paystack' | 'stripe';
  authorizationUrl?: string;
  clientSecret?: string;
}

export interface NotificationRecord {
  id: number | string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  referenceId: number | null;
  referenceType: string | null;
  createdAt: string;
}

export interface Profile {
  id: number | string;
  userId: number | string;
  dateOfBirth: string | null;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY' | null;
  nationality: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  highestEducation: string | null;
  fieldOfStudy: string | null;
  institutionName: string | null;
  graduationYear: number | null;
  gpa: number | string | null;
  profilePictureUrl: string | null;
  isComplete: boolean;
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  featured_image_url: string | null;
  content: string;
  read_time_minutes: number | null;
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';
  published_at: string | null;
  scheduled_at: string | null;
  seo_meta_title: string | null;
  seo_meta_description: string | null;
  views_count: number;
  is_featured: boolean;
  created_at: string;
  author?: { id: number | string; firstName: string; lastName: string };
  // The by-id endpoint returns bare join rows; the by-slug endpoint nests the related record.
  postCategories?: { category_id?: string; category?: { id: string; name: string; slug: string } }[];
  postTags?: { tag_id?: string; tag?: { id: string; name: string; slug: string } }[];
}

export interface StudentDashboard {
  profile: {
    firstName: string;
    lastName: string;
    email: string;
    profilePictureUrl: string | null;
    isProfileComplete: boolean;
    country: string | null;
  };
  applications: Record<'total' | 'draft' | 'submitted' | 'underReview' | 'accepted' | 'rejected' | 'withdrawn', number>;
  documents: { total: number; approved: number; pending: number; rejected: number; completionPercentage: number };
  payments: Record<string, unknown>;
  unreadNotifications: number;
  recentApplications: Application[];
  recentNotifications: NotificationRecord[];
}

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
}
