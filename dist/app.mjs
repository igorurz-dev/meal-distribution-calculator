import { apportion, distribute } from './allocation.mjs';
import { specialMealBreakdown, specialMealCodes, specifiedMeals } from './special-meals.mjs';
import { beverageIcon, createHandover, renderHandover } from './handover.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const key = 'galley-meal-plan-v1';
const maxNumber = 999999999;
const maxCarts = 200;
const handover = createHandover(() => localStorage);
let handoverOpen = false;
const initial = () => ({ page: 1, count: 0, carts: [], hand: null, meals: [0, 0, 0], fish: false, sweet: false, rowRanges: {} });
let state = initial();
try {
  state = JSON.parse(localStorage.getItem(key)) || state;
} catch {}
state.rowRanges ??= {};
const shareUrl = new URL('./', import.meta.url);
shareUrl.searchParams.set('open', 'start');
if (new URLSearchParams(location.search).get('open') === 'start') state.page = 1;

const labels = {
  chicken: ['Chicken', '🍗', '#e99b10'],
  beef: ['Beef', '🥩', '#da203b'],
  fish: ['Fish', '🐟', '#2389cb'],
  veg: ['Vegetarian', '🍃', '#408d27'],
  sweet: ['Sweet Option', '🧁', '#d94981'],
};
const categories = () => [labels.chicken, labels[state.fish ? 'fish' : 'beef'], labels[state.sweet ? 'sweet' : 'veg']];
const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const cartImage = '<img class="trolley" src="./cart.webp" alt="">';
const button = (action, content, classes = '', extra = '') =>
  '<button type="button" class="' + classes + '" data-action="' + action + '" ' + extra + '>' + content + '</button>';
const number = (name, field, value, maximum = maxNumber, extra = '') =>
  '<input type="text" inputmode="numeric" pattern="[0-9]*" aria-label="' + name +
  '" maxlength="' + String(maximum).length + '" data-max="' + maximum + '" data-field="' + field +
  '" value="' + (value ?? '') + '" ' + extra + '>';
const icon = name => '<span class="symbol" aria-hidden="true">' + name + '</span>';
const mealArtwork = { Chicken: 'chicken', Beef: 'beef', Vegetarian: 'leaf' };
const mealIcon = (name, fallback, accessible = false) => '<span class="meal-icon ' +
  (mealArtwork[name] || '') + '"' + (accessible ? ' role="img" aria-label="' + name + '"' : ' aria-hidden="true"') +
  '>' + (mealArtwork[name] ? '' : fallback) + '</span>';
const chevron = '<span class="chevron" aria-hidden="true"></span>';
const newCart = name => ({ name, capacity: 40, special: 0, rows: '' });
const cartAt = id => id === 'hand' ? state.hand : state.carts[Number(id)];
const activeCarts = () => [...state.carts.slice(0, state.count - state.count % 2), ...(state.count % 2 ? [state.hand] : [])];
const rowGroup = id => id === 'hand' ? 'hand' : 'pair-' + Math.floor(Number(id) / 2);

function rowRange(id, name) {
  const group = rowGroup(id);
  const [from = '', to = ''] = state.rowRanges[group] ?? [];
  const endpoint = (value, position, label) =>
    '<input type="text" maxlength="24" spellcheck="false" autocomplete="off" autocapitalize="off" data-field="row-range"' +
    ' data-id="' + group + '" data-position="' + position + '" aria-label="Rows ' + label + ' ' + escape(name) +
    '" placeholder="' + label + '" value="' + escape(value) + '">';
  return '<div class="row-range"><span>Rows</span><div class="row-range-inputs">' +
    endpoint(from, 0, 'from') + '<span aria-hidden="true">–</span>' + endpoint(to, 1, 'to') + '</div></div>';
}

function rowsFor(cart, id) {
  if (cart.overrideRows || cart.rows) return cart.rows;
  return (state.rowRanges[rowGroup(id)] ?? []).filter(Boolean).join('–');
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {}
}

function setCount(count) {
  state.count = count;
  while (state.carts.length < count - count % 2) {
    const i = state.carts.length;
    state.carts.push(newCart((i % 2 ? 'R' : 'L') + (Math.floor(i / 2) + 1)));
  }
  if (count % 2) state.hand ??= newCart('By Hand');
}

function go(page) {
  state.page = page;
  save();
  render();
  window.scrollTo(0, 0);
}

