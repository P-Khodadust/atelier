import { Field } from "@base-ui/react/field";
import { CircleAlert } from "lucide-react";
import type { ComponentProps } from "react";
import { Input } from "./input";

type TextFieldProps = ComponentProps<"input"> & {
  name: string;
  label: string;
  /** Says how to fix the field. Shown when the form is sent and the value is not valid. */
  hint: string;
  isValid: (value: unknown) => boolean;
};

/** A required input with its label and error text. */
export function TextField({ name, label, hint, isValid, ...props }: TextFieldProps) {
  return (
    <Field.Root
      name={name}
      validate={(value) => (isValid(value) ? null : hint)}
      className="grid gap-3"
    >
      <Field.Label className="font-semibold">{label}</Field.Label>
      <Input
        required
        className="data-invalid:border-ink data-invalid:inset-ring data-invalid:inset-ring-ink"
        {...props}
      />
      <Field.Error className="flex gap-2 text-sm font-medium">
        <CircleAlert aria-hidden className="size-5 shrink-0" />
        {hint}
      </Field.Error>
    </Field.Root>
  );
}
