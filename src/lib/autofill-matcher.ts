import type { MasterProfile } from './types';

export type ProfileFieldKey =
  | 'firstName'
  | 'lastName'
  | 'name'
  | 'email'
  | 'phone'
  | 'city'
  | 'college'
  | 'batch'
  | 'cgpa'
  | 'github'
  | 'linkedin'
  | 'portfolio'
  | 'expectedCtc'
  | 'notice';

export interface FormFieldDescriptor {
  name?: string;
  id?: string;
  placeholder?: string;
  label?: string;
  ariaLabel?: string;
  type?: string;
}

export const AUTOFILL_MATCH_RULES: Array<{ key: ProfileFieldKey; pattern: RegExp }> = [
  { key: 'email', pattern: /\b(e[\s_-]?mail|email address)\b/i },
  { key: 'phone', pattern: /\b(phone|mobile|contact number|telephone|tel)\b/i },
  { key: 'firstName', pattern: /\b(first[\s_-]?name|given[\s_-]?name|fname)\b/i },
  { key: 'lastName', pattern: /\b(last[\s_-]?name|family[\s_-]?name|surname|lname)\b/i },
  { key: 'name', pattern: /\b(full[\s_-]?name|your name|candidate name|legal name)\b|^name$/i },
  { key: 'linkedin', pattern: /\b(linkedin|linked[\s_-]?in)\b/i },
  { key: 'github', pattern: /\b(github|git[\s_-]?hub|code profile)\b/i },
  { key: 'portfolio', pattern: /\b(portfolio|personal website|website|blog url)\b/i },
  { key: 'cgpa', pattern: /\b(cgpa|gpa|percentage|grade point)\b/i },
  { key: 'batch', pattern: /\b(graduation year|passing year|batch|pass[\s_-]?out)\b/i },
  { key: 'college', pattern: /\b(college|university|school|institution|institute)\b/i },
  { key: 'expectedCtc', pattern: /\b(expected ctc|expected salary|compensation|desired salary|ctc)\b/i },
  { key: 'notice', pattern: /\b(notice period|availability|when can you join|start date)\b/i },
  { key: 'city', pattern: /\b(current city|location|city|address)\b/i },
];

export function matchFieldToProfileKey(field: FormFieldDescriptor): ProfileFieldKey | null {
  if (field.type === 'email') return 'email';
  if (field.type === 'tel') return 'phone';

  const haystack = [field.label, field.ariaLabel, field.placeholder, field.name, field.id]
    .filter(Boolean)
    .join(' ')
    .replace(/[_-]+/g, ' ')
    .trim();

  if (!haystack) return null;

  for (const rule of AUTOFILL_MATCH_RULES) {
    if (rule.pattern.test(haystack)) {
      return rule.key;
    }
  }
  return null;
}

export function getProfileValueForKey(profile: MasterProfile, key: ProfileFieldKey): string {
  const parts = profile.name.trim().split(/\s+/);
  switch (key) {
    case 'firstName':
      return parts[0] ?? profile.name;
    case 'lastName':
      return parts.slice(1).join(' ');
    case 'name':
      return profile.name;
    case 'email':
      return profile.email;
    case 'phone':
      return profile.phone;
    case 'city':
      return profile.city;
    case 'college':
      return profile.college;
    case 'batch':
      return profile.batch;
    case 'cgpa':
      return profile.cgpa;
    case 'github':
      return profile.github.startsWith('http') ? profile.github : `https://${profile.github}`;
    case 'linkedin':
      return profile.linkedin.startsWith('http') ? profile.linkedin : `https://${profile.linkedin}`;
    case 'portfolio':
      return profile.portfolio ? (profile.portfolio.startsWith('http') ? profile.portfolio : `https://${profile.portfolio}`) : '';
    case 'expectedCtc':
      return profile.expectedCtc;
    case 'notice':
      return profile.notice;
  }
}

export function planAutofill(
  fields: FormFieldDescriptor[],
  profile: MasterProfile
): Array<{ index: number; key: ProfileFieldKey; value: string }> {
  const plan: Array<{ index: number; key: ProfileFieldKey; value: string }> = [];
  fields.forEach((field, index) => {
    const key = matchFieldToProfileKey(field);
    if (!key) return;
    const value = getProfileValueForKey(profile, key);
    if (!value) return;
    plan.push({ index, key, value });
  });
  return plan;
}

export const EXTENSION_VAULT_KEYS = [
  'name',
  'email',
  'phone',
  'city',
  'batch',
  'cgpa',
  'college',
  'github',
  'linkedin',
  'portfolio',
  'expectedCtc',
  'notice',
] as const;

export function exportExtensionVaultPayload(profile: MasterProfile): Record<string, string> {
  return {
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    city: profile.city,
    batch: profile.batch,
    cgpa: profile.cgpa,
    college: profile.college,
    github: getProfileValueForKey(profile, 'github'),
    linkedin: getProfileValueForKey(profile, 'linkedin'),
    portfolio: getProfileValueForKey(profile, 'portfolio'),
    expectedCtc: profile.expectedCtc,
    notice: profile.notice,
  };
}
