import { apportion, distribute } from './allocation.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const key = 'galley-meal-plan-v1';
const maxNumber = 999999999;
const maxCarts = 200;
const initial = () => ({ page: 1, count: 0, carts: [], hand: null, meals: [0, 0, 0], fish: false, sweet: false });
let state = initial();
try {
  state = JSON.parse(localStorage.getItem(key)) || state;
} catch {}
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
  return '<header class="masthead"><div class="topline">' +
    (state.page === 1
      ? '<p class="greeting">Hello, Galley Operator,<br>From Russia with love ❤️</p>'
      : button('back', icon('‹') + ' Back', 'back')) +
    '<button class="share" type="button" data-action="share"><span class="qr-glyph" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
    '<span class="share-label"><i class="share-arrow" aria-hidden="true"></i>Share to others</span></button></div>' +
    (state.page === 1 ? '<div class="brand"><h1>Galley Meals</h1><p>The app made from crew to crew</p></div>' : '') +
    (state.page === 3 ? '<div class="plan-title"><h1>Service Plan</h1><span class="plane" aria-hidden="true"></span><time>' + date + '</time></div>' : '') +
    '</header>';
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
  const name = button('rename', escape(cart.name) + chevron, 'cart-name', 'data-id="' + id + '"');
  const hand = id === 'hand' ? ' hand' : '';
  if (plan) {
    return '<article class="panel plan-card' + hand + '"><div class="cart-heading">' + cartImage + name +
      '<span class="spml">' + cart.special + ' SPML</span></div>' +
      '<label class="rows">Rows <input aria-label="Rows for ' + escape(cart.name) +
      '" type="text" maxlength="100" data-field="rows" data-id="' + id + '" value="' + escape(cart.rows) + '"></label>' +
      '<div class="cart-meals">' + categories().map(([meal, emoji], j) =>
        '<div>' + mealIcon(meal, emoji, true) + '<strong>' + plan[j] + '</strong></div>').join('') +
      '</div></article>';
  }
  const extra = 'data-id="' + id + '"';
  const capacity = '<label class="capacity">Tray capacity' +
    number('Tray capacity for ' + escape(cart.name), 'capacity', cart.capacity, maxNumber, extra) + '</label>';
  const step = (action, sign, label) => button(action, sign, '', extra + ' aria-label="' + label + ' for ' + escape(cart.name) + '"');
  return '<article class="cart-edit' + hand + '">' + cartImage + '<div class="cart-config">' + name + capacity +
    '<div class="special">Special meals per cart<div class="stepper">' + step('special-minus', '−', 'Fewer special meals') +
    '<output>' + cart.special + '</output>' + step('special-plus', '+', 'More special meals') + '</div></div>' +
    '</div></article>';
}

function cartGrid(result) {
  const carts = activeCarts();
  return '<div class="cart-grid">' + carts.map((cart, index) =>
    card(cart, state.count % 2 && index === carts.length - 1 ? 'hand' : index, result?.[index])).join('') + '</div>';
}

function setup() {
  return mealForm() + '<section class="panel cart-panel">' +
    button('change-count', icon('🛒') + 'Carts: ' + state.count + chevron, 'count-badge') +
    '<div class="side-labels"><span>Left Side (L)</span><b class="cabin-plane" aria-hidden="true"></b><span>Right Side (R)</span></div>' +
    cartGrid() + '</section>' +
    '<p id="validation" class="validation" role="alert" hidden></p>' +
    button('calculate', icon('▤') + 'Calculate Distribution' + icon('→'), 'wide primary') + resetButton();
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

function render() {
  let content;
  if (state.page === 3) {
    const allocation = distribute(state.meals, activeCarts());
    content = cartGrid(allocation.result) + totals(allocation) + resetButton();
  } else {
    content = state.page === 2 ? setup() : start();
  }
  app.dataset.page = state.page;
  app.innerHTML = header() + '<div class="content">' + content + '</div>';
}

function showDialog(title, html, centered = false) {
  dialog.className = centered ? 'center-dialog' : 'sheet';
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
    button('native-share', icon('↑') + 'Share Link', 'outline') + '</div><p id="share-status" role="status" hidden></p>');
  dialog.classList.add('share-sheet');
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

document.addEventListener('click', async event => {
  const target = event.target.closest('button[data-action]');
  if (!target) {
    if (event.target === dialog) dialog.close();
    return;
  }
  const { action, id, count, name } = target.dataset;
  switch (action) {
    case 'back': go(state.page - 1); break;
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
      cart.special = Math.min(maxNumber, Math.max(0, cart.special + (action === 'special-plus' ? 1 : -1)));
      target.parentElement.querySelector('output').textContent = cart.special;
      save();
      break;
    }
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
  if (field === 'rows') {
    cartAt(id).rows = input.value;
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

document.addEventListener('focusout', event => {
  const input = event.target;
  if (input.dataset.max && !input.value && !(input.dataset.field === 'count' && state.page === 1)) {
    input.value = input.dataset.field === 'count' ? state.count : 0;
  }
});
document.addEventListener('submit', event => {
  if (event.target.id !== 'name-form') return;
  event.preventDefault();
  applyName(event.target.querySelector('input').value);
});
dialog.addEventListener('close', () => {
  if (dialog.querySelector('#count-editor')) render();
});

if (new URLSearchParams(location.search).has('open')) {
  history.replaceState(null, '', shareUrl.pathname);
}
render();
if ('serviceWorker' in navigator) {
  const worker = navigator.serviceWorker;
  function checkOffline() {
    worker.controller?.postMessage({ type: 'check-offline' });
  }
  worker.addEventListener('controllerchange', checkOffline);
  window.addEventListener('online', checkOffline);
  window.addEventListener('pageshow', checkOffline);
  worker.register('./sw.js').then(checkOffline).catch(() => {});
}
