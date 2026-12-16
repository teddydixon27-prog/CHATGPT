(() => {
  if (window.__scratchBlockImporterBridge) return;
  window.__scratchBlockImporterBridge = true;

  const uid = () => 'sbi_' + Math.random().toString(36).slice(2, 11);
  const clean = value => String(value || '').trim();

  function findVM() {
    if (window.vm && window.vm.runtime) return window.vm;
    for (const key of Object.keys(window)) {
      try {
        const value = window[key];
        if (value && typeof value === 'object' && value.runtime &&
            value.runtime.targets && value.editingTarget) return value;
      } catch (_) {}
    }
    return null;
  }

  function splitInput(text) {
    const match = text.match(/^\[([^\]]+)\]$/);
    return match ? match[1].replace(/\s+v$/, '') : text;
  }

  function parseLines(source) {
    const root = [];
    const stack = [{type:'root', children:root}];
    const lines = source.replace(/\r/g, '').split('\n');
    for (let raw of lines) {
      if (!raw.trim()) continue;
      const line = raw.trim();
      if (/^end$/i.test(line)) {
        if (stack.length > 1) stack.pop();
        continue;
      }
      if (/^else$/i.test(line)) {
        const current = stack[stack.length - 1];
        if (current.type === 'if') {
          current.elseChildren = [];
          current.activeChildren = current.elseChildren;
        }
        continue;
      }
      const node = {text:line, children:[]};
      const parent = stack[stack.length - 1];
      (parent.activeChildren || parent.children).push(node);
      if (/^forever$/i.test(line)) {
        node.kind = 'container'; node.opcode = 'control_forever';
        stack.push({type:'container', children:node.children, activeChildren:node.children});
      } else if (/^repeat\s+/i.test(line)) {
        node.kind = 'repeat'; node.opcode = 'control_repeat';
        node.value = line.replace(/^repeat\s+/i, '').replace(/\s+times?$/i, '');
        stack.push({type:'container', children:node.children, activeChildren:node.children});
      } else if (/^if\s+(.+)\s+then$/i.test(line)) {
        node.kind = 'if'; node.opcode = 'control_if';
        node.condition = line.match(/^if\s+(.+)\s+then$/i)[1];
        node.elseChildren = null;
        stack.push({type:'if', children:node.children, activeChildren:node.children, node});
      }
    }
    return root;
  }

  function parseSimple(line, target, vm, skipped) {
    const fields = {};
    const inputs = {};
    const matchVar = (s) => {
      const m = s.match(/^\[([^\]]+)\]$/);
      return m ? m[1].replace(/\s+v$/, '').trim() : s.trim();
    };
    const variable = name => {
      let found = null;
      if (target.lookupOrCreateVariable) {
        found = target.lookupOrCreateVariable('', name, '');
      } else {
        const all = target.variables || {};
        found = Object.values(all).find(v => v.name === name && v.type === '');
        if (!found) {
          const id = uid();
          target.variables[id] = {name, type:'', id, isCloud:false};
          found = target.variables[id];
        }
      }
      return found;
    };
    const literal = (name, value, type = 10) => {
      const id = uid();
      return {id, block:{opcode:'', next:null, parent:null, inputs:{}, fields:{}, shadow:true, topLevel:false}, input:[1,[type,String(value)]]};
    };
    const reporter = (text) => {
      const t = clean(text);
      if (/^mouse down\?$/i.test(t)) {
        return {opcode:'sensing_mousedown', inputs:{}, fields:{}};
      }
      const touching = t.match(/^touching\s+\[?(.+?)\]?\s*\?$/i);
      if (touching) {
        const obj = touching[1].replace(/\s+v$/, '');
        return {opcode:'sensing_touchingobject', inputs:{}, fields:{TOUCHINGOBJECT:[obj, obj === 'mouse-pointer' ? '_mouse_' : '_edge_']}};
      }
      const not = t.match(/^not\s+<(.+)>$/i);
      if (not) {
        const child = reporter(not[1]);
        if (child) return {opcode:'operator_not', inputs:{OPERAND:[2, child]}, fields:{}};
      }
      return null;
    };

    let m;
    if (/^when green flag clicked$/i.test(line)) return {opcode:'event_whenflagclicked', inputs:{}, fields:{}};
    if (/^when this sprite clicked$/i.test(line)) return {opcode:'event_whenthisspriteclicked', inputs:{}, fields:{}};
    if (/^hide$/i.test(line)) return {opcode:'looks_hide', inputs:{}, fields:{}};
    if (/^show$/i.test(line)) return {opcode:'looks_show', inputs:{}, fields:{}};
    if (/^create clone of \[myself v\]$/i.test(line)) return {opcode:'control_create_clone_of', inputs:{}, fields:{CLONE_OPTION:['_myself_','_myself_']}};
    if (/^delete this clone$/i.test(line)) return {opcode:'control_delete_this_clone', inputs:{}, fields:{}};
    if (/^wait until\s+<(.+)>$/i.test(line)) {
      const r = reporter(line.match(/^wait until\s+<(.+)>$/i)[1]);
      if (r) return {opcode:'control_wait_until', inputs:{CONDITION:[2, r]}, fields:{}};
    }
    if (/^broadcast\s+\[.+\]$/i.test(line)) {
      const name = matchVar(line.replace(/^broadcast\s+/i, ''));
      return {opcode:'event_broadcast', inputs:{BROADCAST_INPUT:[1,[11,name,uid()]]}, fields:{}};
    }
    if ((m = line.match(/^set\s+(\[[^\]]+\])\s+to\s+(.+)$/i))) {
      const v = variable(matchVar(m[1]));
      const value = m[2].replace(/^\[|\]$/g, '');
      return {opcode:'data_setvariableto', inputs:{VALUE:[1,[10,value]]}, fields:{VARIABLE:[v.name,v.id]}};
    }
    if ((m = line.match(/^change\s+(\[[^\]]+\])\s+by\s+(.+)$/i))) {
      const v = variable(matchVar(m[1]));
      return {opcode:'data_changevariableby', inputs:{VALUE:[1,[4,m[2]]]}, fields:{VARIABLE:[v.name,v.id]}};
    }
    if ((m = line.match(/^go to x:\s*(-?\d+(?:\.\d+)?)\s+y:\s*(-?\d+(?:\.\d+)?)$/i))) {
      return {opcode:'motion_gotoxy', inputs:{X:[1,[4,m[1]]],Y:[1,[4,m[2]]]}, fields:{}};
    }
    if ((m = line.match(/^switch costume to\s+\[(.+?)\]$/i))) {
      return {opcode:'looks_switchcostumeto', inputs:{COSTUME:[1,[10,m[1].replace(/\s+v$/,'')]]}, fields:{}};
    }
    if ((m = line.match(/^wait\s+([\d.]+)\s+seconds?$/i))) {
      return {opcode:'control_wait', inputs:{DURATION:[1,[4,m[1]]]}, fields:{}};
    }
    skipped.push(line);
    return null;
  }

  function insert(code) {
    const vm = findVM();
    if (!vm) throw new Error('Could not find the Scratch VM. Make sure a project is open in Scratch or TurboWarp.');
    const target = vm.editingTarget || (vm.runtime.targets || []).find(t => !t.isStage);
    if (!target || !target.blocks) throw new Error('Select a sprite in the editor before inserting blocks.');

    const skipped = [];
    const ast = parseLines(code);
    const blocks = [];
    const make = (spec, parent, topLevel = false) => {
      if (!spec) return null;
      const id = uid();
      const block = {
        id,
        opcode:spec.opcode,
        next:null,
        parent:parent || null,
        inputs:spec.inputs || {},
        fields:spec.fields || {},
        shadow:false,
        topLevel,
        x:topLevel ? 40 + (blocks.length % 3) * 260 : undefined,
        y:topLevel ? 40 + Math.floor(blocks.length / 3) * 120 : undefined
      };
      blocks.push(block);
      return block;
    };

    function materializeReporter(spec, parent) {
      if (!spec) return null;
      const block = make({opcode:spec.opcode,inputs:{},fields:spec.fields || {}}, parent, false);
      for (const [inputName, tuple] of Object.entries(spec.inputs || {})) {
        if (Array.isArray(tuple) && tuple[1] && typeof tuple[1] === 'object' && tuple[1].opcode) {
          const child = materializeReporter(tuple[1], block.id);
          if (child) block.inputs[inputName] = [2, child.id];
        } else {
          block.inputs[inputName] = tuple;
        }
      }
      return block;
    }

    function buildNode(node, parent, isTop = false) {
      let spec = null;
      if (node.kind === 'container') spec = {opcode:node.opcode, inputs:{}};
      else if (node.kind === 'repeat') spec = {opcode:'control_repeat', inputs:{TIMES:[1,[6,node.value]]}};
      else if (node.kind === 'if') {
        const conditionText = node.condition.replace(/^<|>$/g,'');
        let condition = null;
        if (/^mouse down\?$/i.test(conditionText)) condition = {opcode:'sensing_mousedown',inputs:{},fields:{}};
        else {
          const touch = conditionText.match(/^touching\s+(.+?)\s*\?$/i);
          if (touch) {
            const obj = touch[1].replace(/^\[|\]$/g,'').replace(/\s+v$/,'');
            condition = {opcode:'sensing_touchingobject',inputs:{},fields:{TOUCHINGOBJECT:[obj,obj==='mouse-pointer'?'_mouse_':'_edge_']}};
          }
        }
        if (!condition) { skipped.push('if ' + node.condition + ' then'); return null; }
        spec = {opcode:'control_if',inputs:{CONDITION:[2,condition]}};
      } else {
        spec = parseSimple(node.text, target, vm, skipped);
      }
      if (!spec) return null;
      const block = make(spec, parent, isTop);
      if (spec._condition) {
        const conditionBlock = materializeReporter(spec._condition, block.id);
        if (conditionBlock) block.inputs.CONDITION = [2, conditionBlock.id];
        delete spec._condition;
      }
      if (node.kind === 'if') {
        const conditionText = node.condition.replace(/^<|>$/g,'');
        let conditionSpec = null;
        if (/^mouse down\\?$/i.test(conditionText)) conditionSpec = {opcode:'sensing_mousedown',inputs:{},fields:{}};
        else {
          const touch = conditionText.match(/^touching\\s+(.+?)\\s*\\?$/i);
          if (touch) {
            const obj = touch[1].replace(/^\\[|\\]$/g,'').replace(/\\s+v$/,'');
            conditionSpec = {opcode:'sensing_touchingobject',inputs:{},fields:{TOUCHINGOBJECT:[obj,obj==='mouse-pointer'?'_mouse_':'_edge_']}};
          }
        }
        const conditionBlock = materializeReporter(conditionSpec, block.id);
        if (conditionBlock) block.inputs.CONDITION = [2, conditionBlock.id];
      }
      if (node.children && node.children.length) {
        const first = buildNode(node.children[0], block.id, false);
        if (first) {
          block.inputs.SUBSTACK = [2, first.id];
          let previous = first;
          for (let i=1;i<node.children.length;i++) {
            const next = buildNode(node.children[i], previous.id, false);
            if (next) { previous.next = next.id; previous = next; }
          }
        }
      }
      if (node.kind === 'if' && node.elseChildren && node.elseChildren.length) {
        const first = buildNode(node.elseChildren[0], block.id, false);
        if (first) {
          block.opcode = 'control_if_else';
          block.inputs.SUBSTACK2 = [2, first.id];
          let previous = first;
          for (let i=1;i<node.elseChildren.length;i++) {
            const next = buildNode(node.elseChildren[i], previous.id, false);
            if (next) { previous.next = next.id; previous = next; }
          }
        }
      }
      return block;
    }

    let previousTop = null;
    for (const node of ast) {
      const block = buildNode(node, null, true);
      if (!block) continue;
      if (previousTop) {
        previousTop.next = block.id;
        block.parent = previousTop.id;
        block.topLevel = false;
        delete block.x;
        delete block.y;
      }
      previousTop = block;
    }

    if (!blocks.length) throw new Error('No supported blocks were found in the pasted code.');
    for (const block of blocks) {
      if (typeof target.blocks.createBlock === 'function') {
        target.blocks.createBlock(block);
      } else {
        target.blocks._blocks[block.id] = block;
      }
    }
    if (vm.emitWorkspaceUpdate) vm.emitWorkspaceUpdate();
    if (vm.runtime && vm.runtime.requestRedraw) vm.runtime.requestRedraw();
    return {ok:true, count:blocks.length, skipped};
  }

  window.addEventListener('message', event => {
    if (event.source !== window || !event.data || event.data.source !== 'SBI_EXTENSION') return;
    let result;
    try {
      result = insert(String(event.data.code || ''));
    } catch (error) {
      result = {ok:false, error:error && error.message ? error.message : String(error)};
    }
    window.postMessage({
      source:'SBI_PAGE',
      requestId:event.data.requestId,
      result
    }, '*');
  });
})();