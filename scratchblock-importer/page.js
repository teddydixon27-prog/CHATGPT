(() => {
  if (window.__sbiPageBridgeInstalled) return;
  window.__sbiPageBridgeInstalled = true;

  const BLOCK_TYPES = {
    "event_whenflagclicked": true,
    "event_whenthisspriteclicked": true,
    "looks_show": true,
    "looks_hide": true,
    "motion_movesteps": true,
    "motion_turnright": true,
    "motion_turnleft": true,
    "control_wait": true,
    "control_create_clone_of": true,
    "control_delete_this_clone": true,
    "control_stop": true,
    "control_forever": true,
    "control_repeat": true,
    "control_if": true
  };

  const esc = value => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function parse(code) {
    const root = [];
    const stack = [root];
    const unsupported = [];

    for (const raw of String(code || "").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.toLowerCase() === "end") {
        if (stack.length > 1) stack.pop();
        else unsupported.push(line);
        continue;
      }

      let node = null;
      if (line === "when green flag clicked") node = {type:"event_whenflagclicked"};
      else if (line === "when this sprite clicked") node = {type:"event_whenthisspriteclicked"};
      else if (line === "show") node = {type:"looks_show"};
      else if (line === "hide") node = {type:"looks_hide"};
      else if (line === "delete this clone") node = {type:"control_delete_this_clone"};
      else if (line === "stop [all]") node = {type:"control_stop", fields:{STOP_OPTION:"all"}};
      else if (line === "forever") node = {type:"control_forever", substack:[]};
      else if (/^repeat \(\d+\)$/.test(line)) node = {type:"control_repeat", times:line.match(/\d+/)[0], substack:[]};
      else if (/^move \([-\d.]+\) steps$/.test(line)) node = {type:"motion_movesteps", input:"STEPS", value:line.match(/[-\d.]+/)[0]};
      else if (/^turn cw \([-\d.]+\) degrees$/.test(line)) node = {type:"motion_turnright", input:"DEGREES", value:line.match(/[-\d.]+/)[0]};
      else if (/^turn ccw \([-\d.]+\) degrees$/.test(line)) node = {type:"motion_turnleft", input:"DEGREES", value:line.match(/[-\d.]+/)[0]};
      else if (/^wait \([-\d.]+\) seconds$/.test(line)) node = {type:"control_wait", input:"DURATION", value:line.match(/[-\d.]+/)[0]};
      else { unsupported.push(line); continue; }

      stack[stack.length - 1].push(node);
      if (node.substack) stack.push(node.substack);
    }
    return {root, unsupported};
  }

  function nodeXml(node) {
    let xml = '<block type="' + node.type + '">';
    for (const [name, value] of Object.entries(node.fields || {})) {
      xml += '<field name="' + name + '">' + esc(value) + '</field>';
    }
    if (node.input) {
      xml += '<value name="' + node.input + '"><shadow type="math_number"><field name="NUM">' + esc(node.value) + '</field></shadow></value>';
    }
    if (node.times !== undefined) {
      xml += '<value name="TIMES"><shadow type="math_number"><field name="NUM">' + esc(node.times) + '</field></shadow></value>';
    }
    if (node.substack) {
      xml += '<statement name="SUBSTACK">' + node.substack.map(nodeXml).join("") + '</statement>';
    }
    return xml + '</block>';
  }

  function getBlockly() {
    // TurboWarp documents ScratchBlocks as a page global after opening the editor.
    const candidates = [window.ScratchBlocks, window.Blockly, window.Scratch?.Blocks];
    for (const lib of candidates) {
      if (!lib) continue;
      const workspace = lib.getMainWorkspace?.() || lib.mainWorkspace;
      if (workspace && (lib.Xml?.domToWorkspace || lib.utils?.xml?.domToWorkspace)) {
        return {lib, workspace};
      }
    }
    return null;
  }

  window.addEventListener("message", event => {
    if (event.source !== window || event.data?.source !== "SBI_EXTENSION" || event.data?.type !== "INSERT") return;

    try {
      const {root, unsupported} = parse(event.data.code);
      if (!root.length) {
        window.postMessage({source:"SBI_PAGE", type:"RESULT", requestId:event.data.requestId, message:"No supported blocks found."}, "*");
        return;
      }

      const found = getBlockly();
      if (!found) {
        window.postMessage({source:"SBI_PAGE", type:"RESULT", requestId:event.data.requestId, message:"Page bridge loaded, but ScratchBlocks/workspace is not available. Open the Code tab and try again."}, "*");
        return;
      }

      const xml = new DOMParser().parseFromString(
        '<xml xmlns="https://developers.google.com/blockly/xml">' + root.map(nodeXml).join("") + '</xml>',
        "text/xml"
      ).documentElement;

      if (found.lib.Xml?.domToWorkspace) found.lib.Xml.domToWorkspace(xml, found.workspace);
      else found.lib.utils.xml.domToWorkspace(xml, found.workspace);

      window.postMessage({
        source:"SBI_PAGE", type:"RESULT", requestId:event.data.requestId,
        message:"Inserted " + root.length + " top-level block(s)." + (unsupported.length ? " Unsupported lines: " + unsupported.join(", ") : "")
      }, "*");
    } catch (error) {
      window.postMessage({source:"SBI_PAGE", type:"RESULT", requestId:event.data.requestId, message:"Import failed: " + error.message}, "*");
    }
  });
})();