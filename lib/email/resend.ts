// Minimal Resend REST client. Docs: https://resend.com/docs/api-reference

import type { SignupList } from '../signup/signup-list';

const RESEND_BASE = 'https://api.resend.com';
const PAGE_SIZE = 100;
const RATE_LIMIT_RETRIES = 3;
const DEFAULT_RETRY_SECONDS = 1;
// A longer wait means a spent quota, not a burst, and somebody may be waiting for the page.
const MAX_RETRY_SECONDS = 5;

export const RESEND_UNSUBSCRIBE_PLACEHOLDER = '{{{RESEND_UNSUBSCRIBE_URL}}}';

export class ResendError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ResendError';
  }
}

type NamedResource = Readonly<{ id: string; name: string }>;

type BroadcastSummary = NamedResource & Readonly<{ status: string }>;

type ListPage<T> = Readonly<{ data: ReadonlyArray<T>; has_more?: boolean }>;

export type ResendContact = Readonly<{ id: string; unsubscribed: boolean }>;

export type TopicInput = Readonly<{
  name: string;
  description: string;
  /** `opt_out`: contacts get nothing from this topic until they ask for it. Cannot be changed later. */
  defaultSubscription: 'opt_in' | 'opt_out';
}>;

/** Everybody in the newsletter gets the weekly report. The daily one goes only to people who chose it. */
export const DAILY_TOPIC: TopicInput = {
  name: 'Daily email',
  description: 'The short daily briefing. The weekly report is sent either way.',
  defaultSubscription: 'opt_out'
};

export const NEWSLETTER_SEGMENT = 'Newsletter';

/** One segment per list, so joining one never signs a person up for the other. */
const LIST_SEGMENTS: Record<SignupList, string> = {
  newsletter: NEWSLETTER_SEGMENT,
  waitlist: 'Pro waitlist'
};

const SOURCE_PROPERTY = 'signup_source';

export type EmailInput = Readonly<{
  to: string;
  from: string;
  subject: string;
  html: string;
  text: string;
  /** A second email with the same key within 24 hours is not sent. */
  idempotencyKey: string;
}>;

export type SubscriberInput = Readonly<{ list: SignupList; email: string; daily: boolean; source: string }>;

export type BroadcastInput = Readonly<{
  /** Identifies the send: a name is only ever sent once. */
  name: string;
  segmentId: string;
  topicId?: string;
  from: string;
  subject: string;
  html: string;
  text: string;
}>;

export type BroadcastResult = Readonly<{ id: string; outcome: 'sent' | 'already-sent' }>;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const readErrorMessage = async (response: Response): Promise<string> => {
  const text = await response.text().catch(() => '');
  try {
    const { message } = JSON.parse(text) as { message?: unknown };
    return typeof message === 'string' ? message : text.slice(0, 300);
  } catch {
    return text.slice(0, 300);
  }
};

