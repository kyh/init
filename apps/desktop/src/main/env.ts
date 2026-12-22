const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The web app a packaged build loads: WEBAPP_URL at build time, else production. */
export const packagedWebAppUrl = () => text(process.env.WEBAPP_URL) ?? "https://init.kyh.io/";
