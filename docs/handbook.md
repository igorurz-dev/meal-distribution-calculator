# Galley Meals

Open [the public calculator](https://meal-distribution-calculator.pages.dev/) in a browser and select the number of carts. Enter regular-meal counts, cart capacities, and special meals, then choose **Calculate Distribution**. On the setup screen, **Rows** has two text fields for each cart pair and for **By Hand**. Enter a range such as `25–37` or `28–last`. The Service Plan shows this range in each applicable card. You can edit the rows for an individual cart there.

Use **Specify SPML** to optionally break a cart’s SPML total down by code. The window includes **Search meal code**, **Show selected only**, notes and a **Save** button. **Unspecified SPML** shows the difference between the total and the quantities assigned to codes, regardless of the active filter. Adding beyond the total asks whether to increase it, provided the cart has enough space. To decrease the total below the specified quantity, reduce the code quantities first. Tap the SPML count in the Service Plan to edit it there. The compact summary appears when at least one code is specified.

The plan stays in local storage. The QR code contains the site URL with a start-screen flag. Opening it on a device with an existing plan returns to the first screen with that device's values available. Reset requires confirmation. The form supports 1–200 carts and whole-number counts up to 999,999,999 per field.

## Handover Form

Switch from **Meal Count** to **Handover Form** using the tabs beneath the app name. Tap the minus or plus beside a beverage, or enter the quantity directly in its **Total** field. **Save Handover** stores the seven counts on the device. Leaving with edits offers **Save & Go Back**, **Discard & Go Back**, or **Cancel**. Discard clears the handover counts, and **Reset** also clears them after confirmation. Handover and Meal Count persist and reset independently.

## Distribution

For cart \(i\), available regular-meal capacity is \(s_i = c_i - p_i\), where \(c_i\) is tray capacity and \(p_i\) is the number of SPML. The calculator requests a correction if \(p_i > c_i\).

Let \(S = \sum_i s_i\) and \(M = \sum_j m_j\), where \(m_j\) is the regular-meal count for category \(j\). The calculator places \(A = \min(S, M)\) regular meals. It computes the cart quotas \(A s_i / S\) and category quotas \(A m_j / M\) and apportions each to integer margins with the largest-remainder method. Zero capacity or demand produces zero allocations.

For integer cart and category margins \(r_i\) and \(d_j\), the target cell is \(q_{ij} = r_i d_j / A\). After assigning each cell its floor, a minimum-cost flow places the remaining units. An eligible cell can increase by one. Its cost is proportional to \(1 - \{q_{ij}\}\), so the flow favors larger fractional remainders while keeping both margins exact. Free space is \(S - A\). Unallocated meals for category \(j\) are \(m_j - d_j\).

Meal Totals reports entered counts and shows unallocated counts explicitly when a cart plan cannot fit them all. Pie percentages use largest-remainder rounding over the regular meals. The supplied 25/50/50 example with cart capacities 40, 40, 25, and 25 yields 125 regular meals, 4 SPML, and 1 free space.

## Offline and updates

Visit the HTTPS site once online and allow it to finish loading. The service worker caches the application, including QR generation, cart art, and icons. Text uses the device's system fonts. Browser policies that disable service workers or clear site storage can prevent offline use or local retention. Installation is optional. Physical managed devices should be checked against their organization's browser policies.

On an iPhone, open the site in Safari and choose **Share → Add to Home Screen**, with **Open as Web App** enabled if Safari shows that option. Launch the **Galley Meals** icon while connected and let the first screen finish loading. Then enable Airplane Mode, reopen the app from its icon and check that a plan can be entered, calculated and reopened. Repeat the online launch on each device. The installed app opens in standalone mode without Safari's address bar.

The primary site is a Cloudflare Pages Direct Upload project. Run `npx wrangler pages deploy dist --project-name meal-distribution-calculator --branch main` from an authorized Cloudflare session. No build is required. The [crew QR](screenshots/qr.png) opens the permanent production address. The in-app share sheet generates its QR from the current site's address.

Edit the static files in `dist/`. If cached files change, increment the cache version in `dist/sw.js`. Commit and push to this repository's `main`, then deploy to Cloudflare Pages. To update the [original GitHub Pages address](https://igorurz-dev.github.io/meal-distribution-calculator/), publish the static subtree with `git subtree push --prefix dist origin gh-pages`. Each address keeps its own local plans and offline cache.

The [rollback tag](https://github.com/igorurz-dev/meal-distribution-calculator/tree/galley-before-spml-20261211) marks the previous production release. To roll back, check out that tag in a separate checkout and deploy its `dist/` to the same Cloudflare Pages project. Existing QR codes continue to point to the production hostname.

Run the allocation and browser checks:

```sh
npm ci
node --test tests/allocation.test.mjs
npx playwright install chromium webkit
npx playwright test
node tests/pwa-upgrade.mjs
```

The browser suite starts a local Python HTTP server. Set `GALLEY_BASE_URL` to test an existing deployment. Set `GALLEY_SCREENSHOTS` to a directory to save iPhone-emulated screenshots and a decodable QR crop.

The trolley, three meal icons and Service Plan aircraft are extracted from the supplied mockups. The cabin header is generated artwork based on the supplied visual brief. The application vendors the browser build of qrcode-generator 2.0.4, with its license header retained in `dist/qr.js`.
