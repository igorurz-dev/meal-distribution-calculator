export function apportion(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  const products = weights.map(weight => BigInt(total) * BigInt(weight));
  const divisor = BigInt(sum);
  const shares = products.map(product => Number(product / divisor));
  const order = products.map((product, index) => ({ index, remainder: Number(product % divisor) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  const remaining = total - shares.reduce((a, b) => a + b, 0);
  for (const { index } of order.slice(0, remaining)) shares[index]++;
  return shares;
}

export function distribute(meals, carts) {
  if (carts.some(cart => cart.special > cart.capacity)) {
    throw new RangeError('Special meals exceed tray capacity.');
  }
  const spaces = carts.map(cart => cart.capacity - cart.special);
  const available = spaces.reduce((a, b) => a + b, 0);
  const regular = meals.reduce((a, b) => a + b, 0);
  const assigned = Math.min(available, regular);
  const rows = apportion(assigned, spaces);
  const columns = apportion(assigned, meals);
  const unallocated = meals.map((meal, index) => meal - columns[index]);
  const result = spaces.map(() => meals.map(() => 0));
  if (!assigned) return { result, unallocated, free: available };

  // A residual network rounds the proportional quotas while preserving both margins.
  const source = rows.length + columns.length;
  const sink = source + 1;
  const graph = Array.from({ length: sink + 1 }, () => []);
  function connect(from, to, capacity, cost = 0) {
    const edge = { to, capacity, cost, reverse: graph[to].length };
    graph[to].push({ to: from, capacity: 0, cost: -cost, reverse: graph[from].length });
    graph[from].push(edge);
    return edge;
  }

  const divisor = BigInt(assigned);
  const deficits = columns.slice();
  let pending = 0;
  const increments = rows.map((row, i) => {
    const edges = columns.map((column, j) => {
      const product = BigInt(row) * BigInt(column);
      const floor = Number(product / divisor);
      const remainder = Number(product % divisor);
      result[i][j] = floor;
      deficits[j] -= floor;
      return remainder ? connect(i, rows.length + j, 1, assigned - remainder) : null;
    });
    const deficit = row - result[i].reduce((a, b) => a + b, 0);
    pending += deficit;
    connect(source, i, deficit);
    return edges;
  });
  deficits.forEach((deficit, j) => connect(rows.length + j, sink, deficit));

  for (let unit = 0; unit < pending; unit++) {
    const distance = graph.map(() => Infinity);
    const queued = graph.map(() => false);
    const previous = [];
    const queue = [source];
    distance[source] = 0;
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const from = queue[cursor];
      queued[from] = false;
      for (const edge of graph[from]) {
        const next = distance[from] + edge.cost;
        if (!edge.capacity || next >= distance[edge.to]) continue;
        distance[edge.to] = next;
        previous[edge.to] = edge;
        if (!queued[edge.to]) {
          queued[edge.to] = true;
          queue.push(edge.to);
        }
      }
    }
    if (!previous[sink]) throw new Error('Could not round the distribution.');
    for (let node = sink; node !== source;) {
      const edge = previous[node];
      const reverse = graph[node][edge.reverse];
      edge.capacity--;
      reverse.capacity++;
      node = reverse.to;
    }
  }

  increments.forEach((edges, i) => edges.forEach((edge, j) => {
    if (edge && !edge.capacity) result[i][j]++;
  }));
  return { result, unallocated, free: available - assigned };
}
