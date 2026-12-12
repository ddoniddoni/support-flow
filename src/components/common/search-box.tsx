"use client";

import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Search field that applies its value 300ms after typing stops (or on Enter) and follows outside changes. */
export function SearchBox({
  value,
  onSearch,
  label,
  placeholder = "제목으로 검색",
  className,
}: {
  value: string;
  onSearch: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  const [input, setInput] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  // Follow URL changes made elsewhere (back button, "모두 지우기") without remounting the field.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value !== input.trim()) setInput(value);
  }

  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed === value) return;
    const timer = window.setTimeout(() => onSearch(trimmed), 300);
    return () => window.clearTimeout(timer);
  }, [input, value, onSearch]);

  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        type="search"
        aria-label={label}
        className="h-9 pr-8 pl-9"
        value={input}
        placeholder={placeholder}
        onChange={(event) => setInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSearch(input.trim());
        }}
      />
      {input ? (
        <button
          type="button"
          aria-label="검색어 지우기"
          className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => {
            setInput("");
            onSearch("");
          }}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
