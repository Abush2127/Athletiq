"use client";

import type { CheckInFormField } from "@/lib/types/domain";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Camera } from "lucide-react";

const SCALE_FIELDS = ["rating_scale", "energy", "stress", "hunger", "soreness", "satisfaction"];

export function CheckInFieldInput({
  field,
  value,
  onChange,
}: {
  field: CheckInFormField;
  value: string;
  onChange: (v: string) => void;
}) {
  if (SCALE_FIELDS.includes(field.type)) {
    const n = Number(value) || 0;
    return (
      <div className="flex gap-1.5">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onChange(String(v))}
            className={cn(
              "flex h-9 flex-1 items-center justify-center rounded-lg border text-xs font-semibold tabular",
              n === v ? "border-lime bg-lime/20 text-lime-foreground dark:text-lime" : "border-border text-muted-foreground"
            )}
          >
            {v}
          </button>
        ))}
      </div>
    );
  }

  if (field.type === "yes_no") {
    return (
      <RadioGroup value={value} onValueChange={onChange} className="flex gap-4">
        <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="yes" /> Yes</label>
        <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="no" /> No</label>
      </RadioGroup>
    );
  }

  if (field.type === "multiple_choice" && field.options) {
    return (
      <RadioGroup value={value} onValueChange={onChange} className="gap-2">
        {field.options.map((o) => (
          <label key={o} className="flex items-center gap-2 text-sm"><RadioGroupItem value={o} /> {o}</label>
        ))}
      </RadioGroup>
    );
  }

  if (field.type === "long_text") {
    return <Textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type your answer…" />;
  }

  if (field.type === "number" || field.type === "weight") {
    return (
      <div className="flex items-center gap-2">
        <Input inputMode="decimal" type="number" value={value} onChange={(e) => onChange(e.target.value)} className="max-w-40" />
        {field.type === "weight" && <span className="text-sm text-muted-foreground">lb</span>}
      </div>
    );
  }

  if (field.type === "sleep") {
    return <Input inputMode="decimal" type="number" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Hours" className="max-w-32" />;
  }

  if (field.type === "measurements") {
    return <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="e.g. Waist 34in, Chest 42in" />;
  }

  if (field.type === "progress_photo") {
    return (
      <button type="button" className="flex h-24 w-24 items-center justify-center rounded-xl border-2 border-dashed border-border text-muted-foreground hover:border-lime hover:text-foreground">
        <Camera className="size-5" />
      </button>
    );
  }

  return <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Type your answer…" />;
}

export function CheckInFieldLabel({ field }: { field: CheckInFormField }) {
  return (
    <Label className="text-sm font-medium">
      {field.label} {field.required && <span className="text-destructive">*</span>}
    </Label>
  );
}
