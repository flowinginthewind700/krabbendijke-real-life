#!/usr/bin/env node

import { createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DIR = join(ROOT, "site");
const APP_DIR = join(SITE_DIR, "spel/42cbb89426a7c604");
const SOURCE = "https://krabbendijke.rviwaarden.me/spel/42cbb89426a7c604/";
const CONCURRENCY = Number(process.env.MIRROR_CONCURRENCY || 6);
const RETRIES = Number(process.env.MIRROR_RETRIES || 5);
const TIMEOUT_MS = Number(process.env.MIRROR_TIMEOUT_MS || 60000);
const CHECK_ONLY = process.argv.includes("--check");

const SITE_FILES = [
  ".nojekyll", "index.html", "krabbendijke-real-life.jpg",
];
const SCRIPTS = [
  "app.417a8bfe1624379c.js",
  "bediening_texturen.js",
  "bediening_werker.js",
  "lucht.b49926c473ad754d.js",
  "lucht_hemel.js",
  "lucht_na.6f5bfd3a82b23997.js",
  "lucht_shaders.js",
  "lucht_taa.js",
  "lucht_wolken.a7a707f1e3164d5f.js",
  "materialen.js",
  "mod_bewoners.js",
  "mod_bijzonder.js",
  "mod_daken.3f390dd540c472a7.js",
  "mod_daken_op.js",
  "mod_erfdorp.js",
  "mod_geluid.842cab60bf98fc7a.js",
  "mod_gevelfoto.ca7a90522c2e2c83.js",
  "mod_gevels.js",
  "mod_groen.js",
  "mod_grond.6f5e6ec2b14c5f87.js",
  "mod_huis.d0a3e9baf5bb3ec7.js",
  "mod_leven.564250a80ca900f8.js",
  "mod_perceel.a2c841066cfb1db4.js",
  "mod_polder.js",
  "mod_straat.js",
  "mod_tuin.js",
  "mod_verkeer.3dbe1c6432fd2d02.js",
  "mod_verkeer_net.js",
  "mod_verkeer_vorm.js",
  "mod_wegdetail.js",
  "mod_winkels.js",
  "perceel_erf.js",
  "perceel_huis.js",
  "perceel_mat.js",
  "spel.04adea016f853a81.js",
  "spel_auto.js",
  "spel_klank.js",
  "spel_model.21d16044df21800d.js",
  "texturen.js",
  "three.min.js",
  "verkeer_bots.js",
  "verkeer_park.js",
  "verkeer_val.js",
  "wereld.413013aa6fc86dcb.js",
  "zoeken.js",
];
const JSON_FILES = [
  "adres.json",
  "basis.json",
  "bijzonder.json",
  "bijzonder_ids.json",
  "daken.json",
  "daken3d.json",
  "erfdorp.json",
  "fotozon.json",
  "gebouwen3d.json",
  "gevelfoto.json",
  "gevels.json",
  "groen.json",
  "groen_echt.json",
  "grond.json",
  "huis.json",
  "kronen.json",
  "leven.json",
  "panden.json",
  "perceel.json",
  "planten_polder.json",
  "planten_straat.json",
  "planten_tuin.json",
  "polder.json",
  "polder_ring.json",
  "spel_autos.json",
  "straat.json",
  "straat_weg.json",
  "terrein.json",
  "tuin.json",
  "winkels.json",
];
const SHARED_ASSETS = [
  "dak_klein.jpg",
  "dorpsavond.860abb1014588220.webp",
  "gevelfoto_klein.jpg",
  "groen_gras.png",
  "grond0.jpg",
  "grond_kaart.jpg",
  "kaart.jpg",
  "lucht_ao.jpg",
  "overpass.woff2",
  "polder_dichtbij.jpg",
  "polder_ver.jpg",
];
const MATERIALS = [
  "steen", "steen_wild", "steen_oud", "stuc", "hout", "pan", "klinker",
  "betonsteen", "tegel", "tegel_half", "asfalt", "grind", "gras", "aarde",
  "beton", "schors",
];
const DETAIL_MATERIALS = ["steen", "stuc", "pan"];
const GROUND_PHOTOS = [
  "asfalt", "klinker", "betonsteen", "tegel", "tegel_half", "grind", "gras",
  "aarde", "beton", "schors",
];
const SOUNDS = [
  "geluid/geluid.json",
  "geluid/vogels.mp3",
  "geluid/trein.mp3",
  "spel_slip.wav",
  "spel_weg.wav",
  "spel_bak.wav",
  "spel_klap1.wav",
  "spel_klap2.wav",
  "spel_klap3.wav",
  "spel_revuelto_start.wav",
  "spel_revuelto_los.wav",
  "spel_motor_klank_v8a.wav",
  "spel_motor_klank_v8.wav",
  "spel_motor_klank_b6.wav",
  "spel_motor_klank_v12.wav",
];
const SCAN_MATERIALS = [
  "aarde", "asfalt", "baksteen", "beton", "betonsteen", "blad", "gras",
  "grind", "haag", "klinker", "klinker_waal", "pan", "tegel",
];
const MOBILE_SCAN_MATERIALS = SCAN_MATERIALS;

async function readJson(name) {
  const path = join(APP_DIR, name);
  return JSON.parse(await (await import("node:fs/promises")).readFile(path, "utf8"));
}

function unique(items) {
  return [...new Set(items)];
}

async function buildManifest() {
  const grond = await readJson("grond.json");
  const daken = await readJson("daken3d.json");
  const gevels = await readJson("gevelfoto.json");
  const autos = await readJson("spel_autos.json");

  const paths = [
    ...SCRIPTS,
    ...JSON_FILES,
    ...SHARED_ASSETS,
  ];

  for (const name of MATERIALS) {
    paths.push(
      `tex/${name}_k.webp`,
      `tex/${name}_n.jpg`,
      `tex/${name}_m_k.webp`,
      `tex/${name}_m_n.jpg`,
    );
  }
  paths.push("tex/pan_r.jpg");
  for (const name of DETAIL_MATERIALS) {
    paths.push(
      `tex/detail_${name}_k.webp`,
      `tex/detail_${name}_n.jpg`,
      `tex/detail_${name}_m_k.webp`,
      `tex/detail_${name}_m_n.jpg`,
    );
  }
  for (const name of GROUND_PHOTOS) {
    paths.push(
      `tex/grond_${name}_k.webp`,
      `tex/grond_${name}_n.jpg`,
      `tex/grond_${name}_m_k.webp`,
      `tex/grond_${name}_m_n.jpg`,
    );
  }

  for (let x = 0; x < grond.midden.nx; x += 1) {
    for (let y = 0; y < grond.midden.ny; y += 1) {
      paths.push(`grondb_${x}_${y}.jpg`);
    }
  }
  for (const [x, y] of grond.fijn.tegels) {
    paths.push(`grond_${x}_${y}.jpg`, `grondm_${x}_${y}.jpg`);
  }
  for (const [x, y] of grond.scherp.tegels) {
    paths.push(`grondx_${x}_${y}.jpg`);
  }

  for (const blok of daken.flatMap((item) => item.blokken || [])) {
    if (blok.foto) paths.push(blok.foto);
  }
  for (const foto of gevels.fotos) {
    paths.push(`${foto.tex}.jpg`, `${foto.tex}_t.jpg`, `${foto.tex}_m.jpg`);
  }

  for (const auto of autos) {
    paths.push(
      `spel_${auto.id}.bin.pak`,
      `spel_${auto.id}_m.bin.pak`,
      `spel_${auto.id}.webp`,
    );
    if (auto.soort === "glb") paths.push(`spel_${auto.id}_carbon.webp`);
    if (auto.binnenfoto) paths.push(`spel_${auto.id}_in.webp`);
  }
  paths.push(
    "spel_parkeer.bin.pak",
    "spel_mens.bin.pak",
    "spel_mens_body.webp",
    "spel_mens_body_n.webp",
    "spel_mens_head.webp",
    "spel_mens_head_n.webp",
  );
  for (const name of SCAN_MATERIALS) {
    for (const channel of ["k", "n", "orh"]) paths.push(`scan/${name}_${channel}.webp`);
  }
  for (const name of MOBILE_SCAN_MATERIALS) {
    for (const channel of ["k", "n", "orh"]) paths.push(`scan/${name}_${channel}_m.webp`);
  }
  paths.push("scan/pan_vorm.png");
  paths.push(...SOUNDS, "bewoners/dorp.bin.pak", "bewoners/LICENSE.txt");
  for (let i = 0; i < 10; i += 1) {
    paths.push(`bewoners/p${i}.webp`, `bewoners/p${i}_n.webp`);
  }

  return unique(paths).sort();
}

function hasGzipMagic(buffer) {
  return buffer.length >= 2 && buffer[0] === 0x1f && buffer[1] === 0x8b;
}

function hasWavMagic(buffer) {
  return buffer.length >= 12
    && buffer.subarray(0, 4).toString("ascii") === "RIFF"
    && buffer.subarray(8, 12).toString("ascii") === "WAVE";
}

function hasMp3Magic(buffer) {
  return (buffer.length >= 3 && buffer.subarray(0, 3).toString("ascii") === "ID3")
    || (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
}

function hasPngMagic(buffer) {
  return buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
}

function hasWoff2Magic(buffer) {
  return buffer.length >= 4 && buffer.subarray(0, 4).toString("ascii") === "wOF2";
}

function validateBuffer(path, buffer) {
  if (buffer.length === 0) throw new Error(`${path}: empty file`);
  if (path.endsWith(".jpg")) {
    if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      throw new Error(`${path}: not a JPEG`);
    }
  } else if (path.endsWith(".webp")) {
    if (buffer.subarray(0, 4).toString("ascii") !== "RIFF"
      || buffer.subarray(8, 12).toString("ascii") !== "WEBP") {
      throw new Error(`${path}: not a WebP`);
    }
  } else if (path.endsWith(".png")) {
    if (!hasPngMagic(buffer)) throw new Error(`${path}: not a PNG`);
  } else if (path.endsWith(".woff2")) {
    if (!hasWoff2Magic(buffer)) throw new Error(`${path}: not a WOFF2 font`);
  } else if (path.endsWith(".json")) {
    JSON.parse(buffer.toString("utf8"));
  } else if (path.endsWith(".pak")) {
    if (!hasGzipMagic(buffer)) throw new Error(`${path}: not a gzip-compressed pak`);
  } else if (path.endsWith(".wav")) {
    if (!hasWavMagic(buffer)) throw new Error(`${path}: not a WAV`);
  } else if (path.endsWith(".mp3")) {
    if (!hasMp3Magic(buffer)) throw new Error(`${path}: not an MP3`);
  }
}

async function validateFile(path, baseDir = APP_DIR) {
  const fullPath = join(baseDir, path);
  try {
    const info = await stat(fullPath);
    if (info.size === 0) return false;
    const handle = await open(fullPath, "r");
    try {
      const length = path.endsWith(".json") ? info.size : Math.min(info.size, 16);
      const buffer = Buffer.alloc(length);
      await handle.read(buffer, 0, length, 0);
      if (path.endsWith(".json")) {
        validateBuffer(path, buffer);
      } else if (path.endsWith(".jpg")) {
        validateBuffer(path, buffer);
      } else if (path.endsWith(".webp")) {
        const header = Buffer.alloc(12);
        await handle.read(header, 0, 12, 0);
        validateBuffer(path, header);
      } else if (path.endsWith(".png")) {
        const header = Buffer.alloc(8);
        await handle.read(header, 0, 8, 0);
        validateBuffer(path, header);
      } else if (path.endsWith(".woff2")) {
        const header = Buffer.alloc(4);
        await handle.read(header, 0, 4, 0);
        validateBuffer(path, header);
      } else if (path.endsWith(".pak")) {
        validateBuffer(path, buffer);
      } else if (path.endsWith(".wav")) {
        const header = Buffer.alloc(12);
        await handle.read(header, 0, 12, 0);
        validateBuffer(path, header);
      } else if (path.endsWith(".mp3")) {
        validateBuffer(path, buffer);
      }
      return true;
    } finally {
      await handle.close();
    }
  } catch {
    return false;
  }
}

function retryDelay(attempt) {
  return Math.min(1000 * (2 ** (attempt - 1)), 10000);
}

async function download(path) {
  const url = new URL(path.split("/").map(encodeURIComponent).join("/"), SOURCE);
  const target = join(APP_DIR, path);
  const partial = `${target}.part`;
  await mkdir(dirname(target), { recursive: true });

  let lastError;
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { "user-agent": "CraftAnything-dev" },
      });
      if (response.status !== 200) {
        throw new Error(`HTTP ${response.status}`);
      }
      if (!response.body) throw new Error("empty response body");
      await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
      const buffer = await (await import("node:fs/promises")).readFile(partial);
      validateBuffer(path, buffer);
      await rename(partial, target);
      return buffer.length;
    } catch (error) {
      lastError = error;
      await rm(partial, { force: true });
      if (attempt < RETRIES) {
        await new Promise((resolveDelay) => setTimeout(resolveDelay, retryDelay(attempt)));
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error(`${path}: ${lastError?.message || "download failed"}`);
}

async function main() {
  const manifest = await buildManifest();
  const missing = [];
  for (const path of manifest) {
    if (!(await validateFile(path))) missing.push(path);
  }
  const missingSiteFiles = [];
  for (const path of SITE_FILES) {
    if (!(await validateFile(path, SITE_DIR))) missingSiteFiles.push(path);
  }

  const total = manifest.length + SITE_FILES.length;
  const missingTotal = missing.length + missingSiteFiles.length;
  console.log(`Manifest: ${total} files; existing valid: ${total - missingTotal}; missing/invalid: ${missingTotal}`);
  if (missingTotal === 0) return;
  if (CHECK_ONLY) {
    console.error("Missing or invalid files:");
    for (const path of missing) console.error(`- ${path}`);
    for (const path of missingSiteFiles) console.error(`- ${path}`);
    process.exitCode = 1;
    return;
  }

  let next = 0;
  let completed = 0;
  const failures = [];
  const worker = async () => {
    while (next < missing.length) {
      const index = next;
      next += 1;
      const path = missing[index];
      try {
        const bytes = await download(path);
        completed += 1;
        console.log(`[${completed}/${missing.length}] ${path} (${bytes} bytes)`);
      } catch (error) {
        failures.push(error.message);
        console.error(`FAILED ${error.message}`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, missing.length) }, worker));
  if (failures.length > 0) {
    console.error(`\n${failures.length} download(s) failed:`);
    for (const failure of failures) console.error(`- ${failure}`);
    process.exitCode = 1;
  }
}

await main();
