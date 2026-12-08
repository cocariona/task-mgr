/* 할 일 검색(SearchView · 2026-12-08) 검증.
   index.html 에서 searchHit · SearchView 원문을 잘라 babel 로 JSX 를 풀고, React 를 흉내 낸 createElement 로
   그려진 트리를 모아 「열린 할 일」 카드 id 와 「완료한 것」 줄을 확인한다. */
const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");
const SRC = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

const a = SRC.indexOf("const searchHit = ");
const b = SRC.indexOf("\nfunction App(", a);
if (a < 0 || b < 0) throw new Error("SearchView 원문을 못 찾음");
const code = babel.transformSync(SRC.slice(a, b), { presets: ["@babel/preset-react"], babelrc: false, configFile: false }).code;

const h = (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity) });
const TaskRow = "TaskRow", Clamp = "Clamp";
const { SearchView } = new Function("React", "useMemo", "TaskRow", "Clamp", "S", "fd",
  code + "\nreturn { SearchView };")({ createElement: h }, (fn) => fn(), TaskRow, Clamp, { sec: {} }, (d) => d);

const collect = (node, out) => {
  if (!node || typeof node !== "object") return out;
  if (node.type === TaskRow) out.open.push(node.props.task.id);
  if (node.type === Clamp) out.clamps.push(node.props.text);
  (node.children || []).forEach(c => collect(c, out));
  return out;
};
const run = (q, tasks, history) => collect(SearchView({ q, tasks, projects: PROJ, history: history || [] }), { open: [], clamps: [] });

let pass = 0, fail = 0;
const ok = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log("  PASS  " + name); } else { fail++; console.log("  FAIL  " + name + "  -> got " + g + "  want " + w); }
};

const PROJ = [{ id: "p1", name: "PDS 시스템" }, { id: "p2", name: "커리어" }];
const tasks = [
  { id: "a", text: "내 할일 검색 만들기", status: "action", project: "p1", notes: "" },
  { id: "b", text: "헤드헌터와 대화", status: "action", project: "p2", notes: "보상 범위 묻기" },
  { id: "c", text: "끝난 일", status: "done", project: "p1" },
  { id: "d", text: "상위 카드", status: "waiting", project: "p2", subtasks: [{ id: "d1", text: "검색 하위", status: "action" }, { id: "d2", text: "닫힌 하위 보상", status: "done" }] },
];
const history = [
  { date: "2026-11-01", items: [{ type: "done", text: "옛 검색 작업", projectName: "PDS 시스템", orig: { notes: "" } }] },
  { date: "2026-12-01", items: [
    { type: "done", text: "새 작업", projectName: "커리어", orig: { recap: "검색 회고" } },
    { type: "done", text: "취소된 검색", projectName: "커리어", cancelled: true },
    { type: "added", text: "추가만 한 검색" },
    { type: "done", text: "회고만 검색", memoOnly: true },
  ] },
];

ok("제목으로 열린 할 일 찾기", run("검색", tasks).open, ["a", "d"]);
ok("메모로 찾기", run("보상", tasks).open, ["b"]);
ok("닫힌 하위만 맞으면 세우지 않음", run("닫힌", tasks).open, []);
ok("과제 이름으로 찾기", run("커리어", tasks).open, ["b", "d"]);
ok("낱말 모두 포함(AND)", run("할일 만들기", tasks).open, ["a"]);
ok("대소문자 무시", run("PDS", [{ id: "x", text: "pds 정리", status: "action", project: "p2" }]).open, ["x"]);
ok("완료 기록: 최근 날짜부터 · 회고도 검색 · 취소 · 추가 · 회고만 제외",
  run("검색", [], history).clamps.filter(t => t !== ""), ["새 작업", "검색 회고", "옛 검색 작업"]);
{
  const many = [{ date: "2026-12-02", items: Array.from({ length: 70 }, (_, i) => ({ type: "done", text: "검색 " + i, projectName: "p" })) }];
  ok("완료 기록은 50건까지", run("검색", [], many).clamps.length, 50);
}

console.log(pass + " pass · " + fail + " fail");
if (fail) process.exit(1);
