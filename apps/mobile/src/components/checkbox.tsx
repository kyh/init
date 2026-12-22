import { Pressable } from "react-native";

import { CheckIcon } from "#/components/icon.ts";

interface CheckboxProps {
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly label: string;
  readonly onPress: () => void;
}

export const Checkbox = ({ checked, disabled = false, label, onPress }: CheckboxProps) => (
  <Pressable
    accessibilityLabel={label}
    accessibilityRole="checkbox"
    accessibilityState={{ checked, disabled }}
    disabled={disabled}
    hitSlop={14}
    onPress={onPress}
    className={`mt-1 size-4 items-center justify-center rounded-[4px] border ${checked ? "border-primary bg-primary" : "border-input bg-input/30"} ${disabled ? "opacity-50" : ""}`}
  >
    {checked ? <CheckIcon size={14} className="text-primary-foreground" /> : null}
  </Pressable>
);
