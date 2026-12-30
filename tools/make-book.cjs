// 오프닝 목록(lichess-org/chess-openings, CC0)을 assets/book.txt로 만듭니다.
// node tools/make-book.cjs a.tsv b.tsv c.tsv d.tsv e.tsv
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const Chess = new Function(fs.readFileSync(path.join(root, 'src/vendor/chess.iife.js'), 'utf8') + '\nreturn ChessLib.Chess;')();
const mark = fen => { let h = 2166136261; for (const c of fen.split(' ').slice(0, 4).join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }; // src/grade.js와 같아야 합니다
const seen = new Set(); let lines = 0;
for (const f of process.argv.slice(2)) for (const row of fs.readFileSync(f, 'utf8').trim().split('\n').slice(1)) {
  if (row.includes('#')) continue; // 메이트로 끝나는 줄은 책 수로 치지 않습니다
  const ch = new Chess(); lines++; for (const m of row.split('\t')[2].replace(/\d+\.+/g, ' ').split(/\s+/).filter(Boolean)) seen.add(mark(ch.move(m).after));
}
const list = Uint32Array.from(seen).sort(); fs.writeFileSync(path.join(root, 'assets/book.txt'), Buffer.from(list.buffer).toString('base64') + '\n'); console.log(lines, '줄', list.length, '국면');
