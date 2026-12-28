import { detectCity, extractSkills } from './parser';
import type { MasterProfile } from './types';

export interface ParsedResumeFields {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  batch?: string;
  cgpa?: string;
  github?: string;
  linkedin?: string;
  skills: string[];
  detectedProjectTitles: string[];
  confidenceNote: string;
}

/**
 * Extracts structured Master Profile fields from plain-text resume content.
 * Designed for transparent review-before-apply onboarding (zero blind overwrites).
 */
export function parseResumeText(rawText: string): ParsedResumeFields {
  const text = rawText.trim();
  if (text.length < 20) {
    throw new Error('Resume text is too short — paste or upload your full resume text.');
  }

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0];
  const phone = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\+\d{1,3}[\s-]?\d{7,12}\b/)?.[0];
  const github = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i)?.[0]?.replace(/^https?:\/\//i, '');
  const linkedin = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i)?.[0]?.replace(/^https?:\/\//i, '');
  const cgpaMatch = text.match(/(?:CGPA|GPA)\s*[:\-]?\s*(\d(?:\.\d{1,2})?(?:\s*\/\s*(?:10|4))?)/i);
  const batchMatch = text.match(/\b(2024|2025|2026|2027|2028)\b/);

  // Heuristic for name: first clean short alphabetic line that isn't a heading/email/URL.
  const firstCandidate = lines.slice(0, 4).find(
    (l) =>
      !l.includes('@') &&
      !/http|github|linkedin|resume|curriculum|summary|education|skills|projects/i.test(l) &&
      /^[A-Za-z][A-Za-z\s.]{2,40}$/.test(l)
  );

  const skills = extractSkills(text);
  const hasCityHint = /\b(bengaluru|bangalore|hyderabad|pune|noida|gurugram|gurgaon|delhi|chennai|mumbai|indore|jaipur)\b/i.test(text);
  const city = hasCityHint ? detectCity(text) : undefined;

  // Detect probable project headings beneath a "Projects" section.
  const projIdx = lines.findIndex((l) => /^projects?\b/i.test(l));
  const detectedProjectTitles: string[] = [];
  if (projIdx >= 0) {
    for (let i = projIdx + 1; i < Math.min(lines.length, projIdx + 16); i += 1) {
      const line = lines[i];
      if (/^(education|experience|skills|certifications|achievements)\b/i.test(line)) break;
      if (line.startsWith('-') || line.startsWith('•') || line.startsWith('*')) continue;
      if (line.length >= 4 && line.length <= 72 && /^[A-Z]/.test(line)) {
        detectedProjectTitles.push(line.replace(/\s*\|.*$/, '').trim());
      }
      if (detectedProjectTitles.length >= 4) break;
    }
  }

  const foundCount = [firstCandidate, email, phone, github, linkedin, cgpaMatch?.[1], batchMatch?.[1]].filter(Boolean).length;
  const confidenceNote =
    foundCount >= 4
      ? `High confidence (${foundCount}/7 core fields + ${skills.length} skills detected). Review before applying.`
      : `Partial match (${foundCount}/7 core fields + ${skills.length} skills detected). Check missing fields manually.`;

  return {
    name: firstCandidate,
    email,
    phone,
    city,
    batch: batchMatch?.[1],
    cgpa: cgpaMatch?.[1],
    github,
    linkedin,
    skills,
    detectedProjectTitles,
    confidenceNote,
  };
}

export function mergeParsedIntoProfile(
  current: MasterProfile,
  parsed: ParsedResumeFields
): MasterProfile {
  const existingLower = new Set(current.skills.map((s) => s.toLowerCase()));
  const newSkills = parsed.skills.filter((s) => !existingLower.has(s.toLowerCase()));

  return {
    ...current,
    name: parsed.name ?? current.name,
    email: parsed.email ?? current.email,
    phone: parsed.phone ?? current.phone,
    city: parsed.city ?? current.city,
    batch: parsed.batch ?? current.batch,
    cgpa: parsed.cgpa ?? current.cgpa,
    github: parsed.github ?? current.github,
    linkedin: parsed.linkedin ?? current.linkedin,
    skills: [...current.skills, ...newSkills],
  };
}
