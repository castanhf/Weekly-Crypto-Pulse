import { addConfirmedSubscriber } from '@/lib/email/resend';
import { readSignupToken } from '@/lib/signup/signup-token';

// A relative Location keeps the person on the host they are using. 303 turns the POST into a GET.
const redirectTo = (path: string): Response => new Response(null, { status: 303, headers: { Location: path } });

/** Receives the plain form on /subscribe/confirm, so it works without JavaScript. */
export async function POST(request: Request): Promise<Response> {
  const formData = await request.formData().catch(() => undefined);
  const token = formData?.get('token');

  try {
    const signup = readSignupToken(token);
    if (!signup) {
      return redirectTo('/subscribe/confirm');
    }

    await addConfirmedSubscriber(signup);
    return redirectTo(signup.list === 'waitlist' ? '/subscribe/waitlist' : '/subscribe/confirmed');
  } catch (error) {
    console.error('Signup confirmation failed:', error instanceof Error ? error.message : error);
    return redirectTo(`/subscribe/confirm/${encodeURIComponent(String(token))}?failed=1`);
  }
}
