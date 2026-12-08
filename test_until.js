/* 📌 집중 기간(untilDate) · 히스토리 「📅 오늘로」(findCleared · replanFromHist) 검증(2026-12-08).
   test_rollfwd.js 와 같이 index.html 에서 원문을 잘라 실행한다(테스트가 소스를 흉내내지 않게). */
const fs = require("fs");
const SRC = fs.readFileSync(require("path").join(__dirname, "index.html"), "utf8");

let pass = 0, fail = 0;
const ok = (name, got, want) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; console.log("  PASS  " + name); } else { fail++; console.log("  FAIL  " + name + "  -> got " + g + "  want " + w); }
};
const TODAY = "2026-12-08";
const PROJ = [{ id: "p1", name: "PDS 시스템" }];

/* 1) 하루 지난 날짜 정리 effect */
const a = SRC.indexOf("const isStaleP = (t) => t.status !== \"done\"");
const b = SRC.indexOf("\n  }, [cloudLoaded, tasks]);", a);
if (a < 0 || b < 0) throw new Error("날짜 정리 effect 를 못 찾음");
const EFFECT = SRC.slice(a, b);
function runEffect(tasks) {
  const hist = [], toasts = [];
  const ctx = { TODAY, projects: PROJ, tasks, setTasks: (fn) => { tasks = fn(tasks); }, addHistItem: (it) => hist.push(it), showT: (m) => toasts.push(m), nowTime: () => "00:00" };
  new Function("ctx", "with (ctx) {\n" + EFFECT + "\n}")(ctx);
  return { tasks, hist, toasts };
}
{
  const r = runEffect([
    { id: "keep", text: "집중", status: "action", project: "p1", planDate: "2026-12-07", untilDate: "2026-12-20" },
    { id: "last", text: "오늘 끝", status: "action", project: "p1", planDate: "2026-12-07", untilDate: "2026-12-08" },
    { id: "over", text: "기간 지남", status: "action", project: "p1", planDate: "2026-12-07", untilDate: "2026-12-07" },
    { id: "plain", text: "보통", status: "action", project: "p1", planDate: "2026-12-07" },
    { id: "par", text: "상위", status: "action", project: "p1", planDate: "", subtasks: [{ id: "s1", text: "하위", status: "action", planDate: "2026-12-06" }] },
  ]);
  const by = (id) => r.tasks.find(t => t.id === id);
  ok("기간 안이면 오늘로 옮김", by("keep").planDate, TODAY);
  ok("기간 마지막 날도 오늘로", by("last").planDate, TODAY);
  ok("기간 지나면 날짜 비움", by("over").planDate, "");
  ok("기간 지나면 untilDate 도 지움", by("over").untilDate, "");
  ok("기간 없는 할 일은 그대로 비움", by("plain").planDate, "");
  ok("옮긴 것은 히스토리에 안 남김", r.hist.map(h => h.text), ["기간 지남", "보통", "하위"]);
  ok("비움 줄에 taskId · subId", r.hist.map(h => [h.taskId, h.subId || null]), [["over", null], ["plain", null], ["par", "s1"]]);
  ok("알림 건수는 비운 것만", r.toasts.length === 1 && r.toasts[0].startsWith("지난 할 일 3건"), true);
}
{
  const r = runEffect([{ id: "keep", text: "집중", status: "action", project: "p1", planDate: "2026-12-07", untilDate: "2026-12-20" }]);
  ok("옮기기만 했으면 알림 없음", [r.hist.length, r.toasts.length], [0, 0]);
}

/* 2) findCleared — App 안의 함수 원문을 잘라 실행 */
const fa = SRC.indexOf("  const findCleared = (item) => {");
const fb = SRC.indexOf("\n  const replanFromHist = ", fa);
if (fa < 0 || fb < 0) throw new Error("findCleared 를 못 찾음");
const FIND = SRC.slice(fa, fb);
const makeFind = (tasks) => new Function("tasks", "projects", FIND + "\nreturn findCleared;")(tasks, PROJ);
const D = (text, extra) => ({ type: "edited", text, projectName: "PDS 시스템", detail: "📆 하루 지나 날짜 비움(2026-12-07)", ...extra });
{
  const tasks = [
    { id: "t1", text: "검색 만들기", status: "action", project: "p1", planDate: "" },
    { id: "t2", text: "날짜 있음", status: "action", project: "p1", planDate: TODAY },
    { id: "t3", text: "상위", status: "action", project: "p1", planDate: "", subtasks: [{ id: "s1", text: "하위 일", status: "action", planDate: "" }] },
  ];
  const f = makeFind(tasks);
  ok("id 로 찾기", f(D("아무거나", { taskId: "t1" })).t.id, "t1");
  ok("옛 줄은 제목 + 과제로 찾기", f(D("검색 만들기")).t.id, "t1");
  ok("이미 날짜가 있으면 단추 없음", f(D("날짜 있음", { taskId: "t2" })), null);
  ok("끝났거나 지워진 할 일은 없음", f(D("x", { taskId: "gone" })), null);
  ok("하위를 id 로", f({ ...D("하위 일", { taskId: "t3", subId: "s1" }), detail: "📆 하루 지나 날짜 비움(2026-12-07 · 하위)" }).s.id, "s1");
  ok("하위를 제목으로", f({ ...D("하위 일"), detail: "📆 하루 지나 날짜 비움(2026-12-07 · 하위)" }).s.id, "s1");
  ok("다른 종류의 줄은 무시", f({ ...D("검색 만들기"), detail: "내용 수정" }), null);
}

console.log(pass + " pass · " + fail + " fail");
if (fail) process.exit(1);
