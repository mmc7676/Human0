#!/usr/bin/env python3
"""A stand-in for Snowflake's SQL API, for tests only. It is not Snowflake. python3 snowflake-stand-in.py <setup.sql> <account> <port>
It reads the very SQL Human0 would paste, and holds the program to it: it makes the tables from it, takes the public keys and the rights from it, checks every
sign-in with its own library, parses every statement as Snowflake SQL, and runs it on DuckDB. It answers late, busy and in several parts now and then."""
import base64, gzip, hashlib, json, re, sys, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
import duckdb, sqlglot
from sqlglot import exp
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
sql, ACCOUNT, PORT = open(sys.argv[1], encoding='ascii').read(), sys.argv[2].upper(), int(sys.argv[3])
db, lock, LOG = duckdb.connect(), threading.Lock(), []
db.execute("ATTACH ':memory:' AS SPACE_AT_SCALE"); db.execute('CREATE SCHEMA SPACE_AT_SCALE.READINGS'); TYPE = {'NUMBER(38,0)': 'BIGINT', 'FLOAT': 'DOUBLE', 'TIMESTAMP_NTZ': 'TIMESTAMP'}; COLS = {}
for name, body in re.findall(r'CREATE TABLE IF NOT EXISTS SPACE_AT_SCALE\.READINGS\.(\w+) \((.*?)\);', sql):
    cols = re.findall(r'"(\w+)" (NUMBER\(38,0\)|\w+)', body); COLS[name] = cols; db.execute(f'CREATE TABLE SPACE_AT_SCALE.READINGS.{name} (' + ', '.join(f'"{c}" {TYPE.get(t, t)}' for c, t in cols) + ')')
KEYS = {u: base64.b64decode(k) for u, k in re.findall(r"ALTER USER (\w+) SET RSA_PUBLIC_KEY = '([A-Za-z0-9+/=]+)';", sql)}
RIGHTS = {r: {x.strip() for x in p.split(',')} for p, r in re.findall(r'GRANT ([A-Z, ]+) ON ALL TABLES IN SCHEMA SPACE_AT_SCALE\.READINGS TO ROLE (\w+);', sql)}
MEMBER = {(u, r) for r, u in re.findall(r'GRANT ROLE (\w+) TO USER (\w+);', sql)}; USAGE = {(k, r) for k, r in re.findall(r'GRANT USAGE ON (WAREHOUSE|DATABASE|SCHEMA) \S+ TO ROLE (\w+);', sql)}
def b64(s): return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))
def login(h):
    jwt = h.get('authorization', '').removeprefix('Bearer '); a, b, c = jwt.split('.'); head, claims = json.loads(b64(a)), json.loads(b64(b)); acc, user = claims['sub'].split('.'); der = KEYS[user]
    assert head['alg'] == 'RS256' and acc == ACCOUNT and claims['iss'] == claims['sub'] + '.SHA256:' + base64.b64encode(hashlib.sha256(der).digest()).decode() and claims['iat'] <= time.time() + 5 < claims['exp'] <= claims['iat'] + 3600
    serialization.load_der_public_key(der).verify(b64(c), (a + '.' + b).encode(), padding.PKCS1v15(), hashes.SHA256()); return user
