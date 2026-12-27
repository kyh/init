"use client";

import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";

import { authClient, authFailureOf } from "#/lib/auth-client.ts";

type Decision = "allow" | "deny";

export const ConsentFormSkeleton = () => (
  <div className="grid gap-2">
    <Skeleton className="h-9 w-full" />
    <Skeleton className="h-9 w-full" />
  </div>
);

export const ConsentForm = () => {
  const mutation = useMutation({
    mutationFn: async (decision: Decision) =>
      await authClient.oauth2.consent({ accept: decision === "allow" }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
    onSuccess: ({ url }) => {
      window.location.assign(url);
    },
  });

  const answering = mutation.isPending || mutation.isSuccess ? mutation.variables : undefined;

  return (
    <div className="grid gap-2">
      <Button
        onClick={() => {
          mutation.mutate("allow");
        }}
        loading={answering === "allow"}
        disabled={answering !== undefined}
      >
        Allow
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          mutation.mutate("deny");
        }}
        loading={answering === "deny"}
        disabled={answering !== undefined}
      >
        Don&apos;t allow
      </Button>
    </div>
  );
};
