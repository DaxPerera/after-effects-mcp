const fs = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { z } = require("zod");

const MAX_DURATION = 120;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const hosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

function validateUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Provide a valid HTTPS video URL."); }
  if (url.protocol !== "https:" || url.username || url.password || url.port || !hosts.has(url.hostname)) {
    throw new Error("Use an HTTPS YouTube or Vimeo video URL without credentials or a custom port.");
  }
  if (url.hostname.endsWith("youtube.com") && url.pathname !== "/watch" && !/^\/(shorts|embed)\/[A-Za-z0-9_-]+$/.test(url.pathname)) {
    throw new Error("Use a direct video URL.");
  }
  if (url.hostname.endsWith("youtube.com") && url.pathname === "/watch" && !url.searchParams.get("v")) throw new Error("Missing video ID.");
  if ((url.hostname === "youtu.be" || url.hostname.includes("vimeo.com")) && !/^\/(video\/)?[0-9A-Za-z_-]+\/?$/.test(url.pathname)) throw new Error("Use a direct video URL.");
  url.hash = "";
  return url.toString();
}

function run(command, args, { timeout = 120000, maxOutput = 8 * 1024 * 1024, binary = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true, shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "", failure, byteCount = 0;
    const chunks = [];
    const stop = message => { if (!failure) { failure = new Error(message); child.kill(); } };
    const timer = setTimeout(() => stop("Command timed out: " + command), timeout);
    child.stdout.on("data", chunk => {
      byteCount += chunk.length;
      if (byteCount > maxOutput) { stop("Command output exceeded limit."); return; }
      if (binary) chunks.push(chunk); else stdout += chunk.toString();
    });
    child.stderr.on("data", chunk => { stderr += chunk.toString(); if (stderr.length > maxOutput) stop("Command output exceeded limit."); });
    child.once("error", error => { clearTimeout(timer); reject(new Error("Cannot run " + command + ": " + error.message)); });
    child.once("close", code => {
      clearTimeout(timer);
      if (failure) reject(failure);
      else if (code !== 0) reject(new Error(command + " failed: " + stderr.slice(-1500)));
      else resolve({ stdout:binary ? Buffer.concat(chunks) : stdout, stderr });
    });
  });
}

function analyzePixels(bytes) {
  const frameBytes = 32 * 18 * 3, count = Math.floor(bytes.length / frameBytes);
  const colors = new Map(), motion = [];
  for (let frame = 0; frame < count; frame++) {
    const start = frame * frameBytes;
    let difference = 0;
    for (let i = start; i < start + frameBytes; i += 3) {
      const key = [bytes[i] >> 5, bytes[i+1] >> 5, bytes[i+2] >> 5].join(",");
      colors.set(key, (colors.get(key) || 0) + 1);
      if (frame) for (let c = 0; c < 3; c++) difference += Math.abs(bytes[i+c] - bytes[i+c-frameBytes]);
    }
    if (frame) motion.push({time:frame / 2, change:Math.round(difference / (frameBytes * 255) * 1000) / 1000});
  }
  const palette = [...colors].sort((a,b) => b[1]-a[1]).slice(0,5).map(([key,n]) => ({
    color:"#" + key.split(",").map(v => (Number(v)*32+16).toString(16).padStart(2,"0")).join(""),
    share:Math.round(n / (count * 32 * 18) * 1000) / 1000
  }));
  return {palette, motion, note:"Approximate sampled colors and pixel change at 2 fps. Cuts and lighting changes also affect motion scores."};
}

function sampleTimes(duration, cuts = [], limit = 12) {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error("Invalid video duration.");
  const times = [Math.min(0.1, duration / 2)];
  const validCuts = cuts.filter(t => Number.isFinite(t) && t > 0.2 && t < duration - 0.1).sort((a,b) => a-b);
  // Reserve most samples for coverage across the full duration.
  const cutCount = Math.min(validCuts.length, Math.floor(limit / 3));
  const selectedCuts = Array.from({length:cutCount}, (_, i) =>
    validCuts[Math.floor((i + 0.5) * validCuts.length / cutCount)]);
  const slots = Math.max(1, limit - times.length - selectedCuts.length);
  const candidates = [...selectedCuts.map(t => Math.min(t + 0.15, duration - 0.05)),
    ...Array.from({length:slots}, (_, i) => duration * (i + 0.5) / slots),
    ...Array.from({length:limit}, (_, i) => duration * (i + 0.5) / limit)];
  for (const t of candidates) {
    if (times.length >= limit) break;
    if (times.every(existing => Math.abs(existing - t) > Math.min(0.35, duration / (limit * 3)))) times.push(t);
  }
  return times.sort((a,b) => a-b).map(t => Math.round(t * 1000) / 1000);
}

async function writeManifest(dir, value) {
  const tmp = path.join(dir, "manifest.tmp");
  await fs.writeFile(tmp, JSON.stringify(value, null, 2));
  await fs.rename(tmp, path.join(dir, "manifest.json"));
}

