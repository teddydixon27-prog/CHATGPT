(() => {
  if (window.__scratchBlockImporterInstalled) return;
  window.__scratchBlockImporterInstalled = true;

  const TYPES = {
    "when green flag clicked":"event_whenflagclicked",
    "when this sprite clicked":"event_whenthisspriteclicked",
    "show":"looks_show", "hide":"looks_hide",
    "move (10) steps":"motion_movesteps",
    "turn cw (15) degrees":"motion_turnright",
    "turn ccw (15) degrees":"motion_turnleft",
    "wait (1) seconds":"control_wait",
    "create clone of (myself)":"control_create_clone_of",
    "delete this clone":"control_delete_this_clone",
    "stop [all]":"control_stop"
  };

  function parse(code) {
    const lines=code.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const root=[], stack=[root], unsupported=[];
    for(const line of lines){
      if(line==="end"){ if(stack.length>1) stack.pop(); else unsupported.push(line); continue; }
      if(line==="forever" || line==="repeat (10)" || line==="if <touching [mouse-pointer] ?>"){
        const type=line==="forever"?"control_forever":line.startsWith("repeat")?"control_repeat":"control_if";
        const node={type,fields:{},inputs:{SUBSTACK:[]}};
        stack[stack.length-1].push(node); stack.push(node.inputs.SUBSTACK); continue;
      }
      const exact=TYPES[line];
      if(exact){stack[stack.length-1].push({type:exact,fields:{},inputs:{}});continue;}
      const wait=line.match(/^wait \(([-\d.]+)\) seconds$/);
      const move=line.match(/^move \(([-\d.]+)\) steps$/);
      const repeat=line.match(/^repeat \((\d+)\)$/);
      if(wait){stack[stack.length-1].push({type:"control_wait",fields:{},inputs:{DURATION:{shadow:{type:"math_number",fields:{NUM:wait[1]}}}}});continue;}
      if(move){stack[stack.length-1].push({type:"motion_movesteps",fields:{},inputs:{STEPS:{shadow:{type:"math_number",fields:{NUM:move[1]}}}}});continue;}
      if(repeat){const node={type:"control_repeat",fields:{},inputs:{TIMES:{shadow:{type:"math_number",fields:{NUM:repeat[1]}}},SUBSTACK:[]}};stack[stack.length-1].push(node);stack.push(node.inputs.SUBSTACK);continue;}
      unsupported.push(line);
    }
    return {scripts:root,unsupported};
  }

  function xmlEscape(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function valueXml(name,entry){return '<value name="'+name+'"><shadow type="'+entry.shadow.type+'"><field name="NUM">'+xmlEscape(entry.shadow.fields.NUM)+'</field></shadow></value>';}
  function nodeXml(n){
    let x='<block type="'+n.type+'">';
    for(const [k,v] of Object.entries(n.fields||{})) x+='<field name="'+k+'">'+xmlEscape(v)+'</field>';
    for(const [k,v] of Object.entries(n.inputs||{})){
      if(k==="SUBSTACK"){x+='<statement name="SUBSTACK">'+(v||[]).map(nodeXml).join("")+'</statement>';continue;}
      x+=valueXml(k,v);
    }
    return x+'</block>';
  }

  function findWorkspace(){
    const candidates=[window.ScratchBlocks,window.Blockly,window.Blockly?.Blockly];
    for(const lib of candidates){
      const ws=lib?.getMainWorkspace?.()||lib?.mainWorkspace;
      if(ws?.newBlock) return {lib,ws};
    }
    return null;
  }

  chrome.runtime.onMessage.addListener((msg,_sender,sendResponse)=>{
    if(msg?.type!=="SBI_INSERT") return;
    try{
      const parsed=parse(msg.code||"");
      if(!parsed.scripts.length){sendResponse({message:"No supported blocks found."});return;}
      const found=findWorkspace();
      if(!found){sendResponse({message:"Connected, but the editor workspace wasn't exposed to the extension. This editor build needs a compatible integration adapter."});return;}
      const xmlText='<xml xmlns="https://developers.google.com/blockly/xml">'+parsed.scripts.map(nodeXml).join("")+'</xml>';
      const parser=new DOMParser(),dom=parser.parseFromString(xmlText,"text/xml").documentElement;
      if(found.lib.Xml?.domToWorkspace) found.lib.Xml.domToWorkspace(dom,found.ws);
      else if(found.lib.utils?.xml?.domToWorkspace) found.lib.utils.xml.domToWorkspace(dom,found.ws);
      else {sendResponse({message:"Found Blockly, but its XML import API is unavailable."});return;}
      sendResponse({message:"Inserted "+parsed.scripts.length+" top-level block(s)."+(parsed.unsupported.length?" Unsupported lines: "+parsed.unsupported.join(", "):"")});
    }catch(e){sendResponse({message:"Insert failed: "+e.message});}
    return true;
  });
})();