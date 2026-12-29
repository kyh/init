"use client";

import { joinWaitlistInput, waitlistEmailSchema } from "@repo/contract/waitlist/waitlist-schema";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import { CornerDownLeftIcon, MailIcon } from "lucide-react";

import { useAppForm } from "#/lib/form.ts";
import { orpc } from "#/orpc/browser.ts";

export const WaitlistForm = () => {
  const joinWaitlist = useMutation(orpc.waitlist.join.mutationOptions());

  const form = useAppForm({
    canSubmitWhenInvalid: true,
    defaultValues: {
      email: "",
    },
    onSubmit: ({ value, formApi }) => {
      const submit = async () => {
        await joinWaitlist.mutateAsync({ email: value.email });
        formApi.reset({ email: "" });
      };

      toast.promise(submit(), {
        error: "Failed to join waitlist",
        loading: "Submitting...",
        success: "Waitlist joined!",
      });
    },
    validators: {
      onSubmit: joinWaitlistInput,
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="relative mt-10 max-w-sm"
    >
      <MailIcon
        aria-hidden
        className="text-muted-foreground/60 pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
      />
      <form.AppField
        name="email"
        validators={{
          onBlur: waitlistEmailSchema,
        }}
      >
        {(field) => (
          <field.TextField
            label="Email"
            labelClassName="sr-only"
            type="email"
            required
            placeholder="name@example.com"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect="off"
            inputClassName="h-11 rounded-lg pr-11 pl-10"
            errorClassName="absolute left-0 top-full pt-2"
          />
        )}
      </form.AppField>
      <Button
        type="submit"
        variant="ghost"
        size="icon-sm"
        aria-label="Join waitlist"
        className="absolute top-1.5 right-1.5 [&>:first-child]:bg-transparent"
        loading={joinWaitlist.isPending}
      >
        {joinWaitlist.isPending ? null : <CornerDownLeftIcon />}
      </Button>
    </form>
  );
};
