import { useState } from "react";
import { KeyboardAvoidingView, ScrollView, Text, View } from "react-native";

import { SignInForm } from "#/components/sign-in-form.tsx";

const COPY = {
  login: {
    detail: null,
    question: "Don't have an account?",
    switchTo: "Register",
    title: "Welcome back",
  },
  register: {
    detail: "Enter your email and we'll send you a code. No password needed.",
    question: "Already have an account?",
    switchTo: "Login",
    title: "Create an account",
  },
} as const;

const SignIn = () => {
  const [page, setPage] = useState<keyof typeof COPY>("login");
  const copy = COPY[page];

  return (
    <View className="bg-background p-safe flex-1">
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          contentContainerClassName="grow justify-center gap-6 px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="gap-1">
            <Text
              accessibilityRole="header"
              className="text-foreground text-center text-xl font-medium"
            >
              {copy.title}
            </Text>
            {copy.detail === null ? null : (
              <Text className="text-muted-foreground text-center text-sm">{copy.detail}</Text>
            )}
          </View>
          <SignInForm key={page} />
          <Text className="text-muted-foreground text-center text-sm">
            {copy.question}{" "}
            <Text
              accessibilityRole="link"
              className="text-foreground underline"
              onPress={() => {
                setPage(page === "login" ? "register" : "login");
              }}
            >
              {copy.switchTo}
            </Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

export default SignIn;
