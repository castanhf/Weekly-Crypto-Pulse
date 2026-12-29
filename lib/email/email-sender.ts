import type { DailyArtifact } from '../../domain/daily';
import type { Report } from '../../domain/report';
import type { BroadcastResult } from './resend';

/**
 * What the pipelines need from an email service (D-05), so the service can change
 * without touching them. Every send happens at most once per edition.
 */
export interface EmailSender {
  /** To subscribers who asked for the daily report. */
  sendDaily(daily: DailyArtifact): Promise<BroadcastResult>;

  /** To every subscriber. */
  sendWeekly(report: Report): Promise<BroadcastResult>;

  /** To every subscriber. Disabled (D-10). */
  sendSundayDigest(weekDailies: ReadonlyArray<DailyArtifact>, framing: string): Promise<BroadcastResult>;
}
