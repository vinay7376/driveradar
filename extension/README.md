# DriveRadar Co-Pilot — Chrome Extension (MV3 Beta)

Real loadable Manifest V3 Chrome Extension that autofills **Greenhouse, Lever, Ashby, Workday, and Google Forms** with one click from your saved Master Profile — keeping final **Submit** under your control.

## Install Locally in Chrome (Developer Mode)
1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select the `extension/` folder inside your cloned `driveradar` repository (works on Windows, macOS, and Linux)
5. Click the DriveRadar extension icon, fill your Master Profile once (or import JSON from **Master Profile → Copy Extension JSON**), click **Save Vault**, then open any supported job portal and hit **1-Click Autofill**.

## Package for Chrome Web Store
Run from the repository root:
```bash
pnpm extension:pack
```
This validates `manifest.json` (MV3), syntax-checks `popup.js`, and creates `dist/driveradar-extension-mv3.zip`.

## Safety & Ethics
- Does **not** bypass CAPTCHAs, OTPs, or logins
- Does **not** auto-submit spam applications
- Highlights every filled field in green so you review before submitting
