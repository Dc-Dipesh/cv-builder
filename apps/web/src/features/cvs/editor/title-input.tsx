import { useState } from 'react';
import { Input } from '@/components/ui/input';

/** The name in the CV list. It does not appear on the CV itself. */
export function TitleInput({ title, onChange }: { title: string; onChange: (title: string) => void }) {
  const [text, setText] = useState(title);
  return (
    <Input
      aria-label="CV title"
      value={text}
      maxLength={120}
      onChange={(event) => {
        setText(event.target.value);
        const next = event.target.value.trim();
        if (next) onChange(next);
      }}
      // A CV needs a title, so an empty one goes back to the last that was saved.
      onBlur={() => !text.trim() && setText(title)}
      className="h-9 min-w-0 border-transparent bg-transparent px-2 font-semibold shadow-none hover:border-input md:text-base"
    />
  );
}
