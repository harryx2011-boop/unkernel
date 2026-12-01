import { CornerDownLeft } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { isShell, oneLine, splitBlocks } from "./blocks";

export function MessageBody({ text, onType }: { text: string; onType: (cmd: string) => void }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {splitBlocks(text).map((b, i) =>
        b.kind === "text" ? (
          <p key={i} className="whitespace-pre-wrap">
            {b.text.split(/`([^`\n]+)`/).map((part, j) =>
              j % 2 ? (
                <code key={j} className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[13px]">
                  {part}
                </code>
              ) : (
                part
              ),
            )}
          </p>
        ) : (
          <div key={i} className="field relative">
            <pre className="overflow-x-auto p-3 pr-11 font-mono text-[13px] leading-snug">{b.code}</pre>
            {isShell(b.lang) && (
              <IconButton
                label="Type into terminal"
                icon={<CornerDownLeft />}
                size="sm"
                onClick={() => onType(oneLine(b.code))}
                className="press absolute top-1.5 right-1.5"
              />
            )}
          </div>
        ),
      )}
    </div>
  );
}
