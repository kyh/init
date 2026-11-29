export const safeNextPath = (nextPath: string | string[] | undefined) => {
  if (Array.isArray(nextPath) || nextPath?.startsWith("/") !== true) {
    return "/dashboard";
  }

  try {
    const url = new URL(nextPath, "http://internal");

    return url.origin === "http://internal"
      ? `${url.pathname}${url.search}${url.hash}`
      : "/dashboard";
  } catch {
    return "/dashboard";
  }
};
