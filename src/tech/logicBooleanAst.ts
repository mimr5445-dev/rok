export type LogicPrimitive = number | boolean | string;

export type LogicAstNode =
  | { kind: 'OrBoolean'; left: LogicAstNode; right: LogicAstNode }
  | { kind: 'AndBoolean'; left: LogicAstNode; right: LogicAstNode }
  | { kind: 'NotBoolean'; child: LogicAstNode }
  | { kind: 'CompareNode'; op: '<' | '>' | '<=' | '>=' | '==' | '!='; left: LogicAstNode; right: LogicAstNode }
  | { kind: 'MathNode'; op: '+' | '-' | '*' | '/'; left: LogicAstNode; right: LogicAstNode }
  | { kind: 'LiteralNumber'; value: number }
  | { kind: 'LiteralBool'; value: boolean }
  | { kind: 'LiteralString'; value: string }
  | { kind: 'VariableRef'; path: string }
  | { kind: 'GameFunction'; name: string; args: string[] };

export interface LogicEvaluationTrace {
  title: string;
  value: LogicPrimitive;
  valueType: 'bool' | 'num';
  children: LogicEvaluationTrace[];
}

export interface LogicVariableScope {
  selfHp: number;
  selfMaxHp: number;
  selfEnergy: number;
  selfIsMoving: boolean;
  memory: Record<string, LogicPrimitive>;
  enemyBuilders?: number;
  targetMemory?: Record<string, LogicPrimitive>;
}

interface Token {
  type: 'OP' | 'PUNC' | 'STR' | 'NUM' | 'LOGIC' | 'BOOL' | 'IDENT';
  val: string | number | boolean;
}

export function tokenizeLogicBoolean(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = src.trim();
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const two = s.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '==' || two === '!=') {
      tokens.push({ type: 'OP', val: two });
      i += 2;
      continue;
    }
    if ('<>+-*/(),'.includes(ch)) {
      tokens.push({
        type: ch === '(' || ch === ')' || ch === ',' ? 'PUNC' : 'OP',
        val: ch
      });
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let j = i + 1;
      let str = '';
      while (j < s.length && s[j] !== quote) {
        str += s[j];
        j++;
      }
      if (j >= s.length) {
        throw new Error('سلسلة نصية غير مغلقة');
      }
      tokens.push({ type: 'STR', val: str });
      i = j + 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      const m = s.slice(i).match(/^\d+(\.\d+)?/);
      if (!m) {
        throw new Error(`رقم غير صالح عند الموضع ${i}`);
      }
      tokens.push({ type: 'NUM', val: parseFloat(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      const m = s.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_.]*/);
      const word = m![0];
      const lw = word.toLowerCase();
      if (lw === 'if') {
        i += word.length;
        continue;
      }
      if (lw === 'and' || lw === 'or' || lw === 'not') {
        tokens.push({ type: 'LOGIC', val: lw });
      } else if (lw === 'true' || lw === 'false') {
        tokens.push({ type: 'BOOL', val: lw === 'true' });
      } else {
        tokens.push({ type: 'IDENT', val: word });
      }
      i += word.length;
      continue;
    }
    if (ch === '=') {
      tokens.push({ type: 'OP', val: '=' });
      i++;
      continue;
    }
    throw new Error(`رمز غير معروف: ${ch}`);
  }
  return tokens;
}

