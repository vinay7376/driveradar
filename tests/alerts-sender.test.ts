import { describe, expect, it, vi } from 'vitest';
import { sendEmailAlert, sendTelegramAlert } from '@/lib/alerts-sender';

describe('alerts-sender', () => {
  it('returns configured=false cleanly when Telegram or Resend secrets are missing', async () => {
    const tg = await sendTelegramAlert('hello', {});
    expect(tg.configured).toBe(false);
    expect(tg.ok).toBe(false);

    const em = await sendEmailAlert('sub', 'body', {});
    expect(em.configured).toBe(false);
    expect(em.ok).toBe(false);
  });

  it('sends Telegram alert when token and chatId are configured', async () => {
    const mockFetch = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 })) as unknown as typeof fetch;
    const res = await sendTelegramAlert(
      'New SDE role',
      { telegramBotToken: 'bot-token', telegramChatId: '@driveradar' },
      mockFetch
    );
    expect(res.ok).toBe(true);
    expect(res.configured).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('sends Resend email alert and handles non-2xx safely', async () => {
    const okFetch = vi.fn(async () => new Response(JSON.stringify({ id: '1' }), { status: 200 })) as unknown as typeof fetch;
    const okRes = await sendEmailAlert(
      'Subject',
      'Body',
      { resendApiKey: 're_test', alertToEmail: 'founder@example.com' },
      okFetch
    );
    expect(okRes.ok).toBe(true);

    const failFetch = vi.fn(async () => new Response('error', { status: 429 })) as unknown as typeof fetch;
    const failRes = await sendEmailAlert(
      'Subject',
      'Body',
      { resendApiKey: 're_test', alertToEmail: 'founder@example.com' },
      failFetch
    );
    expect(failRes.ok).toBe(false);
    expect(failRes.configured).toBe(true);
    expect(failRes.error).toContain('429');
  });
});
