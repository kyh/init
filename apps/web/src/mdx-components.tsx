import type { ComponentProps } from "react";
import type { MDXComponents } from "mdx/types";
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import { ImageZoom } from "fumadocs-ui/components/image-zoom";
import defaultMdxComponents from "fumadocs-ui/mdx";

const WholeCodeBlock = ({ children, ...props }: ComponentProps<typeof CodeBlock>) => (
  <CodeBlock {...props} viewportProps={{ className: "max-h-none" }}>
    <Pre>{children}</Pre>
  </CodeBlock>
);

const Screenshot = ({ src, ...props }: ComponentProps<"img">) => (
  <ImageZoom className="rounded-lg border" {...props} src={src instanceof Blob ? undefined : src} />
);

export const getMDXComponents = (components?: MDXComponents) => ({
  ...defaultMdxComponents,
  img: Screenshot,
  pre: WholeCodeBlock,
  ...components,
});