export function compileLogicBoolean(expr: string): LogicAstNode {
  const tokens = tokenizeLogicBoolean(expr);
  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  function parseOr(): LogicAstNode {
    let left = parseAnd();
    while (peek()?.type === 'LOGIC' && peek()?.val === 'or') {
      consume();
      const right = parseAnd();
      left = { kind: 'OrBoolean', left, right };
    }
    return left;
  }

  function parseAnd(): LogicAstNode {
    let left = parseNot();
    while (peek()?.type === 'LOGIC' && peek()?.val === 'and') {
      consume();
      const right = parseNot();
      left = { kind: 'AndBoolean', left, right };
    }
    return left;
  }

  function parseNot(): LogicAstNode {
    if (peek()?.type === 'LOGIC' && peek()?.val === 'not') {
      consume();
      return { kind: 'NotBoolean', child: parseNot() };
    }
    return parseCompare();
  }

  function parseCompare(): LogicAstNode {
    const left = parseAddSub();
    const tok = peek();
    if (
      tok?.type === 'OP' &&
      (tok.val === '<' ||
        tok.val === '>' ||
        tok.val === '<=' ||
        tok.val === '>=' ||
        tok.val === '==' ||
        tok.val === '!=')
    ) {
      consume();
      const right = parseAddSub();
      return { kind: 'CompareNode', op: tok.val, left, right };
    }
    return left;
  }

  function parseAddSub(): LogicAstNode {
    let left = parseMulDiv();
    while (peek()?.type === 'OP' && (peek()?.val === '+' || peek()?.val === '-')) {
      const op = consume().val as '+' | '-';
      const right = parseMulDiv();
      left = { kind: 'MathNode', op, left, right };
    }
    return left;
  }

  function parseMulDiv(): LogicAstNode {
    let left = parsePrimary();
    while (peek()?.type === 'OP' && (peek()?.val === '*' || peek()?.val === '/')) {
      const op = consume().val as '*' | '/';
      const right = parsePrimary();
      left = { kind: 'MathNode', op, left, right };
    }
    return left;
  }

  function parsePrimary(): LogicAstNode {
    const tok = peek();
    if (!tok) {
      throw new Error('نهاية غير متوقعة للتعبير');
    }
    if (tok.type === 'PUNC' && tok.val === '(') {
      consume();
      const inner = parseOr();
      if (peek()?.val !== ')') {
        throw new Error('قوس مغلق ) مفقود');
      }
      consume();
      return inner;
    }
    if (tok.type === 'NUM') {
      consume();
      return { kind: 'LiteralNumber', value: tok.val as number };
    }
    if (tok.type === 'BOOL') {
      consume();
      return { kind: 'LiteralBool', value: tok.val as boolean };
    }
    if (tok.type === 'STR') {
      consume();
      return { kind: 'LiteralString', value: tok.val as string };
    }
    if (tok.type === 'IDENT') {
      consume();
      if (peek()?.type === 'PUNC' && peek()?.val === '(') {
        consume();
        const args: string[] = [];
        while (peek() && peek()!.val !== ')') {
          const a = consume();
          if (a.type === 'IDENT' && peek()?.val === '=') {
            consume();
            const rhs = consume();
            args.push(`${String(a.val)}=${String(rhs.val)}`);
          } else if (a.val !== ',') {
            args.push(String(a.val));
          }
        }
        if (peek()?.val !== ')') {
          throw new Error('قوس دالة مغلق مفقود');
        }
        consume();
        return { kind: 'GameFunction', name: String(tok.val), args };
      }
      return { kind: 'VariableRef', path: String(tok.val) };
    }
    throw new Error(`رمز غير متوقع: ${String(tok.val)}`);
  }

  const root = parseOr();
  if (pos < tokens.length) {
    throw new Error(`رموز زائدة غير محللة عند: ${String(tokens[pos].val)}`);
  }
  return root;
}

function resolveVariable(path: string, scope: LogicVariableScope): LogicPrimitive {
  if (path === 'self.hp') return scope.selfHp;
  if (path === 'self.maxHp') return scope.selfMaxHp;
  if (path === 'self.energy') return scope.selfEnergy;
  if (path === 'self.isMoving') return scope.selfIsMoving;
  if (path.startsWith('memory.')) {
    const key = path.slice('memory.'.length);
    return scope.memory[key] ?? 0;
  }
  return 0;
}

function resolveFunction(name: string, args: string[], scope: LogicVariableScope): LogicPrimitive {
  if (name === 'numberOfUnitsInEnemyTeam') {
    return scope.enemyBuilders ?? 0;
  }
  if (name.includes('readUnitMemory')) {
    const key = args[0] ?? 'level';
    return scope.targetMemory?.[key] ?? 0;
  }
  return 0;
}

export function evaluateLogicBooleanFast(node: LogicAstNode, scope: LogicVariableScope): LogicPrimitive {
  switch (node.kind) {
    case 'OrBoolean':
      return Boolean(evaluateLogicBooleanFast(node.left, scope)) || Boolean(evaluateLogicBooleanFast(node.right, scope));
    case 'AndBoolean':
      return Boolean(evaluateLogicBooleanFast(node.left, scope)) && Boolean(evaluateLogicBooleanFast(node.right, scope));
    case 'NotBoolean':
      return !Boolean(evaluateLogicBooleanFast(node.child, scope));
    case 'CompareNode': {
      const l = evaluateLogicBooleanFast(node.left, scope);
      const r = evaluateLogicBooleanFast(node.right, scope);
      if (node.op === '<') return Number(l) < Number(r);
      if (node.op === '>') return Number(l) > Number(r);
      if (node.op === '<=') return Number(l) <= Number(r);
      if (node.op === '>=') return Number(l) >= Number(r);
      if (node.op === '==') return l === r;
      return l !== r;
    }
    case 'MathNode': {
      const l = Number(evaluateLogicBooleanFast(node.left, scope));
      const r = Number(evaluateLogicBooleanFast(node.right, scope));
      if (node.op === '+') return l + r;
      if (node.op === '-') return l - r;
      if (node.op === '*') return l * r;
      return r === 0 ? 0 : l / r;
    }
    case 'LiteralNumber':
    case 'LiteralBool':
    case 'LiteralString':
      return node.value;
    case 'VariableRef':
      return resolveVariable(node.path, scope);
    case 'GameFunction':
      return resolveFunction(node.name, node.args, scope);
  }
}

