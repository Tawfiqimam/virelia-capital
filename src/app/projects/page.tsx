"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fmtUsd, ProjectCard, Reveal, type PublicProject } from "@/components/ui";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [country, setCountry] = useState("");
  const [risk, setRisk] = useState("");
  const [termMonths, setTermMonths] = useState(1);
  const [sort, setSort] = useState("featured");
  const [compare, setCompare] = useState<PublicProject[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    fetch("/api/state?scope=public").then((r) => r.json()).then((d) => { setProjects(d.projects || []); setLoaded(true); });
  }, []);
  const sectors = [...new Set(projects.map((p) => p.sector))];
  const countries = [...new Set(projects.map((p) => p.country))];
  const filtered = useMemo(() => {
    let list = projects.filter((p) =>
      (!query || `${p.name} ${p.company} ${p.ticker}`.toLowerCase().includes(query.toLowerCase())) &&
      (!sector || p.sector === sector) && (!country || p.country === country) && (!risk || p.riskLevel === risk));
    if (sort === "return") list = [...list].sort((a, b) => (b.returnsByTerm[String(termMonths)] || 0) - (a.returnsByTerm[String(termMonths)] || 0));
    if (sort === "minimum") list = [...list].sort((a, b) => a.minCents - b.minCents);
    if (sort === "progress") list = [...list].sort((a, b) => (b.raisedCents / Math.max(1, b.allocationCents)) - (a.raisedCents / Math.max(1, a.allocationCents)));
    if (sort === "featured") list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    return list;
  }, [projects, query, sector, country, risk, sort, termMonths]);
  function toggleCompare(p: PublicProject) {
    setCompare((c) => c.some((x) => x.id === p.id) ? c.filter((x) => x.id !== p.id) : [...c.slice(-2), p]);
  }
  return (
    <>
      <section className="panelhead">
        <div className="wrap">
          <div className="eyebrow">Share Projects</div>
          <h1 style={{ fontSize: "clamp(32px,4.6vw,48px)" }}>Choose a project. Choose your term.</h1>
          <p className="muted" style={{ maxWidth: 700 }}>Search and filter every open share project by sector, country and risk. Compare up to three projects side by side before you invest.</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="formgrid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))" }}>
              <div><label>Search</label><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Project, company or ticker" /></div>
              <div><label>Sector</label><select value={sector} onChange={(e) => setSector(e.target.value)}><option value="">All sectors</option>{sectors.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div><label>Country</label><select value={country} onChange={(e) => setCountry(e.target.value)}><option value="">All countries</option>{countries.map((x) => <option key={x}>{x}</option>)}</select></div>
              <div><label>Risk level</label><select value={risk} onChange={(e) => setRisk(e.target.value)}><option value="">All risk levels</option><option>Low</option><option>Medium</option><option>High</option></select></div>
              <div><label>Term for return</label><select value={termMonths} onChange={(e) => setTermMonths(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((t) => <option key={t} value={t}>{t} {t === 1 ? "month" : "months"}</option>)}</select></div>
              <div><label>Sort by</label><select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="featured">Featured first</option><option value="return">Highest target return</option>
                <option value="minimum">Lowest minimum</option><option value="progress">Funding progress</option>
              </select></div>
            </div>
          </div>
          <div className="chiprow" style={{ margin: "0 0 24px" }}>
            <button className={sector === "" ? "chip active" : "chip"} onClick={() => setSector("")}>All projects</button>
            {sectors.map((x) => (
              <button key={x} className={sector === x ? "chip active" : "chip"} onClick={() => setSector(sector === x ? "" : x)}>{x}</button>
            ))}
          </div>
          {!loaded ? <p className="muted">Loading projects.</p> : filtered.length ? (
            <div className="grid grid3">
              {filtered.map((p, i) => <Reveal key={p.id} delay={(i % 3) * 100}><ProjectCard p={p} compare={compare.some((x) => x.id === p.id)} onCompare={toggleCompare} /></Reveal>)}
            </div>
          ) : (
            <div className="card"><h3>No project matches your filters</h3><p className="muted">Clear a filter or open a client account to be ready when the next project is published.</p></div>
          )}
          {compare.length > 1 ? (
            <div style={{ marginTop: 34 }}>
              <h2>Compare projects</h2>
              <div className="tablewrap">
                <table>
                  <thead><tr><th>Detail</th>{compare.map((p) => <th key={p.id}>{p.name}</th>)}</tr></thead>
                  <tbody>
                    <tr><td>Company</td>{compare.map((p) => <td key={p.id}>{p.company}</td>)}</tr>
                    <tr><td>Sector and country</td>{compare.map((p) => <td key={p.id}>{p.sector}, {p.country}</td>)}</tr>
                    <tr><td>Risk level</td>{compare.map((p) => <td key={p.id}>{p.riskLevel}</td>)}</tr>
                    <tr><td>Minimum</td>{compare.map((p) => <td key={p.id}>{fmtUsd(p.minCents)}</td>)}</tr>
                    {[1, 2, 3, 4, 5, 6].map((t) => (
                      <tr key={t}><td>Target return {t} {t === 1 ? "month" : "months"}</td>{compare.map((p) => <td key={p.id}>{p.returnsByTerm[String(t)] || 0}%</td>)}</tr>
                    ))}
                    <tr><td>Funding progress</td>{compare.map((p) => <td key={p.id}>{p.allocationCents ? ((p.raisedCents / p.allocationCents) * 100).toFixed(1) : 0}% with {p.backers} backers</td>)}</tr>
                    <tr><td>Action</td>{compare.map((p) => <td key={p.id}><Link className="btn small" href={`/projects/${p.id}`}>View project</Link></td>)}</tr>
                  </tbody>
                </table>
              </div>
              <p className="small muted">Target returns are objectives for each term and are not guaranteed.</p>
            </div>
          ) : compare.length === 1 ? (
            <div className="comparebar" style={{ marginTop: 24 }}>
              <span>{compare[0].name} selected. Add one more project to compare.</span>
              <button className="btn small gold" onClick={() => setCompare([])}>Clear</button>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
