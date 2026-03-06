const fs = require("fs");

console.log("Converter started...");

// CHANGE THIS if your file name is different
const osuFile = "interstellartravel.osu";
const outputFile = "beatmap.json";

function parseOsuMania(osuText) {
  const lines = osuText.split("\n");
  let beatmap = [];
  let inHitObjects = false;

  for (let line of lines) {

    if (line.trim() === "[HitObjects]") {
      inHitObjects = true;
      continue;
    }

    if (!inHitObjects) continue;
    if (!line.trim()) continue;

    const parts = line.split(",");

    const xPos = parseInt(parts[0], 10);
    const timeMs = parseInt(parts[2], 10);
    const type = parseInt(parts[3], 10);

    // Skip hold notes for now
    if (type & 128) continue;

    const lane = Math.floor(xPos / (512 / 4));
    const time = timeMs / 1000;

    beatmap.push({ time, lane });
  }

  return beatmap;
}

// Read the osu file
const osuText = fs.readFileSync(osuFile, "utf8");

// Convert it
const beatmap = parseOsuMania(osuText);

// Write JSON file
fs.writeFileSync(outputFile, JSON.stringify(beatmap, null, 2));

console.log("Beatmap converted successfully!");
console.log("Total notes:", beatmap.length);