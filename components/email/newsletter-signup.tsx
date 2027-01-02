import { SignupForm, type SignupFormProps } from '@/components/email/signup-form';

type Props = Partial<Omit<SignupFormProps, 'list'>>;

export function NewsletterSignup({
  title = 'Get the weekly report by email',
  description = 'Free, every Monday. One short email, one link to the full report.',
  submitLabel = 'Get the free report',
  headingLevel
}: Props): JSX.Element {
  return <SignupForm description={description} headingLevel={headingLevel} list="newsletter" submitLabel={submitLabel} title={title} />;
}
