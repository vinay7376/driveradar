import { describe, expect, it } from 'vitest';
import { analyzeHiringEmail } from '@/lib/email-intel';

describe('email-intel hiring email analyzer', () => {
  it('classifies OA invite, extracts deadline, company, role, and safe links only', () => {
    const res = analyzeHiringEmail({
      from: 'talent@razorpay.com',
      subject: 'Online Assessment Link — Software Engineer Intern',
      body: 'Hi! Complete your HackerRank coding test by 5 Jan 2027, 11:59 PM IST. Link: https://www.hackerrank.com/test/abc123 Also ignore javascript:alert(1)',
    });

    expect(res.category).toBe('oa_invite');
    expect(res.suggestedTrackerStatus).toBe('oa');
    expect(res.company).toBe('Razorpay');
    expect(res.role).toMatch(/Software Engineer Intern/i);
    expect(res.deadline).toMatch(/5 Jan 2027/i);
    expect(res.actionLinks).toEqual(['https://www.hackerrank.com/test/abc123']);
    expect(res.draftReply).toContain('Razorpay');
  });

  it('classifies interview invites and generates approval-required reply draft', () => {
    const res = analyzeHiringEmail({
      from: 'hr@cred.club',
      subject: 'Interview Invite — Backend Engineer',
      body: 'You are shortlisted for a technical interview on Google Meet on 8 Jan 2027 at 4:00 PM IST: https://meet.google.com/abc-defg-hij',
    });

    expect(res.category).toBe('interview_invite');
    expect(res.suggestedTrackerStatus).toBe('interview');
    expect(res.company).toBe('Cred');
    expect(res.actionLinks).toEqual(['https://meet.google.com/abc-defg-hij']);
    expect(res.draftReply).toMatch(/confirm my availability/i);
  });

  it('classifies rejections cleanly without auto-reply draft', () => {
    const res = analyzeHiringEmail({
      from: 'noreply@stripe.com',
      subject: 'Update on your application',
      body: 'Unfortunately, we are unable to move forward with your application and have decided to proceed with other candidates.',
    });

    expect(res.category).toBe('rejection');
    expect(res.suggestedTrackerStatus).toBe('rejected');
    expect(res.draftReply).toBeNull();
  });

  it('classifies offer letters correctly', () => {
    const res = analyzeHiringEmail({
      from: 'people@supabase.io',
      subject: 'Offer Letter — Frontend Engineer',
      body: 'Congratulations! We are pleased to offer you the position of Frontend Engineer. Please sign by 12 Jan 2027.',
    });

    expect(res.category).toBe('offer');
    expect(res.suggestedTrackerStatus).toBe('offer');
    expect(res.deadline).toMatch(/12 Jan 2027/i);
    expect(res.draftReply).toMatch(/extending the offer/i);
    expect(res.riskLevel).toBe('safe');
    expect(res.redFlags).toEqual([]);
  });

  it('flags registration fee / UPI scam emails as danger and suppresses reply draft', () => {
    const res = analyzeHiringEmail({
      from: 'hr.hiring2027@gmail.com',
      subject: 'Urgent Selection — Pay Registration Fee',
      body: 'Congratulations! You are selected. Please pay Rs 1500 refundable deposit via UPI within 2 hours to confirm your laptop and training fee.',
    });

    expect(res.riskLevel).toBe('danger');
    expect(res.redFlags.length).toBeGreaterThanOrEqual(2);
    expect(res.draftReply).toBeNull();
  });

  it('flags service bond and original document clauses as caution', () => {
    const res = analyzeHiringEmail({
      from: 'careers@examplecorp.in',
      subject: 'Offer Letter — Junior Developer',
      body: 'We are pleased to offer you the Junior Developer role. Note there is a 2-year bond with penalty of Rs 2,00,000 and you must submit original certificates on joining.',
    });

    expect(res.riskLevel).toBe('caution');
    expect(res.redFlags.some((f) => /bond/i.test(f))).toBe(true);
  });
});