async function processVideo(url, dir, execute = run) {
  const ytdlp = process.env.AE_MOTION_YTDLP || "yt-dlp";
  const ffmpeg = process.env.AE_MOTION_FFMPEG || "ffmpeg";
  const ffprobe = process.env.AE_MOTION_FFPROBE || "ffprobe";
  const common = ["--ignore-config", "--no-playlist", "--no-cache-dir", "--no-warnings",
    "--js-runtimes", "node:" + process.execPath];
  if (process.env.AE_MOTION_FFMPEG) common.push("--ffmpeg-location", process.env.AE_MOTION_FFMPEG);
  const metadata = JSON.parse((await execute(ytdlp, [...common, "--dump-single-json", "--skip-download", "--", url])).stdout);
  if (metadata.is_live || metadata.live_status === "is_live" || !Number.isFinite(metadata.duration) || metadata.duration <= 0 || metadata.duration > MAX_DURATION) {
    throw new Error("Reference must be a finite video of at most " + MAX_DURATION + " seconds.");
  }
  await execute(ytdlp, [...common, "--no-progress", "--no-part", "--no-mtime", "--max-filesize", "250M",
    "-f", "bv*[height<=1080]+ba/b[height<=1080]", "-o", path.join(dir, "source.%(ext)s"), "--", url], {timeout:300000});
  const files = (await fs.readdir(dir)).filter(f => /^source\.(mp4|webm|mkv|mov|m4v)$/i.test(f));
  if (files.length !== 1) throw new Error("Download did not produce a supported video file.");
  const video = path.join(dir, files[0]);
  if ((await fs.stat(video)).size > 300 * 1024 * 1024) throw new Error("Downloaded video exceeds 300 MiB.");
  const probe = JSON.parse((await execute(ffprobe, ["-v","error","-show_format","-show_streams","-of","json",video])).stdout);
  const stream = probe.streams.find(s => s.codec_type === "video");
  const duration = Number(probe.format.duration);
  if (!stream || !Number.isFinite(duration) || duration <= 0 || duration > MAX_DURATION + 1) throw new Error("Downloaded video has an unsupported duration or no video stream.");
  let cuts = [];
  try {
    const scan = await execute(ffmpeg, ["-hide_banner","-nostdin","-i",video,"-vf","scale=320:-2,select=gt(scene\,0.35),showinfo","-an","-f","null","-"]);
    cuts = [...scan.stderr.matchAll(/pts_time:([\d.]+)/g)].map(m => Number(m[1])).slice(0, 100);
  } catch { /* Evenly spaced samples remain available if scene detection fails. */ }
  let visualMetrics;
  try {
    const pixels = await execute(ffmpeg, ["-v","error","-nostdin","-i",video,"-vf",
      "fps=2,scale=32:18,format=rgb24","-an","-f","rawvideo","-"], {binary:true});
    visualMetrics = analyzePixels(pixels.stdout);
  } catch { visualMetrics = {unavailable:true}; }
  const frames = [];
  for (const [i, time] of sampleTimes(duration, cuts).entries()) {
    const file = "frame-" + String(i).padStart(2,"0") + ".jpg";
    await execute(ffmpeg, ["-hide_banner","-loglevel","error","-nostdin","-ss",String(time),"-i",video,
      "-frames:v","1","-vf","scale=640:-2","-pix_fmt","yuvj420p","-threads","1","-q:v","3","-y",path.join(dir,file)]);
    await fs.access(path.join(dir,file));
    frames.push({time, file});
  }
  return {status:"ready", url, title:String(metadata.title || "").slice(0,300), duration,
    width:stream.width, height:stream.height, fps:stream.r_frame_rate, sceneCuts:cuts, visualMetrics, video:files[0], frames,
    workflow:"Inspect the timestamped frames and source video for motion. Describe composition, typography, palette, easing, transitions and lighting. Inspect installed AE effects, build editable layers and expressions, render previews and refine. REA is optional for investigating software behavior."};
}

function registerVideoReferenceTools(server, folder) {
  const root = path.resolve(process.env.AE_MOTION_REFERENCE_DIR || path.join(folder, "video-references"));
  const result = value => ({content:[{type:"text",text:JSON.stringify(value)}]});
  server.registerTool("motion_video_reference", {
    description:"Start downloading an authorized YouTube or Vimeo reference (up to 120 seconds) with yt-dlp and extracting timestamped frames with FFmpeg. Poll motion_video_reference_review with the returned ID. Does not edit AE.",
    inputSchema:{url:z.string().max(2048), authorized:z.literal(true).describe("Confirm you have permission to download and use this reference.")}
  }, async ({url}) => {
    url = validateUrl(url);
    const id = randomUUID(), dir = path.join(root,id);
    await fs.mkdir(dir,{recursive:true});
    await writeManifest(dir,{id,status:"processing"});
    void processVideo(url,dir).then(value => writeManifest(dir,{id,...value}))
      .catch(error => writeManifest(dir,{id,status:"error",message:error.message}).catch(() => {}));
    return result({id,status:"processing",next:"Call motion_video_reference_review with this ID."});
  });
  server.registerTool("motion_video_reference_review", {
    description:"Read a video reference job and return timestamped JPEG frames to the vision-capable client when ready. Analyze the frames and use AE tools to build and refine an editable recreation.",
    annotations:{readOnlyHint:true}, inputSchema:{id:z.string().regex(UUID)}
  }, async ({id}) => {
    const dir = path.join(root,id);
    const manifest = JSON.parse(await fs.readFile(path.join(dir,"manifest.json"),"utf8"));
    if (manifest.status !== "ready") return result(manifest);
    const response = result({...manifest, directory:dir});
    for (const frame of manifest.frames) {
      if (!/^frame-\d{2}\.jpg$/.test(frame.file)) throw new Error("Invalid frame name.");
      response.content.push({type:"text",text:"Frame at " + frame.time + " seconds"});
      response.content.push({type:"image",mimeType:"image/jpeg",data:(await fs.readFile(path.join(dir,frame.file))).toString("base64")});
    }
    return response;
  });
}

module.exports = {registerVideoReferenceTools, validateUrl, sampleTimes, run, processVideo, analyzePixels};
