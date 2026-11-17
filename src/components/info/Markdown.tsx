import type { ReactNode } from "react";

import { ApplyButtons } from "@/components/info/ApplyButtons";
import { SalaryGuide } from "@/components/info/SalaryGuide";

/**
 * Tiny Markdown renderer for the info pages (server only, no dependencies).
 * Supports: ## / ### headings, paragraphs, "- " and "1. " lists, "> " callouts,
 * "| a | b |" tables (first row = header), **bold**, [text](url), bare emails,
 * and the [[apply]] / [[salaries]] tokens.
 */
export type Heading = { id: string; text: string };

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const strip = (s: string) => s.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)|([\w.+-]+@[\w-]+\.[\w.]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<strong key={k} className="font-semibold text-plum">{inline(m[1], k)}</strong>);
    else if (m[2]) {
      const external = /^https?:/.test(m[3]!);
      out.push(
        <a key={k} href={m[3]} className="font-semibold text-plum underline decoration-rose underline-offset-4 hover:text-rose-deep" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {m[2]}
        </a>,
      );
    } else if (m[4]) {
      const email = m[4].replace(/\.$/, "");
      out.push(
        <a key={k} href={`mailto:${email}`} className="font-semibold text-plum underline decoration-rose underline-offset-4 hover:text-rose-deep">
          {email}
        </a>,
      );
      if (m[4].endsWith(".")) out.push(".");
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block =
  | { t: "h2" | "h3" | "p"; text: string }
  | { t: "ul" | "ol" | "quote"; items: string[] }
  | { t: "table"; rows: string[][] }
  | { t: "apply" }
  | { t: "salaries" };

function parse(md: string): Block[] {
  const blocks: Block[] = [];
  const lines = md.replace(/\r/g, "").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!.trim();
    if (!line) {
      i++;
      continue;
    }
    if (line === "[[apply]]") {
      blocks.push({ t: "apply" });
      i++;
    } else if (line === "[[salaries]]") {
      blocks.push({ t: "salaries" });
      i++;
    } else if (line.startsWith("### ")) {
      blocks.push({ t: "h3", text: line.slice(4) });
      i++;
    } else if (line.startsWith("## ")) {
      blocks.push({ t: "h2", text: line.slice(3) });
      i++;
    } else if (line.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("- ")) items.push(lines[i++]!.trim().slice(2));
      blocks.push({ t: "ul", items });
    } else if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i]!.trim())) items.push(lines[i++]!.trim().replace(/^\d+\.\s/, ""));
      blocks.push({ t: "ol", items });
    } else if (line.startsWith(">")) {
      const items: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith(">")) {
        const l = lines[i++]!.trim().replace(/^>\s?/, "");
        if (l) items.push(l);
      }
      blocks.push({ t: "quote", items });
    } else if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|"))
        rows.push(lines[i++]!.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      blocks.push({ t: "table", rows });
    } else {
      blocks.push({ t: "p", text: line });
      i++;
    }
  }
  return blocks;
}

export function headings(md: string): Heading[] {
  return parse(md)
    .filter((b): b is { t: "h2"; text: string } => b.t === "h2")
    .map((b) => ({ id: slugify(strip(b.text)), text: strip(b.text) }));
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="text-[0.98rem] leading-relaxed text-ink/85">
      {parse(source).map((b, i) => {
        switch (b.t) {
          case "h2":
            return (
              <h2 key={i} id={slugify(strip(b.text))} className="mt-12 scroll-mt-24 font-display text-[1.6rem] leading-tight text-plum first:mt-0 sm:text-[1.85rem]">
                {inline(b.text, `h${i}`)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="mt-7 text-[1.05rem] font-bold text-plum">
                {inline(b.text, `h${i}`)}
              </h3>
            );
          case "p":
            return (
              <p key={i} className="mt-3">
                {inline(b.text, `p${i}`)}
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="mt-3 space-y-2">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-rose" aria-hidden="true" />
                    <span>{inline(it, `u${i}-${j}`)}</span>
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="mt-3 space-y-2">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blush text-xs font-bold text-plum">{j + 1}</span>
                    <span>{inline(it, `o${i}-${j}`)}</span>
                  </li>
                ))}
              </ol>
            );
          case "quote":
            return (
              <div key={i} className="mt-5 rounded-2xl border-l-4 border-rose bg-blush/50 px-5 py-4 text-plum">
                {b.items.map((it, j) => (
                  <p key={j} className={j ? "mt-1 text-sm" : ""}>
                    {inline(it, `q${i}-${j}`)}
                  </p>
                ))}
              </div>
            );
          case "table": {
            const [head, ...rows] = b.rows;
            return (
              <div key={i} className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-paper text-plum">
                    <tr>
                      {head!.map((c) => (
                        <th key={c} scope="col" className="px-3 py-3 font-bold sm:px-4">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k} className={`px-3 py-3 sm:px-4 ${k ? "tabular-nums" : "font-semibold text-plum"}`}>
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          case "salaries":
            return <SalaryGuide key={i} />;
          case "apply":
            return (
              <div key={i} className="mt-6">
                <ApplyButtons />
              </div>
            );
        }
      })}
    </div>
  );
}
