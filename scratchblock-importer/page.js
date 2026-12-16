(() => {
  if (window.__sbiPageBridgeInstalled) return;
  window.__sbiPageBridgeInstalled = true;

  const esc = v => String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const idFor = name => "sbi_" + String(name).toLowerCase().replace(/[^a-z0-9]+/g,"_");
  const vars = new Map();
  const broadcasts = new Map();

  function variable(name) {
    name = name.trim();
    if (!vars.has(name)) vars.set(name, idFor("var_" + name));
    return vars.get(name);
  }
  function broadcast(name) {
    name = name.trim();
    if (!broadcasts.has(name)) broadcasts.set(name, idFor("broadcast_" + name));
    return broadcasts.get(name);
  }
  function parse(code) {
    vars.clear(); broadcasts.clear();
    const root = [], stack = [root], unsupported = [];
    const add = node => stack[stack.length-1].push(node);
    for (const raw of String(code || "").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (/^end$/i.test(line)) { if (stack.length > 1) stack.pop(); else unsupported.push(line); continue; }
      let n = null, m;
      if (line === "when green flag clicked") n={type:"event_whenflagclicked"};
      else if (line === "when this sprite clicked") n={type:"event_whenthisspriteclicked"};
      else if (line === "when I start as a clone") n={type:"control_start_as_clone"};
      else if ((m=line.match(/^when I receive \[(.+?) v\]$/i))) { const name=m[1]; n={type:"event_whenbroadcastreceived",fields:{BROADCAST_OPTION:name},broadcast:name}; }
      else if (line === "show") n={type:"looks_show"};
      else if (line === "hide") n={type:"looks_hide"};
      else if (line === "delete this clone") n={type:"control_delete_this_clone"};
      else if (/^stop \[all\]$/i.test(line)) n={type:"control_stop",fields:{STOP_OPTION:"all"}};
      else if ((m=line.match(/^set \[(.+?) v\] to \[(.*)\]$/i))) n={type:"data_setvariableto",variable:m[1],value:m[2]};
      else if ((m=line.match(/^broadcast \[(.+?) v\]$/i))) n={type:"event_broadcast",broadcast:m[1]};
      else if ((m=line.match(/^create clone of \[myself v\]$/i))) n={type:"control_create_clone_of"};
      else if ((m=line.match(/^go to x: \(([^)]+)\) y: \(([^)]+)\)$/i))) n={type:"motion_gotoxy",x:m[1],y:m[2]};
      else if ((m=line.match(/^move \(([-\d.]+)\) steps$/i))) n={type:"motion_movesteps",steps:m[1]};
      else if ((m=line.match(/^turn cw \(([-\d.]+)\) degrees$/i))) n={type:"motion_turnright",degrees:m[1]};
      else if ((m=line.match(/^turn ccw \(([-\d.]+)\) degrees$/i))) n={type:"motion_turnleft",degrees:m[1]};
      else if ((m=line.match(/^wait \(([-\d.]+)\) seconds$/i))) n={type:"control_wait",duration:m[1]};
      else if (line === "forever") n={type:"control_forever",substack:[]};
      else if ((m=line.match(/^repeat \((\d+)\)$/i))) n={type:"control_repeat",times:m[1],substack:[]};
      else if ((m=line.match(/^if <\((.+?)\) = \[(.*?)\]> then$/i))) n={type:"control_if",condition:{variable:m[1],text:m[2]},substack:[]};
      else { unsupported.push(line); continue; }
      add(n);
      if (n.substack) stack.push(n.substack);
    }
    return {root,unsupported};
  }

  function numValue(name,value) {
    const v=String(value);
    if (/^[A-Za-z_][A-Za-z0-9 _-]*$/.test(v)) {
      const id=variable(v);
      return '<value name="'+name+'"><block type="data_variable"><field name="VARIABLE" id="'+id+'">'+esc(v)+'</field></block></value>';
    }
    return '<value name="'+name+'"><shadow type="math_number"><field name="NUM">'+esc(v)+'</field></shadow></value>';
  }
  function textValue(name,value) {
    return '<value name="'+name+'"><shadow type="text"><field name="TEXT">'+esc(value)+'</field></shadow></value>';
  }
  function nodeXml(n) {
    let x='<block type="'+n.type+'">';
    if (n.type==="data_setvariableto") {
      const id=variable(n.variable);
      x+='<field name="VARIABLE" id="'+id+'">'+esc(n.variable)+'</field>'+textValue("VALUE",n.value);
    }
    if (n.type==="event_whenbroadcastreceived") {
      const id=broadcast(n.broadcast);
      x+='<field name="BROADCAST_OPTION" id="'+id+'">'+esc(n.broadcast)+'</field>';
    }
    if (n.type==="event_broadcast") {
      const id=broadcast(n.broadcast);
      x+='<value name="BROADCAST_INPUT"><shadow type="event_broadcast_menu"><field name="BROADCAST_OPTION" id="'+id+'">'+esc(n.broadcast)+'</field></shadow></value>';
    }
    if (n.type==="control_create_clone_of") {
      x+='<value name="CLONE_OPTION"><shadow type="control_create_clone_of_menu"><field name="CLONE_OPTION">_myself_</field></shadow></value>';
    }
    if (n.type==="motion_gotoxy") x+=numValue("X",n.x)+numValue("Y",n.y);
    if (n.type==="motion_movesteps") x+=numValue("STEPS",n.steps);
    if (n.type==="motion_turnright" || n.type==="motion_turnleft") x+=numValue("DEGREES",n.degrees);
    if (n.type==="control_wait") x+=numValue("DURATION",n.duration);
    if (n.type==="control_repeat") x+=numValue("TIMES",n.times);
    if (n.type==="control_if") {
      const id=variable(n.condition.variable);
      x+='<value name="CONDITION"><block type="operator_equals"><value name="OPERAND1"><block type="data_variable"><field name="VARIABLE" id="'+id+'">'+esc(n.condition.variable)+'</field></block></value>'+textValue("OPERAND2",n.condition.text)+'</block></value>';
    }
    if (n.substack) x+='<statement name="SUBSTACK">'+nodesXml(n.substack)+'</statement>';
    return x+'</block>';
  }

  function nodesXml(nodes) {
    function build(i) {
      let xml=nodeXml(nodes[i]);
      if (i < nodes.length-1) xml=xml.replace('</block>','<next>'+build(i+1)+'</next></block>');
      return xml;
    }
    return nodes.length ? build(0) : "";
  }

  function topLevelXml(nodes) {
    const scripts=[];
    let current=[];
    for (const n of nodes) {
      const isHat=n.type.startsWith("event_") || n.type==="control_start_as_clone";
      if (isHat && current.length) { scripts.push(current); current=[]; }
      current.push(n);
    }
    if (current.length) scripts.push(current);
    return scripts.map(nodesXml).join("");
  }

  function getBlockly() {
    const libs=[window.ScratchBlocks,window.Blockly,window.Scratch?.Blocks];
    for (const lib of libs) {
      if (!lib) continue;
      const ws=lib.getMainWorkspace?.() || lib.mainWorkspace;
      if (ws && (lib.Xml?.domToWorkspace || lib.utils?.xml?.domToWorkspace)) return {lib,ws};
    }
    return null;
  }

  window.addEventListener("message", event => {
    if (event.source!==window || event.data?.source!=="SBI_EXTENSION" || event.data?.type!=="INSERT") return;
    const requestId=event.data.requestId;
    try {
      const parsed=parse(event.data.code);
      if (!parsed.root.length) throw new Error("No supported blocks found.");
      const found=getBlockly();
      if (!found) throw new Error("ScratchBlocks workspace is unavailable. Open the Code tab and try again.");
      const scriptsXml=topLevelXml(parsed.root);
      const variableXml=Array.from(vars,([name,id])=>'<variable type="" id="'+id+'">'+esc(name)+'</variable>').join("");
      const broadcastXml=Array.from(broadcasts,([name,id])=>'<broadcast id="'+id+'">'+esc(name)+'</broadcast>').join("");
      const xmlText='<xml xmlns="https://developers.google.com/blockly/xml"><variables>'+variableXml+'</variables><broadcasts>'+broadcastXml+'</broadcasts>'+scriptsXml+'</xml>';
      const xml=new DOMParser().parseFromString(xmlText,"text/xml").documentElement;
      if (found.lib.Xml?.domToWorkspace) found.lib.Xml.domToWorkspace(xml,found.ws);
      else found.lib.utils.xml.domToWorkspace(xml,found.ws);
      window.postMessage({source:"SBI_PAGE",type:"RESULT",requestId,message:"Inserted "+parsed.root.length+" top-level script(s). Created "+vars.size+" variable(s) and "+broadcasts.size+" broadcast message(s)."+(parsed.unsupported.length?" Unsupported lines: "+parsed.unsupported.join(" | "):"")}, "*");
    } catch(error) {
      window.postMessage({source:"SBI_PAGE",type:"RESULT",requestId,message:"Import failed: "+error.message}, "*");
    }
  });
})();