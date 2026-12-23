#target aftereffects
(function () {
    var key = "__motionMcpQueueBridge";
    if ($.global[key]) {
        $.global[key].show();
        return;
    }
    var defaultFolder = new Folder(new File($.fileName).parent.fsName + "/queue");
    var stored = "";
    try { stored = app.settings.getSetting("MotionMcpQueue", "folder"); } catch (ignore) {}
    var folder = stored ? new Folder(stored) : defaultFolder;
    var win = new Window("palette", "Motion MCP Queue Bridge");
    win.orientation = "column";
    win.alignChildren = ["fill", "top"];
    var location = win.add("edittext", undefined, folder.fsName, {readonly:true});
    location.characters = 55;
    var choose = win.add("button", undefined, "Choose queue folder");
    var status = win.add("statictext", undefined, "Stopped", {multiline:true});
    status.preferredSize = [420, 40];
    var controls = win.add("group");
    var start = controls.add("button", undefined, "Start");
    var stop = controls.add("button", undefined, "Stop");
    var active = false;
    var task = 0;

    function heartbeat() {
        var file = new File(folder.fsName + "/.motion-bridge-heartbeat");
        file.encoding = "UTF-8";
        if (!file.open("w")) throw new Error("Cannot write queue heartbeat.");
        try { file.write(String(new Date().getTime())); } finally { file.close(); }
    }
    function halt() {
        active = false;
        if (task) { try { app.cancelTask(task); } catch (ignore) {} task = 0; }
        try { new File(folder.fsName + "/.motion-bridge-heartbeat").remove(); } catch (ignore2) {}
        status.text = "Stopped";
    }
    function failure(id, message) {
        var receipt = new File(folder.fsName + "/" + id + ".result.json");
        receipt.encoding = "UTF-8";
        if (!receipt.open("w")) return false;
        try {
            var safe = String(message).replace(/["\\\x00-\x1f]/g, " ");
            return receipt.write('{"status":"error","message":"' + safe + '"}');
        } finally { receipt.close(); }
    }
    function tick() {
        if (!active) return;
        try {
            var interrupted = folder.getFiles("*.bridge-running.jsx");
            if (interrupted.length) {
                halt();
                status.text = "Interrupted job. Review the project and move the running file out of the queue.";
                return;
            }
            heartbeat();
            var jobs = folder.getFiles("*.bridge-pending.jsx");
            jobs.sort(function (a, b) { return a.modified.getTime() - b.modified.getTime(); });
            if (jobs.length) {
                var pending = jobs[0];
                var match = /^([a-f0-9-]{36})\.bridge-pending\.jsx$/.exec(pending.name);
                if (!match) throw new Error("Unexpected queue filename.");
                var id = match[1];
                if (!pending.rename(id + ".bridge-running.jsx")) throw new Error("Could not claim job.");
                var running = new File(folder.fsName + "/" + id + ".bridge-running.jsx");
                try {
                    status.text = "Processing " + id;
                    $.evalFile(running);
                } catch (error) {
                    failure(id, error);
                }
                var result = new File(folder.fsName + "/" + id + ".result.json");
                if (!result.exists) throw new Error("Job has no receipt. Review the open project.");
                running.remove();
            }
            status.text = "Running — waiting for jobs";
            task = app.scheduleTask("$.global.__motionMcpQueueBridge.tick()", 1000, false);
        } catch (error) {
            halt();
            status.text = "Stopped: " + String(error);
        }
    }
    choose.onClick = function () {
        if (active) return;
        var selected = Folder.selectDialog("Select the same queue folder configured in the MCP server");
        if (selected) {
            folder = selected;
            location.text = folder.fsName;
            try { app.settings.saveSetting("MotionMcpQueue", "folder", folder.fsName); } catch (ignore) {}
        }
    };
    start.onClick = function () {
        if (active) return;
        if (!folder.exists && !folder.create()) { status.text = "Cannot create queue folder."; return; }
        active = true;
        tick();
    };
    stop.onClick = halt;
    win.onClose = function () {
        halt();
        delete $.global[key];
        return true;
    };
    $.global[key] = {tick:tick, show:function () { win.show(); }};
    win.center();
    win.show();
})();
