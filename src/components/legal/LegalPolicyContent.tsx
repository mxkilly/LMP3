import type { ReactNode } from "react";

type LegalBlock =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

function inlineText(value: string): ReactNode[] {
  return value.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={`${index}-${part.slice(0, 12)}`} className="font-bold text-brand-black">{part.slice(2, -2)}</strong>
      : <span key={`${index}-${part.slice(0, 12)}`}>{part}</span>
  );
}

export function parseLegalPolicyMarkdown(content: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", text: paragraph.join(" ") });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: "list", items: list });
    list = [];
  };

  for (const rawLine of content.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^(##|###)\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: heading[1].length as 2 | 3, text: heading[2] });
      continue;
    }

    if (line.startsWith("- ")) {
      flushParagraph();
      list.push(line.slice(2).trim());
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

export default function LegalPolicyContent({ content }: { content: string }) {
  return (
    <div className="space-y-5 text-[15px] leading-7 text-gray-700">
      {parseLegalPolicyMarkdown(content).map((block, index) => {
        if (block.type === "heading") {
          return block.level === 2 ? (
            <h2 key={`${block.type}-${index}`} className="pt-4 font-display text-lg font-black tracking-tight text-brand-black sm:text-xl">
              {inlineText(block.text)}
            </h2>
          ) : (
            <h3 key={`${block.type}-${index}`} className="pt-2 text-sm font-black uppercase tracking-wider text-brand-black">
              {inlineText(block.text)}
            </h3>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={`${block.type}-${index}`} className="list-disc space-y-2 pl-5 marker:text-brand-gold">
              {block.items.map((item, itemIndex) => <li key={`${itemIndex}-${item.slice(0, 20)}`}>{inlineText(item)}</li>)}
            </ul>
          );
        }
        return <p key={`${block.type}-${index}`}>{inlineText(block.text)}</p>;
      })}
    </div>
  );
}
