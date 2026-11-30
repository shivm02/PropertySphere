import { z } from 'zod';
export const inquiryFormSchema = z.object({
  prospectName: z.string().min(2, 'Please enter your full name'),
  prospectEmail: z.string().email('Enter a valid email address'),
  prospectPhone: z.string().optional(),
  desiredMoveIn: z.string().optional(),
  message: z.string().min(8, 'Include at least 8 characters about your requirements')
});
export const applicationFormSchema = z.object({
  desiredStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  leaseTermMonths: z.coerce.number().int().min(1).max(60),
  monthlyIncome: z.coerce.number().positive('Monthly income must be positive'),
  employerName: z.string().min(2, 'Employer or organization name is required'),
  occupantsCount: z.coerce.number().int().min(1).max(12)
});
