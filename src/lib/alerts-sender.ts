export interface SendResult {
  channel: 'telegram' | 'email';
  ok: boolean;
  configured: boolean;
  error?: string;
}

export interface AlertsEnvConfig {
  telegramBotToken?: string;
  telegramChatId?: string;
  resendApiKey?: string;
  resendFrom?: string;
  alertToEmail?: string;
}

export function getAlertsConfig(env: NodeJS.ProcessEnv = process.env): AlertsEnvConfig {
  return {
    telegramBotToken: env.TELEGRAM_BOT_TOKEN?.trim() || undefined,
    telegramChatId: env.TELEGRAM_CHAT_ID?.trim() || undefined,
    resendApiKey: env.RESEND_API_KEY?.trim() || undefined,
    resendFrom: env.RESEND_FROM_EMAIL?.trim() || 'DriveRadar Alerts <alerts@driveradar.in>',
    alertToEmail: env.ALERT_TO_EMAIL?.trim() || undefined,
  };
}

export async function sendTelegramAlert(
  text: string,
  config: AlertsEnvConfig = getAlertsConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<SendResult> {
  if (!config.telegramBotToken || !config.telegramChatId) {
    return {
      channel: 'telegram',
      ok: false,
      configured: false,
      error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured.',
    };
  }

  try {
    const res = await fetchImpl(
      `https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.telegramChatId,
          text: text.slice(0, 4096),
          disable_web_page_preview: true,
        }),
      }
    );
    if (!res.ok) {
      let detail = '';
      try {
        const errData = (await res.json()) as { description?: string };
        if (typeof errData.description === 'string' && errData.description.trim()) {
          detail = `: ${errData.description.trim().slice(0, 120)}`;
        }
      } catch {
        // Ignore non-JSON error body
      }
      return {
        channel: 'telegram',
        ok: false,
        configured: true,
        error: `Telegram API HTTP ${res.status}${detail}`,
      };
    }
    return { channel: 'telegram', ok: true, configured: true };
  } catch {
    return {
      channel: 'telegram',
      ok: false,
      configured: true,
      error: 'Network error sending Telegram alert.',
    };
  }
}

export async function sendEmailAlert(
  subject: string,
  body: string,
  config: AlertsEnvConfig = getAlertsConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<SendResult> {
  if (!config.resendApiKey || !config.alertToEmail) {
    return {
      channel: 'email',
      ok: false,
      configured: false,
      error: 'RESEND_API_KEY or ALERT_TO_EMAIL is not configured.',
    };
  }

  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.resendApiKey}`,
      },
      body: JSON.stringify({
        from: config.resendFrom,
        to: [config.alertToEmail],
        subject: subject.slice(0, 180),
        text: body,
      }),
    });
    if (!res.ok) {
      return {
        channel: 'email',
        ok: false,
        configured: true,
        error: `Resend API HTTP ${res.status}`,
      };
    }
    return { channel: 'email', ok: true, configured: true };
  } catch {
    return {
      channel: 'email',
      ok: false,
      configured: true,
      error: 'Network error sending email alert.',
    };
  }
}
