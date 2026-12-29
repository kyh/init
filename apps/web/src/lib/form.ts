"use client";

import { createFormHook } from "@tanstack/react-form";

import { fieldContext, formContext } from "#/lib/form-context.ts";
import { SelectField } from "#/components/form/select-field.tsx";
import { SubmitButton } from "#/components/form/submit-button.tsx";
import { TextField } from "#/components/form/text-field.tsx";

const appForm = createFormHook({
  fieldComponents: {
    SelectField,
    TextField,
  },
  fieldContext,
  formComponents: {
    SubmitButton,
  },
  formContext,
});

/**
 * Bound fields own labels, validation state and errors. See TanStack Form composition.
 *
 * Every submit validates again. Without `canSubmitWhenInvalid`, an `onBlur` error the user has
 * since corrected makes TanStack Form ignore the first Enter. Invalid values still never submit.
 */
export const useAppForm: typeof appForm.useAppForm = (options) =>
  appForm.useAppForm({ canSubmitWhenInvalid: true, ...options });
