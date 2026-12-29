/* DriveRadar Co-Pilot — MV3 Popup & Injected Autofill Script */

const FIELD_IDS = ['name', 'email', 'phone', 'city', 'batch', 'cgpa', 'college', 'github', 'linkedin', 'portfolio', 'expectedCtc', 'notice'];

function setStatus(message, isError = false) {
  const el = document.getElementById('status');
  if (!el) return;
  el.style.color = isError ? '#dc2626' : '#059669';
  el.textContent = message;
}

function readFormProfile() {
  const profile = {};
  for (const id of FIELD_IDS) {
    const input = document.getElementById(id);
    profile[id] = input ? input.value.trim() : '';
  }
  return profile;
}

function writeFormProfile(profile) {
  for (const id of FIELD_IDS) {
    const input = document.getElementById(id);
    if (input && typeof profile[id] === 'string') {
      input.value = profile[id];
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    chrome.storage.local.get(['driveradar_profile'], (res) => {
      if (res.driveradar_profile) writeFormProfile(res.driveradar_profile);
    });
  }

  document.getElementById('saveBtn')?.addEventListener('click', () => {
    const profile = readFormProfile();
    chrome.storage.local.set({ driveradar_profile: profile }, () => {
      setStatus('Master Profile saved locally in extension.');
    });
  });

  document.getElementById('importBtn')?.addEventListener('click', () => {
    const raw = document.getElementById('syncJson')?.value?.trim() ?? '';
    if (!raw) {
      setStatus('Paste the Extension JSON from DriveRadar first.', true);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setStatus('Invalid JSON format — expected a profile object.', true);
        return;
      }
      const clean = {};
      let importedCount = 0;
      for (const id of FIELD_IDS) {
        if (typeof parsed[id] === 'string' && parsed[id].trim()) {
          clean[id] = parsed[id].trim().slice(0, 300);
          importedCount += 1;
        }
      }
      if (importedCount === 0) {
        setStatus('No matching profile fields found in pasted JSON.', true);
        return;
      }
      writeFormProfile(clean);
      const merged = readFormProfile();
      chrome.storage.local.set({ driveradar_profile: merged }, () => {
        setStatus(`Synced ${importedCount} fields from DriveRadar!`);
      });
    } catch {
      setStatus('Could not parse JSON — copy again from Profile Vault.', true);
    }
  });

  document.getElementById('fillBtn')?.addEventListener('click', async () => {
    const profile = readFormProfile();
    chrome.storage.local.set({ driveradar_profile: profile });

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        setStatus('No active tab detected.', true);
        return;
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [profile],
        func: (prof) => {
          const rules = [
            ['email', /\b(e[\s_-]?mail|email address)\b/i],
            ['phone', /\b(phone|mobile|contact number|telephone|tel)\b/i],
            ['firstName', /\b(first[\s_-]?name|given[\s_-]?name|fname)\b/i],
            ['lastName', /\b(last[\s_-]?name|family[\s_-]?name|surname|lname)\b/i],
            ['name', /\b(full[\s_-]?name|your name|candidate name|legal name)\b|^name$/i],
            ['linkedin', /\b(linkedin|linked[\s_-]?in)\b/i],
            ['github', /\b(github|git[\s_-]?hub|code profile)\b/i],
            ['portfolio', /\b(portfolio|personal website|website|blog url)\b/i],
            ['cgpa', /\b(cgpa|gpa|percentage|grade point)\b/i],
            ['batch', /\b(graduation year|passing year|batch|pass[\s_-]?out)\b/i],
            ['college', /\b(college|university|school|institution|institute)\b/i],
            ['expectedCtc', /\b(expected ctc|expected salary|compensation|desired salary|ctc)\b/i],
            ['notice', /\b(notice period|availability|when can you join|start date)\b/i],
            ['city', /\b(current city|location|city|address)\b/i],
          ];

          const normalizeUrl = (u) => {
            if (!u) return '';
            return u.startsWith('http') ? u : `https://${u}`;
          };

          const parts = (prof.name || '').trim().split(/\s+/);
          const valueMap = {
            ...prof,
            firstName: parts[0] || prof.name || '',
            lastName: parts.slice(1).join(' '),
            github: normalizeUrl(prof.github),
            linkedin: normalizeUrl(prof.linkedin),
            portfolio: normalizeUrl(prof.portfolio),
          };

          const setNativeValue = (el, val) => {
            const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
              || Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
            if (setter) setter.call(el, val);
            else el.value = val;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.style.outline = '2px solid #059669';
            el.style.backgroundColor = '#f0fdf4';
          };

          const findLabel = (el) => {
            if (el.id) {
              const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
              if (lbl) return lbl.textContent || '';
            }
            const wrap = el.closest('label, .field, .form-group, [data-automation-id]');
            return wrap ? (wrap.textContent || '').slice(0, 120) : '';
          };

          const inputs = Array.from(document.querySelectorAll('input, textarea'));
          let count = 0;

          for (const el of inputs) {
            if (el.disabled || el.readOnly) continue;
            if (['hidden', 'submit', 'button', 'checkbox', 'radio', 'file'].includes(el.type)) continue;

            const hay = [
              findLabel(el),
              el.getAttribute('aria-label') || '',
              el.placeholder || '',
              el.name || '',
              el.id || '',
            ]
              .join(' ')
              .replace(/[_-]+/g, ' ');

            let key = null;
            if (el.type === 'email') key = 'email';
            else if (el.type === 'tel') key = 'phone';
            else {
              for (const [k, rx] of rules) {
                if (rx.test(hay)) {
                  key = k;
                  break;
                }
              }
            }

            if (key && valueMap[key]) {
              setNativeValue(el, valueMap[key]);
              count += 1;
            }
          }

          return count;
        },
      });

      const filled = results?.[0]?.result ?? 0;
      setStatus(filled > 0 ? `Filled ${filled} fields! Review & click Submit.` : 'No matching form fields found on this page.');
    } catch {
      setStatus('Cannot autofill on this restricted page.', true);
    }
  });
});
