'use client';

import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

const CONFIRM_PATH = '/subscribe/confirm/';

/** Confirmation links are personal, so their code stays out of the reports. */
const hideConfirmationCode = <T extends { url: string }>(event: T): T => {
  const [origin, code] = event.url.split(CONFIRM_PATH);
  return code === undefined ? event : { ...event, url: `${origin}${CONFIRM_PATH}[code]` };
};

export function AnalyticsProvider(): JSX.Element {
  return (
    <>
      <Analytics beforeSend={hideConfirmationCode} />
      <SpeedInsights beforeSend={hideConfirmationCode} />
    </>
  );
}
