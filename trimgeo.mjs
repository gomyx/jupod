#!/usr/bin/env node
// jupod: reduce coordinate precision in GeoJSON files.
import { readFileSync, writeFileSync } from "node:fs";

const USAGE = "usage: trimgeo.mjs <file.geojson | -> [-p DIGITS] [-o out] [--drop-altitude] [--keep-duplicates]";

function parseArgs(argv) {
  const opts = { precision: 6, input: null, output: null, dropZ: false, dedupe: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-p" || a === "--precision") opts.precision = Number(argv[++i]);
    else if (a === "-o") opts.output = argv[++i];
    else if (a === "--drop-altitude") opts.dropZ = true;
    else if (a === "--keep-duplicates") opts.dedupe = false;
    else if ((a === "-" || !a.startsWith("-")) && !opts.input) opts.input = a;
    else throw new Error(`unknown argument ${a}\n${USAGE}`);
  }
  if (!opts.input) throw new Error(USAGE);
  const p = opts.precision;
  if (!Number.isInteger(p) || p < 0 || p > 10) throw new Error("precision must be a whole number from 0 to 10");
  return opts;
}

const stats = { positions: 0, removed: 0, keptForValidity: 0 };

function position(pos, o) {
  if (!Array.isArray(pos) || pos.length < 2 || !pos.every(Number.isFinite)) {
    throw new Error(`invalid position ${JSON.stringify(pos)}`);
  }
  stats.positions++;
  const factor = 10 ** o.precision;
  const round = (v) => Math.round(v * factor) / factor || 0;
  const out = [round(pos[0]), round(pos[1])];
  if (pos.length > 2 && !o.dropZ) out.push(...pos.slice(2));
  return out;
}

// Lines need 2 positions and rings need 4; never dedupe below that.
function path(points, o, minimum) {
  const rounded = points.map((p) => position(p, o));
  if (!o.dedupe) return rounded;
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const slim = rounded.filter((p, i) => i === 0 || !same(p, rounded[i - 1]));
  if (slim.length < minimum) {
    if (slim.length < rounded.length) stats.keptForValidity++;
    return rounded;
  }
  stats.removed += rounded.length - slim.length;
  return slim;
}

const SHAPES = {
  Point: (c, o) => position(c, o),
  MultiPoint: (c, o) => c.map((p) => position(p, o)),
  LineString: (c, o) => path(c, o, 2),
  MultiLineString: (c, o) => c.map((l) => path(l, o, 2)),
  Polygon: (c, o) => c.map((r) => path(r, o, 4)),
  MultiPolygon: (c, o) => c.map((poly) => poly.map((r) => path(r, o, 4))),
};

function walk(node, o) {
  if (node === null) return null;
  const { type } = node;
  const out = { ...node };
  delete out.bbox; // would no longer match the rounded geometry
  if (type === "FeatureCollection") out.features = node.features.map((f) => walk(f, o));
  else if (type === "Feature") out.geometry = walk(node.geometry, o);
  else if (type === "GeometryCollection") out.geometries = node.geometries.map((g) => walk(g, o));
  else if (Object.hasOwn(SHAPES, type)) out.coordinates = SHAPES[type](node.coordinates, o);
  else throw new Error(`not GeoJSON: unknown type ${JSON.stringify(type)}`);
  return out;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  const text = readFileSync(opts.input === "-" ? 0 : opts.input, "utf8");
  const result = JSON.stringify(walk(JSON.parse(text.replace(/^\uFEFF/, "")), opts)) + "\n";
  if (opts.output) writeFileSync(opts.output, result);
  else process.stdout.write(result);
  const before = Buffer.byteLength(text);
  const after = Buffer.byteLength(result);
  console.error(
    `${stats.positions} positions, ${stats.removed} duplicates removed, ` +
      `${stats.keptForValidity} paths left intact; ${before} -> ${after} bytes`,
  );
} catch (err) {
  console.error(`error: ${err.message}`);
  process.exitCode = 1;
}