function header() {
  const date = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date()).toUpperCase();
  const brand = '<div class="brand"><h1>Galley Meals</h1><p>The app made from crew to crew</p></div>';
  return '<header class="masthead"><div class="topline">' +
    (state.page === 1 && !handoverOpen
      ? '<p class="greeting">Hello, Galley Operator!</p>'
      : button('back', icon('‹') + ' Back', 'back')) +
    (handoverOpen ? brand : '') +
    '<button class="share" type="button" data-action="share"><span class="qr-glyph" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
    '<span class="share-label"><i class="share-arrow" aria-hidden="true"></i>Share to others</span></button></div>' +
    (state.page === 1 && !handoverOpen ? brand : '') +
    (state.page === 3 ? '<div class="plan-title"><h1>Service Plan</h1><span class="plane" aria-hidden="true"></span><time>' + date + '</time></div>' : '') +
    '</header>';
}

function toolTabs() {
  return '<nav class="tool-tabs" aria-label="Galley tools">' +
    button('meal-count-tab', cartImage + 'Meal Count', '', 'aria-pressed="' + !handoverOpen + '"') +
    button('handover-tab', beverageIcon(0) + 'Handover Form', '', 'aria-pressed="' + handoverOpen + '"') +
    '</nav>';
}

function countPicker() {
  return '<div class="presets">' + [2, 4, 6, 8].map(count =>
    button('preset', cartImage + '<strong>' + count + '</strong>', 'preset',
      'data-count="' + count + '" aria-pressed="' + (count === state.count) + '"')).join('') +
    '</div><p class="divider">Or enter a custom number</p><div class="stepper count-stepper">' +
    button('count-minus', '−', '', 'aria-label="Fewer carts"') +
    number('Number of carts', 'count', state.count || '', maxCarts, 'placeholder="0"') +
    button('count-plus', '+', '', 'aria-label="More carts"') + '</div>';
}

function resetButton() {
  return button('reset', icon('⟳') + (state.page === 3 ? 'Reset and Start Again' : 'Reset'), 'outline wide');
}

function start() {
  return '<section class="panel start-panel"><div class="hero-cart">' + cartImage + '</div>' +
    '<h2>How many carts<br>do you have?</h2><p>Choose a common number or enter your own.</p>' +
    countPicker() + '<p class="hint">Tap a number to begin</p>' +
    button('continue', 'Continue ' + icon('→'), 'primary wide') + resetButton() + '</section>';
}

function mealForm() {
  return '<section class="panel meal-form"><h2>Total Regular Meals</h2><div class="meal-fields">' +
    categories().map(([name, emoji, color], index) => {
      const flip = (arrow, direction) => index ? button('flip', arrow, 'flip',
        'data-id="' + index + '" aria-label="' + direction + ' option for ' + name + '"') : '';
      return '<div class="meal-field"><div class="meal-label">' + flip('‹', 'Previous') +
        '<span style="--meal:' + color + '">' + mealIcon(name, emoji) + escape(name) + '</span>' + flip('›', 'Next') +
        '</div>' + number(name + ' meals', 'meal', state.meals[index], maxNumber, 'data-id="' + index + '"') + '</div>';
    }).join('') + '</div></section>';
}

function card(cart, id, plan) {
  const nameClass = id !== 'hand' && Number(id) % 2 ? 'cart-name right-cart-name' : 'cart-name';
  const name = button('rename', escape(cart.name) + chevron, nameClass, 'data-id="' + id + '"');
  const hand = id === 'hand' ? ' hand' : '';
  if (plan) {
    return '<article class="panel plan-card' + hand + '"><div class="cart-heading">' + cartImage + name +
      button('edit-spml', cart.special + ' SPML', 'spml', 'data-id="' + id + '" aria-label="Edit SPML for ' + escape(cart.name) + '"') + '</div>' +
      '<label class="rows">Rows <input aria-label="Rows for ' + escape(cart.name) +
      '" type="text" maxlength="100" data-field="rows" data-id="' + id + '" value="' + escape(rowsFor(cart, id)) + '"></label>' +
      '<div class="cart-meals">' + categories().map(([meal, emoji], j) =>
        '<div>' + mealIcon(meal, emoji, true) + '<strong>' + plan[j] + '</strong></div>').join('') +
      '</div>' + specialDetails(cart) + '</article>';
  }
  const extra = 'data-id="' + id + '"';
  const capacity = '<label class="capacity">Tray capacity' +
    number('Tray capacity for ' + escape(cart.name), 'capacity', cart.capacity, maxNumber, extra) + '</label>';
  const step = (action, sign, label) => button(action, sign, '', extra + ' aria-label="' + label + ' for ' + escape(cart.name) + '"');
  return '<article class="cart-edit' + hand + '">' + cartImage + '<div class="cart-config">' + name + capacity +
    '<div class="special"><span class="special-label">Special meals per cart</span><div class="stepper">' + step('special-minus', '−', 'Fewer special meals') +
    '<output>' + cart.special + '</output>' + step('special-plus', '+', 'More special meals') + '</div></div>' +
    '</div>' + button('edit-spml', 'Specify SPML <span class="specified-count">' + spmlCount(cart) + '</span>' + chevron,
      'specify-spml', extra + ' aria-label="Specify SPML for ' + escape(cart.name) + '"') +
    '<p class="cart-warning" role="alert" hidden></p></article>';
}

