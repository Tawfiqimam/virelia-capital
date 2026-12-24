import { loadState } from "@/lib/store";
import { publicView } from "@/lib/server";

export default async function LegalPage({ page, title, intro }: {
  page: "terms" | "privacy" | "risk"; title: string; intro: string;
}) {
  const pub = publicView(await loadState());
  const text = pub.settings.legalPages?.[page] || "";
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      <section className="panelhead"><div className="wrap">
        <div className="eyebrow">Legal</div>
        <h1 style={{ fontSize: "clamp(32px,4.6vw,48px)" }}>{title}</h1>
        <p className="muted">{intro}</p>
      </div></section>
      <section className="section"><div className="wrap" style={{ maxWidth: 860 }}>
        {blocks.map((block, i) => {
          const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
          const heading = lines[0]?.startsWith("## ") ? lines[0].slice(3) : "";
          const paras = heading ? lines.slice(1) : lines;
          return (
            <div className="card" key={i} style={{ marginBottom: 16 }}>
              {heading ? <h3>{heading}</h3> : null}
              {paras.map((para, j) => <p className="muted" key={j}>{para}</p>)}
            </div>
          );
        })}
      </div></section>
    </>
  );
}
