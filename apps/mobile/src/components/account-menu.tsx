import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { authFailureOf } from "@repo/permissions/auth-failure";
import { useMutation } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogOutIcon } from "#/components/icon.ts";
import { queryClient } from "#/utils/api.ts";
import { authClient } from "#/utils/auth.ts";

export const AccountMenu = ({ email }: { readonly email: string }) => {
  const [open, setOpen] = useState(false);
  const { top } = useSafeAreaInsets();

  const signOut = useMutation({
    mutationFn: async () => await authClient.signOut(),
    networkMode: "always",
    onSuccess: () => {
      queryClient.clear();
    },
  });

  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityLabel="Account menu"
        accessibilityRole="button"
        hitSlop={8}
        onPress={() => {
          setOpen(true);
        }}
        className="bg-muted border-border size-9 items-center justify-center rounded-full border"
      >
        <Text className="text-muted-foreground text-sm uppercase">{email.slice(0, 1)}</Text>
      </Pressable>
      {open ? (
        <Modal animationType="fade" onRequestClose={close} statusBarTranslucent transparent>
          <View className="flex-1">
            <Pressable
              accessibilityLabel="Close menu"
              accessibilityRole="button"
              className="absolute inset-0"
              onPress={close}
            />
            <View
              className="border-border bg-popover absolute right-5 w-56 rounded-md border p-1"
              style={{ top: top + 64 }}
            >
              <Text className="text-popover-foreground px-2 py-1.5 text-sm font-medium">
                {email}
              </Text>
              <View className="bg-border -mx-1 my-1 h-px" />
              <Pressable
                accessibilityRole="menuitem"
                disabled={signOut.isPending}
                onPress={() => {
                  signOut.mutate();
                }}
                className="active:bg-accent flex-row items-center gap-2 rounded-sm px-2 py-1.5"
              >
                <LogOutIcon size={16} className="text-popover-foreground" />
                <Text className="text-popover-foreground text-sm">Log out</Text>
              </Pressable>
              {signOut.isError ? (
                <Text className="text-destructive px-2 py-1.5 text-sm">
                  {authFailureOf(signOut.error).message}
                </Text>
              ) : null}
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
};