function cartGrid(result) {
  const carts = activeCarts();
  const cards = carts.map((cart, index) => {
    const hand = state.count % 2 && index === carts.length - 1;
    const id = hand ? 'hand' : index;
    const range = !result && index > 0 && (hand || index % 2 === 0)
      ? rowRange(id, hand ? cart.name : cart.name + ' and ' + carts[index + 1].name) : '';
    return range + card(cart, id, result?.[index]);
  });
  return '<div class="cart-grid">' + cards.join('') + '</div>';
}

function setup() {
  const [first, second] = activeCarts();
  const firstRange = second ? rowRange(0, first.name + ' and ' + second.name) : rowRange('hand', first.name);
  return mealForm() + '<section class="panel cart-panel">' +
    button('change-count', icon('🛒') + 'Carts: ' + state.count + chevron, 'count-badge') +
    '<div class="side-labels"><span>Left Side (L)</span><b class="cabin-plane" aria-hidden="true"></b><span>Right Side (R)</span></div>' +
    firstRange +
    cartGrid() + '</section>' +
    '<p id="validation" class="validation" role="alert" hidden></p>' +
    button('calculate', '<span class="calculator-icon" aria-hidden="true"></span>Calculate Distribution' + icon('→'), 'wide primary') + resetButton();
}

function totals(allocation) {
  const { unallocated, free } = allocation;
  const regular = state.meals.reduce((sum, value) => sum + value, 0);
  const special = activeCarts().reduce((sum, cart) => sum + cart.special, 0);
  const percentages = apportion(100, state.meals);
  let offset = 0;
  const segments = categories().map(([, , color], i) => {
    const end = offset + percentages[i];
    const segment = color + ' ' + offset + '% ' + end + '%';
    offset = end;
    return segment;
  });
  offset = 0;
  const sliceLabels = percentages.map(percent => {
    const angle = (offset + percent / 2) * 2 * Math.PI / 100;
    offset += percent;
    if (percent < 12) return '';
    return '<span style="left:' + (50 + 29 * Math.sin(angle)) + '%;top:' +
      (50 - 29 * Math.cos(angle)) + '%">' + percent + '%</span>';
  }).join('');
  const legend = categories().map(([name, emoji, color], i) =>
    '<li style="--meal:' + color + '">' + mealIcon(name, emoji) + '<b>' + name + '</b><strong>' +
    state.meals[i] + '</strong><span>' + percentages[i] + '%</span></li>').join('');
  const summary = (symbol, label, value, classes = '') =>
    '<li class="' + classes + '">' + icon(symbol) + '<span>' + label + '</span><strong>' + value + '</strong></li>';
  const shortage = categories().map(([name], i) => unallocated[i] ? summary('!', 'Unallocated ' + name, unallocated[i]) : '').join('');
  return '<section class="panel totals"><h2>Meal Totals</h2><div class="totals-top"><div class="pie" aria-hidden="true"' +
    (regular ? ' style="background:conic-gradient(' + segments.join(',') + ')"' : '') +
    '>' + sliceLabels + '</div><ul class="legend">' + legend + '</ul></div><ul class="summary">' +
    summary('🍴', 'Regular meals', regular) + summary('☆', 'Special meals (SPML)', special) +
    summary('🍽️', 'All meals', regular + special, 'all-meals') +
    (free ? summary('＋', 'Free tray spaces', free) : '') + shortage + '</ul>' +
    (regular ? '<p>Percentages are rounded to whole numbers and add up to 100%.</p>' : '') + '</section>';
}

function spmlCount(cart) {
  const specified = specifiedMeals(cart);
  return specified ? specified + '/' + cart.special : '';
}

function breakdownItems({ totals, unspecified }) {
  return [...totals].map(([code, count]) => '<li>' + count + ' × ' + escape(code) + '</li>').join('') +
    (unspecified ? '<li>' + unspecified + ' Unspecified</li>' : '');
}

function specialDetails(cart) {
  if (!specifiedMeals(cart) && !cart.notes && !cart.unspecifiedNotes?.length) return '';
  const breakdown = breakdownItems(specialMealBreakdown([cart]));
  return '<div class="special-details">' + (breakdown ? '<ul>' + breakdown + '</ul>' : '') +
    (cart.notes ? '<p>' + escape(cart.notes) + '</p>' : '') +
    (cart.unspecifiedNotes ?? []).map(note => '<p><strong>Unspecified SPML:</strong> ' + escape(note) + '</p>').join('') + '</div>';
}

