/** PostgREST's max_rows (supabase/config.toml). A larger page would come back
 * silently truncated and look like the last one. */
export const FETCH_PAGE_SIZE = 1000;

/**
 * Every row of a query that may exceed max_rows: pages until a short page
 * proves the end. Any page error fails the whole read — a caller must never
 * mistake a partial result for the full set.
 *
 * `fetchPage` must apply a total order (e.g. `.order("id")`); without one,
 * Postgres may repeat or skip rows between pages.
 */
export async function fetchAllRows<T, E>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: E | null }>
): Promise<{ data: T[]; error: null } | { data: null; error: E }> {
  const rows: T[] = [];
  for (let from = 0; ; from += FETCH_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + FETCH_PAGE_SIZE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < FETCH_PAGE_SIZE) return { data: rows, error: null };
  }
}
