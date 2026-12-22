"use client";

import { useReducer } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@repo/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { OTPInput } from "@repo/ui/components/otp-input";
import { toast } from "@repo/ui/components/sonner";
import { useMutation } from "@tanstack/react-query";
import { cn } from "cn";
import { z } from "zod";

import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { ClaudeButton } from "#/app/(auth)/_components/claude-button.tsx";
import { useAppForm } from "#/lib/form.ts";

const CODE_LENGTH = 6;

const emailSchema = z.email("Invalid email address");

const CODE_ERRORS = new Map([
  ["INVALID_OTP", "That code isn't right. Check it and try again."],
  ["OTP_EXPIRED", "That code has expired. Send a new one."],
  ["TOO_MANY_ATTEMPTS", "Too many tries. Send a new code."],
]);

const errorMessageOf = (thrown: Error) => {
  const failure = authFailureOf(thrown);

  return CODE_ERRORS.get(failure.code ?? "") ?? failure.message;
};

const sendCode = async (email: string) => {
  try {
    await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });

    return true;
  } catch (error) {
    toast.error(errorMessageOf(error instanceof Error ? error : new Error("Sign-in failed.")));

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
  nextPath: string;
  onBack: () => void;
}) => {
  const router = useRouter();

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
        We sent a {CODE_LENGTH}-digit code to <span className="text-foreground">{email}</span>.
      </p>
      <Field className="items-center">
        <FieldLabel className="sr-only" htmlFor="code">
          Sign-in code
        </FieldLabel>
        <OTPInput
          id="code"
          data-test="code-input"
          length={CODE_LENGTH}
          group
          autoFocus
          verify={async (otp) => {
            const [emailPrefix] = email.split("@");

            try {
              await authClient.signIn.emailOtp({ email, name: emailPrefix ?? "User", otp });

              return true;
            } catch (error) {
              toast.error(
                errorMessageOf(error instanceof Error ? error : new Error("Sign-in failed.")),
              );

              return false;
            }
          }}
          onSuccess={() => {
            router.replace(nextPath);
          }}
        />
      </Field>
      <div className="flex justify-between">
        <Button variant="link" size="sm" type="button" onClick={onBack}>
          Use a different email
        </Button>
        <Button
          variant="link"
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
  claude: boolean;
  nextPath: string;
} & React.HTMLAttributes<HTMLDivElement>;

const useSocialSignIn = (provider: "claude" | "github", callbackURL: string) => {
  const mutation = useMutation({
    mutationFn: async () =>
      await authClient.signIn.social({
        callbackURL,
        provider,
      }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
  });

  return { redirecting: mutation.isPending || mutation.isSuccess, signIn: mutation.mutate };
};

export const AuthForm = ({ claude, className, nextPath, ...props }: AuthFormProps) => {
  const [step, dispatch] = useReducer(authStepReducer, { step: "email" });
  const github = useSocialSignIn("github", nextPath);
  const claudeSignIn = useSocialSignIn("claude", nextPath);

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
      <div className="grid gap-2">
        {claude ? (
          <ClaudeButton
            className="w-full"
            redirecting={claudeSignIn.redirecting}
            onClick={() => {
              claudeSignIn.signIn();
            }}
          />
        ) : null}
        <Button
          variant="outline"
          type="button"
          loading={github.redirecting}
          onClick={() => {
            github.signIn();
          }}
        >
          Continue with Github
        </Button>
      </div>
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background text-muted-foreground px-2">Or</span>
        </div>
      </div>
      <EmailStep
        onSent={(email) => {
          dispatch({ email, type: "codeSent" });
        }}
      />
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
    </div>
  );
};
