export type Scope = Record<string, never>;

const OWN: Scope = {};

/** Whose rows this page works on: goes into the input of every scoped procedure. */
export const useScope = () => OWN;

/** Where the dashboard's pages live. */
export const useDashboardUrl = () => "/dashboard";
