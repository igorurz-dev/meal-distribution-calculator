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
- [Dark Special Meals editor](screenshots/07-spml.png)

## iPhone PWA update — 11 December 2026

Ten Playwright tests passed on the public GitHub Pages build across the five browser profiles. The update verified the standalone manifest and Safari metadata, the offline indicator after installation of the offline cache, and the indicator turning off while a required asset was missing and returning after its recovery. The suite also reopened the saved service plan and calculated again with networking disabled. iPhone Home Screen launch and Airplane Mode on a physical managed phone require an on-device check.

## Cloudflare Pages — 11 December 2026

The [permanent Cloudflare Pages site](https://meal-distribution-calculator.pages.dev/) served the release over HTTPS without sign-in. All four Playwright tests passed on the production address using iPhone/WebKit and Android/Chromium profiles. The tests decoded the [crew QR](screenshots/qr.png) to the production start screen, confirmed standalone metadata, reopened the saved plan offline, and checked that the indicator disappeared when a required cached resource was missing and returned after recovery. The screenshots above were captured on the new primary site.

## Rows and Special Meals — 11 December 2026

The allocation regression suite passed all 25,000 randomized cases. In a persistent iPhone 14 WebKit profile, the previous release reopened offline with the saved plan, stayed available after a required update resource returned an error, and then upgraded automatically when every resource was available. The original rows, meals, and SPML totals survived the upgrade.

The [rollback tag](https://github.com/igorurz-dev/meal-distribution-calculator/tree/galley-before-spml-20261211) points to the previous release. The original [crew QR](screenshots/qr.png) decodes to the existing Cloudflare production start screen.

The production browser checks covered two-part Rows, editing a saved plan offline, SPML counts and notes, and the optional totals summary. The last UI update retained the dark editor and added the live **Unspecified SPML** count. The count is independent of the search and selected-only filter.

## First opening and Service Plan aisle — 11 December 2026

Fresh iPhone 14 WebKit profiles opened the published site with no selected cart count. The start panel reached the visible viewport edge at 664 CSS pixels in Safari and 844 in the fullscreen profile. Reset ended 6 pixels above the Safari viewport edge and 34 pixels above the fullscreen edge, allowing for the simulated iPhone home-indicator inset. The test also expanded the Safari viewport to 710 pixels without leaving a strip below the panel.

The production check confirmed the gold Special meals per cart label, the plane marker centered above the stronger aisle divider, and movement in the Service Plan header. With reduced motion enabled, the flight animation stopped. The plan, row ranges, and aisle marker reopened offline.

## Handover Form — 11 December 2026

Playwright covered the seven beverage inputs, the zero floor, Save Handover, all three unsaved-exit choices, both reset choices, and saving while offline. The tests passed in iPhone 14 WebKit profiles with and without the Safari toolbar allowance and in a 320-pixel Chromium profile. The retained Meal Count and Handover values survived resetting the other feature. A separate upgrade exercise confirmed that a saved Meal Count plan survived a failed cache update and the subsequent successful update.

The production check opened [the original QR](screenshots/qr.png) on the original HTTPS address and verified offline reopening of both the counts and the beverage art. The PWA manifest remained byte-identical. [Meal Count tabs](screenshots/01-start.png) and [Handover Form](screenshots/08-handover.png) were captured in the fullscreen iPhone 14 profile. A physical managed iPhone was unavailable in this session.

## Mobile layout and alignment — 11 December 2026

On the production site, the opening panel reached the bottom of the emulated iPhone 14 display at both 390 × 664 in Safari and 390 × 844 in standalone mode, without vertical overflow. Reset remained above the bottom safe area. The Rows inputs were centered on the cart grid, the Service Plan showed its central dashed divider, and the SPML editor used **Save**. The published trolley and both installation icons matched the preceding release byte for byte.
