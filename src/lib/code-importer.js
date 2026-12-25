export function importCodeToVM(vm, code) {
    if (!code || !vm || !vm.editingTarget) return;
    const target = vm.editingTarget;
    const lines = code.split('\n');
    let idx = 0, cnt = 0;
    const nextId = () => `et_${Date.now()}_${cnt++}`;

    const shadow = (op, f, v) => {
        const id = nextId();
        target.blocks.createBlock({ id, opcode: op, inputs: {}, fields: { [f]: { name: f, value: String(v) } }, shadow: true, topLevel: false });
        return id;
    };
    const inp = (val, t = 'num') => {
        const v = (val || '').trim();
        if (t === 'num') { const s = shadow('math_number', 'NUM', isNaN(Number(v)) || !v ? 10 : v); return { block: s, shadow: s }; }
        if (t === 'txt') { const s = shadow('text', 'TEXT', v.replace(/^["']|["']$/g, '') || 'Hello!'); return { block: s, shadow: s }; }
        if (t === 'snd') { const s = shadow('sound_sounds_menu', 'SOUND_MENU', v || 'Meow'); return { block: s, shadow: s }; }
        return null;
    };

    function parse(inBrace = false) {
        let first = null, prev = null;
        while (idx < lines.length) {
            const raw = lines[idx++].trim();
            if (!raw || raw.startsWith('//')) continue;
            if (inBrace && raw === '}') break;

            const id = nextId();
            let op = null, inputs = {}, fields = {}, sub = false;

            if (/^when flag clicked$/i.test(raw)) op = 'event_whenflagclicked';
            else if (/^when sprite clicked$/i.test(raw)) op = 'event_whenthisspriteclicked';
            else if (/^when key (.+) pressed$/i.test(raw)) { op = 'event_whenkeypressed'; fields = { KEY_OPTION: { name: 'KEY_OPTION', value: raw.match(/^when key (.+) pressed$/i)[1].trim() } }; }
            else if (/^move (.+)/i.test(raw)) { op = 'motion_movesteps'; inputs.STEPS = { name: 'STEPS', ...inp(raw.match(/^move (.+)/i)[1].replace(/steps/i, '')) }; }
            else if (/^turn (right )?(.+)/i.test(raw) && !/^turn left/i.test(raw)) { op = 'motion_turnright'; inputs.DEGREES = { name: 'DEGREES', ...inp(raw.replace(/^turn (right )?/i, '').replace(/degrees/i, '')) }; }
            else if (/^turn left (.+)/i.test(raw)) { op = 'motion_turnleft'; inputs.DEGREES = { name: 'DEGREES', ...inp(raw.replace(/^turn left /i, '').replace(/degrees/i, '')) }; }
            else if (/^go to x:?\s*([^\s,]+)[,\s]+y:?\s*(.+)/i.test(raw)) { const [, x, y] = raw.match(/^go to x:?\s*([^\s,]+)[,\s]+y:?\s*(.+)/i); op = 'motion_gotoxy'; inputs.X = { name: 'X', ...inp(x) }; inputs.Y = { name: 'Y', ...inp(y) }; }
            else if (/^set x to (.+)/i.test(raw)) { op = 'motion_setx'; inputs.X = { name: 'X', ...inp(raw.match(/^set x to (.+)/i)[1]) }; }
            else if (/^set y to (.+)/i.test(raw)) { op = 'motion_sety'; inputs.Y = { name: 'Y', ...inp(raw.match(/^set y to (.+)/i)[1]) }; }
            else if (/^change x by (.+)/i.test(raw)) { op = 'motion_changexby'; inputs.DX = { name: 'DX', ...inp(raw.match(/^change x by (.+)/i)[1]) }; }
            else if (/^change y by (.+)/i.test(raw)) { op = 'motion_changeyby'; inputs.DY = { name: 'DY', ...inp(raw.match(/^change y by (.+)/i)[1]) }; }
            else if (/^point in direction (.+)/i.test(raw)) { op = 'motion_pointindirection'; inputs.DIRECTION = { name: 'DIRECTION', ...inp(raw.match(/^point in direction (.+)/i)[1]) }; }
            else if (/^if on edge bounce$/i.test(raw)) op = 'motion_ifonedgebounce';
            else if (/^say (.+) for (.+) seconds$/i.test(raw)) { const [, m, s] = raw.match(/^say (.+) for (.+) seconds$/i); op = 'looks_sayforsecs'; inputs.MESSAGE = { name: 'MESSAGE', ...inp(m, 'txt') }; inputs.SECS = { name: 'SECS', ...inp(s) }; }
            else if (/^say (.+)/i.test(raw)) { op = 'looks_say'; inputs.MESSAGE = { name: 'MESSAGE', ...inp(raw.match(/^say (.+)/i)[1], 'txt') }; }
            else if (/^think (.+)/i.test(raw)) { op = 'looks_think'; inputs.MESSAGE = { name: 'MESSAGE', ...inp(raw.match(/^think (.+)/i)[1], 'txt') }; }
            else if (/^show$/i.test(raw)) op = 'looks_show';
            else if (/^hide$/i.test(raw)) op = 'looks_hide';
            else if (/^set size to (.+)/i.test(raw)) { op = 'looks_setsizeto'; inputs.SIZE = { name: 'SIZE', ...inp(raw.match(/^set size to (.+)/i)[1]) }; }
            else if (/^change size by (.+)/i.test(raw)) { op = 'looks_changesizeby'; inputs.CHANGE = { name: 'CHANGE', ...inp(raw.match(/^change size by (.+)/i)[1]) }; }
            else if (/^next costume$/i.test(raw)) op = 'looks_nextcostume';
            else if (/^play sound (.+)/i.test(raw)) { op = 'sound_play'; inputs.SOUND_MENU = { name: 'SOUND_MENU', ...inp(raw.match(/^play sound (.+)/i)[1], 'snd') }; }
            else if (/^stop all sounds$/i.test(raw)) op = 'sound_stopallsounds';
            else if (/^wait (.+)/i.test(raw)) { op = 'control_wait'; inputs.DURATION = { name: 'DURATION', ...inp(raw.match(/^wait (.+)/i)[1].replace(/seconds/i, '')) }; }
            else if (/^repeat (\d+)\s*\{?$/i.test(raw)) { op = 'control_repeat'; inputs.TIMES = { name: 'TIMES', ...inp(raw.match(/^repeat (\d+)/i)[1]) }; sub = true; }
            else if (/^forever\s*\{?$/i.test(raw)) { op = 'control_forever'; sub = true; }
            else if (/^create clone$/i.test(raw)) { op = 'control_create_clone_of'; const s = shadow('control_create_clone_of_menu', 'CLONE_OPTION', '_myself_'); inputs.CLONE_OPTION = { name: 'CLONE_OPTION', block: s, shadow: s }; }
            else if (/^delete this clone$/i.test(raw)) op = 'control_delete_this_clone';
            else if (/^stop all$/i.test(raw)) { op = 'control_stop'; fields = { STOP_OPTION: { name: 'STOP_OPTION', value: 'all' } }; }
            else if (/^set \[?([^\]]+)\]? to (.+)/i.test(raw)) { const [, vn, v] = raw.match(/^set \[?([^\]]+)\]? to (.+)/i); const vr = target.lookupOrCreateVariable(nextId(), vn.trim()); op = 'data_setvariableto'; fields = { VARIABLE: { name: 'VARIABLE', id: vr.id, value: vr.name } }; inputs.VALUE = { name: 'VALUE', ...inp(v, 'txt') }; }
            else if (/^change \[?([^\]]+)\]? by (.+)/i.test(raw)) { const [, vn, v] = raw.match(/^change \[?([^\]]+)\]? by (.+)/i); const vr = target.lookupOrCreateVariable(nextId(), vn.trim()); op = 'data_changevariableby'; fields = { VARIABLE: { name: 'VARIABLE', id: vr.id, value: vr.name } }; inputs.VALUE = { name: 'VALUE', ...inp(v) }; }

            if (!op) continue;
            const isTop = !inBrace && first === null;
            target.blocks.createBlock({ id, opcode: op, inputs, fields, next: null, parent: prev, topLevel: isTop, x: isTop ? 60 : undefined, y: isTop ? 60 : undefined });

            if (sub) {
                const sFirst = parse(true);
                if (sFirst) {
                    const sb = target.blocks.getBlock(sFirst);
                    sb.parent = id; sb.topLevel = false;
                    target.blocks.getBlock(id).inputs.SUBSTACK = { name: 'SUBSTACK', block: sFirst, shadow: null };
                }
            }
            if (prev) target.blocks.getBlock(prev).next = id;
            if (!first) first = id;
            prev = id;
        }
        return first;
    }

    parse(false);
    vm.emitWorkspaceUpdate();
}
