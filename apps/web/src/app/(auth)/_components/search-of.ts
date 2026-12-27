type SearchParams = Record<string, string | string[] | undefined>;

/** A page's `searchParams` as the query string they came from, to hand on whole to another page. */
export const searchOf = (params: SearchParams) =>
  new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) =>
      [value ?? []].flat().map((each) => [key, each]),
    ),
  ).toString();
