const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The GitHub OAuth emulator's URL, or undefined when unset or blank. */
export const githubEmulatorUrl = () => text(process.env.NEXT_PUBLIC_GITHUB_EMULATOR_URL);

/** The web app a packaged build loads: WEBAPP_URL at build time, else production. */
export const packagedWebAppUrl = () => text(process.env.WEBAPP_URL) ?? "https://init.kyh.io/";
