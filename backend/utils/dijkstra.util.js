/**
 * Dijkstra's shortest path algorithm.
 *
 * @param {Object} graph - Adjacency map: graph[from][to] = { distance }
 * @param {string} start - Source city
 * @param {string} end   - Destination city
 * @returns {{ path: string[], distance: number }}
 */
function dijkstra(graph, start, end) {
  if (start === end) return { path: [start], distance: 0 };

  // dist[node] = shortest known distance from start
  const dist = {};
  const prev = {};
  const visited = new Set();

  // Simple min-priority queue using a sorted array
  // For 1400 records the city count is manageable (~200 unique cities)
  const queue = new MinHeap();

  for (const node of Object.keys(graph)) {
    dist[node] = Infinity;
  }
  dist[start] = 0;
  queue.push({ node: start, cost: 0 });

  while (!queue.isEmpty()) {
    const { node, cost } = queue.pop();

    if (visited.has(node)) continue;
    visited.add(node);

    if (node === end) break;

    const neighbors = graph[node] || {};
    for (const [neighbor, edge] of Object.entries(neighbors)) {
      if (visited.has(neighbor)) continue;
      const newDist = cost + edge.distance;
      if (newDist < dist[neighbor]) {
        dist[neighbor] = newDist;
        prev[neighbor] = node;
        queue.push({ node: neighbor, cost: newDist });
      }
    }
  }

  if (dist[end] === Infinity) return { path: [], distance: Infinity };

  // Reconstruct path
  const path = [];
  let cur = end;
  while (cur !== undefined) {
    path.unshift(cur);
    cur = prev[cur];
  }

  return { path, distance: dist[end] };
}

/**
 * Minimal binary min-heap for Dijkstra priority queue.
 */
class MinHeap {
  constructor() {
    this.heap = [];
  }

  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return top;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[parent].cost <= this.heap[i].cost) break;
      [this.heap[parent], this.heap[i]] = [this.heap[i], this.heap[parent]];
      i = parent;
    }
  }

  _sinkDown(i) {
    const n = this.heap.length;
    while (true) {
      let smallest = i;
      const l = 2 * i + 1;
      const r = 2 * i + 2;
      if (l < n && this.heap[l].cost < this.heap[smallest].cost) smallest = l;
      if (r < n && this.heap[r].cost < this.heap[smallest].cost) smallest = r;
      if (smallest === i) break;
      [this.heap[smallest], this.heap[i]] = [this.heap[i], this.heap[smallest]];
      i = smallest;
    }
  }
}

module.exports = { dijkstra };