function specialSummary(carts) {
  const breakdown = specialMealBreakdown(carts);
  return breakdown.totals.size ? '<section class="panel totals special-summary"><h2>Special Meals Summary</h2><ul>' +
    breakdownItems(breakdown) + '</ul></section>' : '';
}

let calculated;
function render() {
  let content;
  if (handoverOpen) {
    content = renderHandover(handover.counts, button, number);
  } else if (state.page === 3) {
    const carts = activeCarts();
    const signature = JSON.stringify([state.meals, carts.map(cart => [cart.capacity, cart.special])]);
    if (signature !== calculated?.signature) {
      calculated = { signature, allocation: distribute(state.meals, carts) };
    }
    const { allocation } = calculated;
    const divider = carts.length > 1
      ? '<div class="plan-divider" aria-hidden="true"><span class="cabin-plane"></span></div>' : '';
    content = divider +
      cartGrid(allocation.result) + totals(allocation) + specialSummary(carts) + resetButton();
  } else {
    content = state.page === 2 ? setup() : start();
  }
  app.dataset.page = handoverOpen ? 'handover' : state.page;
  app.innerHTML = header() + (state.page === 1 ? toolTabs() : '') + '<div class="content">' + content + '</div>';
}

function showDialog(title, html, centered = false, sheetClass = '') {
  dialog.className = centered ? 'center-dialog' : ('sheet ' + sheetClass).trimEnd();
  dialog.innerHTML = '<div class="dialog-heading"><h2 id="dialog-title">' + title + '</h2>' +
    (centered ? '' : button('close', '×', 'close', 'aria-label="Close"')) + '</div>' + html;
  dialog.showModal();
}

function share() {
  const qr = window.qrcode(0, 'M');
  qr.addData(shareUrl.href);
  qr.make();
  showDialog('Share the Calculator', '<div class="share-intro">' + cartImage +
    '<p>Let others quickly open this tool by scanning the QR code.</p></div>' +
    '<div class="qr-image">' + qr.createSvgTag({ cellSize: 5, margin: 20, scalable: true, alt: 'QR code for the calculator' }) + '</div>' +
    '<div class="dialog-actions">' + button('copy', icon('↗') + 'Copy Link', 'outline') +
    button('native-share', icon('↑') + 'Share Link', 'outline') + '</div>' +
    button('install-app', 'Add to Home Screen', 'outline install-app wide') +
    '<p id="share-status" role="status" hidden></p>', false, 'share-sheet');
}

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});

function showInstallInstructions() {
  const steps = [
    ['menu', 'Tap the Page Menu', 'Look for the three dots in the Safari toolbar.'],
    ['share', 'Tap Share', 'If Share is already in the toolbar, tap it there.'],
    ['more', 'Tap View More if shown', 'Scroll down to see the full list of actions.'],
    ['home', 'Tap Add to Home Screen', 'Turn on Open as Web App if shown, then tap Add.'],
  ];
  showDialog('Add to Home Screen', '<ol class="install-steps">' +
    steps.map(([icon, title, detail]) => '<li><span class="install-icon ' + icon + '" aria-hidden="true"></span>' +
      '<div><strong>' + title + '</strong><p>' + detail + '</p></div></li>').join('') + '</ol>' +
    button('share', 'Back to QR code', 'outline wide'), false, 'install-sheet');
  dialog.querySelector('.close').focus();
}

let specialCartId;
let orderedSpecialCodes;
const selectedThroughSearch = new Set();

function showSpecialMeals(id) {
  specialCartId = id;
  const cart = cartAt(id);
  orderedSpecialCodes = [...new Set([...specialMealCodes, ...Object.keys(cart.details ?? {})])];
  orderedSpecialCodes.sort((left, right) => Number(Boolean(cart.details?.[right])) - Number(Boolean(cart.details?.[left])));
  selectedThroughSearch.clear();
  const countButton = (action, mark, label) => button(action, mark, '', 'aria-label="' + label + '"');
  showDialog('Special Meals — ' + escape(cart.name),
    '<div class="spml-sheet-header"><strong id="spml-progress" aria-live="polite"></strong>' +
    '<div class="stepper" aria-label="Total SPML">' +
    countButton('spml-total-minus', '−', 'Decrease total SPML') + '<output id="spml-total"></output>' +
    countButton('spml-total-plus', '+', 'Increase total SPML') + '</div></div>' +
    '<div class="spml-notice" hidden><p role="alert"></p></div>' +
    '<div class="spml-filters"><div class="spml-search"><span aria-hidden="true"></span><input type="search" aria-label="Search meal code" placeholder="Search meal code" data-field="spml-search" autocomplete="off">' +
    button('spml-clear-search', 'Clear', 'spml-clear-search', 'aria-label="Clear search"') + '</div>' +
    '<label><input type="checkbox" data-field="spml-filter"> Show selected only</label></div>' +
    '<div id="spml-codes" class="spml-codes"></div>' +
    '<label class="spml-notes">Additional notes<textarea maxlength="500" data-field="spml-notes" enterkeyhint="done" rows="2">' +
    escape(cart.notes ?? '') + '</textarea></label>' +
    '<div class="spml-unassigned">Unspecified SPML <output id="spml-unassigned" aria-label="Unspecified SPML"></output>' +
    button('spml-add-more', 'Add more', 'spml-add-more', 'aria-label="Add more unspecified special meals"') + '</div>' +
    '<ul class="spml-unspecified-notes" hidden></ul>' + button('close', 'Save', 'primary wide'));
  dialog.classList.add('spml-sheet');
  renderSpecialMeals();
}

