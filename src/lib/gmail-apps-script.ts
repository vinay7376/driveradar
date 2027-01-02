export interface AppsScriptConfig {
  /** Base origin of the DriveRadar app (no trailing slash). */
  apiBaseUrl: string;
  /** How many days back to scan on each run (1–14). */
  lookbackDays?: number;
  /** Run frequency in minutes (10, 15, or 30). */
  intervalMinutes?: 10 | 15 | 30;
}

const DEFAULT_BASE_URL = 'https://driveradar-nine.vercel.app';

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_BASE_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Fallback to production origin on invalid input
  }
  return DEFAULT_BASE_URL;
}

/**
 * Generates a zero-audit Google Apps Script that runs inside the user's own
 * Google Account, scans Gmail for OA/interview/offer emails, analyzes them via
 * DriveRadar's live Gemini Email Intel API, and automatically creates Google
 * Calendar reminders (while flagging scam/bond traps instead of booking them).
 */
export function generateGmailAppsScript(config: AppsScriptConfig): string {
  const baseUrl = normalizeBaseUrl(config.apiBaseUrl);
  const lookbackDays = Math.min(14, Math.max(1, Math.round(config.lookbackDays ?? 2)));
  const intervalMinutes = config.intervalMinutes ?? 15;

  return `/**
 * DriveRadar — Auto Gmail Scanner & Calendar Reminder (Zero-Audit)
 * Runs inside your own Google Account. Never auto-sends any email.
 *
 * Setup (takes ~2 minutes):
 * 1. Open https://script.google.com -> New project
 * 2. Paste this entire script and click Save (Ctrl+S / Cmd+S)
 * 3. Select "setupDriveRadarTrigger" in the top dropdown -> Click Run -> Allow permissions
 * 4. Done! Gmail is scanned every ${intervalMinutes} minutes automatically.
 */

const DRIVERADAR_API = '${baseUrl}/api/email-intel';
const LOOKBACK_DAYS = ${lookbackDays};
const SYNCED_LABEL = 'DriveRadar-Synced';
const SCAM_LABEL = 'DriveRadar-ScamWarning';
const SEARCH_QUERY =
  'newer_than:' +
  LOOKBACK_DAYS +
  'd (subject:(interview OR shortlist OR assessment OR "coding test" OR hackerrank OR codility OR "offer letter" OR "walk-in" OR "hiring challenge") OR "online assessment") -label:' +
  SYNCED_LABEL;

function scanHiringEmails() {
  const syncedLabel = getOrCreateLabel_(SYNCED_LABEL);
  const scamLabel = getOrCreateLabel_(SCAM_LABEL);
  const threads = GmailApp.search(SEARCH_QUERY, 0, 15);
  const calendar = CalendarApp.getDefaultCalendar();

  threads.forEach(function (thread) {
    const messages = thread.getMessages();
    const latest = messages[messages.length - 1];
    const from = latest.getFrom() || '';
    const subject = latest.getSubject() || 'Hiring Update';
    const body = (latest.getPlainBody() || '').slice(0, 6000);

    if (body.length < 10) {
      thread.addLabel(syncedLabel);
      return;
    }

    try {
      const response = UrlFetchApp.fetch(DRIVERADAR_API, {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        payload: JSON.stringify({ from: from, subject: subject, body: body }),
      });

      if (response.getResponseCode() !== 200) {
        console.log('DriveRadar API error ' + response.getResponseCode() + ' for: ' + subject);
        return;
      }

      const data = JSON.parse(response.getContentText());
      const result = data && data.result;
      if (!result) return;

      // Flag potential fee/bond/scam traps instead of adding a calendar event
      if (result.riskLevel === 'danger') {
        thread.addLabel(scamLabel);
        thread.addLabel(syncedLabel);
        console.log('[SCAM WARNING] ' + subject + ' — ' + (result.redFlags || []).join('; '));
        return;
      }

      const bookable = ['oa_invite', 'interview_invite', 'offer', 'drive_announcement'];
      if (bookable.indexOf(result.category) !== -1) {
        const eventDate = parseReminderDate_(result.deadline);
        const endDate = new Date(eventDate.getTime() + 45 * 60 * 1000);
        const titlePrefix = result.category === 'oa_invite' ? '[OA]' : result.category === 'interview_invite' ? '[Interview]' : result.category === 'offer' ? '[Offer]' : '[Drive]';
        const company = result.company || 'Hiring Team';
        const role = result.role || subject;
        const safeLinks = Array.isArray(result.safeLinks) ? result.safeLinks.join('\\n') : '';
        const description = [
          'Summary: ' + (result.summary || ''),
          result.deadline ? 'Deadline: ' + result.deadline : 'Deadline: Check email details',
          safeLinks ? '\\nLinks:\\n' + safeLinks : '',
          '\\nEmail Subject: ' + subject,
          'From: ' + from,
          '\\nAuto-created by DriveRadar Email Intel',
        ].filter(Boolean).join('\\n');

        const event = calendar.createEvent(titlePrefix + ' ' + company + ' — ' + role, eventDate, endDate, {
          description: description,
        });
        event.addPopupReminder(120); // 2 hours before
        event.addPopupReminder(30);  // 30 minutes before
      }

      thread.addLabel(syncedLabel);
    } catch (err) {
      console.log('DriveRadar sync failed for "' + subject + '": ' + err);
    }
  });
}

function setupDriveRadarTrigger() {
  // Remove old DriveRadar triggers to avoid duplicates
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'scanHiringEmails') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger('scanHiringEmails')
    .timeBased()
    .everyMinutes(${intervalMinutes})
    .create();

  // Run one immediate scan so you can verify it works right away
  scanHiringEmails();
}

function getOrCreateLabel_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name);
}

function parseReminderDate_(rawDeadline) {
  if (rawDeadline && typeof rawDeadline === 'string') {
    const parsed = new Date(rawDeadline);
    if (!isNaN(parsed.getTime()) && parsed.getTime() > Date.now() - 3600000) {
      return parsed;
    }
  }
  // Fallback: next day at 10:00 AM local time so the email is never missed
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);
  return tomorrow;
}
`;
}
