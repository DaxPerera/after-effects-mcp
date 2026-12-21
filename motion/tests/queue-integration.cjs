const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const vm = require("node:vm");
(async function () {
  const root = path.resolve(process.argv[2]);
  const base = path.join(root, "mcp");
  const { Client } = require(path.join(base, "node_modules/@modelcontextprotocol/sdk/dist/cjs/client/index.js"));
  const { StdioClientTransport } = require(path.join(base, "node_modules/@modelcontextprotocol/sdk/dist/cjs/client/stdio.js"));
  const queue = await fs.mkdtemp(path.join(os.tmpdir(), "ae-motion-test-"));
  const client = new Client({name:"smoke-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[path.join(base,"server.cjs")],env:{...process.env,AE_MOTION_QUEUE:queue}}));
  try {
    assert((await client.listTools()).tools.some((tool) => tool.name === "motion_scene_submit"));
    const call = (name,args) => client.callTool({name,arguments:args});
    const read = (result) => JSON.parse(result.content[0].text);
    const example = read(await call("motion_scene_example",{}));
    const invalid = await call("motion_scene_submit",{scene:{version:42}});
    assert.equal(invalid.isError,true);
    const {id,status} = read(await call("motion_scene_submit",{scene:example}));
    assert.equal(status,"queued");
    const elements = {};
    const entry = name => ({name,isFile:true,read:()=>fs.readFile(path.join(queue,name),"utf8"),write:text=>fs.writeFile(path.join(queue,name),text,{flag:"wx"})});
    let builds = 0;
    const modules = {
      aftereffects:{},
      uxp:{storage:{localFileSystem:{getFolder:async()=>({
        getEntries:async()=>(await fs.readdir(queue)).map(entry),
        createFile:async name=>entry(name)
      })}}},
      "./scene":{buildScene:(_,scene)=>{ builds++; assert.equal(scene.name,example.name); return {name:scene.name,compositionId:99,layers:[]}; }}
    };
    const code = await fs.readFile(path.join(root,"plugin/Test-tgffxe/scene-queue.js"),"utf8");
    vm.runInNewContext(code,{
      require:name=>modules[name], window:{addEventListener:(_,load)=>load()},
      document:{getElementById:id=>elements[id] ||= {addEventListener(_,click){this.click=click;}}}
    });
    await elements["queue-folder"].click();
    await elements["queue-process"].click();
    await elements["queue-process"].click();
    assert.equal(builds,1);
    assert.equal(read(await call("motion_scene_status",{id})).compositionId,99);
    console.log("Passed MCP handshake, validation, queue processing, duplicate prevention and result readback.");
  } finally {
    await client.close();
    for (const file of await fs.readdir(queue)) await fs.unlink(path.join(queue,file));
    await fs.rmdir(queue);
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
