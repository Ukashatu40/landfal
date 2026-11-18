import { z } from 'zod';

export const emailField = z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address');

export const newPasswordField = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use 72 characters or fewer')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/\d/, 'Include a number');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password'),
});

export const signupSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name').max(100),
  lastName: z.string().trim().min(1, 'Enter your last name').max(100),
  email: emailField,
  password: newPasswordField,
});

export const forgotSchema = z.object({ email: emailField });

export const resetSchema = z.object({
  email: emailField,
  token: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your email'),
  newPassword: newPasswordField,
});
