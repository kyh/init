import { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { queryClient } from "#/utils/api.ts";
import { authClient } from "#/utils/auth.ts";
import { watchDevice } from "#/utils/query-managers.ts";

import "../styles.css";

void SplashScreen.preventAutoHideAsync();

watchDevice();

const RootLayout = () => {
  const { data: session, isPending } = authClient.useSession();
  const signedIn = session !== null;

  useEffect(() => {
    if (!isPending) {
      SplashScreen.hide();
    }
  }, [isPending]);

  return (
    <QueryClientProvider client={queryClient}>
      <Stack
        screenOptions={{
          animation: "fade",
          contentStyle: { backgroundColor: "transparent" },
          headerShown: false,
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      <StatusBar />
    </QueryClientProvider>
  );
};

export default RootLayout;
