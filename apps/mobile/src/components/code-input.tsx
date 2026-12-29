import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { SIGN_IN_CODE_LENGTH } from "@repo/permissions/sign-in-code";

const CELLS = Array.from({ length: SIGN_IN_CODE_LENGTH }, (_, index) => index);

const SECOND_HALF = SIGN_IN_CODE_LENGTH / 2;

interface CodeInputProps {
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly onChange: (code: string) => void;
  readonly value: string;
}

const toneOf = (invalid: boolean, active: boolean) => {
  if (invalid) {
    return "border-destructive/50";
  }

  return active ? "border-ring" : "border-input";
};

export const CodeInput = ({ disabled, invalid, onChange, value }: CodeInputProps) => {
  const [focused, setFocused] = useState(false);

  return (
    <View className="flex-row justify-center gap-2">
      {CELLS.map((index) => {
        const active = focused && !disabled && index === value.length;

        return (
          <View
            key={index}
            importantForAccessibility="no-hide-descendants"
            className={`bg-input/40 h-12 max-w-10 flex-1 items-center justify-center rounded-lg border ${toneOf(invalid, active)} ${index === SECOND_HALF ? "ml-3" : ""}`}
          >
            <Text className="text-foreground font-mono text-lg font-medium">{value[index]}</Text>
            {/* oxlint-disable-next-line outtrue/no-raw-values -- the web caret's width, between two steps */}
            {active ? <View className="bg-foreground absolute h-5 w-[1.5px]" /> : null}
          </View>
        );
      })}
      <TextInput
        accessibilityLabel="Sign-in code"
        autoComplete="one-time-code"
        autoFocus
        caretHidden
        className="absolute inset-0 opacity-[0.02]"
        keyboardType="number-pad"
        maxLength={SIGN_IN_CODE_LENGTH}
        onBlur={() => {
          setFocused(false);
        }}
        onChangeText={(text) => {
          if (!disabled) {
            onChange(text.replaceAll(/\D/gu, ""));
          }
        }}
        onFocus={() => {
          setFocused(true);
        }}
        textContentType="oneTimeCode"
        value={value}
      />
    </View>
  );
};