function renderSpecialMeals() {
  const cart = cartAt(specialCartId);
  const specified = specifiedMeals(cart);
  dialog.querySelector('#spml-progress').textContent = specified + '/' + cart.special + ' specified';
  dialog.querySelector('#spml-total').textContent = cart.special;
  dialog.querySelector('#spml-unassigned').textContent = cart.special - specified;
  const search = dialog.querySelector('[data-field=spml-search]').value.trim().toUpperCase();
  const selected = dialog.querySelector('[data-field=spml-filter]').checked;
  const notes = dialog.querySelector('.spml-unspecified-notes');
  notes.innerHTML = (cart.unspecifiedNotes ?? []).map((note, index) => '<li><span>' + escape(note) + '</span>' +
    button('spml-delete-note', 'Delete', 'spml-delete-note', 'data-id="' + index + '" aria-label="Delete unspecified meal ' + (index + 1) + '"') + '</li>').join('');
  notes.hidden = !cart.unspecifiedNotes?.length;
  const shown = orderedSpecialCodes.filter(code => code.includes(search) && (!selected || cart.details?.[code]));
  dialog.querySelector('#spml-codes').innerHTML = shown.length ? shown.map(code => {
    const control = (action, mark, verb) => button(action, mark, '',
      'data-code="' + code + '" aria-label="' + verb + ' ' + code + '"');
    const quantity = cart.details?.[code] ?? 0;
    const rowClass = quantity > 0 ? 'spml-code has-quantity' : 'spml-code';
    return '<div class="' + rowClass + '"><b>' + code + '</b><div class="stepper">' +
      control('spml-code-minus', '−', 'Fewer') + '<output aria-label="' + code + ' quantity">' +
      quantity + '</output>' + control('spml-code-plus', '+', 'More') + '</div></div>';
  }).join('') : '<p class="spml-empty">No matching codes.</p>';
}

function specialNotice(text) {
  const notice = dialog.querySelector('.spml-notice');
  notice.querySelector('p').textContent = text;
  notice.hidden = !text;
}

function changeSpecialTotal(cart, step, note = '') {
  const total = cart.special + step;
  if (total < 0) return '';
  if (total < specifiedMeals(cart) + (cart.unspecifiedNotes?.length ?? 0)) return cart.unspecifiedNotes?.length
    ? 'The total must cover selected codes and saved unspecified notes.'
    : 'Reduce the specified quantities before lowering total SPML.';
  if (step > 0 && total > cart.capacity) return 'Special meals cannot exceed tray capacity.';
  cart.special = total;
  if (note) {
    (cart.unspecifiedNotes ??= []).push(note);
    cart.notes = '';
  }
  save();
  return '';
}

function changeSpecialCode(code, step) {
  const cart = cartAt(specialCartId);
  const previous = cart.details?.[code] ?? 0;
  const quantity = Math.max(0, previous + step);
  specialNotice('');
  if (quantity === previous) return;
  if (step > 0 && specifiedMeals(cart) + (cart.unspecifiedNotes?.length ?? 0) >= cart.special) {
    if (cart.special >= cart.capacity) {
      specialNotice('Special meals cannot exceed tray capacity.');
      return;
    }
    cart.special++;
    cart.autoSpecial ??= {};
    cart.autoSpecial[code] = (cart.autoSpecial[code] ?? 0) + 1;
  } else if (step < 0 && cart.autoSpecial?.[code]) {
    cart.special--;
    if (--cart.autoSpecial[code] === 0) delete cart.autoSpecial[code];
  }
  cart.details ??= {};
  if (step > 0 && dialog.querySelector('[data-field=spml-search]').value.trim()) selectedThroughSearch.add(code);
  if (quantity) cart.details[code] = quantity;
  else delete cart.details[code];
  save();
  renderSpecialMeals();
}

