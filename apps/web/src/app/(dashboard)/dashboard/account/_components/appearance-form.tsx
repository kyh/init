"use client";

import { useId } from "react";
import Image from "next/image";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import { useTheme } from "next-themes";
import { Check, Minus } from "lucide-react";

import { useIsHydrated } from "#/lib/use-is-hydrated.ts";

const items = [
  {
    image: "/assets/ui-light.webp",
    label: "Light",
    value: "light",
  },
  {
    image: "/assets/ui-dark.webp",
    label: "Dark",
    value: "dark",
  },
  {
    image: "/assets/ui-system.webp",
    label: "System",
    value: "system",
  },
];

export const AppearanceForm = () => {
  const id = useId();
  const { theme, setTheme } = useTheme();
  const hydrated = useIsHydrated();

  return (
    <RadioGroup className="flex gap-5" onValueChange={setTheme} value={hydrated ? theme : null}>
      {items.map((item) => (
        <label key={item.value} htmlFor={`${id}-${item.value}`}>
          <RadioGroupItem
            id={`${id}-${item.value}`}
            value={item.value}
            className="peer sr-only after:absolute after:inset-0"
          />
          <Image
            src={item.image}
            alt={item.label}
            width={176}
            height={140}
            className="w-30 border-input ring-offset-background peer-[:focus-visible]:ring-ring/70 peer-data-checked:border-ring peer-data-checked:bg-accent relative overflow-hidden rounded-lg border shadow-sm shadow-black/[.04] transition-colors peer-data-[disabled]:cursor-not-allowed peer-data-[disabled]:opacity-50 peer-[:focus-visible]:ring-2 peer-[:focus-visible]:ring-offset-2"
          />
          <span className="peer-data-unchecked:text-muted-foreground/70 group mt-2 flex items-center gap-1">
            <Check
              size={16}
              strokeWidth={2}
              className="peer-data-unchecked:group-[]:hidden shrink-0"
              aria-hidden="true"
            />
            <Minus
              size={16}
              strokeWidth={2}
              className="peer-data-checked:group-[]:hidden shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-medium">{item.label}</span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
};
