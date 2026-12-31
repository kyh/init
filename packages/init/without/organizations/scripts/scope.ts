/** Whose rows the signed-in user works on: the input that names it, and where its pages live. */
export const scopeOf = async (_baseUrl: string, _cookie: string) =>
  await Promise.resolve({ input: {}, page: "/dashboard" });
