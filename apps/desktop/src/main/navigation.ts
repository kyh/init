type Verdict = "allow" | "open-externally" | "deny";

const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

export const isWebUrl = (url: string) => {
  try {
    const { protocol } = new URL(url);

    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

/** Compared by origin, never by prefix: `http://localhost:3000` prefixes `http://localhost:30001`. */
export const classify = (target: string, appOrigin: string) => {
  if (originOf(target) === appOrigin) {
    return "allow" satisfies Verdict;
  }

  return isWebUrl(target) ? ("open-externally" satisfies Verdict) : ("deny" satisfies Verdict);
};
