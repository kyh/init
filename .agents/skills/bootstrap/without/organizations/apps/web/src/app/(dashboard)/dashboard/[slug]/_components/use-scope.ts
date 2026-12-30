const OWN: Record<string, never> = {};

/** Whose rows this page works on: goes into the input of every scoped procedure. */
export const useScope = () => OWN;

/** Where the dashboard's pages live. */
export const useDashboardUrl = () => "/dashboard";
