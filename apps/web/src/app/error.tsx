"use client";

import { useEffect } from "react";
import { Button } from "@repo/ui/components/button";

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const ErrorBoundary = ({ error, reset }: ErrorBoundaryProps) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="space-y-2">
        <h1 className="text-xl font-medium">Something went wrong</h1>
        <p className="text-muted-foreground text-sm">
          An unexpected error occurred. Try again — if it keeps happening, the details are in the
          console.
        </p>
      </div>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
};

export default ErrorBoundary;
