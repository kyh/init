"use client";

import { useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/sonner";

const COMMAND = "npx @kyh/init";

const COPIED_FOR_MS = 2000;

export const InstallCommand = () => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const timeout = copied
      ? setTimeout(() => {
          setCopied(false);
        }, COPIED_FOR_MS)
      : undefined;

    return () => {
      clearTimeout(timeout);
    };
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(COMMAND);
      setCopied(true);
    } catch {
      toast.error("Failed to copy the command");
    }
  };

  return (
    <div className="border-border bg-background mt-10 flex h-11 max-w-sm items-center justify-between rounded-lg border pr-1.5 pl-4">
      <code className="text-secondary-foreground font-mono text-sm">{COMMAND}</code>
      <Button
        variant="secondary"
        size="sm"
        aria-live="polite"
        onClick={() => {
          void copy();
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
};
