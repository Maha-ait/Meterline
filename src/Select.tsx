import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
export function Choice({
  label,
  value,
  options,
  onChange,
  icons,
  placeholder = "Select",
  name,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
  icons?: Record<string, string>;
  placeholder?: string;
  name?: string;
}) {
  return (
    <Select.Root name={name} value={value} onValueChange={onChange}>
      <Select.Trigger aria-label={label} className="choice">
        <Select.Value placeholder={placeholder} />
        <Select.Icon>
          <ChevronDown />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="menu"
          position="popper"
          align="start"
          sideOffset={5}
          collisionPadding={10}
        >
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item
                className="choiceItem"
                value={o}
                key={o}
                textValue={o}
              >
                <Select.ItemText>
                  {icons?.[o] && (
                    <img width={21} height={21} alt="" src={icons[o]} />
                  )}
                  {o}
                </Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
