"use client";

import { useEffect } from "react";
import { Button } from "@repo/ui/components/button";

interface ErrorBoundaryProps {
  error: unknown;
  retry: () => void;
}

const DashboardError = ({ error, retry }: ErrorBoundaryProps) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="space-y-2">
        <h1 className="text-xl font-medium">Couldn&apos;t load this page</h1>
        <p className="text-muted-foreground text-sm">Something went wrong fetching your data.</p>
      </div>
      <Button
        onClick={() => {
          retry();
        }}
      >
        Try again
      </Button>
    </main>
  );
};

export default DashboardError;
