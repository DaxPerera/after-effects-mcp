const svgpath = require("svgpath");
const { XMLParser, XMLValidator } = require("fast-xml-parser");

const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: "", processEntities: false });

function finite(value, fallback) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(number)) throw new Error("SVG contains an invalid number.");
  return number;
}

function paint(value, color) {
  if (value === "none") return null;
  if (value === "currentColor") return color;
  if (value === "black") return [0, 0, 0];
  if (value === "white") return [1, 1, 1];
  if (/^#[0-9a-f]{3}$/i.test(value)) value = "#" + [...value.slice(1)].map((digit) => digit + digit).join("");
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error("Unsupported SVG paint: " + value);
  return [1, 3, 5].map((start) => parseInt(value.slice(start, start + 2), 16) / 255);
}

// AE tangents are offsets from their vertex, whereas SVG controls are absolute.
function pathToShapes(data) {
  const path = svgpath(data).abs().unshort().unarc();
  if (path.err) throw new Error("Invalid SVG path: " + path.err);
  const shapes = [];
  let current;
  let point = [0, 0];
  const addVertex = (vertex, incoming = [0, 0]) => {
    current.vertices.push(vertex);
    current.inTangents.push(incoming);
    current.outTangents.push([0, 0]);
    point = vertex;
  };
  const finish = () => {
    if (current && current.vertices.length > 1) shapes.push(current);
    current = null;
  };
  path.iterate((segment) => {
    const [command, ...args] = segment;
    if (command === "M") {
      finish();
      current = { vertices: [], inTangents: [], outTangents: [], closed: false };
      addVertex(args);
      return;
    }
    if (!current) throw new Error("SVG path has a segment without a move command.");
    const last = current.vertices.length - 1;
    if (command.toUpperCase() === "Z") {
      const first = current.vertices[0];
      // A closing curve may explicitly return to the start. Merge its endpoint.
      if (last > 0 && Math.abs(point[0] - first[0]) < 1e-9 && Math.abs(point[1] - first[1]) < 1e-9) {
        current.inTangents[0] = current.inTangents.pop();
        current.vertices.pop();
        current.outTangents.pop();
      }
      current.closed = true;
      point = first;
      return;
    }
    if (current.closed) {
      const origin = point;
      finish();
      current = { vertices: [], inTangents: [], outTangents: [], closed: false };
      addVertex(origin);
    }
    const index = current.vertices.length - 1;
    switch (command) {
      case "L": addVertex(args); break;
      case "H": addVertex([args[0], point[1]]); break;
      case "V": addVertex([point[0], args[0]]); break;
      case "C":
        current.outTangents[index] = [args[0] - point[0], args[1] - point[1]];
        addVertex([args[4], args[5]], [args[2] - args[4], args[3] - args[5]]);
        break;
      case "Q": {
        const end = [args[2], args[3]];
        current.outTangents[index] = [(args[0] - point[0]) * 2 / 3, (args[1] - point[1]) * 2 / 3];
        addVertex(end, [(args[0] - end[0]) * 2 / 3, (args[1] - end[1]) * 2 / 3]);
        break;
      }
      default: throw new Error("Unsupported SVG path command: " + command);
    }
  });
  finish();
  return shapes;
}

function geometry(tag, attributes) {
  const n = (name, fallback = 0) => finite(attributes[name], fallback);
  if (tag === "path") return attributes.d || "";
  if (tag === "line") return `M${n("x1")} ${n("y1")}L${n("x2")} ${n("y2")}`;
  if (tag === "polyline" || tag === "polygon") {
    const points = String(attributes.points || "").trim().split(/[ ,\s]+/).map(Number);
    if (points.length < 4 || points.length % 2 || !points.every(Number.isFinite)) throw new Error("Invalid SVG points.");
    return "M" + points.slice(0, 2).join(" ") + "L" + points.slice(2).join(" ") + (tag === "polygon" ? "Z" : "");
  }
  if (tag === "circle" || tag === "ellipse") {
    const x = n("cx"), y = n("cy");
    const rx = tag === "circle" ? n("r") : n("rx");
    const ry = tag === "circle" ? n("r") : n("ry");
    if (rx < 0 || ry < 0) throw new Error("Negative SVG radius.");
    if (!rx || !ry) return "";
    return `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
  }
  if (tag === "rect") {
    const x = n("x"), y = n("y"), width = n("width"), height = n("height");
    if (width < 0 || height < 0) throw new Error("Negative SVG rectangle size.");
    if (!width || !height) return "";
    const rx = Math.min(n("rx", n("ry")), width / 2);
    const ry = Math.min(n("ry", rx), height / 2);
    if (rx < 0 || ry < 0) throw new Error("Negative SVG corner radius.");
    if (!rx || !ry) return `M${x} ${y}h${width}v${height}h${-width}Z`;
    return `M${x + rx} ${y}H${x + width - rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}V${y + height - ry}a${rx} ${ry} 0 0 1 ${-rx} ${ry}H${x + rx}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}V${y + ry}a${rx} ${ry} 0 0 1 ${rx} ${-ry}Z`;
  }
  throw new Error("Unsupported SVG element: " + tag);
}

function svgToShapes(svg, color) {
  if (svg.length > 512000 || /<!|<\?/i.test(svg)) throw new Error("SVG declarations or oversized data are unsupported.");
  if (XMLValidator.validate(svg) !== true) throw new Error("Invalid SVG XML.");
  const tree = parser.parse(svg);
  if (tree.length !== 1 || !tree[0].svg) throw new Error("SVG requires one root element.");
  const root = tree[0][":@"] || {};
  const box = String(root.viewBox || "").trim().split(/[ ,]+/).map(Number);
  if (box.length !== 4 || !box.every(Number.isFinite) || box[2] <= 0 || box[3] <= 0) throw new Error("Invalid SVG viewBox.");
  const output = [];
  function visit(nodes, inherited, depth) {
    if (depth > 16) throw new Error("SVG nesting exceeds the import limit.");
    for (const node of nodes) {
      const tag = Object.keys(node).find((key) => key !== ":@");
      if (tag === "#text" && !String(node[tag]).trim()) continue;
      const own = node[":@"] || {};
      for (const name of Object.keys(own)) {
        if (/^on/i.test(name) || ["style", "class", "filter", "clip-path", "mask", "transform", "stroke-dasharray", "stroke-dashoffset"].includes(name)) {
          throw new Error("Unsupported SVG attribute: " + name);
        }
      }
      const style = { ...inherited, ...own };
      // Group opacity is composited as a group in SVG. Reject it rather than
      // incorrectly multiplying opacity on overlapping children.
      if (tag === "g" || tag === "svg") {
        if (own.opacity !== undefined && Number(own.opacity) !== 1) throw new Error("Group opacity is unsupported.");
        visit(node[tag], style, depth + 1);
        continue;
      }
      const data = geometry(tag, own);
      if (!data) continue;
      const fill = paint(style.fill, color);
      const stroke = paint(style.stroke, color);
      const opacity = finite(own.opacity, 1);
      const fillOpacity = finite(style["fill-opacity"], 1);
      const strokeOpacity = finite(style["stroke-opacity"], 1);
      if ([opacity, fillOpacity, strokeOpacity].some((value) => value < 0 || value > 1)) throw new Error("SVG opacity is out of range.");
      const strokeWidth = finite(style["stroke-width"], 1);
      if (strokeWidth < 0) throw new Error("Negative SVG stroke width.");
      const caps = { butt: 1, round: 2, square: 3 };
      const joins = { miter: 1, round: 2, bevel: 3 };
      const fillRules = { nonzero: 1, evenodd: 2 };
      if (!caps[style["stroke-linecap"]] || !joins[style["stroke-linejoin"]] || !fillRules[style["fill-rule"]]) throw new Error("Unsupported SVG paint rule.");
      const paths = pathToShapes(data);
      if (paths.length && (fill || (stroke && strokeWidth))) {
        output.push({ paths, fill, stroke, strokeWidth, opacity: opacity * 100,
          fillOpacity: fillOpacity * 100, strokeOpacity: strokeOpacity * 100,
          cap: caps[style["stroke-linecap"]], join: joins[style["stroke-linejoin"]],
          miterLimit: finite(style["stroke-miterlimit"], 4), fillRule: fillRules[style["fill-rule"]] });
      }
    }
  }
  visit(tree, { fill: "black", stroke: "none", "stroke-linecap": "butt", "stroke-linejoin": "miter", "fill-rule": "nonzero" }, 0);
  if (!output.length) throw new Error("SVG contains no supported visible paths.");
  const shapes = output.flatMap((group) => group.paths);
  const vertices = shapes.flatMap((shape) => shape.vertices);
  const coordinates = shapes.flatMap((shape) => shape.vertices.concat(shape.inTangents, shape.outTangents));
  if (vertices.length > 12000 || coordinates.some((point) => !point.every(Number.isFinite))) throw new Error("SVG geometry exceeds supported limits.");
  return { viewBox: box, groups: output };
}

module.exports = { pathToShapes, svgToShapes };
