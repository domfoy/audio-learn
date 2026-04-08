const {spawnSync} = require("child_process");
const fs = require("fs");

const CHANNELS = 1;
const MAX_SILENCE = 1.5;
const MIN_SEGMENT_DURATION = 0.2;
const SAMPLE_RATE = 16000;
const TEMPO = 0.95;

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) throw new Error("Command failed");
}

function toSeconds(t) {
  const [hms, ms] = t.split(",");
  const [h, m, s] = hms.split(":").map(Number);
  return h * 3600 + m * 60 + s + Number(ms) / 1000;
}

function buildTimeline(subs) {
  const timeline = [];

  for (let i = 0; i < subs.length; i++) {
    const cur = subs[i];

    // Skip ultra-short lines (noise)
    if (cur.end - cur.start < 0.2) continue;

    timeline.push({
      type: "audio",
      start: cur.start,
      end: cur.end
    });

    if (i < subs.length - 1) {
      const next = subs[i + 1];
      const gap = next.start - cur.end;

      timeline.push({
        type: "silence",
        duration: Math.min(gap, MAX_SILENCE)
      });
    }
  }

  return timeline;
}

function createSegments(timeline) {
  let index = 0;
  const files = [];

  for (const item of timeline) {
    if (item.type === "audio") {
      const filename = `work/segments/${String(index).padStart(4, "0")}.wav`;

      run("ffmpeg", [
        "-y",
        "-i", "input/audio.wav",
        "-ss", String(item.start),
        "-to", String(item.end),
        "-af", "atempo=0.90", // slower speech
        "-acodec", "pcm_s16le",
        filename
      ]);

      files.push(filename);
      files.push(filename);
      index++;
    } else {
      files.push("input/silence.wav");
    }
  }

  return files;
}

function createConcatFile(files) {
  const content = files.map(f => `file '${f}'`).join("\n");
  const concatFile = "concat.txt";
  fs.writeFileSync(concatFile, content);

  return concatFile;
}

function concatSegments() {
  run("ffmpeg", [
    "-y",
    "-f", "concat",
    "-safe", "0",
    "-i", "concat.txt",
    "-c", "copy",
    "output/final.wav"
  ]);
}

function mergeCloseSubs(subs) {
  const merged = [];

  for (let i = 0; i < subs.length; i++) {
    let cur = subs[i];

    while (
      i < subs.length - 1 &&
      subs[i + 1].start - cur.end < 0.3
    ) {
      const next = subs[i + 1];
      cur = {
        start: cur.start,
        end: next.end,
        text: cur.text + " " + next.text
      };
      i++;
    }

    merged.push(cur);
  }

  return merged;
}

function parseSRT(content) {
  const blocks = content.trim().split(/\n\s*\n/);

  return blocks.map(block => {
    const lines = block.split("\n");
    const [start, end] = lines[1].split(" --> ");

    return {
      start: toSeconds(start),
      end: toSeconds(end),
      text: lines.slice(2).join(" ")
    };
  });
}

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function main() {
  ensureDir("work/segments");
  ensureDir("output");
  // run("ffmpeg", [
  //   "-i", "/home/qp/dev/audio-learn/input/movie.avi",
  //   "-vn",
  //   "-ac", String(CHANNELS),
  //   "-ar", String(SAMPLE_RATE),
  //   "-af", "loudnorm=I=-16=-1.5=11,afftdn",
  //   "work/audio.wav"
  // ]);

  const srtContent = fs.readFileSync(
    "/home/qp/dev/audio-learn/input/subtitles.srt",
    "utf-8"
  );
  const subs = parseSRT(srtContent);
  const mergedSubs = mergeCloseSubs(subs);
  const timeline = buildTimeline(mergedSubs);
  const files = createSegments(timeline.slice(0, 100));

  createConcatFile(files);
  concatSegments();
  console.log("\n✅ Done:", "output/final.wav");
}

main();