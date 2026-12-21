const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { svgToShapes } = require("./svg-shapes.cjs");

const prefixes = ["lucide", "ph", "tabler"];
const catalogs = new Map();

function catalog(prefix) {
  if (!prefixes.includes(prefix)) throw new Error("Supported collections are lucide, ph, and tabler.");
  if (!catalogs.has(prefix)) {
    const icons = require(`@iconify-json/${prefix}/icons.json`);
    const info = require(`@iconify-json/${prefix}/info.json`);
    const packageInfo = require(`@iconify-json/${prefix}/package.json`);
    catalogs.set(prefix, { icons, info, packageVersion: packageInfo.version });
  }
  return catalogs.get(prefix);
}

function collections() {
  return prefixes.map((prefix) => {
    const { icons, info, packageVersion } = catalog(prefix);
    return { prefix, name: info.name, total: Object.keys(icons.icons).length,
      packageVersion, license: info.license, source: info.author.url };
  });
}

function searchIcons({ query, collection, offset = 0, limit = 24 }) {
  const tokens = query.toLowerCase().trim().split(/[\s-]+/).filter(Boolean);
  const matches = [];
  for (const prefix of collection ? [collection] : prefixes) {
    const { icons } = catalog(prefix);
    for (const name of Object.keys(icons.icons)) {
      if (icons.icons[name].hidden || !tokens.every((token) => name.includes(token))) continue;
      const score = name === tokens.join("-") ? 0 : name.startsWith(tokens[0]) ? 1 : 2;
      matches.push({ id: `${prefix}:${name}`, collection: prefix, name, score });
    }
  }
  matches.sort((a, b) => a.score - b.score || a.id.localeCompare(b.id));
  return { total: matches.length, offset, icons: matches.slice(offset, offset + limit).map(({ score, ...icon }) => icon) };
}

async function getIcon(id, color = "#ffffff") {
  if (!/^(lucide|ph|tabler):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error("Use an icon ID returned by motion_icons_search.");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Color must be #RRGGBB.");
  const [prefix, name] = id.split(":");
  const { icons, info, packageVersion } = catalog(prefix);
  const { getIconData, iconToSVG, iconToHTML } = await import("@iconify/utils");
  const data = getIconData(icons, name);
  if (!data) throw new Error("Icon was not found in the installed catalog: " + id);
  const rendered = iconToSVG(data, { height: "auto" });
  const svg = iconToHTML(rendered.body, { ...rendered.attributes, color });
  const rgb = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);
  let geometry;
  let importError;
  try { geometry = svgToShapes(svg, rgb); }
  catch (error) { importError = error.message; }
  const licenseText = await fs.readFile(path.join(__dirname, "licenses", prefix + ".txt"), "utf8");
  return { id, collection: prefix, name, color, svg, geometry, editable: Boolean(geometry), importError, packageVersion,
    library: info.name, source: info.author.url, license: { ...info.license, text: licenseText } };
}

async function exportIcon(icon, folder) {
  const fingerprint = createHash("sha256").update(icon.svg + icon.license.text + icon.packageVersion).digest("hex").slice(0, 16);
  const directory = path.join(folder, icon.collection, icon.name, fingerprint);
  await fs.mkdir(directory, { recursive: true });
  const svgPath = path.join(directory, "icon.svg");
  const noticePath = path.join(directory, "LICENSE.txt");
  const metadataPath = path.join(directory, "source.json");
  await fs.writeFile(svgPath, icon.svg);
  await fs.writeFile(noticePath, icon.license.text);
  const { svg, geometry, license, ...metadata } = icon;
  await fs.writeFile(metadataPath, JSON.stringify({ ...metadata, license: { title: license.title, spdx: license.spdx, url: license.url } }, null, 2));
  return { svgPath, noticePath, metadataPath };
}

module.exports = { collections, searchIcons, getIcon, exportIcon };
