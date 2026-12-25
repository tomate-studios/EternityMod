export function importCodeToVM(vm, code) {
    if (!code || !vm || !vm.editingTarget) return;
    const t = vm.editingTarget, lines = code.split('\n');
    let idx = 0, cnt = 0, topY = 60;
    Object.values(t.blocks._blocks).forEach(b => { if (b.topLevel && typeof b.y === 'number' && b.y + 180 > topY) topY = b.y + 180; });
    const nid = () => `et_${Date.now()}_${cnt++}`, defs = {};
    const sh = (op, f, v) => { const id = nid(); t.blocks.createBlock({ id, opcode: op, inputs: {}, fields: { [f]: { name: f, value: String(v) } }, shadow: true, topLevel: false }); return id; };
        const getList = (name) => {
        const clean = name.trim();
        const existing = t.lookupVariableByNameAndType(clean, 'list');
        if (existing) return existing;
        const ls = t.lookupOrCreateVariable(nid(), clean, 'list');
        if (vm.runtime && vm.runtime.requestAddMonitor) {
            vm.runtime.requestAddMonitor({
                id: ls.id, opcode: 'data_listcontents', params: { LIST: ls.name },
                spriteName: t.isStage ? null : t.getName(), value: [], visible: true
            });
        }
        return ls;
    };    
    const inp = (val, tp = 'n') => {
        const v = (val || '').trim();
        const shad = sh(tp === 't' ? 'text' : 'math_number', tp === 't' ? 'TEXT' : 'NUM', tp === 't' ? '' : 0);
        if (/^join\s+("[^"]*"|\S+)\s+(.+)$/i.test(v)) {
            const [, s1, s2] = v.match(/^join\s+("[^"]*"|\S+)\s+(.+)$/i);
            const id = nid();
            t.blocks.createBlock({ id, opcode: 'operator_join', inputs: { STRING1: { name: 'STRING1', ...inp(s1, 't') }, STRING2: { name: 'STRING2', ...inp(s2, 't') } }, fields: {}, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }
        if (/^pick random\s+(.+?)\s+to\s+(.+)$/i.test(v)) {
            const [, n1, n2] = v.match(/^pick random\s+(.+?)\s+to\s+(.+)$/i);
            const id = nid();
            t.blocks.createBlock({ id, opcode: 'operator_random', inputs: { FROM: { name: 'FROM', ...inp(n1, 'n') }, TO: { name: 'TO', ...inp(n2, 'n') } }, fields: {}, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }
        if (/^(.+?)\s*([+\-*/])\s*(.+)$/.test(v) && !/^-\d/.test(v)) {
            const [, a, opSym, b] = v.match(/^(.+?)\s*([+\-*/])\s*(.+)$/);
            const opMap = { '+': 'operator_add', '-': 'operator_subtract', '*': 'operator_multiply', '/': 'operator_divide' };
            const id = nid();
            t.blocks.createBlock({ id, opcode: opMap[opSym], inputs: { NUM1: { name: 'NUM1', ...inp(a, 'n') }, NUM2: { name: 'NUM2', ...inp(b, 'n') } }, fields: {}, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }
        if (/^\(([^)]+)\)$/.test(v)) {
            const id = nid();
            t.blocks.createBlock({ id, opcode: 'argument_reporter_string_number', inputs: {}, fields: { VALUE: { name: 'VALUE', value: v.slice(1, -1).trim() } }, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }
                if (/^item\s+(.+?)\s+of\s+\[?([^\]]+)\]?$/i.test(v)) {
            const [, idxVal, ln] = v.match(/^item\s+(.+?)\s+of\s+\[?([^\]]+)\]?$/i);
            const ls = getList(ln), id = nid();
            t.blocks.createBlock({ id, opcode: 'data_itemoflist', inputs: { INDEX: { name: 'INDEX', ...inp(idxVal, 'n') } }, fields: { LIST: { name: 'LIST', id: ls.id, value: ls.name } }, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }
        if (/^length\s+of\s+\[?([^\]]+)\]?$/i.test(v)) {
            const ls = getList(v.match(/^length\s+of\s+\[?([^\]]+)\]?$/i)[1]), id = nid();
            t.blocks.createBlock({ id, opcode: 'data_lengthoflist', inputs: {}, fields: { LIST: { name: 'LIST', id: ls.id, value: ls.name } }, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }

        if (/^\[([^\]]+)\]$/.test(v)) {
            const vr = t.lookupOrCreateVariable(nid(), v.slice(1, -1).trim()), id = nid();
            t.blocks.createBlock({ id, opcode: 'data_variable', inputs: {}, fields: { VARIABLE: { name: 'VARIABLE', id: vr.id, value: vr.name } }, shadow: false, topLevel: false });
            return { block: id, shadow: shad };
        }
        if (tp === 'n') { const s = sh('math_number', 'NUM', isNaN(Number(v)) || !v ? 10 : v); return { block: s, shadow: s }; }
        if (tp === 't') { const s = sh('text', 'TEXT', v.replace(/^["']|["']$/g, '') || 'Hello!'); return { block: s, shadow: s }; }
        const s = sh('sound_sounds_menu', 'SOUND_MENU', v || 'Meow'); return { block: s, shadow: s };
    };
    const cond = (raw) => {
        const c = (raw || '').trim(); if (!c) return null;
        const id = nid(); let op = null, inputs = {};
        if (/^touching (.+)/i.test(c)) {
            const obj = c.match(/^touching (.+)/i)[1].trim().replace(/^mouse$/i, '_mouse_').replace(/^edge$/i, '_edge_');
            const s = sh('sensing_touchingobjectmenu', 'TOUCHINGOBJECTMENU', obj);
            op = 'sensing_touchingobject'; inputs = { TOUCHINGOBJECTMENU: { name: 'TOUCHINGOBJECTMENU', block: s, shadow: s } };
        } else if (/^key (.+) pressed$/i.test(c)) {
            const s = sh('sensing_keyoptions', 'KEY_OPTION', c.match(/^key (.+) pressed$/i)[1].trim());
            op = 'sensing_keypressed'; inputs = { KEY_OPTION: { name: 'KEY_OPTION', block: s, shadow: s } };
        } else if (/^mouse down$/i.test(c)) op = 'sensing_mousedown';
        else if (/^(.+?)\s*([><=])\s*(.+)$/.test(c)) {
            const [, a, sym, b] = c.match(/^(.+?)\s*([><=])\s*(.+)$/);
            op = sym === '>' ? 'operator_gt' : sym === '<' ? 'operator_lt' : 'operator_equals';
            inputs = { OPERAND1: { name: 'OPERAND1', ...inp(a, 't') }, OPERAND2: { name: 'OPERAND2', ...inp(b, 't') } };
        }
        if (!op) return null;
        t.blocks.createBlock({ id, opcode: op, inputs, fields: {}, shadow: false, topLevel: false });
        return { block: id, shadow: null };
    };
    const rules = [
        [/^when flag clicked$/i, 'event_whenflagclicked'], [/^when sprite clicked$/i, 'event_whenthisspriteclicked'],
        [/^when I start as a clone$/i, 'control_start_as_clone'],
        [/^when key (.+) pressed$/i, 'event_whenkeypressed', null, false, m => ({ KEY_OPTION: { name: 'KEY_OPTION', value: m[1].trim() } })],
        [/^broadcast (.+)/i, 'event_broadcast', m => { const s = sh('event_broadcast_menu', 'BROADCAST_OPTION', m[1].trim()); return { BROADCAST_INPUT: { name: 'BROADCAST_INPUT', block: s, shadow: s } }; }],
        [/^move (.+)/i, 'motion_movesteps', m => ({ STEPS: { name: 'STEPS', ...inp(m[1].replace(/steps/i, '')) } })],
        [/^turn (right )?(.+)/i, 'motion_turnright', m => ({ DEGREES: { name: 'DEGREES', ...inp(m[2].replace(/degrees/i, '')) } })],
        [/^turn left (.+)/i, 'motion_turnleft', m => ({ DEGREES: { name: 'DEGREES', ...inp(m[1].replace(/degrees/i, '')) } })],
        [/^go to x:?\s*([^\s,]+)[,\s]+y:?\s*(.+)/i, 'motion_gotoxy', m => ({ X: { name: 'X', ...inp(m[1]) }, Y: { name: 'Y', ...inp(m[2]) } })],
        [/^if on edge,? bounce$/i, 'motion_ifonedgebounce'],
        [/^say (.+) for (.+) seconds$/i, 'looks_sayforsecs', m => ({ MESSAGE: { name: 'MESSAGE', ...inp(m[1], 't') }, SECS: { name: 'SECS', ...inp(m[2]) } })],
        [/^say (.+)/i, 'looks_say', m => ({ MESSAGE: { name: 'MESSAGE', ...inp(m[1], 't') } })],
        [/^change (.+) effect by (.+)/i, 'looks_changeeffectby', m => ({ CHANGE: { name: 'CHANGE', ...inp(m[2]) } }), false, m => ({ EFFECT: { name: 'EFFECT', value: m[1].trim().toUpperCase() } })],
        [/^show$/i, 'looks_show'], [/^hide$/i, 'looks_hide'], [/^next costume$/i, 'looks_nextcostume'],
        [/^play sound (.+)/i, 'sound_play', m => ({ SOUND_MENU: { name: 'SOUND_MENU', ...inp(m[1], 's') } })],
        [/^wait (.+)/i, 'control_wait', m => ({ DURATION: { name: 'DURATION', ...inp(m[1].replace(/seconds/i, '')) } })],
        [/^repeat (\d+)\s*\{?$/i, 'control_repeat', m => ({ TIMES: { name: 'TIMES', ...inp(m[1]) } }), true],
        [/^forever\s*\{?$/i, 'control_forever', null, true],
        [/^if\s*(.*?)\s*\{?$/i, 'control_if', m => { const c = cond(m[1]); return c ? { CONDITION: { name: 'CONDITION', ...c } } : {}; }, true],
        [/^create clone( of _?myself_?)?$/i, 'control_create_clone_of', () => { const s = sh('control_create_clone_of_menu', 'CLONE_OPTION', '_myself_'); return { CLONE_OPTION: { name: 'CLONE_OPTION', block: s, shadow: s } }; }],
        [/^delete this clone$/i, 'control_delete_this_clone'], [/^pen down$/i, 'pen_penDown'], [/^pen up$/i, 'pen_penUp'], [/^erase all$/i, 'pen_clear']
    ];
    function parse(inB = false) {
        let first = null, prev = null;
        while (idx < lines.length) {
            const raw = lines[idx++].trim();
            if (!raw || raw.startsWith('//')) continue;
            if (inB && raw === '}') break;
            if (!inB && /^define\s+(.+?)\s*\{?$/i.test(raw)) {
                const header = raw.match(/^define\s+(.+?)\s*\{?$/i)[1].trim();
                const argNames = [], argIds = [], argInputs = {};
                const proccode = header.replace(/\(([^)]+)\)/g, (_, arg) => {
                    const aid = nid(), repId = nid(); argNames.push(arg.trim()); argIds.push(aid);
                    t.blocks.createBlock({ id: repId, opcode: 'argument_reporter_string_number', fields: { VALUE: { name: 'VALUE', value: arg.trim() } }, shadow: true, topLevel: false });
                    argInputs[aid] = { name: aid, block: repId, shadow: repId }; return '%s';
                });
                const defId = nid(), protoId = nid();
                const mutation = { tagName: 'mutation', children: [], proccode, argumentids: JSON.stringify(argIds), argumentnames: JSON.stringify(argNames), argumentdefaults: JSON.stringify(argNames.map(() => '')), warp: 'false' };
                t.blocks.createBlock({ id: protoId, opcode: 'procedures_prototype', inputs: argInputs, fields: {}, shadow: true, topLevel: false, parent: defId, mutation });
                t.blocks.createBlock({ id: defId, opcode: 'procedures_definition', inputs: { custom_block: { name: 'custom_block', block: protoId, shadow: protoId } }, fields: {}, next: null, parent: null, shadow: false, topLevel: true, x: 350, y: topY });
                topY += 220; defs[proccode.replace(/\s*%s/g, '').trim().toLowerCase()] = { proccode, argIds };
                const bf = parse(true);
                if (bf) { const b = t.blocks.getBlock(bf); b.parent = defId; b.topLevel = false; t.blocks.getBlock(defId).next = bf; }
                continue;
            }
            const id = nid(); let op = null, inputs = {}, fields = {}, sub = false, mutation = null;
            if (/^call\s+(.+)/i.test(raw)) {
                const parts = raw.match(/^call\s+(.+)/i)[1].trim().split(/\s+/);
                const def = defs[parts[0].toLowerCase()];
                if (def) {
                    op = 'procedures_call'; mutation = { tagName: 'mutation', children: [], proccode: def.proccode, argumentids: JSON.stringify(def.argIds), warp: 'false' };
                    def.argIds.forEach((aid, i) => { inputs[aid] = { name: aid, ...inp(parts[i + 1] || '', 't') }; });
                }
            }
            if (!op) for (const [rx, opc, fn, sb, ffn] of rules) { const m = raw.match(rx); if (m) { op = opc; if (fn) inputs = fn(m); if (ffn) fields = ffn(m); sub = !!sb; break; } }
            if (!op && /^set (.+) to (.+)/i.test(raw)) {
                const [, vn, v] = raw.match(/^set (.+) to (.+)/i); const vr = t.lookupOrCreateVariable(nid(), vn.replace(/^\[|\]$/g, '').trim());
                op = 'data_setvariableto'; fields = { VARIABLE: { name: 'VARIABLE', id: vr.id, value: vr.name } }; inputs.VALUE = { name: 'VALUE', ...inp(v, 't') };
            } else if (!op && /^change (.+) by (.+)/i.test(raw)) {
                const [, vn, v] = raw.match(/^change (.+) by (.+)/i); const vr = t.lookupOrCreateVariable(nid(), vn.replace(/^\[|\]$/g, '').trim());
                op = 'data_changevariableby'; fields = { VARIABLE: { name: 'VARIABLE', id: vr.id, value: vr.name } }; inputs.VALUE = { name: 'VALUE', ...inp(v) };
            }             else if (!op && /^add\s+(.+?)\s+to\s+\[?([^\]]+)\]?$/i.test(raw)) {
                const [, item, ln] = raw.match(/^add\s+(.+?)\s+to\s+\[?([^\]]+)\]?$/i);
                const ls = getList(ln);
                op = 'data_addtolist'; fields = { LIST: { name: 'LIST', id: ls.id, value: ls.name } }; inputs.ITEM = { name: 'ITEM', ...inp(item, 't') };
            } else if (!op && /^delete all of\s+\[?([^\]]+)\]?$/i.test(raw)) {
                const ls = getList(raw.match(/^delete all of\s+\[?([^\]]+)\]?$/i)[1]);
                op = 'data_deletealloflist'; fields = { LIST: { name: 'LIST', id: ls.id, value: ls.name } };
            } else if (!op && /^delete\s+(.+?)\s+of\s+\[?([^\]]+)\]?$/i.test(raw)) {
                const [, idxVal, ln] = raw.match(/^delete\s+(.+?)\s+of\s+\[?([^\]]+)\]?$/i);
                const ls = getList(ln);
                op = 'data_deleteoflist'; fields = { LIST: { name: 'LIST', id: ls.id, value: ls.name } }; inputs.INDEX = { name: 'INDEX', ...inp(idxVal, 'n') };
            } else if (!op && /^insert\s+(.+?)\s+at\s+(.+?)\s+of\s+\[?([^\]]+)\]?$/i.test(raw)) {
                const [, item, idxVal, ln] = raw.match(/^insert\s+(.+?)\s+at\s+(.+?)\s+of\s+\[?([^\]]+)\]?$/i);
                const ls = getList(ln);
                op = 'data_insertatlist'; fields = { LIST: { name: 'LIST', id: ls.id, value: ls.name } }; inputs.ITEM = { name: 'ITEM', ...inp(item, 't') }; inputs.INDEX = { name: 'INDEX', ...inp(idxVal, 'n') };
            } else if (!op && /^replace item\s+(.+?)\s+of\s+\[?([^\]]+)\]?\s+with\s+(.+)$/i.test(raw)) {
                const [, idxVal, ln, item] = raw.match(/^replace item\s+(.+?)\s+of\s+\[?([^\]]+)\]?\s+with\s+(.+)$/i);
                const ls = getList(ln);
                op = 'data_replaceitemoflist'; fields = { LIST: { name: 'LIST', id: ls.id, value: ls.name } }; inputs.INDEX = { name: 'INDEX', ...inp(idxVal, 'n') }; inputs.ITEM = { name: 'ITEM', ...inp(item, 't') };
            }

             else if (!op) {
                const [fw, ...ra] = raw.replace(/\s*\{$/, '').split(/\s+/);
                if (vm.runtime && vm.runtime._primitives && vm.runtime._primitives[fw]) {
                    op = fw; if (raw.endsWith('{')) sub = true;
                    ra.forEach((a, i) => { const [k, v] = a.includes(':') ? a.split(':') : [`ARG${i + 1}`, a]; inputs[k.toUpperCase()] = { name: k.toUpperCase(), ...inp(v, isNaN(Number(v)) ? 't' : 'n') }; });
                }
            }
            if (!op) continue;
            const top = !inB && !first;
            t.blocks.createBlock({ id, opcode: op, inputs, fields, next: null, parent: prev, shadow: false, topLevel: top, x: top ? 60 : undefined, y: top ? topY : undefined, mutation });
            if (sub) { const sf = parse(true); if (sf) { const sb = t.blocks.getBlock(sf); sb.parent = id; sb.topLevel = false; t.blocks.getBlock(id).inputs.SUBSTACK = { name: 'SUBSTACK', block: sf, shadow: null }; } }
            if (prev) t.blocks.getBlock(prev).next = id;
            if (!first) first = id; prev = id;
        }
        if (first) topY += 180;
        return first;
    }
        parse(false);
    Object.values(t.variables).forEach(v => {
        if (vm.runtime && vm.runtime.requestAddMonitor && !vm.runtime._monitorState.has(v.id)) {
            vm.runtime.requestAddMonitor({
                id: v.id,
                opcode: v.type === 'list' ? 'data_listcontents' : 'data_variable',
                params: v.type === 'list' ? { LIST: v.name } : { VARIABLE: v.name },
                spriteName: t.isStage ? null : t.getName(),
                value: v.type === 'list' ? [] : 0,
                visible: true
            });
        }
    });
        vm.emitWorkspaceUpdate();
    if (vm.runtime && vm.setEditingTarget) {
        const currentId = t.id;
        const otherTarget = vm.runtime.targets.find(tg => tg.id !== currentId);
        if (otherTarget) {
            vm.setEditingTarget(otherTarget.id);
            vm.setEditingTarget(currentId);
        }
        vm.runtime.emit('TARGETS_UPDATE');
        vm.runtime.emit('PROJECT_CHANGED');
    }
}