let renameId;
function rename(id) {
  renameId = id;
  const names = ['L1', 'R1', 'L2', 'R2', 'L3', 'R3', 'L4', 'R4', 'L5', 'R5',
    'L3A', 'R3A', 'L4A', 'R4A', 'L5A', 'R5A', 'By Hand'];
  showDialog('Name for cart ' + (id === 'hand' ? state.count : Number(id) + 1),
    '<div class="name-options">' + names.map(name => button('pick-name', name, '', 'data-name="' + name + '"')).join('') +
    '</div><form id="name-form"><input aria-label="Other name" placeholder="Other name" required maxlength="40">' +
    '<button class="primary">SET</button></form>');
}

function applyName(name) {
  if (!name.trim()) return;
  cartAt(renameId).name = name.trim();
  save();
  dialog.close();
  render();
}

async function copyLink() {
  const status = document.querySelector('#share-status');
  try {
    await navigator.clipboard.writeText(shareUrl.href);
    status.textContent = 'Link copied.';
  } catch {
    status.textContent = shareUrl.href;
  }
  status.hidden = false;
}

function updateCount(count) {
  setCount(Math.min(maxCarts, Math.max(state.page === 1 ? 0 : 1, count)));
  save();
  if (dialog.open) {
    dialog.querySelector('#count-editor').innerHTML = countPicker();
  } else {
    render();
  }
}

function leaveHandover() {
  if (handover.dirty) {
    showDialog('Save changes before leaving?', '<div class="handover-dialog-actions">' +
      button('save-and-leave', 'Save & Go Back', 'primary') +
      button('discard-and-leave', 'Discard & Go Back', 'outline') +
      button('close', 'Cancel', 'outline', 'autofocus') + '</div>', true);
    dialog.classList.add('handover-leave');
    return;
  }
  handoverOpen = false;
  go(1);
}

function handoverMessage(text) {
  const message = app.querySelector('#handover-message');
  message.textContent = text;
  message.hidden = !text;
}

function saveHandover({ clear = false, leave = false } = {}) {
  if (dialog.open) dialog.close();
  if (!handover.save(clear)) {
    handoverMessage('Unable to save on this device.');
    return;
  }
  if (leave) {
    handoverOpen = false;
    go(1);
  } else if (clear) {
    render();
  } else {
    handoverMessage('Handover saved.');
  }
}

function updateBeverage(index, value, field) {
  handover.set(index, value);
  field.value = handover.counts[index];
  handoverMessage('');
}

