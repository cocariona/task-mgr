/* 오늘 할 일에서 별(focus) 친 줄이 상태 무리 맨 위로 오는지 검증(2026-11-26).
   test_todaygroups.js 와 같은 방식으로 focusGroups 본문을 index.html 에서 추출해 실행한다. */
const fs = require("fs");
const path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

const anchor = SRC.indexOf("const focusGroups = useMemo(() => {");
if (anchor < 0) throw new Error("focusGroups 를 못 찾음");
const end = SRC.indexOf("\n  }, [focusedTasks, focusedSubs, tasks]);", anchor);
if (end < 0) throw new Error("focusGroups 끝을 못 찾음");
const BODY = SRC.slice(SRC.indexOf("{", anchor + 30) + 1, end);

const sa = SRC.indexOf("const STATUSES = {");
const sb = SRC.indexOf("\n};", sa) + 3;
const skLine = SRC.slice(SRC.indexOf("const SK = ", sb), SRC.indexOf(";", SRC.indexOf("const SK = ", sb)) + 1);
const { STATUSES, SK } = new Function(SRC.slice(sa, sb) + "\n" + skLine + "\nreturn { STATUSES, SK };")();

function makeGroups(focusedTasks, focusedSubs, tasks) {
  const ctx = { SK, STATUSES, focusedTasks, focusedSubs, tasks: tasks || focusedTasks };
  return new Function("ctx", "with (ctx) {\n" + BODY + "\n}")(ctx);
}

let pass = 0, fail = 0;
const ok = (name, got, want) => {
  if (got === want) { pass++; console.log("  PASS  " + name); }
  else { fail++; console.log("  FAIL  " + name + "  -> got " + got + "  want " + want); }
};
const T = (id, focus, status) => ({ id, text: "T" + id, status: status || "action", focus: !!focus });
const S = (id, parent, focus, status) => ({ sub: { id, text: "s" + id, status: status || "action", focus: !!focus }, parent });
const flat = (gs) => gs.map(g => g.k + ":" + g.items.map(i => i.data.text).join(",")).join(" | ");

/* 1) 별 친 상위가 맨 위로, 나머지 순서는 그대로 */
{
  const t1 = T(1), t2 = T(2), t3 = T(3, true), t4 = T(4);
  ok("별 친 할 일이 맨 위", flat(makeGroups([t1, t2, t3, t4], [])), "action:T3,T1,T2,T4");
}
/* 2) 별끼리는 저장 순서 유지 */
{
  const t1 = T(1), t2 = T(2, true), t3 = T(3), t4 = T(4, true);
  ok("별끼리 순서 유지", flat(makeGroups([t1, t2, t3, t4], [])), "action:T2,T4,T1,T3");
}
/* 3) 상위가 별이면 붙은 하위도 함께 올라간다 */
{
  const t1 = T(1), t2 = T(2, true);
  ok("상위와 하위가 덩어리로", flat(makeGroups([t1, t2], [S(21, t2)])), "action:T2,s21,T1");
}
/* 4) 하위만 별이어도 덩어리째 올라가고, 덩어리 안에서 별 하위가 먼저 */
{
  const t1 = T(1), t2 = T(2);
  ok("별 하위가 덩어리를 올림", flat(makeGroups([t1, t2], [S(21, t2), S(22, t2, true)])), "action:T2,s22,s21,T1");
}
/* 5) 상위가 오늘 목록에 없는 하위(따로 선 줄)도 별이면 올라간다 */
{
  const t1 = T(1), t2 = T(2), p = T(9);
  ok("따로 선 별 하위", flat(makeGroups([t1, t2], [S(91, p, true)], [t1, t2, p])), "action:s91,T1,T2");
}
/* 6) 상태 무리를 넘지 않는다(대기중의 별은 대기중 맨 위) */
{
  const a1 = T(1), a2 = T(2), w1 = T(3, false, "waiting"), w2 = T(4, true, "waiting");
  ok("상태 무리 안에서만", flat(makeGroups([a1, a2, w1, w2], [])), "action:T1,T2 | waiting:T4,T3");
}

console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
