"""Gera server/src/problema/lista.ts: problemas do dia (lichess CC0) curtos e de nível médio.
Uso: python3 scripts/gerar-problemas-do-dia.py"""
import json, hashlib
d = json.load(open('public/data/puzzles.json'))['puzzles']
ok = [p for p in d if 800 <= p['rating'] <= 1400 and len(p['moves'].split()) in (4, 6)]
ok.sort(key=lambda p: hashlib.sha1(p['id'].encode()).hexdigest())
ok = ok[:400]
linhas = [f"  [{json.dumps(p['id'])}, {json.dumps(p['fen'])}, {json.dumps(p['moves'])}, {p['rating']}, {json.dumps(p['themes'].split()[0] if p['themes'] else '')}]," for p in ok]
out = ['/** Gerado por scripts/gerar-problemas-do-dia.py (puzzles do lichess, CC0). Não edite à mão. */',
       '/** [id, fen antes do lance do adversário, lances UCI (o 1º é do adversário), nível, tema] */',
       'export type ProblemaBruto = readonly [string, string, string, number, string];',
       'export const PROBLEMAS: readonly ProblemaBruto[] = [', *linhas, '];', '']
open('server/src/problema/lista.ts', 'w').write('\n'.join(out))
print(len(ok))
