import { focusManager, onlineManager } from "@tanstack/react-query";
import { addNetworkStateListener, getNetworkStateAsync } from "expo-network";
import { AppState } from "react-native";

/**
 * React Native has no `window` events, so TanStack Query is told here when the phone goes on or
 * offline and when the app comes back to the front. Without this it never refetches on either.
 */
export const watchDevice = () => {
  onlineManager.setEventListener((setOnline) => {
    let heard = false;

    const subscription = addNetworkStateListener(({ isConnected }) => {
      heard = true;
      setOnline(isConnected ?? false);
    });

    const readOnce = async () => {
      try {
        const { isConnected } = await getNetworkStateAsync();

        if (!heard) {
          setOnline(isConnected ?? false);
        }
      } catch (error) {
        console.warn("Could not read the network state; waiting for its next change.", error);
      }
    };

    void readOnce();

    return () => {
      subscription.remove();
    };
  });

  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener("change", (status) => {
      setFocused(status === "active");
    });

    return () => {
      subscription.remove();
    };
  });
};
