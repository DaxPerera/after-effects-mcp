function writeMotionReceipt(result) {
    function quote(value) {
        return '"' + String(value).replace(/["\\\x00-\x1f]/g, function (character) {
            return "\\u" + ("000" + character.charCodeAt(0).toString(16)).slice(-4);
        }) + '"';
    }
    function encode(value) {
        if (typeof value === "boolean") return String(value);
        if (typeof value === "number") return isFinite(value) ? String(value) : "null";
        if (typeof value === "string") return quote(value);
        if (value instanceof Array) {
            var list = [];
            for (var i = 0; i < value.length; i++) list.push(encode(value[i]));
            return "[" + list.join(",") + "]";
        }
        if (value === null || value === undefined) return "null";
        var pairs = [];
        for (var name in value) {
            if (Object.prototype.hasOwnProperty.call(value, name)) pairs.push(quote(name) + ":" + encode(value[name]));
        }
        return "{" + pairs.join(",") + "}";
    }
    var receipt = new File(receiptPath);
    receipt.encoding = "UTF-8";
    if (!receipt.open("w")) throw new Error("Could not write MCP result.");
    try { if (!receipt.write(encode(result))) throw new Error("Could not finish writing MCP result."); }
    finally { receipt.close(); }
}
