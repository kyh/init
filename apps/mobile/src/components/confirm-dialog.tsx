import { Modal, Text, View } from "react-native";

import { Button } from "#/components/button.tsx";

interface ConfirmDialogProps {
  readonly confirmLabel: string;
  readonly description: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly title: string;
}

export const ConfirmDialog = ({
  confirmLabel,
  description,
  onCancel,
  onConfirm,
  title,
}: ConfirmDialogProps) => (
  <Modal animationType="fade" onRequestClose={onCancel} statusBarTranslucent transparent>
    <View className="flex-1 items-center justify-center bg-black/50 p-4">
      <View className="border-border bg-popover w-full max-w-sm gap-6 rounded-lg border p-6">
        <View className="gap-1.5">
          <Text accessibilityRole="header" className="text-foreground text-lg font-medium">
            {title}
          </Text>
          <Text className="text-muted-foreground text-sm">{description}</Text>
        </View>
        <View className="flex-row justify-end gap-2">
          <Button variant="outline" onPress={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" onPress={onConfirm}>
            {confirmLabel}
          </Button>
        </View>
      </View>
    </View>
  </Modal>
);