document.addEventListener('click', async event => {
  const target = event.target.closest('button[data-action]');
  if (!target) {
    if (event.target === dialog) dialog.close();
    return;
  }
  const { action, id, count, name, code } = target.dataset;
  switch (action) {
    case 'back':
      if (handoverOpen) leaveHandover();
      else go(state.page - 1);
      break;
    case 'handover-tab':
      if (!handoverOpen) {
        handover.open();
        handoverOpen = true;
        render();
        window.scrollTo(0, 0);
      }
      break;
    case 'meal-count-tab': if (handoverOpen) leaveHandover(); break;
    case 'beverage-minus':
    case 'beverage-plus': {
      const index = Number(id);
      const value = handover.counts[index] + (action === 'beverage-plus' ? 1 : -1);
      updateBeverage(index, value, target.closest('.beverage-row').querySelector('input'));
      break;
    }
    case 'save-handover': saveHandover(); break;
    case 'save-and-leave': saveHandover({ leave: true }); break;
    case 'discard-and-leave': saveHandover({ clear: true, leave: true }); break;
    case 'reset-handover':
      showDialog('Are you sure you want to reset?', '<div class="dialog-actions">' +
        button('confirm-handover-reset', 'Yes', 'primary') + button('close', 'No', 'outline', 'autofocus') + '</div>', true);
      break;
    case 'confirm-handover-reset': saveHandover({ clear: true }); break;
    case 'continue':
      if (state.count) go(2);
      else app.querySelector('[data-field=count]').focus();
      break;
    case 'preset': updateCount(Number(count)); break;
    case 'count-minus': updateCount(state.count - 1); break;
    case 'count-plus': updateCount(state.count + 1); break;
    case 'flip':
      if (id === '1') state.fish = !state.fish;
      else state.sweet = !state.sweet;
      save();
      render();
      break;
    case 'change-count':
      showDialog('How many carts do you have?', '<div id="count-editor">' + countPicker() + '</div>' +
        button('apply-count', 'Done', 'wide primary'));
      break;
    case 'apply-count': dialog.close(); break;
    case 'special-minus':
    case 'special-plus': {
      const cart = cartAt(id);
      const card = target.closest('.cart-edit');
      const warning = changeSpecialTotal(cart, action === 'special-plus' ? 1 : -1);
      card.querySelector('.cart-warning').textContent = warning;
      card.querySelector('.cart-warning').hidden = !warning;
      target.parentElement.querySelector('output').textContent = cart.special;
      card.querySelector('.specified-count').textContent = spmlCount(cart);
      break;
    }
    case 'edit-spml': showSpecialMeals(id); break;
    case 'spml-code-minus': changeSpecialCode(code, -1); break;
    case 'spml-code-plus': changeSpecialCode(code, 1); break;
    case 'spml-delete-note': {
      const cart = cartAt(specialCartId);
      const index = Number(id);
      if (!Number.isInteger(index) || index < 0 || index >= (cart.unspecifiedNotes?.length ?? 0)) break;
      cart.unspecifiedNotes.splice(index, 1);
      cart.special--;
      save();
      specialNotice('');
      renderSpecialMeals();
      break;
    }
    case 'spml-clear-search': {
      const search = dialog.querySelector('[data-field=spml-search]');
      search.value = '';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      search.blur();
      break;
    }
    case 'spml-add-more': {
      const cart = cartAt(specialCartId);
      const notes = dialog.querySelector('[data-field=spml-notes]');
      const text = notes.value.trim();
      if (!text) {
        notes.value = '';
        notes.placeholder = 'Enter a note before adding.';
        notes.setAttribute('aria-invalid', 'true');
        notes.focus();
        break;
      }
      const warning = changeSpecialTotal(cart, 1, text);
      if (!warning) notes.value = '';
      specialNotice(warning);
      renderSpecialMeals();
      break;
    }
    case 'spml-total-minus':
    case 'spml-total-plus':
      specialNotice(changeSpecialTotal(cartAt(specialCartId), action === 'spml-total-plus' ? 1 : -1));
      renderSpecialMeals();
      break;
    case 'calculate': {
      const invalid = activeCarts().find(cart => cart.special > cart.capacity);
      if (!invalid) {
        go(3);
        break;
      }
      const notice = document.querySelector('#validation');
      notice.textContent = invalid.name + ': special meals exceed tray capacity.';
      notice.hidden = false;
      break;
    }
    case 'rename': rename(id); break;
    case 'pick-name': applyName(name); break;
    case 'reset':
      showDialog('Are you sure you want to reset?', '<div class="dialog-actions">' +
        button('confirm-reset', 'Yes', 'primary') + button('close', 'No', 'outline', 'autofocus') + '</div>', true);
      break;
    case 'confirm-reset':
      dialog.close();
      state = initial();
      go(1);
      break;
    case 'install-app': {
      if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
        const status = dialog.querySelector('#share-status');
        status.textContent = 'Galley Meals is already open from your Home Screen.';
        status.hidden = false;
        break;
      }
      if (installPrompt) {
        const prompt = installPrompt;
        installPrompt = undefined;
        try { await prompt.prompt(); break; } catch {}
      }
      showInstallInstructions();
      break;
    }
    case 'close': dialog.close(); break;
    case 'share': share(); break;
    case 'copy': await copyLink(); break;
    case 'native-share':
      try {
        if (navigator.share) await navigator.share({ title: document.title, url: shareUrl.href });
        else await copyLink();
      } catch (error) {
        if (error.name !== 'AbortError') await copyLink();
      }
      break;
  }
});

document.addEventListener('input', event => {
  const input = event.target;
  const { field, id, max } = input.dataset;
  if (!field) return;
  if (field === 'beverage') {
    const text = input.value.trim();
    updateBeverage(Number(id), /^\d+$/.test(text) ? Number(text) : 0, input);
    if (!text) input.value = '';
    return;
  }
  if (field === 'rows') {
    cartAt(id).rows = input.value;
    cartAt(id).overrideRows = true;
  } else if (field === 'row-range') {
    state.rowRanges[id] ??= ['', ''];
    state.rowRanges[id][Number(input.dataset.position)] = input.value;
  } else if (field === 'spml-notes') {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('placeholder');
    cartAt(specialCartId).notes = input.value;
  } else if (field === 'spml-search' || field === 'spml-filter') {
    if (field === 'spml-search' && !input.value.trim() && selectedThroughSearch.size) {
      const cart = cartAt(specialCartId);
      const promote = code => selectedThroughSearch.has(code) && Boolean(cart.details?.[code]);
      orderedSpecialCodes.sort((left, right) => Number(promote(right)) - Number(promote(left)));
      selectedThroughSearch.clear();
    }
    renderSpecialMeals();
    return;
  } else {
    const digits = input.value.replace(/[^0-9]/g, '');
    const value = Math.min(Number(max), Number(digits));
    input.value = digits ? String(value) : '';
    if (field === 'count') {
      setCount(Math.max(state.page === 1 ? 0 : 1, value));
      input.parentElement.parentElement.querySelectorAll('[data-count]').forEach(preset =>
        preset.setAttribute('aria-pressed', String(Number(preset.dataset.count) === state.count)));
    } else if (field === 'meal') {
      state.meals[id] = value;
    } else {
      cartAt(id).capacity = value;
    }
  }
  save();
});

