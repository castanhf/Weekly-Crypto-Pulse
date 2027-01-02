export type SignupList = 'newsletter' | 'waitlist';

/** Anything that is not clearly the waitlist is the newsletter, including links from before the waitlist existed. */
export const toSignupList = (value: unknown): SignupList => (value === 'waitlist' ? 'waitlist' : 'newsletter');
