const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { processVideo, run } = require("../mcp/video-reference.cjs");

(async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"ae-reference-check-"));
  try {
    const fixture = path.join(dir,"fixture.mp4"), job = path.join(dir,"job");
    await fs.mkdir(job);
    await run("ffmpeg",["-hide_banner","-loglevel","error","-f","lavfi","-i",
      "testsrc2=size=320x180:rate=12:duration=2","-c:v","mpeg4","-y",fixture]);
    const execute = async (command,args,options) => {
      if (args.includes("--dump-single-json")) return {stdout:JSON.stringify({title:"Fixture",duration:2})};
      if (args.includes("--no-progress")) {
        await fs.copyFile(fixture,path.join(job,"source.mp4"));
        return {stdout:"",stderr:""};
      }
      return run(command,args,options);
    };
    const result = await processVideo("https://youtu.be/abc123",job,execute);
    assert.equal(result.status,"ready");
    assert.equal(result.width,320);
    assert.ok(result.frames.length > 1);
    for (const frame of result.frames) assert.equal((await fs.readFile(path.join(job,frame.file))).readUInt16BE(0),0xffd8);
    console.log("Passed FFmpeg frame extraction with simulated download.");
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
})().catch(error => { console.error(error); process.exitCode=1; });
