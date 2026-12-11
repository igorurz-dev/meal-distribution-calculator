# Verification — 11 December 2026

The [public site](https://igorurz-dev.github.io/meal-distribution-calculator/) served the tested version over HTTPS. GitHub Pages reported a successful build of `aca9ff428dad9a0490d0701581a7eb1c10532cd6`.

- Allocation tests passed the supplied meal and SPML example, capacity edge cases and 25,000 seeded randomized plans. The example yielded 125 regular meals, 4 SPML and 1 free tray space.
- Playwright passed five end-to-end runs on emulated Android, iPhone, iPad, desktop and a 320 CSS-pixel viewport. The runs covered navigation, cart selection and naming, category toggles, capacity validation, counting SPML, cancellation and confirmation of reset, calculated totals, shortages and horizontal overflow.
- Playwright decoded the visible QR code and opened the public start screen. Copy Link returned visible feedback and Share Link passed the same URL to the mocked system share API.
- After a first online visit, the same browser tests disabled networking, reloaded the plan, read the saved rows, and calculated again. Physical corporate devices and their browser policies were outside the test environment.

## Production screenshots

- [Cart selection](screenshots/01-start.png)
- [Distribution setup](screenshots/02-distribution.png)
- [Service Plan](screenshots/03-service-plan.png)
- [Cart naming](screenshots/04-rename.png)
- [Reset confirmation](screenshots/05-reset.png)
- [Share sheet](screenshots/06-share.png) and [QR image](screenshots/qr.png)