document.addEventListener('paste', event => {
  const input = event.target;
  if (input.dataset?.field !== 'row-range') return;
  const values = event.clipboardData?.getData('text').split(/\s*[-–—]\s*/).map(value => value.trim());
  if (values?.length !== 2 || values.some(value => !value || value.length > 24)) return;
  event.preventDefault();
  state.rowRanges[input.dataset.id] = values;
  input.parentElement.querySelectorAll('input').forEach((endpoint, index) => {
    endpoint.value = values[index];
  });
  save();
});

const selectOnEntry = new Set(['capacity', 'row-range', 'rows', 'spml-search']);
function selectEditableValue(input) {
  const field = input.dataset.field;
  if (input.value && (selectOnEntry.has(field) || (state.page === 1 && field === 'count'))) {
    input.select();
  }
}

document.addEventListener('focusin', event => {
  const input = event.target;
  selectEditableValue(input);
  if (input.dataset.field === 'meal' && input.value === '0') input.value = '';
});

document.addEventListener('click', event => {
  const input = event.target;
  selectEditableValue(input);
});

document.addEventListener('keydown', event => {
  const input = event.target;
  if (input.dataset.field !== 'spml-notes' || event.key !== 'Enter' ||
      event.isComposing || event.shiftKey || input.getAttribute('aria-invalid') !== 'true') return;
  event.preventDefault();
  input.blur();
});

document.addEventListener('focusout', event => {
  const input = event.target;
  if (input.dataset.field === 'spml-notes') {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('placeholder');
  }
  if (input.dataset.max && !input.value && !(input.dataset.field === 'count' && state.page === 1)) {
    input.value = input.dataset.field === 'count' ? state.count : 0;
  }
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'name-form') return;
  event.preventDefault();
  applyName(event.target.querySelector('input').value);
});
let shareTouchStart;
dialog.addEventListener('touchstart', event => {
  shareTouchStart = dialog.classList.contains('share-sheet') && event.touches.length === 1 &&
    dialog.scrollTop === 0 && dialog.contains(event.target) && !event.target.closest('button')
    ? event.touches[0] : undefined;
}, { passive: true });
dialog.addEventListener('touchend', event => {
  if (!shareTouchStart) return;
  const end = [...event.changedTouches].find(touch => touch.identifier === shareTouchStart.identifier);
  if (!end) return;
  const down = end.clientY - shareTouchStart.clientY;
  const sideways = Math.abs(end.clientX - shareTouchStart.clientX);
  shareTouchStart = undefined;
  if (down > 55 && down > sideways && dialog.open && dialog.classList.contains('share-sheet')) dialog.close();
}, { passive: true });
dialog.addEventListener('touchcancel', () => { shareTouchStart = undefined; });
dialog.addEventListener('close', () => {
  if (dialog.querySelector('#count-editor') || dialog.classList.contains('spml-sheet')) render();
});

if (new URLSearchParams(location.search).has('open')) {
  history.replaceState(null, '', shareUrl.pathname);
}
render();
const installTip = document.querySelector('#install-tip');
const installTipKey = 'galley-meals-install-tip-seen';
const welcome = document.querySelector('#first-welcome');
const welcomeKey = 'galley-meals-first-welcome-seen';
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
try {
  const returning = installed || navigator.serviceWorker?.controller ||
    [welcomeKey, key, 'galley-handover-v1', installTipKey].some(item => localStorage.getItem(item) !== null);
  localStorage.setItem(welcomeKey, '1');
  if (!returning) {
    welcome.hidden = false;
    setTimeout(() => { welcome.hidden = true; }, 2600);
  }
} catch {}
if (/iP(?:hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches) {
  try {
    if (!localStorage.getItem(installTipKey)) {
      setTimeout(() => {
        installTip.hidden = false;
        try { localStorage.setItem(installTipKey, '1'); } catch {}
      }, 5000);
    }
  } catch {}
}
installTip.querySelector('button').addEventListener('click', () => { installTip.hidden = true; });
if (window.visualViewport) {
  const viewport = window.visualViewport;
  function syncViewport() {
    if (viewport.scale === 1) {
      app.style.setProperty('--visible-height', Math.round(viewport.height) + 'px');
    }
  }
  viewport.addEventListener('resize', syncViewport);
  window.addEventListener('pageshow', syncViewport);
  syncViewport();
}
if ('serviceWorker' in navigator) {
  const worker = navigator.serviceWorker;
  function checkOffline() {
    worker.controller?.postMessage({ type: 'check-offline' });
  }
  worker.addEventListener('controllerchange', checkOffline);
  window.addEventListener('pageshow', checkOffline);
  worker.register('./sw.js').then(registration => {
    checkOffline();
    window.addEventListener('online', () => {
      checkOffline();
      registration.update().catch(() => {});
    });
  }).catch(() => {});
}
