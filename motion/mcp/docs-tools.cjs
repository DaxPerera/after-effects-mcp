const fs = require("node:fs");
const path = require("node:path");
const { z } = require("zod");

const indexPath = path.join(__dirname, "knowledge", "adobe-ae-desktop.json");
const guidePath = path.join(__dirname, "effects.md");
let cachedIndex;
let cachedGuide;

function docs() {
  if (!cachedIndex) cachedIndex = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  return cachedIndex;
}

function stylizeEffects() {
  if (cachedGuide) return cachedGuide;
  const text = fs.readFileSync(guidePath, "utf8");
  cachedGuide = text.split("\n").filter(line => line.startsWith("| ") && line.includes("](https://"))
    .map(line => {
      const cells = line.split("|").slice(1, -1).map(value => value.trim());
      const link = /^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/.exec(cells[1]);
      if (!link || !/^`[^`]+`$/.test(cells[2])) return null;
      return { cue:cells[0], name:link[1], source:link[2],
        matchName:cells[2].slice(1, -1), guidance:cells[3] };
    }).filter(Boolean);
  return cachedGuide;
}

function score(text, words) {
  const value = text.toLowerCase();
  return words.reduce((sum, word) => sum + (value.includes(word) ? 1 : 0), 0);
}

function registerDocsTools(server) {
  const result = value => ({content:[{type:"text",text:JSON.stringify(value)}]});
  server.registerTool("motion_docs_search", {
    description:"Search titles and section headings from Adobe's After Effects desktop guide. Returns original article URLs, not copied manual text. Use the source article for full details.",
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
    return result({source:docs().source,indexed:docs().indexed,total:found.length,
      results:found.slice(0,limit)});
  });
  server.registerTool("motion_stylize_effects", {
    description:"Find original usage notes for the 15 first-party AE Stylize effects described in Adobe's Stylize guide. Verify a match name against the installed AE host before adding it.",
    annotations:{readOnlyHint:true},
    inputSchema:{query:z.string().max(120).default("")}
  }, ({query}) => {
    const words = query.toLowerCase().match(/[a-z0-9]+/g) || [];
    const rows = stylizeEffects().filter(effect => !words.length ||
      score([effect.cue,effect.name,effect.matchName,effect.guidance].join(" "),words) > 0);
    return result({total:rows.length,effects:rows});
  });
}

module.exports = { registerDocsTools, stylizeEffects };
