const fs = require("node:fs");
const path = require("node:path");
const { z } = require("zod");

const indexPath = path.join(__dirname, "knowledge", "adobe-ae-desktop.json");
const guidePath = path.join(__dirname, "effects.md");
let cachedIndex, cachedGuide;

function docs() {
  if (!cachedIndex) cachedIndex = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  return cachedIndex;
}

function effectGuides() {
  if (cachedGuide) return cachedGuide;
  const categories = new Set(["Blur & Sharpen","Distort","Generate","Noise & Grain","Perspective","Transition","Matte and Channel","Simulation"]);
  let category = "Stylize";
  cachedGuide = [];
  for (const line of fs.readFileSync(guidePath, "utf8").split("\n")) {
    if (line.startsWith("## ")) {
      const heading = line.slice(3).trim();
      if (categories.has(heading)) category = heading;
    }
    if (!line.startsWith("| ") || !line.includes("](https://")) continue;
    const cells = line.split("|").slice(1,-1).map(value => value.trim());
    const link = /^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/.exec(cells[1]);
    if (!link || !/^`[^`]+`$/.test(cells[2])) continue;
    cachedGuide.push({category,cue:cells[0],name:link[1],source:link[2],
      matchName:cells[2].slice(1,-1),guidance:cells[3]});
  }
  return cachedGuide;
}

function stylizeEffects() {
  return effectGuides().filter(effect => effect.category === "Stylize");
}

function score(text, words) {
  const value = text.toLowerCase();
  return words.reduce((sum, word) => sum + (value.includes(word) ? 1 : 0), 0);
}

function registerDocsTools(server) {
  const result = value => ({content:[{type:"text",text:JSON.stringify(value)}]});
  server.registerTool("motion_docs_search", {
    description:"Search titles and section headings from Adobe's After Effects desktop guide. Returns source article URLs.",
    annotations:{readOnlyHint:true},
    inputSchema:{query:z.string().trim().min(1).max(120),limit:z.number().int().min(1).max(30).default(10)}
  }, ({query,limit}) => {
    const words = query.toLowerCase().match(/[a-z0-9]+/g) || [];
    const found = docs().pages.map(page => {
      const titleScore = score(page.title, words) * 4;
      const matchedHeadings = page.headings.filter(h => score(h, words) > 0);
      const rank = titleScore + matchedHeadings.reduce((n,h) => n + score(h,words), 0);
      return {title:page.title,url:page.url,matchedHeadings:matchedHeadings.slice(0,8),rank};
    }).filter(page => page.rank > 0).sort((a,b) => b.rank - a.rank || a.title.localeCompare(b.title));
    return result({source:docs().source,indexed:docs().indexed,total:found.length,results:found.slice(0,limit)});
  });
  server.registerTool("motion_stylize_effects", {
    description:"Find usage notes for AE Stylize effects. Verify match names against the installed host.",
    annotations:{readOnlyHint:true}, inputSchema:{query:z.string().max(120).default("")}
  }, ({query}) => {
    const words = query.toLowerCase().match(/[a-z0-9]+/g) || [];
    const rows = stylizeEffects().filter(e => !words.length || score([e.cue,e.name,e.matchName,e.guidance].join(" "),words) > 0);
    return result({total:rows.length,effects:rows});
  });
  server.registerTool("motion_effects_search", {
    description:"Search curated effect usage notes and visual cues across categories. Verify match names and controls with motion_ae_inspect before editing.",
    annotations:{readOnlyHint:true},
    inputSchema:{query:z.string().max(120).default(""),limit:z.number().int().min(1).max(100).default(20)}
  }, ({query,limit}) => {
    const words = query.toLowerCase().match(/[a-z0-9]+/g) || [];
    const rows = effectGuides().map(effect => ({effect,rank:score(effect.name,words)*4 +
      score([effect.category,effect.cue,effect.matchName,effect.guidance].join(" "),words)}))
      .filter(row => !words.length || row.rank > 0).sort((a,b) => b.rank-a.rank);
    return result({total:rows.length,effects:rows.slice(0,limit).map(row => row.effect)});
  });
}

module.exports = { registerDocsTools, stylizeEffects, effectGuides };