const request = async <T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  extraHeaders: Readonly<Record<string, string>> = {}
): Promise<T> => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new ResendError('RESEND_API_KEY must be set.', 0);
  }

  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${RESEND_BASE}${path}`, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...extraHeaders },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });

    if (response.ok) {
      return (await response.json()) as T;
    }

    // A rate-limited request was not processed, so repeating it is safe. Nothing else is retried here.
    const retrySeconds = Number(response.headers.get('retry-after')) || DEFAULT_RETRY_SECONDS;
    if (response.status === 429 && attempt < RATE_LIMIT_RETRIES && retrySeconds <= MAX_RETRY_SECONDS) {
      await sleep(retrySeconds * 1000);
      continue;
    }

    throw new ResendError(`Resend ${method} failed (${response.status}): ${await readErrorMessage(response)}`, response.status);
  }
};

const findByName = async <T extends NamedResource>(collectionPath: string, name: string): Promise<T | undefined> => {
  let after = '';

  for (;;) {
    const page = await request<ListPage<T>>('GET', `${collectionPath}?limit=${PAGE_SIZE}${after}`);
    const match = page.data.find((item) => item.name === name);
    if (match) {
      return match;
    }

    const last = page.data.at(-1);
    if (!page.has_more || !last) {
      return undefined;
    }
    after = `&after=${encodeURIComponent(last.id)}`;
  }
};

export const ensureSegment = async (name: string): Promise<string> =>
  (await findByName('/segments', name))?.id ?? (await request<{ id: string }>('POST', '/segments', { name })).id;

export const ensureTopic = async ({ name, description, defaultSubscription }: TopicInput): Promise<string> =>
  (await findByName('/topics', name))?.id ??
  (await request<{ id: string }>('POST', '/topics', { name, description, default_subscription: defaultSubscription, visibility: 'public' })).id;

export const findContact = async (email: string): Promise<ResendContact | undefined> => {
  try {
    return await request<ResendContact>('GET', `/contacts/${encodeURIComponent(email)}`);
  } catch (error) {
    if (error instanceof ResendError && error.status === 404) {
      return undefined;
    }
    throw error;
  }
};

/** Creates the contact if needed. Never re-subscribes somebody who unsubscribed. */
export const ensureContact = async (email: string, segmentId: string, topicIds: ReadonlyArray<string>): Promise<ResendContact> => {
  const existing = await findContact(email);
  const contact =
    existing ?? { id: (await request<{ id: string }>('POST', '/contacts', { email, unsubscribed: false })).id, unsubscribed: false };

  await request('POST', `/contacts/${contact.id}/segments/${segmentId}`);
  if (topicIds.length > 0) {
    await request(
      'PATCH',
      `/contacts/${contact.id}/topics`,
      topicIds.map((id) => ({ id, subscription: 'opt_in' }))
    );
  }

  return contact;
};

const ensureContactProperty = async (key: string): Promise<void> => {
  const { data } = await request<ListPage<{ id: string; key: string }>>('GET', `/contact-properties?limit=${PAGE_SIZE}`);
  if (!data.some((property) => property.key === key)) {
    await request('POST', '/contact-properties', { key, type: 'string' });
  }
};

const leaveSegment = async (contactId: string, name: string): Promise<void> => {
  const segment = await findByName('/segments', name);
  if (!segment) {
    return;
  }

  try {
    await request('DELETE', `/contacts/${contactId}/segments/${segment.id}`);
  } catch (error) {
    if (!(error instanceof ResendError && error.status === 404)) {
      throw error;
    }
  }
};

/**
 * Adds somebody who has just confirmed their address. Confirming is a fresh request, so a
 * person who unsubscribed in the past is subscribed again, but only to the list they asked
 * for now. The first source is kept.
 */
export const addConfirmedSubscriber = async ({ list, email, daily, source }: SubscriberInput): Promise<void> => {
  const segmentId = await ensureSegment(LIST_SEGMENTS[list]);
  const topicIds = daily ? [await ensureTopic(DAILY_TOPIC)] : [];
  const existing = await findContact(email);

  if (!existing) {
    await ensureContactProperty(SOURCE_PROPERTY);
    await request('POST', '/contacts', {
      email,
      unsubscribed: false,
      properties: { [SOURCE_PROPERTY]: source },
      segments: [{ id: segmentId }],
      topics: topicIds.map((id) => ({ id, subscription: 'opt_in' }))
    });
    return;
  }

  if (existing.unsubscribed) {
    // Unsubscribing covers every list. Leave the other one first, or it would start again too.
    await leaveSegment(existing.id, LIST_SEGMENTS[list === 'newsletter' ? 'waitlist' : 'newsletter']);
    await request('PATCH', `/contacts/${existing.id}`, { unsubscribed: false });
  }
  await ensureContact(email, segmentId, topicIds);
};

export type Signup = Readonly<{ source: string; createdAt: string; unsubscribed: boolean }>;

type ContactDetails = ResendContact &
  Readonly<{ created_at: string; properties?: Readonly<Record<string, Readonly<{ value?: unknown }> | undefined>> }>;

/** Everybody on a list and where they came from, without their addresses. Empty when nobody has joined yet. */
export const listSignups = async (list: SignupList): Promise<ReadonlyArray<Signup>> => {
  const segment = await findByName('/segments', LIST_SEGMENTS[list]);
  if (!segment) {
    return [];
  }

  const signups: Signup[] = [];
  for (let after = ''; ; ) {
    const page = await request<ListPage<{ id: string }>>('GET', `/contacts?segment_id=${segment.id}&limit=${PAGE_SIZE}${after}`);
    for (const { id } of page.data) {
      // The list does not include properties, so each contact is read on its own.
      const { created_at, unsubscribed, properties } = await request<ContactDetails>('GET', `/contacts/${id}`);
      const source = properties?.[SOURCE_PROPERTY]?.value;
      signups.push({ source: typeof source === 'string' ? source : 'unknown', createdAt: created_at, unsubscribed });
    }

    const last = page.data.at(-1);
    if (!page.has_more || !last) {
      return signups;
    }
    after = `&after=${encodeURIComponent(last.id)}`;
  }
};

/** Sends one email. Returns false when the same key was already used in the last 24 hours. */
export const sendEmailOnce = async ({ idempotencyKey, to, ...email }: EmailInput): Promise<boolean> => {
  try {
    await request('POST', '/emails', { ...email, to: [to] }, { 'Idempotency-Key': idempotencyKey });
    return true;
  } catch (error) {
    if (error instanceof ResendError && error.status === 409) {
      return false;
    }
    throw error;
  }
};

/**
 * Sends a broadcast at most once per name, so a pipeline re-run cannot email people
 * twice. A draft left behind by a failed run is sent instead of creating another.
 * Callers must not run in parallel for the same name.
 */
export const sendBroadcastOnce = async (input: BroadcastInput): Promise<BroadcastResult> => {
  if (!input.html.includes(RESEND_UNSUBSCRIBE_PLACEHOLDER) || !input.text.includes(RESEND_UNSUBSCRIBE_PLACEHOLDER)) {
    throw new Error('Broadcast must include the unsubscribe link in both HTML and text.');
  }

  const existing = await findByName<BroadcastSummary>('/broadcasts', input.name);
  if (existing && existing.status !== 'draft') {
    return { id: existing.id, outcome: 'already-sent' };
  }

  const id =
    existing?.id ??
    (
      await request<{ id: string }>('POST', '/broadcasts', {
        name: input.name,
        segment_id: input.segmentId,
        ...(input.topicId ? { topic_id: input.topicId } : {}),
        from: input.from,
        subject: input.subject,
        html: input.html,
        text: input.text
      })
    ).id;

  await request('POST', `/broadcasts/${id}/send`, {});
  return { id, outcome: 'sent' };
};

export const getBroadcastStatus = async (id: string): Promise<string> =>
  (await request<BroadcastSummary>('GET', `/broadcasts/${id}`)).status;
