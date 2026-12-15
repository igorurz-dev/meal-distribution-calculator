export const specialMealCodes = [
  'VGML', 'AVML', 'VLML', 'VOML', 'VJML', 'RVML', 'HNML', 'KSML', 'DBML', 'GFML',
  'NLML', 'LSML', 'LFML', 'LCML', 'BLML', 'FPML', 'CHML', 'CVML',
];

export function specifiedMeals(cart) {
  return Object.values(cart.details ?? {}).reduce((total, count) => total + count, 0);
}

export function specialMealBreakdown(carts) {
  const totals = new Map();
  let unspecified = 0;
  for (const cart of carts) {
    for (const [code, count] of Object.entries(cart.details ?? {})) {
      if (count > 0) totals.set(code, (totals.get(code) ?? 0) + count);
    }
    unspecified += cart.special - specifiedMeals(cart);
  }
  return { totals, unspecified };
}
