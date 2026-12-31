export type Scope = Record<string, never>;

const OWN: Scope = {};

/** Whose rows the app works on. */
export const useScope = () => OWN;
