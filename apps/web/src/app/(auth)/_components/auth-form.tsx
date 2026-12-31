"use client";

import { useId, useReducer, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { nameFromEmail, SIGN_IN_CODE_LENGTH, signInErrorOf } from "@repo/permissions/sign-in-code";
import { Button } from "@repo/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { OTPInput } from "@repo/ui/components/otp-input";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { z } from "zod";

import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { ChatGPTButton } from "#/app/(auth)/_components/chatgpt-button.tsx";
import { ClaudeButton } from "#/app/(auth)/_components/claude-button.tsx";
import { useAppForm } from "#/lib/form.ts";

const emailSchema = z.email("Invalid email address");

const consentRedirectSchema = z.object({ redirect: z.literal(true), url: z.string() }); // if: mcp

const sendCode = async (email: string) => {
  try {
    await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });

    return true;
  } catch (error) {
    toast.error(signInErrorOf(error instanceof Error ? error : new Error("Sign-in failed.")));

    return false;
  }
};

type AuthStep = { step: "email" } | { step: "code"; email: string };

type AuthStepEvent = { type: "codeSent"; email: string } | { type: "changeEmail" };

const authStepReducer: (state: AuthStep, event: AuthStepEvent) => AuthStep = (state, event) => {
  switch (event.type) {
    case "codeSent": {
      return { email: event.email, step: "code" };
    }

    case "changeEmail": {
      return state.step === "code" ? { step: "email" } : state;
    }

    default: {
      return event satisfies never;
    }
  }
};

const EmailStep = ({ onSent }: { onSent: (email: string) => void }) => {
  const form = useAppForm({
    defaultValues: {
      email: "",
    },
    onSubmit: async ({ value }) => {
      if (await sendCode(value.email)) {
        onSent(value.email);
      }
    },
    validators: {
      onSubmit: z.object({ email: emailSchema }),
    },
  });

  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup className="gap-2">
        <form.AppField name="email" validators={{ onBlur: emailSchema }}>
          {(field) => (
            <field.TextField
              label="Email"
              labelClassName="sr-only"
              data-test="email-input"
              required
              type="email"
              placeholder="name@example.com"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect="off"
            />
          )}
        </form.AppField>
      </FieldGroup>
      <form.AppForm>
        <form.SubmitButton>Continue with email</form.SubmitButton>
      </form.AppForm>
    </form>
  );
};

const CodeStep = ({
  email,
  nextPath,
  onBack,
}: {
  email: string;
  nextPath: Promise<string>;
  onBack: () => void;
}) => {
  const codeId = useId();
  const router = useRouter();
  const queryClient = useQueryClient();
  const consentUrl = useRef<string>(undefined); // if: mcp

  const leaveWithCleanCache = async () => {
    // if: mcp
    if (consentUrl.current !== undefined) {
      window.location.assign(consentUrl.current);

      return;
    }
    // end: mcp

    const path = await nextPath;
    queryClient.removeQueries();
    router.refresh();
    router.replace(path);
  };

  const resend = useMutation({
    mutationFn: async () => await sendCode(email),
    networkMode: "always",
    onSuccess: (sent) => {
      if (sent) {
        toast.success(`Sent a new code to ${email}`);
      }
    },
  });

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-center text-sm">
        We sent a {SIGN_IN_CODE_LENGTH}-digit code to{" "}
        <span className="text-foreground">{email}</span>.
      </p>
      <Field className="items-center">
        <FieldLabel className="sr-only" htmlFor={codeId}>
          Sign-in code
        </FieldLabel>
        <OTPInput
          id={codeId}
          data-test="code-input"
          length={SIGN_IN_CODE_LENGTH}
          group
          autoFocus
          verify={async (otp) => {
            try {
              // if: mcp
              const answer = await authClient.signIn.emailOtp({
                // else: await authClient.signIn.emailOtp({
                // end: mcp
                email,
                name: nameFromEmail(email),
                otp,
              });

              consentUrl.current = consentRedirectSchema.safeParse(answer).data?.url; // if: mcp

              return true;
            } catch (error) {
              toast.error(
                signInErrorOf(error instanceof Error ? error : new Error("Sign-in failed.")),
              );

              return false;
            }
          }}
          onSuccess={() => {
            void leaveWithCleanCache();
          }}
        />
      </Field>
      <div className="flex justify-between">
        <Button variant="link-muted" size="sm" type="button" onClick={onBack}>
          Use a different email
        </Button>
        <Button
          variant="link-muted"
          size="sm"
          type="button"
          loading={resend.isPending}
          onClick={() => {
            resend.mutate();
          }}
        >
          Resend code
        </Button>
      </div>
    </div>
  );
};

type AuthFormProps = {
  chatgpt: boolean;
  claude: boolean;
  /** A promise, awaited only once signed in, so the form renders without waiting for the URL. */
  nextPath: Promise<string>;
} & React.HTMLAttributes<HTMLDivElement>;

const ProviderSignIn = ({
  callbackURL,
  chatgpt,
  claude,
}: {
  callbackURL: Promise<string>;
  chatgpt: boolean;
  claude: boolean;
}) => {
  const signIn = useMutation({
    mutationFn: async (provider: "chatgpt" | "claude") =>
      await authClient.signIn.social({
        callbackURL: await callbackURL,
        provider,
      }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
  });

  const pending = signIn.isPending || signIn.isSuccess ? signIn.variables : null;

  const start = (provider: "chatgpt" | "claude") => {
    if (pending === null) {
      signIn.mutate(provider);
    }
  };

  return (
    <>
      <div className="grid gap-2">
        {claude ? (
          <ClaudeButton
            className="w-full"
            redirecting={pending === "claude"}
            onClick={() => {
              start("claude");
            }}
          />
        ) : null}
        {chatgpt ? (
          <ChatGPTButton
            className="w-full"
            redirecting={pending === "chatgpt"}
            onClick={() => {
              start("chatgpt");
            }}
          />
        ) : null}
      </div>
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background text-muted-foreground px-2">Or</span>
        </div>
      </div>
    </>
  );
};

export const AuthForm = ({ chatgpt, claude, className, nextPath, ...props }: AuthFormProps) => {
  const [step, dispatch] = useReducer(authStepReducer, { step: "email" });

  if (step.step === "code") {
    return (
      <div className={cn("grid gap-6", className)} {...props}>
        <CodeStep
          email={step.email}
          nextPath={nextPath}
          onBack={() => {
            dispatch({ type: "changeEmail" });
          }}
        />
      </div>
    );
  }

  return (
    <div className={cn("grid gap-6", className)} {...props}>
      {chatgpt || claude ? (
        <ProviderSignIn callbackURL={nextPath} chatgpt={chatgpt} claude={claude} />
      ) : null}
      <EmailStep
        onSent={(email) => {
          dispatch({ email, type: "codeSent" });
        }}
      />
      {
        // if: legal
      }
      <p className="text-muted-foreground text-center text-xs text-balance">
        By continuing, you agree to the{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>
        .
      </p>
      {
        // end: legal
      }
    </div>
  );
};
