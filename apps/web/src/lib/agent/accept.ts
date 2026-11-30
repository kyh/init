import Negotiator from "negotiator";

const REPRESENTATIONS = [
  { mediaType: "text/html", offer: "text/html;charset=utf-8" },
  { mediaType: "text/markdown", offer: "text/markdown;charset=utf-8" },
] as const;

const OFFERS = REPRESENTATIONS.map(({ offer }) => offer);

/**
 * RFC 9110 §12.5.1 proactive negotiation between the HTML and Markdown representations of a page:
 * the most specific matching range sets each one's weight, and a tie goes to the more specific
 * range, then to the client's order, then to HTML. `null` means the header rules out both, the
 * one case for a 406. No header, or one holding no media range at all, states no constraint and
 * gets HTML.
 */
export const negotiateMediaType = (accept: string | null) => {
  if (accept?.includes("/") !== true) {
    return REPRESENTATIONS[0].mediaType;
  }

  const offer = new Negotiator({ headers: { accept } }).mediaType(OFFERS);

  return (
    REPRESENTATIONS.find((representation) => representation.offer === offer)?.mediaType ?? null
  );
};

/** A 406 body listing the available representations, as RFC 9110 §15.5.7 asks. */
export const notAcceptableBody = (requested: string | null) =>
  [
    "This resource is available as:",
    ...REPRESENTATIONS.map(({ mediaType }) => `- ${mediaType}`),
    "",
    `You requested: ${requested ?? "(no Accept header)"}`,
    "",
  ].join("\n");
