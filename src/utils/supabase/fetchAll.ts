// src/utils/supabase/fetchAll.ts
//
// Supabase returns at most ~1000 rows per request (the project's "max rows"
// setting). A plain `.select()` on a table with more rows silently gives only
// the first part, so totals built from it are wrong. This helper reads every row
// by asking for the next range until nothing more comes back.
//
// Usage: pass a function that builds the query for a row range. The query MUST
// have a stable `.order(...)` (end with a unique column such as `id`), otherwise
// rows can repeat or be skipped between pages.
//
//   const { data, error } = await fetchAllRows((from, to) =>
//     supabase.from('sold_items').select('*').order('id').range(from, to)
//   )

type PageResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>

const PAGE_SIZE = 1000
const MAX_PAGES = 200 // safety stop: 200 000 rows

export async function fetchAllRows<T>(
  buildPage: (from: number, to: number) => PageResult<T>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const rows: T[] = []
  let from = 0

  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await buildPage(from, from + PAGE_SIZE - 1)
    if (error) return { data: rows, error }

    const got = data ?? []
    if (got.length === 0) break

    rows.push(...got)
    // Continue from what we really received: if the server returns fewer rows
    // than asked for (a lower "max rows" setting), we still do not skip any.
    from += got.length
  }

  return { data: rows, error: null }
}
