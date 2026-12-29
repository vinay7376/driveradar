import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AUTOFILL_MATCH_RULES,
  EXTENSION_VAULT_KEYS,
  exportExtensionVaultPayload,
} from '@/lib/autofill-matcher';
import { DEFAULT_PROFILE } from '@/lib/data';

describe('Chrome Extension MV3 parity with autofill-matcher', () => {
  it('keeps extension/popup.js matcher rules 1:1 synced with AUTOFILL_MATCH_RULES', () => {
    const popupJs = readFileSync(join(process.cwd(), 'extension', 'popup.js'), 'utf8');
    const blockMatch = popupJs.match(/const rules = \[([\s\S]*?)\];/);
    expect(blockMatch, 'Expected const rules = [...] inside extension/popup.js').not.toBeNull();

    const parsed: Array<{ key: string; source: string; flags: string }> = [];
    const entryRe = /\['([^']+)',\s*\/((?:\\.|[^/])+)\/([gimsuy]*)\]/g;
    let m: RegExpExecArray | null;
    while ((m = entryRe.exec(blockMatch![1])) !== null) {
      parsed.push({ key: m[1], source: m[2], flags: m[3] });
    }

    const expected = AUTOFILL_MATCH_RULES.map((r) => ({
      key: r.key,
      source: r.pattern.source,
      flags: r.pattern.flags,
    }));

    expect(parsed).toEqual(expected);
  });

  it('includes matching input ids in extension/popup.html for every FIELD_ID and matches EXTENSION_VAULT_KEYS', () => {
    const popupJs = readFileSync(join(process.cwd(), 'extension', 'popup.js'), 'utf8');
    const popupHtml = readFileSync(join(process.cwd(), 'extension', 'popup.html'), 'utf8');
    const idsMatch = popupJs.match(/const FIELD_IDS = \[([^\]]+)\];/);
    expect(idsMatch).not.toBeNull();

    const ids = Array.from(idsMatch![1].matchAll(/'([^']+)'/g)).map((m) => m[1]);
    expect(ids).toEqual([...EXTENSION_VAULT_KEYS]);

    for (const id of ids) {
      expect(popupHtml, `Missing id="${id}" in extension/popup.html`).toContain(`id="${id}"`);
    }

    const exported = exportExtensionVaultPayload(DEFAULT_PROFILE);
    expect(Object.keys(exported)).toEqual([...EXTENSION_VAULT_KEYS]);
    expect(exported.github).toMatch(/^https:\/\//);
    expect(exported.linkedin).toMatch(/^https:\/\//);
  });
});
