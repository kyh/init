"use client";

import { useId, useState } from "react";
import { shownCode, typedCode } from "@repo/contract/command/command-sign-in";
import { Button } from "@repo/ui/components/button";
import { Field, FieldDescription, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";

import { authClient, authFailureOf } from "#/lib/auth-client.ts";

const NOT_A_CODE = "That code isn't waiting to sign in. Run the command's sign-in again.";

type Decision = "allow" | "deny";

const settle = async (userCode: string, decision: Decision) => {
  const waiting = await authClient.device({ query: { user_code: userCode } });

  if (waiting.status !== "pending") {
    throw new Error(NOT_A_CODE);
  }

  await (decision === "allow"
    ? authClient.device.approve({ userCode })
    : authClient.device.deny({ userCode }));
};

const decide = async ({ code, decision }: { code: string; decision: Decision }) => {
  try {
    await settle(typedCode(code), decision);
  } catch (error) {
    throw new Error(NOT_A_CODE, { cause: error });
  }

  return decision;
};

const CODE_LABEL = "The code the command shows";

const CODE_DESCRIPTION =
  "Allow it only if you just ran the command's sign-in and this code matches the one it shows. It will act as you in every organization you belong to.";

export const DeviceFormSkeleton = () => (
  <div className="grid gap-4">
    <div className="flex flex-col gap-3 text-sm">
      <span className="leading-snug font-medium">{CODE_LABEL}</span>
      <Skeleton className="h-9 w-full" />
      <span className="text-muted-foreground leading-normal">{CODE_DESCRIPTION}</span>
    </div>
    <div className="grid gap-2">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  </div>
);

export const DeviceForm = ({ code: initialCode }: { code: string }) => {
  const [code, setCode] = useState(shownCode(initialCode));
  const codeId = useId();

  const mutation = useMutation({
    mutationFn: decide,
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
  });

  if (mutation.isSuccess) {
    return (
      <p className="text-muted-foreground text-center text-sm">
        {mutation.data === "allow"
          ? "All set. Go back to the command; you can close this tab."
          : "Turned down. The command stays signed out; you can close this tab."}
      </p>
    );
  }

  const pending = mutation.isPending ? mutation.variables.decision : undefined;

  const submit = (decision: Decision) => {
    mutation.mutate({ code, decision });
  };

  return (
    <div className="grid gap-4">
      <Field>
        <FieldLabel htmlFor={codeId}>{CODE_LABEL}</FieldLabel>
        <Input
          id={codeId}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />
        <FieldDescription>{CODE_DESCRIPTION}</FieldDescription>
      </Field>
      <div className="grid gap-2">
        <Button
          onClick={() => {
            submit("allow");
          }}
          loading={pending === "allow"}
          disabled={pending !== undefined || typedCode(code) === ""}
        >
          Allow
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            submit("deny");
          }}
          loading={pending === "deny"}
          disabled={pending !== undefined || typedCode(code) === ""}
        >
          Don&apos;t allow
        </Button>
      </div>
    </div>
  );
};
