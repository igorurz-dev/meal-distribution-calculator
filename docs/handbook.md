# Meal Distribution Calculator

Open [the public calculator](https://igorurz-dev.github.io/meal-distribution-calculator/) in a browser and select the number of carts. Enter regular-meal counts, cart capacities, and special meals, then choose **Calculate Distribution**. Use **Rows** on the Service Plan to record seat rows.

The plan stays in local storage. The QR code contains the site URL with a start-screen flag. Opening it on a device with an existing plan returns to the first screen with that device's values available. Reset requires confirmation. The form supports 1–200 carts and whole-number counts up to 999,999,999 per field.

## Distribution

For cart \(i\), available regular-meal capacity is \(s_i = c_i - p_i\), where \(c_i\) is tray capacity and \(p_i\) is the number of SPML. The calculator requests a correction if \(p_i > c_i\).

Let \(S = \sum_i s_i\) and \(M = \sum_j m_j\), where \(m_j\) is the regular-meal count for category \(j\). The calculator places \(A = \min(S, M)\) regular meals. It computes the cart quotas \(A s_i / S\) and category quotas \(A m_j / M\) and apportions each to integer margins with the largest-remainder method. Zero capacity or demand produces zero allocations.

For integer cart and category margins \(r_i\) and \(d_j\), the target cell is \(q_{ij} = r_i d_j / A\). After assigning each cell its floor, a minimum-cost flow places the remaining units. An eligible cell can increase by one. Its cost is proportional to \(1 - \{q_{ij}\}\), so the flow favors larger fractional remainders while keeping both margins exact. Free space is \(S - A\). Unallocated meals for category \(j\) are \(m_j - d_j\).

Meal Totals reports entered counts and shows unallocated counts explicitly when a cart plan cannot fit them all. Pie percentages use largest-remainder rounding over the regular meals. The supplied 25/50/50 example with cart capacities 40, 40, 25, and 25 yields 125 regular meals, 4 SPML, and 1 free space.

## Offline and updates

Visit the HTTPS site once online and allow it to finish loading. The service worker caches the application, including QR generation, cart art, and icons. Text uses the device's system fonts. Browser policies that disable service workers or clear site storage can prevent offline use or local retention. Installation is optional. Physical managed devices should be checked against their organization's browser policies.

On an iPhone, open the site in Safari and choose **Share → Add to Home Screen**, with **Open as Web App** enabled if Safari shows that option. Launch the **Galley Meals** icon while connected and wait for **Ready for offline use** near the bottom of the page. Then enable Airplane Mode, reopen the app from its icon and check that a plan can be entered, calculated and reopened. Repeat the online launch on each device. The installed app opens in standalone mode without Safari's address bar.

Cloudflare Pages can deploy the existing `dist/` directory with no build command. For a Git-connected project select this repository, the `main` branch and `dist` as the build output directory. For a Direct Upload project, deploy the same directory with `npx wrangler pages deploy dist --project-name <project> --branch main` from an authorized Cloudflare session. The share sheet generates its QR from the origin on which the app is opened.

Edit the static files in `dist/`. If cached files change, increment the cache version in `dist/sw.js`. Commit and push to this repository's `main`, then publish the static subtree with `git subtree push --prefix dist origin gh-pages`. GitHub Pages serves the root of `gh-pages`. The browser picks up the new cache through the service worker lifecycle.

Run the allocation and browser checks:

```sh
npm ci
node --test tests/allocation.test.mjs
npx playwright install chromium webkit
npx playwright test
```

The browser suite starts a local Python HTTP server. Set `GALLEY_BASE_URL` to test an existing deployment. Set `GALLEY_SCREENSHOTS` to a directory to save iPhone-emulated screenshots and a decodable QR crop.

The trolley artwork is extracted from the supplied second mockup. The cabin header is generated artwork based on the supplied visual brief. The application vendors the browser build of qrcode-generator 2.0.4, with its license header retained in `dist/qr.js`.
