import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { PressableProps } from "react-native";

const SURFACE = {
  default: "bg-primary border-transparent active:opacity-80",
  destructive: "bg-destructive/20 border-transparent active:bg-destructive/30",
  outline: "border-input bg-input/30 active:bg-muted",
} as const;

const LABEL = {
  default: "text-primary-foreground",
  destructive: "text-destructive",
  outline: "text-foreground",
} as const;

const HEIGHT = { default: "h-9", sm: "h-8" } as const;

interface ButtonProps {
  readonly children: string;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly onPress: () => void;
  readonly size?: keyof typeof HEIGHT;
  readonly variant?: keyof typeof SURFACE;
}

export const Button = ({
  children,
  disabled = false,
  loading = false,
  onPress,
  size = "default",
  variant = "default",
}: ButtonProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ busy: loading, disabled: disabled || loading }}
    disabled={disabled || loading}
    onPress={onPress}
    className={`items-center justify-center rounded-md border px-2.5 ${HEIGHT[size]} ${SURFACE[variant]} ${disabled ? "opacity-50" : ""}`}
  >
    <Text className={`text-sm font-medium ${LABEL[variant]} ${loading ? "opacity-0" : ""}`}>
      {children}
    </Text>
    {loading ? (
      <View className="absolute inset-0 items-center justify-center">
        <ActivityIndicator size="small" className={LABEL[variant]} />
      </View>
    ) : null}
  </Pressable>
);

interface LinkButtonProps {
  readonly children: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}

export const LinkButton = ({ children, disabled = false, onPress }: LinkButtonProps) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    hitSlop={8}
    onPress={onPress}
    className={`h-8 justify-center px-2.5 ${disabled ? "opacity-50" : "active:opacity-60"}`}
  >
    <Text className="text-primary text-sm font-medium">{children}</Text>
  </Pressable>
);

interface IconButtonProps extends Pick<PressableProps, "children" | "disabled"> {
  readonly label: string;
  readonly onPress: () => void;
}

export const IconButton = ({ children, disabled, label, onPress }: IconButtonProps) => (
  <Pressable
    accessibilityLabel={label}
    accessibilityRole="button"
    disabled={disabled}
    hitSlop={4}
    onPress={onPress}
    className="active:bg-muted/50 size-9 items-center justify-center rounded-md"
  >
    {children}
  </Pressable>
);