def run(st, binds, role):
    tree = sqlglot.parse(st, read='snowflake', error_level=sqlglot.ErrorLevel.RAISE); assert len(tree) == 1 and not isinstance(tree[0], exp.Command), 'not one plain statement'
    t = tree[0]; need = {exp.Select: 'SELECT', exp.Insert: 'INSERT', exp.Delete: 'DELETE'}[type(t)]
    if 'INFORMATION_SCHEMA' in st: rows = [(n, c) for n in COLS for c, _ in COLS[n]]; return ['T', 'C'], ['text', 'text'], rows
    if need not in RIGHTS.get(role, set()) or not {('WAREHOUSE', role), ('DATABASE', role), ('SCHEMA', role)} <= USAGE: raise PermissionError("SQL access control error:\nInsufficient privileges to operate on table '" + ','.join(x.name for x in t.find_all(exp.Table)) + "'")
    args = [{'FIXED': int, 'REAL': float, 'TEXT': str, 'BOOLEAN': lambda v: v == 'true'}[binds[str(i + 1)]['type']](binds[str(i + 1)]['value']) for i in range(len(binds or {}))]
    if need == 'INSERT':
        m = re.fullmatch(r'INSERT INTO ("SPACE_AT_SCALE"\."READINGS"\."(\w+)") \((.*?)\) SELECT (.*) FROM TABLE\(FLATTEN\(INPUT => PARSE_JSON\(\?\)\)\) AS r', st); name, cols, casts = m[2], re.findall(r'"(\w+)"', m[3]), re.findall(r'r\.VALUE\[(\d+)\]::(NUMBER\(38,0\)|\w+)', m[4])
        assert cols == [c for c, _ in COLS[name]] and [int(i) for i, _ in casts] == list(range(len(cols))) and [x for _, x in casts] == [x for _, x in COLS[name]]; before = db.execute(f'SELECT COUNT(*) FROM {m[1]}').fetchone()[0]
        db.execute(f'INSERT INTO {m[1]} SELECT ' + ', '.join(f'(v->>{i})::{TYPE.get(x, x)}' for i, x in casts) + " FROM (SELECT unnest(from_json(?, '[\"JSON\"]')) AS v)", args); return ['number of rows inserted'], ['fixed'], [(db.execute(f'SELECT COUNT(*) FROM {m[1]}').fetchone()[0] - before,)]
    if 'CURRENT_USER' in st: return ['ME', 'ROLE', 'WAREHOUSE', 'VERSION'], ['text'] * 4, [(role, role, 'SPACE_AT_SCALE_WH', '10.46.2 (stand-in)')]
    cur = db.execute(sqlglot.transpile(st, read='snowflake', write='duckdb')[0], args); names = [d[0] for d in cur.description]; rows = cur.fetchall()
    if need == 'DELETE': names = ['number of rows deleted']
    kind = lambda v: 'boolean' if isinstance(v, bool) else 'fixed' if isinstance(v, int) else 'real' if isinstance(v, float) else 'text'
    return names, [next((kind(r[i]) for r in rows if r[i] is not None), 'text') for i in range(len(names))], rows
DONE, SEEN = {}, {'n': 0}
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def out(self, code, o, zipped=False):
        b = json.dumps(o).encode(); b = gzip.compress(b) if zipped else b; self.send_response(code); self.send_header('content-type', 'application/json'); self.send_header('content-length', str(len(b))); zipped and self.send_header('content-encoding', 'gzip'); self.end_headers(); self.wfile.write(b)
    def part(self, h, i):
        names, types, rows = DONE[h]; enc = lambda v: None if v is None else str(v).lower() if isinstance(v, bool) else repr(v) if isinstance(v, float) else str(v); parts = [rows[k:k + 40] for k in range(0, len(rows), 40)] or [[]]; data = [[enc(v) for v in r] for r in parts[i]]
        self.out(200, {'data': data} if i else {'code': '090001', 'statementHandle': h, 'resultSetMetaData': {'numRows': len(rows), 'format': 'jsonv2', 'partitionInfo': [{'rowCount': len(p)} for p in parts], 'rowType': [{'name': n, 'type': t} for n, t in zip(names, types)]}, 'data': data}, zipped=i > 0)
    def who(self):
        try: return login(self.headers)
        except Exception as e: self.out(401, {'code': '390144', 'message': 'JWT token is invalid. [' + type(e).__name__ + ']'}); return None
    def do_GET(self):
        u = urlparse(self.path)
        if u.path == '/log': return self.out(200, LOG)
        if self.who(): self.part(u.path.split('/')[-1], int(parse_qs(u.query).get('partition', ['0'])[0]))
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers.get('content-length') or 0)) or b'{}'); user = self.who()
        if not user: return
        if (user, b.get('role')) not in MEMBER or b.get('warehouse') != 'SPACE_AT_SCALE_WH' or b.get('database') != 'SPACE_AT_SCALE' or b.get('schema') != 'READINGS': return self.out(422, {'code': '390201', 'sqlState': '42501', 'message': 'role or warehouse not allowed'})
        SEEN['n'] += 1
        if SEEN['n'] % 11 == 0: return self.out(429, {'code': '000629', 'message': 'busy'})
        h = str(uuid.uuid4())
        with lock:
            LOG.append({'user': user, 'statement': b['statement'], 'binds': {k: (v if len(v['value']) < 80 else {'type': v['type'], 'length': len(v['value'])}) for k, v in (b.get('bindings') or {}).items()}})
            try: DONE[h] = run(b['statement'], b.get('bindings') or {}, b['role'])
            except PermissionError as e: return self.out(422, {'code': '003001', 'sqlState': '42501', 'message': str(e), 'statementHandle': h})
            except Exception as e: return self.out(422, {'code': '001003', 'sqlState': '42000', 'message': 'stand-in: ' + str(e)[:400], 'statementHandle': h})
        if SEEN['n'] % 5 == 0: return self.out(202, {'code': '333334', 'message': 'in progress', 'statementHandle': h, 'statementStatusUrl': '/api/v2/statements/' + h})
        self.part(h, 0)
ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
