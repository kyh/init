import { TextInput } from "react-native";
import type { TextInputProps } from "react-native";

interface InputProps extends Omit<TextInputProps, "className"> {
  readonly invalid?: boolean;
  readonly label: string;
}

export const Input = ({ invalid = false, label, ...props }: InputProps) => (
  <TextInput
    accessibilityLabel={label}
    // oxlint-disable-next-line outtrue/no-raw-values -- text-base would also set a line height
    className={`text-foreground placeholder:text-muted-foreground bg-input/30 h-9 rounded-md border pt-0 pr-2.5 pb-0 pl-2.5 text-[16px] ${invalid ? "border-destructive" : "border-input focus:border-ring"}`}
    {...props}
  />
);