export function evaluateLogicBooleanTrace(node: LogicAstNode, scope: LogicVariableScope): LogicEvaluationTrace {
  switch (node.kind) {
    case 'OrBoolean': {
      const l = evaluateLogicBooleanTrace(node.left, scope);
      const r = evaluateLogicBooleanTrace(node.right, scope);
      return {
        title: 'OrBoolean (OR)',
        value: Boolean(l.value) || Boolean(r.value),
        valueType: 'bool',
        children: [l, r]
      };
    }
    case 'AndBoolean': {
      const l = evaluateLogicBooleanTrace(node.left, scope);
      const r = evaluateLogicBooleanTrace(node.right, scope);
      return {
        title: 'AndBoolean (AND)',
        value: Boolean(l.value) && Boolean(r.value),
        valueType: 'bool',
        children: [l, r]
      };
    }
    case 'NotBoolean': {
      const c = evaluateLogicBooleanTrace(node.child, scope);
      return {
        title: 'NotBoolean (NOT)',
        value: !Boolean(c.value),
        valueType: 'bool',
        children: [c]
      };
    }
    case 'CompareNode': {
      const l = evaluateLogicBooleanTrace(node.left, scope);
      const r = evaluateLogicBooleanTrace(node.right, scope);
      let val = false;
      if (node.op === '<') val = Number(l.value) < Number(r.value);
      else if (node.op === '>') val = Number(l.value) > Number(r.value);
      else if (node.op === '<=') val = Number(l.value) <= Number(r.value);
      else if (node.op === '>=') val = Number(l.value) >= Number(r.value);
      else if (node.op === '==') val = l.value === r.value;
      else val = l.value !== r.value;
      return {
        title: `Compare (${node.op})`,
        value: val,
        valueType: 'bool',
        children: [l, r]
      };
    }
    case 'MathNode': {
      const l = evaluateLogicBooleanTrace(node.left, scope);
      const r = evaluateLogicBooleanTrace(node.right, scope);
      const ln = Number(l.value);
      const rn = Number(r.value);
      let val = 0;
      if (node.op === '+') val = ln + rn;
      else if (node.op === '-') val = ln - rn;
      else if (node.op === '*') val = ln * rn;
      else val = rn === 0 ? 0 : ln / rn;
      return {
        title: `Math (${node.op})`,
        value: Number(val.toFixed(2)),
        valueType: 'num',
        children: [l, r]
      };
    }
    case 'LiteralNumber':
      return { title: `Number: ${node.value}`, value: node.value, valueType: 'num', children: [] };
    case 'LiteralBool':
      return { title: `Bool: ${String(node.value)}`, value: node.value, valueType: 'bool', children: [] };
    case 'LiteralString':
      return { title: `'${node.value}'`, value: node.value, valueType: 'num', children: [] };
    case 'VariableRef': {
      const val = resolveVariable(node.path, scope);
      return {
        title: node.path,
        value: val,
        valueType: typeof val === 'boolean' ? 'bool' : 'num',
        children: []
      };
    }
    case 'GameFunction': {
      const val = resolveFunction(node.name, node.args, scope);
      return {
        title: `${node.name}(${node.args.join(',')})`,
        value: val,
        valueType: 'num',
        children: []
      };
    }
  }
}

export function countLogicAstNodes(trace: LogicEvaluationTrace): number {
  let total = 1;
  for (let i = 0; i < trace.children.length; i++) {
    total += countLogicAstNodes(trace.children[i]);
  }
  return total;
}

export const LOGIC_BOOLEAN_PRESETS: Record<string, { labelAr: string; expr: string }> = {
  retreat: {
    labelAr: 'تراجع تلقائي ([action_retreat])',
    expr: 'if self.hp < self.maxHp * 0.35 and not self.isMoving'
  },
  priorityAttack: {
    labelAr: 'أولوية استهداف البنائين ([action_priorityAttack])',
    expr: "if numberOfUnitsInEnemyTeam(withTag='builder') > 0 and self.energy >= 25"
  },
  reload: {
    labelAr: 'إعادة تذخير ([action_reload])',
    expr: 'if memory.ammo < 1 and self.energy >= 10 and not memory.overheated'
  },
  xpCheck: {
    labelAr: 'قراءة ذاكرة هدف آخر (readUnitMemory)',
    expr: "if (memory.level >= 2 and customTarget1.readUnitMemory('level') >= 1) or self.hp == self.maxHp"
  }
};
