const beverages = ['Still Water', 'Soft Drinks', 'Orange Juice', 'Apple Juice',
  'Mango Juice', 'Tomato Juice', 'Cranberry Juice'];
const key = 'galley-handover-v1';
export const beverageLimit = 999999999;
const emptyCounts = () => beverages.map(() => 0);

export const beverageIcon = slot =>
  '<span class="beverage-icon beverage-icon-' + slot + '" aria-hidden="true"></span>';

export function renderHandover(counts, button, number) {
  const rows = beverages.map((name, index) => {
    const step = (action, sign, label) => button(action, sign, '',
      'data-id="' + index + '" aria-label="' + label + ' ' + name + '"');
    return '<li class="beverage-row">' + beverageIcon(index + 1) + '<strong>' + name + '</strong>' +
      '<div class="beverage-steps">' + step('beverage-minus', '−', 'Fewer') +
      number(name + ' total', 'beverage', counts[index], beverageLimit, 'data-id="' + index + '"') +
      step('beverage-plus', '+', 'More') + '</div></li>';
  }).join('');
  return '<section class="panel handover-panel" aria-labelledby="handover-title">' +
    '<header class="handover-intro">' + beverageIcon(0) +
    '<div><h2 id="handover-title">Handover Form</h2><p>Easily count remaining beverages for your handover.</p></div></header>' +
    '<div class="beverage-column-title" aria-hidden="true"><span>Total</span></div>' +
    '<ul class="beverage-list">' + rows + '</ul>' +
    button('save-handover', 'Save Handover <span aria-hidden="true">✓</span>', 'primary wide') +
    '<p id="handover-message" role="status" hidden></p>' +
    button('reset-handover', '<span class="symbol" aria-hidden="true">⟳</span>Reset', 'outline wide') +
    '</section>';
}

export function createHandover(storage) {
  let saved = emptyCounts();
  let draft = emptyCounts();
  return {
    get counts() { return draft; },
    get dirty() { return draft.some((count, index) => count !== saved[index]); },
    open() {
      try {
        const stored = JSON.parse(storage().getItem(key));
        if (Array.isArray(stored)) {
          saved = beverages.map((_, index) => Number.isInteger(stored[index])
            ? Math.min(beverageLimit, Math.max(0, stored[index])) : 0);
        } else {
          saved = emptyCounts();
        }
      } catch {}
      draft = saved.slice();
    },
    set(index, value) {
      draft[index] = Math.min(beverageLimit, Math.max(0, value));
    },
    save(clear = false) {
      const counts = clear ? emptyCounts() : draft;
      try {
        storage().setItem(key, JSON.stringify(counts));
      } catch {
        return false;
      }
      saved = counts.slice();
      draft = counts.slice();
      return true;
    },
  };
}
