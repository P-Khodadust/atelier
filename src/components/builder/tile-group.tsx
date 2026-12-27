import { type ReactNode, useId } from "react";
import { RadioGroup, RadioTile } from "@/components/ui/radio-group";

type TileGroupProps<Option extends string> = {
  label: string;
  options: readonly Option[];
  value: Option;
  onChange: (option: Option) => void;
  className: string;
  children: (option: Option) => ReactNode;
};

export function TileGroup<Option extends string>({
  label,
  options,
  value,
  onChange,
  className,
  children,
}: TileGroupProps<Option>) {
  const labelId = useId();
  return (
    <div className="grid gap-3">
      <span id={labelId} className="font-semibold">
        {label}
      </span>
      <RadioGroup
        aria-labelledby={labelId}
        value={value}
        onValueChange={onChange}
        className={className}
      >
        {options.map((option) => (
          <RadioTile key={option} value={option}>
            {children(option)}
          </RadioTile>
        ))}
      </RadioGroup>
    </div>
  );
}
