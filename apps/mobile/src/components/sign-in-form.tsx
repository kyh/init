import { useState } from "react";
import { Text, View } from "react-native";
import { nameFromEmail, SIGN_IN_CODE_LENGTH, signInErrorOf } from "@repo/permissions/sign-in-code";
import { useMutation } from "@tanstack/react-query";
import { openBrowserAsync } from "expo-web-browser";
import { z } from "zod";

import { Button, LinkButton } from "#/components/button.tsx";
import { CodeInput } from "#/components/code-input.tsx";
import { Input } from "#/components/input.tsx";
import { authClient } from "#/utils/auth.ts";
import { getBaseUrl } from "#/utils/base-url.ts";

const emailSchema = z.email("Invalid email address");

const sendCode = async (email: string) => {
  await authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
};

const Problem = ({ error }: { readonly error: Error | null }) =>
  error === null ? null : (
    <Text accessibilityRole="alert" className="text-destructive text-center text-sm">
      {signInErrorOf(error)}
    </Text>
  );

// if: legal
const PageLink = ({ children, path }: { readonly children: string; readonly path: string }) => (
  <Text
    accessibilityRole="link"
    className="underline"
    onPress={() => {
      void openBrowserAsync(`${getBaseUrl()}${path}`);
    }}
  >
    {children}
  </Text>
);
// end: legal

const EmailStep = ({ onSent }: { readonly onSent: (email: string) => void }) => {
  const [email, setEmail] = useState("");

  const send = useMutation({
    mutationFn: async (typed: string) => {
      const parsed = emailSchema.safeParse(typed.trim());

      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message);
      }

      await sendCode(parsed.data);

      return parsed.data;
    },
    networkMode: "always",
    onSuccess: onSent,
  });

  const submit = () => {
    send.mutate(email);
  };

  return (
    <View className="gap-6">
      <View className="gap-2">
        <Input
          label="Email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          editable={!send.isPending}
          invalid={send.isError}
          keyboardType="email-address"
          onChangeText={setEmail}
          onSubmitEditing={submit}
          placeholder="name@example.com"
          returnKeyType="go"
          value={email}
        />
        <Problem error={send.error} />
        <Button loading={send.isPending} onPress={submit}>
          Continue with email
        </Button>
      </View>
      {
        // if: legal
      }
      <Text className="text-muted-foreground text-center text-xs">
        By continuing, you agree to the <PageLink path="/terms">Terms</PageLink> and the{" "}
        <PageLink path="/privacy">Privacy Policy</PageLink>.
      </Text>
      {
        // end: legal
      }
    </View>
  );
};

const CodeStep = ({ email, onBack }: { readonly email: string; readonly onBack: () => void }) => {
  const [code, setCode] = useState("");

  const resend = useMutation({
    mutationFn: async () => {
      await sendCode(email);
    },
    networkMode: "always",
  });

  const verify = useMutation({
    mutationFn: async (otp: string) =>
      await authClient.signIn.emailOtp({ email, name: nameFromEmail(email), otp }),
    networkMode: "always",
    onError: () => {
      setCode("");
    },
  });

  const verifying = verify.isPending || verify.isSuccess;

  const change = (next: string) => {
    setCode(next);

    if (next.length === SIGN_IN_CODE_LENGTH) {
      verify.mutate(next);
    }
  };

  return (
    <View className="gap-4">
      <Text className="text-muted-foreground text-center text-sm">
        We sent a {SIGN_IN_CODE_LENGTH}-digit code to{" "}
        <Text className="text-foreground">{email}</Text>.
      </Text>
      <CodeInput
        disabled={verifying || resend.isPending}
        invalid={verify.isError && code === ""}
        onChange={change}
        value={code}
      />
      <Problem error={verify.error ?? resend.error} />
      {resend.isSuccess ? (
        <Text className="text-muted-foreground text-center text-sm">Sent a new code.</Text>
      ) : null}
      <View className="flex-row justify-between">
        <LinkButton disabled={verifying} onPress={onBack}>
          Use a different email
        </LinkButton>
        <LinkButton
          disabled={verifying || resend.isPending}
          onPress={() => {
            verify.reset();
            resend.mutate();
          }}
        >
          Resend code
        </LinkButton>
      </View>
    </View>
  );
};

export const SignInForm = () => {
  const [sentTo, setSentTo] = useState<string | null>(null);

  return sentTo === null ? (
    <EmailStep onSent={setSentTo} />
  ) : (
    <CodeStep
      email={sentTo}
      onBack={() => {
        setSentTo(null);
      }}
    />
  );
};
