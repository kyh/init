import { createElement as h } from "react";

interface SceneCopy {
  name: string;
  description: string;
}

interface SceneProps {
  copy: SceneCopy;
  /** The mark as an image URL: it paints through `mask-image`, so it takes the theme's foreground color. */
  logoUrl: string;
}

export const Scene = ({ copy, logoUrl }: SceneProps) => {
  const words = copy.description.split(" ");

  return h(
    "div",
    {
      className:
        "bg-background relative flex h-[630px] w-[1200px] flex-col items-center justify-center overflow-hidden font-sans",
    },
    h(
      "div",
      { className: "relative size-[280px]" },
      h(
        "div",
        { className: "absolute inset-0", "data-part": "rocket" },
        h("div", {
          className:
            "from-foreground/40 absolute top-[212px] left-[54px] h-[300px] w-[22px] origin-top rounded-full bg-gradient-to-b to-transparent opacity-0 blur-[5px]",
          "data-part": "trail",
        }),
        h("div", {
          "aria-label": copy.name,
          className: "bg-foreground absolute inset-0 size-[280px]",
          role: "img",
          style: { maskImage: `url("${logoUrl}")`, maskRepeat: "no-repeat", maskSize: "contain" },
        }),
      ),
    ),
    h(
      "p",
      {
        className:
          "text-muted-foreground -mt-6 max-w-[860px] text-center text-[38px] leading-snug font-light text-pretty",
      },
      words.map((word, index) =>
        h(
          "span",
          {
            className: "inline-block opacity-0",
            "data-part": "word",
            key: `${word}-${String(index)}`,
          },
          word,
          index < words.length - 1 ? " " : "",
        ),
      ),
    ),
  );
};
