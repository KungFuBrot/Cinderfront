// Translates the animation functions of the models from JavaScript to C#: view/Anims.g.cs
// node --expose-internals godot/tools/anims.cjs
const A = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), path = require('path');
const LIB = new Set(['sin', 'abs', 'kick', 'swing', 'nz', 'hash', 'twitch', 'max0', 'ca', 'sa', 'ss', 'stand', 'shift', 'ready', 'alive', 'pace', 'gait', 'reach', 'raise', 'aimPose', 'wave', 'lub', 'clamp', 'lerp', 'gallop', 'flap', 'wing', 'breathe', 'writhe', 'hug', 'or', 'sprint', 'rise', 'fan', 'marksman']);
// too clever for the translator, written by hand in view/Moves.cs
const HAND = new Set(['r_tech', 'r_spire']);
(async () => {
  const { MODELS } = await import('../../src/models.js');
  const done = new Map(), out = [], missing = new Set(), cls = s => s.replace(/\W/g, '_');
  const fmt = v => (Number.isInteger(v) ? v + '.0' : String(v).replace(/^(-?)0?\./, '$10.'));
  function method(fn, name) {
    const text = fn.toString(), C = fn.closure || {}, key = text + JSON.stringify(Object.entries(C).map(([k, v]) => [k, typeof v === 'function' ? v.toString() + JSON.stringify(v.closure ? Object.keys(v.closure) : 0) + (v._id ??= Math.random()) : k === 'parts' ? Object.entries(v).map(([n, p]) => [n, p[0]]) : typeof v === 'object' ? [v.pace, v.hold, v.anim && (v.anim._id ??= Math.random())] : v]));
    if (done.has(key)) return done.get(key);
    let id = cls(name), n = 1;
    while ([...done.values()].includes(id)) id = cls(name) + '_' + ++n;
    done.set(key, id);
    if ('big' in C) { // see horror.js
      const o = method(C.old, name + '_old');
      out.push(`  static void ${id}(Rig P, Pose u) {\n    ${o}(P, u);\n    Fit(P, u, ${fmt(C.i)}, ${fmt(C.big)});\n  }`);
      return id;
    }
    if (/^\(\) =>/.test(text)) { out.push(`  static void ${id}(Rig P, Pose u) { }`); return id; }
    const types = new Map(), f = A.parse('(' + text + ')', { ecmaVersion: 'latest' }).body[0].expression;
    const strs = new Set(), joints = new Set(), fns = new Set();
    const isStr = e => e.type === 'Literal' && typeof e.value === 'string' || e.type === 'TemplateLiteral' || e.type === 'Identifier' && strs.has(e.name) || e.type === 'BinaryExpression' && e.operator === '+' && (isStr(e.left) || isStr(e.right));
    const isJoint = e => e.type === 'MemberExpression' && e.object.type === 'Identifier' && e.object.name === 'P' || e.type === 'Identifier' && joints.has(e.name) || e.type === 'LogicalExpression' && isJoint(e.left);
    const BOOL = new Set(['dash', 'brace']);
    const cond = e => {
      if (e.type === 'BinaryExpression' && /[<>=]/.test(e.operator) && !/<<|>>/.test(e.operator)) return ex(e);
      if (e.type === 'LogicalExpression' && e.operator !== '??') return `(${cond(e.left)} ${e.operator} ${cond(e.right)})`;
      if (e.type === 'UnaryExpression' && e.operator === '!') return `!(${cond(e.argument)})`;
      if (e.type === 'MemberExpression' && e.object.name === 'u' && BOOL.has(e.property.name)) return ex(e);
      if (e.type === 'MemberExpression' && e.property.name === 'G') return 'u.G != null';
      if (isJoint(e)) return e.type === 'Identifier' ? `${e.name} != null` : `P.Has(${name2(e)})`;
      return `(${ex(e)}) != 0`;
    };
    const name2 = e => (e.computed ? ex(e.property) : JSON.stringify(e.property.name));
    const ex = e => {
      switch (e.type) {
        case 'Literal': return typeof e.value === 'string' ? JSON.stringify(e.value) : fmt(e.value);
        case 'TemplateLiteral': return '$"' + e.quasis.map((q, i) => q.value.raw + (e.expressions[i] ? `{${ex(e.expressions[i])}}` : '')).join('') + '"';
        case 'Identifier':
          if (e.name in C && typeof C[e.name] === 'number') return fmt(C[e.name]);
          return e.name;
        case 'UnaryExpression': return e.operator === '!' ? cond(e) : `${e.operator}${/Binary|Conditional|Logical/.test(e.argument.type) ? `(${ex(e.argument)})` : ex(e.argument)}`;
        case 'BinaryExpression': {
          if (e.operator === '**') return `Math.Pow(${ex(e.left)}, ${ex(e.right)})`;
          const op = { '===': '==', '!==': '!=' }[e.operator] || e.operator, wrap = (x, r) => {
            if (e.left.type === 'MemberExpression' && e.left.computed && e.left.object.name !== 'P' && x === e.right && x.type === 'Literal' && x.value.length === 1) return `'${x.value}'`;
            return /Binary|Conditional|Logical|Assign/.test(x.type) ? `(${ex(x)})` : ex(x);
          };
          return `${wrap(e.left)} ${op} ${wrap(e.right, 1)}`;
        }
        case 'LogicalExpression':
          if (e.operator === '??') return ex(e.left);
          if (isJoint(e)) return `(P.Find(${name2(e.left)}) ?? P.Find(${name2(e.right)}))`;
          if (e.operator === '||' && e.left.type === 'MemberExpression' && e.left.object.name === 'o') return ex(C.o?.[e.left.property.name] !== undefined ? { type: 'Literal', value: C.o[e.left.property.name] } : e.right);
          if (e.operator === '||' && e.right.type === 'Literal' && e.right.value === 0) return ex(e.left);
          if (e.operator === '||' && !/[<>=]/.test(e.left.operator || '')) return `Or(${ex(e.left)}, ${ex(e.right)})`;
          return cond(e);
        case 'ConditionalExpression': return `(${cond(e.test)} ? ${ex(e.consequent)} : ${ex(e.alternate)})`;
        case 'MemberExpression':
          if (e.object.type === 'Identifier' && e.object.name === 'P') return `P[${name2(e)}]`;
          if (e.object.type === 'Identifier' && e.object.name === 'Math') return 'Math.' + { PI: 'PI' }[e.property.name];
          if (e.computed) return `${ex(e.object)}[(int)${ex(e.property).replace(/^(\d+)\.0$/, '$1')}]`.replace(/\[\(int\)(\d+)\]/, '[$1]');
          return `${ex(e.object)}.${e.object.name === 'u' && e.property.name === 'out' ? 'unfold' : e.property.name}`; // out means something in C#
        case 'CallExpression': {
          const c = e.callee, args = e.arguments.map(ex);
          if (c.type === 'MemberExpression' && c.object.name === 'Math') {
            const f = c.property.name;
            if ((f === 'min' || f === 'max') && args.length !== 2) return args.reduce((a, b) => `Math.${f === 'min' ? 'Min' : 'Max'}(${a}, ${b})`);
            return `Math.${f[0].toUpperCase() + f.slice(1)}(${args.join(', ')})`;
          }
          if (c.type === 'Identifier') {
            if (typeof C[c.name] === 'function') return `${method(C[c.name], name + '_' + c.name)}(P, u)`;
            if (c.name in C) return ''; // an animation that was left out
            if (fns.has(c.name)) return `${c.name}(${args.join(', ')})`;
            if (!LIB.has(c.name)) missing.add(`${name}: ${c.name}`);
            return `${{ abs: 'Math.Abs', sin: 'Math.Sin', ca: 'Math.Cos', sa: 'Math.Sin' }[c.name] || c.name[0].toUpperCase() + c.name.slice(1)}(${e.arguments.map((a, i) => (a.type === 'ObjectExpression' ? a.properties.map(p => `${p.key.name}: ${ex(p.value)}`).join(', ') : args[i])).join(', ')})`;
          }
          if (c.type === 'MemberExpression' && c.object.name === 'o' && c.property.name === 'anim') return C.o.anim ? `${method(C.o.anim, name + '_own')}(P, u)` : '';
          missing.add(`${name}: call ${text.slice(e.start - 1, e.end - 1)}`);
          return 'TODO()';
        }
        case 'ChainExpression': return ex(e.expression);
        case 'AssignmentExpression': return `${ex(e.left)} ${e.operator} ${ex(e.right)}`;
        case 'UpdateExpression': return ex(e.argument) + e.operator;
        case 'ArrayExpression': return `new[] { ${e.elements.map(ex).join(', ')} }`;
        default: missing.add(`${name}: ${e.type}`); return `/*${e.type}*/`;
      }
    };
    const st = (s, d) => {
      const t = '  '.repeat(d);
      switch (s.type) {
        case 'BlockStatement': return s.body.map(x => st(x, d)).join('');
        case 'ExpressionStatement':
          if (s.expression.type === 'SequenceExpression') return s.expression.expressions.map(x => `${t}${ex(x)};\n`).join('');
          { const x = ex(s.expression); return x ? `${t}${x};\n` : ''; }
        case 'VariableDeclaration': return s.declarations.map(v => {
          if (v.init.type === 'ArrowFunctionExpression') { fns.add(v.id.name); return `${t}Func<${v.init.params.map(() => 'double').join(', ')}, double> ${v.id.name} = (${v.init.params.map(p => p.name).join(', ')}) => ${ex(v.init.body)};\n`; } if (isJoint(v.init)) joints.add(v.id.name); if (isStr(v.init)) strs.add(v.id.name); return `${t}var ${v.id.name} = ${isJoint(v.init) && v.init.type === 'MemberExpression' ? `P.Find(${name2(v.init)})` : ex(v.init)};\n`; }).join('');
        case 'IfStatement': { // what does not depend on the moment is decided here
          let test = s.test;
          if (test.type === 'LogicalExpression' && test.right.type === 'UnaryExpression' && test.right.argument.object?.name === 'o') { if (C.o[test.right.argument.property.name]) return ''; test = test.left; }
          return `${t}if (${cond(test)}) {\n${st(s.consequent, d + 1)}${t}}${s.alternate ? ` else {\n${st(s.alternate, d + 1)}${t}}` : ''}\n`;
        }
        case 'ForStatement': return `${t}for (double ${s.init.declarations.map(v => `${v.id.name} = ${ex(v.init)}`).join(', ')}; ${cond(s.test)}; ${ex(s.update)}) {\n${st(s.body, d + 1)}${t}}\n`;
        case 'ForInStatement': return Object.entries(C.parts).map(([n, p]) => `${t}Grown(P[${JSON.stringify(n)}], u.tier - ${p[0]} + 1);\n`).join('');
        case 'ForOfStatement': {
          const v = s.left.declarations[0].id, pairs = s.right.type === 'CallExpression' && s.right.callee.property.name === 'entries', // [...].entries()
            l = pairs ? s.right.callee.object.elements.map((x, i) => ({ elements: [{ type: 'Literal', value: i }, x] })) : s.right.elements;
          if (v.type === 'ArrayPattern') {
            const names = v.elements.map(x => x.name), kind = names.map((_, i) => (isStr(l[0].elements[i]) ? 'string' : 'double'));
            names.forEach((n, i) => { if (kind[i] === 'string') strs.add(n); });
            return `${t}foreach (var (${names.join(', ')}) in new (${kind.join(', ')})[] { ${l.map(x => `(${x.elements.map(ex).join(', ')})`).join(', ')} }) {\n${st(s.body, d + 1)}${t}}\n`;
          }
          if (isStr(l[0])) strs.add(v.name);
          if (isJoint(l[0])) joints.add(v.name);
          return `${t}foreach (var ${v.name} in new[] { ${l.map(ex).join(', ')} }) {\n${st(s.body, d + 1)}${t}}\n`;
        }
        case 'EmptyStatement': return '';
        default: missing.add(`${name}: ${s.type}`); return '';
      }
    };
    const more = f.params.slice(2).filter(p => p.type === 'AssignmentPattern').map(p => `    var ${p.left.name} = ${ex(p.right)};\n`).join('');
    out.push(`  static void ${id}(Rig P, Pose u) {\n${more}${st(f.body, 2)}  }`);
    return id;
  }
  const table = Object.values(MODELS).filter(M => !M.id.endsWith('_aloft')).map(M => {
    if (HAND.has(M.id) && !M.anim.closure) return `    ["${M.id}"] = Moves.${M.id},`;
    return `    ["${M.id}"] = ${method(M.anim, M.id)},`;
  });
  fs.mkdirSync(path.join(__dirname, '../view'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '../view/Anims.g.cs'), `// Made by tools/anims.cjs from the models of the browser version. Do not edit by hand.
using System;
using System.Collections.Generic;
using static Cinderfront.Moves;

namespace Cinderfront;

public static class Anims {
  /// <summary>How every model moves.</summary>
  public static readonly Dictionary<string, Action<Rig, Pose>> Of = new() {
${table.join('\n')}
  };
${out.join('\n')}
}
`);
  console.log(out.length, 'functions', [...missing].join('\n'));
})();
