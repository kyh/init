/** Whether this run is CI's, where a skipped database suite would hide a failure. */
export const runsInCi = () => {
  const ci = process.env.CI?.trim();

  return ci !== undefined && ci !== "";
};
