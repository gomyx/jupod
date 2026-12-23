# jupod

Small JavaScript command that reduces coordinate precision in GeoJSON map data to make large files smaller.

jupod - reduce coordinate precision in map data, in JavaScript

## Motivation

It is easy to assume this is solved. GeoJSON stores positions as decimal longitude and latitude, and exports from mapping software often carry far more decimal places than the survey or GPS behind them can justify. Those extra digits make files large and slow to load in a web map, and they suggest an accuracy that is not there. Rounding sounds trivial, but a text replacement can damage other numbers, and rounding can collapse neighbouring vertices into repeats or leave a polygon ring with too few points to be valid. People usually round in a GIS export dialog or with a one-off script.

## Running it

```sh
node trimgeo.mjs sample.geojson -p 5
```

It reads GeoJSON from a file or standard input and writes rounded GeoJSON, with position counts and byte sizes on stderr.

## What it catches

- Rounds longitude and latitude in every GeoJSON geometry type, including collections and multipolygons.
- Removes consecutive duplicate vertices that appear after rounding, unless you choose to keep them.
- Deduplication never shortens a line below two positions or a ring below four positions.
- Drops bbox members that would no longer match, and can optionally remove altitude values.

## Getting it

```sh
git clone https://github.com/gomyx/jupod
```

Single file, standard library only. Works on Node 20 or newer.

## Flags

| Option | Effect |
|---|---|
| `-p, --precision` | decimal places, 0 to 10 (default 6) |
| `-o` | output file |
| `--drop-altitude` | remove values after latitude |
| `--keep-duplicates` | keep repeated vertices |

## Known gaps

- Topology is not checked after rounding.
- The whole file is loaded into memory.

## Helping out

If it mis-reports something, attach the input; that is all I need.

## Sample output

```
{"type":"FeatureCollection","features":[{"type":"Feature","properties":{"name":"jupod sample path"},"geometry":{"type":"LineString","coordinates":[[10.12346,50.98765],[10.125,50.989]]}},{"type":"Feature","properties":{},"geometry":{"type":"Point","coordinates":[10.13,50.99111,212.5]}}]}
4 positions, 1 duplicates removed, 0 paths left intact; 532 -> 291 bytes
```

## Tests

The sample input is the fixture, with an expected report under tests/; the runner diffs them exactly. A fixed bug gets a new fixture.

## Choices made

Flags only, no config file. Output is ordered and reproducible.

## Questions

**Why one file?**
So it can be vendored into a repo and reviewed in a few minutes.

**Why not use a bigger library?**
Use one if you already depend on it. This is for scripts and CI jobs where a single file is easier to audit.

**Does it work in pipelines?**
That is the main use. Check the exit code, or parse the output.

## History

- v0.1.0: initial release.

## Scope

jupod only handles this one job. Anything outside that, such as converting formats or fixing unrelated problems, is left to other tools so the output stays small and predictable.
