// Port of NumPy's default (non-SIMD) `argsort(kind="quicksort")`: an introsort
// with median-of-3 pivots, insertion sort for small partitions and a heapsort
// fallback. It is NOT stable, and pandas' `sort_values()` relies on it, so the
// order of tied keys in the Python pipeline depends on this exact algorithm.
// Reproducing it keeps tie order identical to the Python reference output.

const SMALL_QUICKSORT = 16;

function msb(n: number): number {
  let depth = 0;
  while ((n = Math.floor(n / 2)) > 0) depth++;
  return depth;
}

function aheapsort(v: ArrayLike<number>, a: Int32Array, start: number, n: number) {
  // 1-based heap indexing over a[start .. start + n - 1].
  const at = (k: number) => start + k - 1;
  let i: number, j: number, tmp: number;
  for (let l = n >> 1; l > 0; --l) {
    tmp = a[at(l)];
    for (i = l, j = l << 1; j <= n; ) {
      if (j < n && v[a[at(j)]] < v[a[at(j + 1)]]) j += 1;
      if (v[tmp] < v[a[at(j)]]) {
        a[at(i)] = a[at(j)];
        i = j;
        j += j;
      } else break;
    }
    a[at(i)] = tmp;
  }
  for (; n > 1; ) {
    tmp = a[at(n)];
    a[at(n)] = a[at(1)];
    n -= 1;
    for (i = 1, j = 2; j <= n; ) {
      if (j < n && v[a[at(j)]] < v[a[at(j + 1)]]) j++;
      if (v[tmp] < v[a[at(j)]]) {
        a[at(i)] = a[at(j)];
        i = j;
        j += j;
      } else break;
    }
    a[at(i)] = tmp;
  }
}

/** Indices that sort `v` ascending, exactly as `numpy.argsort(v, kind="quicksort")`. */
export function npArgsort(v: ArrayLike<number>): Int32Array {
  const num = v.length;
  const a = new Int32Array(num);
  for (let k = 0; k < num; k++) a[k] = k;
  if (num < 2) return a;

  const swap = (x: number, y: number) => {
    const t = a[x];
    a[x] = a[y];
    a[y] = t;
  };

  let pl = 0;
  let pr = num - 1;
  const stack: number[] = [];
  const depthStack: number[] = [];
  let cdepth = msb(num) * 2;

  for (;;) {
    let popOnly = false;
    if (cdepth < 0) {
      aheapsort(v, a, pl, pr - pl + 1);
      popOnly = true;
    }
    if (!popOnly) {
      while (pr - pl > SMALL_QUICKSORT) {
        const pm = pl + ((pr - pl) >> 1);
        if (v[a[pm]] < v[a[pl]]) swap(pm, pl);
        if (v[a[pr]] < v[a[pm]]) swap(pr, pm);
        if (v[a[pm]] < v[a[pl]]) swap(pm, pl);
        const vp = v[a[pm]];
        let pi = pl;
        let pj = pr - 1;
        swap(pm, pj);
        for (;;) {
          do ++pi;
          while (v[a[pi]] < vp);
          do --pj;
          while (vp < v[a[pj]]);
          if (pi >= pj) break;
          swap(pi, pj);
        }
        swap(pi, pr - 1);
        // Push the larger partition on the stack.
        if (pi - pl < pr - pi) {
          stack.push(pi + 1, pr);
          pr = pi - 1;
        } else {
          stack.push(pl, pi - 1);
          pl = pi + 1;
        }
        depthStack.push(--cdepth);
      }

      // Insertion sort.
      for (let pi = pl + 1; pi <= pr; ++pi) {
        const vi = a[pi];
        const vp = v[vi];
        let pj = pi;
        let pk = pi - 1;
        while (pj > pl && vp < v[a[pk]]) a[pj--] = a[pk--];
        a[pj] = vi;
      }
    }

    if (stack.length === 0) break;
    pr = stack.pop()!;
    pl = stack.pop()!;
    cdepth = depthStack.pop()!;
  }
  return a;
}
