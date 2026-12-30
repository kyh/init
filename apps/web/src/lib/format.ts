// if: billing or organizations
const dateFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "UTC" });

/** UTC keeps server and client output identical during hydration. */
export const formatDate = (value: Date | string | number) => dateFormatter.format(new Date(value));
// end: billing or organizations

// if: mcp
const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  month: "short",
  timeZone: "UTC",
  timeZoneName: "short",
  year: "numeric",
});

/** Renders a date with its time, in UTC, for telling apart things that happened on one day. */
export const formatDateTime = (value: Date | string | number) =>
  dateTimeFormatter.format(new Date(value));
// end: mcp
