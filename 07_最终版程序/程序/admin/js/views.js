/* ============================================================
   后台管理 · 视图层（一）工作台 / 任务中心 / 项目管理 / 知识库
   ============================================================ */
"use strict";

const FILT = {
  tasks: { q: "", proj: "", status: "", owner: "", cat: "", sort: "due_date", dir: 1, page: 1, per: 10, sel: new Set() },
  kb: { q: "", cat: "", status: "当前有效", page: 1, per: 10 },
  mats: { q: "", cat: "", status: "", page: 1, per: 10 },
  logs: { q: "", proj: "", status: "", page: 1, per: 10, sel: new Set() },
  members: { q: "", role: "" },
  accounts: { q: "", status: "", role: "", page: 1 },
  traces: { q: "", act: "", page: 1, per: 15 },
  import: { page: 1, per: 8 }
};
const UI = { proj: "", projTab: "task", kbTab: "kb", matTab: "all", logTab: "all", setTab: "env", aiTab: "packs", pack: "", kbDetail: "", ver: "" };

/* ================= 01 工作台 ================= */
function vDash() {
  const T = S.tasks, done = T.filter(t => t.status === "完成").length;
  const rate = T.length ? Math.round(done / T.length * 100) : 0;
  const overdue = T.filter(t => t.status !== "完成" && t.due_date && t.due_date < curDate());
  const today = T.filter(t => t.status !== "完成" && t.due_date === curDate());
  const pend = T.filter(t => !t.owner || !t.due_date);
  const riskMats = S.materials.filter(m => m.status === "待检" || (m.status === "借用中" && m.due_return && m.due_return < curDate()));
  const pending = S.materials.filter(m => m.status === "待检");
  const borrowOver = S.materials.filter(m => m.status === "借用中" && m.due_return && m.due_return < curDate());
  const drafts = S.logs.filter(l => l.status === "草稿");
  const toVerify = (S.packs || []).filter(p => p.status === "待校验");

  const st = ["待办", "进行中", "完成"].map(s => ({ s, n: T.filter(t => t.status === s).length }));
  const cats = ["培训", "考核", "物资", "队务", "活动"].map(c => ({ c, n: T.filter(t => t.category === c).length })).filter(x => x.n);
  const catsMax = Math.max(1, ...cats.map(x => x.n));

  const head_ =
    '<div class="pg"><div class="kick">Dashboard · 后台总览</div>' +
    '<h1 data-no="01">工作台</h1>' +
    '<div class="desc">指标与<b>任务中心同源实时聚合</b>（同一份 tasks / projects 数据）· 待确认项不猜补 · 前台小程序与本后台共用同一数据库，改动双向同步' +
    (S.demoDate ? ' · 演示日期 <b>' + esc(S.demoDate) + "</b>" : "") + "</div>" +
    '<div class="acts">' +
    '<button class="btn ghost" onclick="loadS();render();toast(\'已重新读取数据\')">↻ 重新读取</button>' +
    '<a class="btn ghost" href="../index.html" target="_blank">↗ 前台小程序</a>' +
    '<button class="btn" onclick="taskForm()">＋ 新建任务</button></div></div>';

  return head_ +
    '<div class="stats">' +
    stat({ label: "进行中项目", value: S.projects.length, foot: "P-PX-01 / P-WZ-01 · 全部进行中", pct: 100, go: "go('projects')" }) +
    stat({ label: "任务完成率", value: rate + "%", foot: done + " / " + T.length + " 条已完成", pct: rate, tone: "ok", go: "go('tasks')" }) +
    stat({ label: "逾期任务", value: overdue.length, foot: "截止早于 " + curDate() + " 且未完成", pct: T.length ? overdue.length / T.length * 100 : 0, tone: overdue.length ? "bad" : "", go: "go('tasks')" }) +
    stat({ label: "今日待办", value: today.length, foot: "截止日 = " + curDate(), pct: T.length ? today.length / T.length * 100 : 0, tone: "warn", go: "go('tasks')" }) +
    stat({ label: "待确认项", value: pend.length, foot: "缺负责人或截止日期", pct: T.length ? pend.length / T.length * 100 : 0, tone: "warn", go: "pendFilter()" }) +
    stat({ label: "风险物资", value: riskMats.length, foot: "待检 " + pending.length + " · 逾期借用 " + borrowOver.length, pct: S.materials.length ? riskMats.length / S.materials.length * 100 : 0, tone: riskMats.length ? "bad" : "", go: "go('mats')" }) +
    "</div>" +

    '<div class="g2">' +
    /* 待处理队列 */
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>待处理队列</h3><span class="sub">按风险与时限排序</span>' +
    '<div class="tools"><span class="pill ' + ((pend.length + drafts.length + toVerify.length + riskMats.length) ? "warn" : "ok") + '">' + (pend.length + drafts.length + toVerify.length + riskMats.length) + " 项待办</span></div></div>" +
    '<div class="pb tight">' +
    (borrowOver.length ? '<div class="note bad" style="margin-bottom:8px"><span class="ni">逾期</span><div>' +
      borrowOver.map(m => "<b>" + esc(m.material_id) + " " + esc(m.name) + "</b> 借用人 " + esc(m.borrower || "待确认") + "，预计归还 " + esc(m.due_return) + "，已逾期 —— 按 KB02@v2 请补记归还状态并分开记录完好情况").join("<br>") +
      '<div style="margin-top:5px"><a href="javascript:go(\'mats\')">→ 去台账处理</a></div></div></div>' : "") +
    '<table class="plain"><tbody>' +
    '<tr><td style="width:96px"><b>待确认任务</b></td><td>' + (pend.length ? pend.slice(0, 4).map(t => '<a href="javascript:taskForm(\'' + t.task_id + '\')">' + esc(t.task_id) + " " + esc(t.title) + "</a>（" + (!t.owner ? "缺负责人" : "") + (!t.owner && !t.due_date ? " / " : "") + (!t.due_date ? "缺截止日期" : "") + "）").join("<br>") : '<span class="mini">无 · 各项字段齐备</span>') + "</td><td class='num' style='width:52px'>" + pend.length + "</td></tr>" +
    '<tr><td><b>待检物资</b></td><td>' + (pending.length ? pending.map(m => '<a href="javascript:matHistory(\'' + m.material_id + '\')">' + esc(m.material_id) + " " + esc(m.name) + "</a>（" + esc(m.qty) + esc(m.unit) + "）").join("、") + ' <span class="mini">— 待检 ≠ 可用</span>' : '<span class="mini">无</span>') + "</td><td class='num'>" + pending.length + "</td></tr>" +
    '<tr><td><b>草稿日志</b></td><td>' + (drafts.length ? drafts.map(l => '<a href="javascript:logForm(\'' + l.log_id + '\')">' + esc(l.log_id) + " " + esc(l.content.slice(0, 16)) + "…</a>").join("、") : '<span class="mini">无</span>') + "</td><td class='num'>" + drafts.length + "</td></tr>" +
    '<tr><td><b>待校验任务包</b></td><td>' + (toVerify.length ? toVerify.map(p => '<a href="javascript:go(\'ai\',\'' + p.pack_id + '\')">' + esc(p.pack_id) + " " + esc(p.title) + "</a>").join("、") : '<span class="mini">无</span>') + "</td><td class='num'>" + toVerify.length + "</td></tr>" +
    "</tbody></table></div></div>" +

    /* 数据链路 */
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>数据链路与模块健康</h3><span class="sub">前台 ↔ 后台同源校验</span></div>' +
    '<div class="pb">' +
    '<div class="note teal" style="margin-bottom:10px"><span class="ni">✓</span><div>前台小程序与后台管理共用浏览器本地库 <code class="mono">' + LS_KEY + "</code>，任一端改动通过 storage 事件即时互通；写操作同时落「审计痕迹」。</div></div>" +
    '<table class="kv">' +
    "<tr><td class='k'>数据表</td><td>12 张 · 任务 <b>" + T.length + "</b> · 物资 <b>" + S.materials.length + "</b> · 知识 <b>" + S.kb.length + "</b> 版本 + RES <b>" + S.res.length + "</b> · 日志 <b>" + S.logs.length + "</b> · 任务包 <b>" + (S.packs || []).length + "</b> · 队员 <b>" + S.members.length + "</b></td></tr>" +
    "<tr><td class='k'>同源一致性</td><td>" + (T.filter(t => !S.projects.some(p => p.project_id === t.project_id)).length ? '<span class="pill bad">有孤立任务</span>' : '<span class="pill ok">任务均挂有效项目</span>') + " " +
    (S.logs.filter(l => !T.some(t => t.task_id === l.task_id)).length ? '<span class="pill warn">日志存在未知任务</span>' : '<span class="pill ok">日志引用可溯源</span>') + "</td></tr>" +
    "<tr><td class='k'>审计痕迹</td><td><b>" + S.traces.length + "</b> 条 · 只追加不可改删（NFR-S8）· <a href=\"javascript:go('traces')\">查看</a></td></tr>" +
    "<tr><td class='k'>最近同步</td><td><span class='mono'>" + esc(LAST_SYNC) + "</span> · 当前操作人 <b>" + esc(whoName()) + "</b>（" + esc(whoRole()) + "）</td></tr>" +
    "</table></div></div>" +
    "</div>" +

    '<div class="g2">' +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>任务结构</h3><span class="sub">状态与类别分布</span>' +
    '<div class="tools"><button class="btn sm ghost" onclick="go(\'tasks\')">任务中心 →</button></div></div>' +
    '<div class="pb">' +
    '<div class="sec-title first">按状态</div>' +
    '<div style="display:flex;height:10px;border-radius:6px;overflow:hidden;background:var(--hair);margin-bottom:7px">' +
    st.map(x => x.n ? '<div title="' + x.s + " " + x.n + '" style="width:' + (x.n / T.length * 100) + "%;background:" + ({ "完成": "#2E6656", "进行中": "#F2620F", "待办": "#D5D5CE" }[x.s]) + '"></div>' : "").join("") + "</div>" +
    '<div class="row" style="gap:14px;margin-bottom:14px">' + st.map(x => '<span class="mini"><b>' + x.s + "</b> " + x.n + "</span>").join("") + "</div>" +
    '<div class="sec-title">按类别</div>' +
    cats.map(x => '<div style="display:flex;align-items:center;gap:9px;margin-bottom:7px"><span class="mini" style="width:34px;text-align:right">' + x.c + "</span>" +
      '<div class="prog" style="flex:1"><i style="width:' + (x.n / catsMax * 100) + '%"></i></div><span class="mini" style="width:22px">' + x.n + "</span></div>").join("") +
    "</div></div>" +

    '<div class="panel"><div class="ph"><span class="dot"></span><h3>项目进度</h3><span class="sub">任务完成数 / 总数</span></div>' +
    '<div class="pb">' +
    S.projects.map(p => {
      const ts = S.tasks.filter(t => t.project_id === p.project_id), d = ts.filter(t => t.status === "完成").length;
      const pct = ts.length ? Math.round(d / ts.length * 100) : 0;
      return '<div style="margin-bottom:13px"><div class="row" style="justify-content:space-between;margin-bottom:5px">' +
        '<span><b class="mono">' + esc(p.project_id) + "</b> " + esc(p.name) + " " + pill(p.status) + "</span>" +
        '<span class="mini">' + d + " / " + ts.length + " · " + pct + "%</span></div>" +
        '<div class="prog ' + (pct >= 70 ? "teal" : "") + '"><i style="width:' + pct + '%"></i></div></div>';
    }).join("") +
    '<div class="note gray" style="margin-top:6px"><span class="ni">i</span><div>物资为机构共享台账，不按项目拆分；项目详情「物资」栏只列需关注的待检 / 逾期条目。</div></div>' +
    "</div></div></div>" +

    '<div class="panel"><div class="ph"><span class="dot"></span><h3>最近操作痕迹</h3><span class="sub">所有改动自动留档</span>' +
    '<div class="tools"><button class="btn sm ghost" onclick="go(\'traces\')">全部痕迹 →</button></div></div>' +
    '<div class="pb">' + (S.traces.length ? '<div class="tl">' + S.traces.slice(0, 6).map(x =>
      '<div class="it"><div class="t">' + esc(x.at) + " · " + esc(x.who) + "</div><div class=\"d\"><b>" + esc(x.act) + "</b> " + esc(x.target || "") +
      (x.detail ? ' <span class="mini">— ' + esc(x.detail) + "</span>" : "") + "</div></div>").join("") + "</div>"
      : empty("暂无操作痕迹", "在任务中心、物资台账等处修改数据后，这里会逐条记录")) + "</div></div>";
}

function pendFilter() { FILT.tasks.q = ""; FILT.tasks.status = ""; FILT.tasks.proj = ""; FILT.tasks.owner = ""; FILT.tasks.cat = ""; FILT.tasks.pendOnly = true; FILT.tasks.page = 1; go("tasks"); }

/* ================= 02 任务中心 ================= */
function taskRows() {
  const F = FILT.tasks;
  let rows = S.tasks.slice();
  if (F.pendOnly) rows = rows.filter(t => !t.owner || !t.due_date);
  if (F.proj) rows = rows.filter(t => t.project_id === F.proj);
  if (F.status) rows = rows.filter(t => t.status === F.status);
  if (F.owner) rows = rows.filter(t => (t.owner || "") === F.owner);
  if (F.cat) rows = rows.filter(t => t.category === F.cat);
  if (F.q) { const q = F.q.toLowerCase(); rows = rows.filter(t => (t.task_id + " " + t.title + " " + (t.note || "") + " " + (t.owner || "")).toLowerCase().includes(q)); }
  const key = F.sort;
  rows.sort((a, b) => {
    let x = a[key] || "", y = b[key] || "";
    if (!x && y) return 1; if (x && !y) return -1;
    return (x > y ? 1 : x < y ? -1 : 0) * F.dir;
  });
  return rows;
}

function vTasks() {
  const F = FILT.tasks, rows = taskRows();
  const total = rows.length, per = F.per, pages = Math.max(1, Math.ceil(total / per));
  if (F.page > pages) F.page = pages;
  const view = rows.slice((F.page - 1) * per, F.page * per);
  const owners = Array.from(new Set(S.tasks.map(t => t.owner).filter(Boolean))).sort();

  const head_ = head("FR-02 · Tasks", "02", "任务中心",
    "新增 / 编辑 / 删除 / 查询任务；字段与 SRS 4.2 一致（含<b>类别</b>、<b>负责人</b>、<b>截止日期</b>、<b>优先级</b>、<b>状态</b>）· 任务 ID 全局唯一且仅限字母数字下划线连字符（≤20 位）· 负责人/日期可未知，显示「待确认」不猜补",
    '<button class="btn ghost" onclick="taskExport()">⭳ 导出 CSV</button>' +
    '<button class="btn" onclick="taskForm()">＋ 新建任务</button>');

  const bar =
    '<div class="tbar">' +
    '<input class="inp search w160" id="tq" placeholder="搜索 ID / 标题 / 说明" value="' + esc(F.q) + '" oninput="onTaskQ(this.value)">' +
    sel("tproj", [["", "全部项目"]].concat(S.projects.map(p => [p.project_id, p.project_id + " " + p.name])), F.proj, "onTaskF('proj',this.value)") +
    sel("tstatus", [["", "全部状态"], "待办", "进行中", "完成"], F.status, "onTaskF('status',this.value)") +
    sel("town", [["", "全部负责人"]].concat(owners.map(o => [o, o])), F.owner, "onTaskF('owner',this.value)") +
    sel("tcat", [["", "全部类别"], "培训", "考核", "物资", "队务", "活动"], F.cat, "onTaskF('cat',this.value)") +
    (F.pendOnly ? '<span class="chip on">仅看待确认 <span class="x" onclick="FILT.tasks.pendOnly=false;render()">✕</span></span>' : "") +
    '<span class="grow"></span>' +
    '<span class="mini">共 ' + total + " 条</span>" +
    '<button class="btn sm ghost" onclick="taskReset()">重置筛选</button>' +
    "</div>";

  const bulk = '<div class="bulkbar ' + (F.sel.size ? "on" : "") + '"><b>已选 ' + F.sel.size + " 条</b>" +
    '<button class="btn xs ghost" onclick="taskBulk(\'完成\')">标为完成</button>' +
    '<button class="btn xs ghost" onclick="taskBulk(\'进行中\')">标为进行中</button>' +
    '<button class="btn xs ghost" onclick="taskBulk(\'待办\')">标为待办</button>' +
    '<button class="btn xs ghost" onclick="taskBulkOwner()">批量改负责人</button>' +
    '<button class="btn xs danger" onclick="taskBulkDel()">批量删除</button>' +
    '<span class="grow"></span><button class="btn xs ghost" onclick="FILT.tasks.sel.clear();render()">取消选择</button></div>';

  const table = '<div class="tw"><table class="dt"><thead><tr>' +
    '<th style="width:32px"><input type="checkbox" class="ck" ' + (view.length && view.every(t => F.sel.has(t.task_id)) ? "checked" : "") + ' onclick="taskSelAll(this.checked)"></th>' +
    '<th style="width:58px">ID</th><th>标题</th><th style="width:86px">项目</th><th style="width:66px">类别</th>' +
    '<th style="width:78px">负责人</th><th class="sortable" style="width:150px" onclick="taskSort(\'due_date\')">起止（开始 → 截止）<span class="ar">' + (F.sort === "due_date" ? (F.dir > 0 ? "▲" : "▼") : "⇅") + "</span></th>" +
    '<th style="width:58px">优先级</th><th style="width:70px">状态</th>' +
    '<th class="sortable" style="width:112px" onclick="taskSort(\'updated_at\')">更新时间<span class="ar">' + (F.sort === "updated_at" ? (F.dir > 0 ? "▲" : "▼") : "⇅") + "</span></th>" +
    '<th style="width:168px">操作</th></tr></thead><tbody>' +
    (view.length ? view.map(t => {
      const od = t.status !== "完成" && t.due_date && t.due_date < curDate();
      return '<tr class="' + (od ? "risk" : "") + " " + (F.sel.has(t.task_id) ? "sel" : "") + '">' +
        '<td><input type="checkbox" class="ck" ' + (F.sel.has(t.task_id) ? "checked" : "") + ' onclick="taskSel(\'' + t.task_id + "',this.checked)\"></td>" +
        '<td class="id">' + esc(t.task_id) + "</td>" +
        '<td class="t-title">' + esc(t.title) + (t.is_demo ? ' <span class="pill gray" style="font-size:9.5px">演示</span>' : "") + "</td>" +
        "<td>" + esc(t.project_id || "—") + "</td>" +
        "<td>" + catPill(t.category) + "</td>" +
        "<td>" + pill(t.owner || null) + "</td>" +
        '<td class="t-date"><span class="mini">' + esc(t.start_date || "待确认") + " → </span>" + pill(t.due_date || null) + (od ? ' <span class="pill bad" style="font-size:9.5px">逾期</span>' : "") + "</td>" +
        "<td>" + pill(t.priority) + "</td>" +
        "<td>" + pill(t.status) + "</td>" +
        '<td class="t-date">' + esc((t.updated_at || t.due_date || "—").slice(0, 10)) + "</td>" +
        '<td><div class="rowacts">' +
        '<button class="btn xs ghost" onclick="taskForm(\'' + t.task_id + '\')">编辑</button>' +
        (t.status !== "完成" ? '<button class="btn xs ok" onclick="taskDone(\'' + t.task_id + '\')">完成</button>' : "") +
        '<button class="btn xs danger" onclick="taskDel(\'' + t.task_id + '\')">删除</button>' +
        "</div></td></tr>";
    }).join("") : '<tr><td colspan="11">' + empty("没有符合条件的任务", "调整筛选条件，或点右上角「新建任务」") + "</td></tr>") +
    "</tbody></table></div>" + pageN(total, per, F.page);

  return head_ + '<div class="panel"><div class="ph"><span class="dot"></span><h3>任务列表</h3><span class="sub">与前台「02 任务中心」同一份数据</span>' +
    '<div class="tools"><span class="mini">排序：' + (F.sort === "due_date" ? "截止日期" : "更新时间") + " " + (F.dir > 0 ? "升序" : "降序") + "</span></div></div>" +
    bar + bulk + table + "</div>";
}

function onTaskQ(v) { FILT.tasks.q = v; FILT.tasks.page = 1; deferRender("tq"); }
function onTaskF(k, v) { FILT.tasks[k] = v; FILT.tasks.page = 1; if (k !== "q") FILT.tasks.pendOnly = false; render(); }
function taskReset() { Object.assign(FILT.tasks, { q: "", proj: "", status: "", owner: "", cat: "", pendOnly: false, page: 1 }); render(); }
function taskSort(k) { const F = FILT.tasks; if (F.sort === k) F.dir = -F.dir; else { F.sort = k; F.dir = 1; } render(); }
function taskSel(id, on) { on ? FILT.tasks.sel.add(id) : FILT.tasks.sel.delete(id); render(); }
function taskSelAll(on) {
  const rows = taskRows().slice((FILT.tasks.page - 1) * FILT.tasks.per, FILT.tasks.page * FILT.tasks.per);
  rows.forEach(t => on ? FILT.tasks.sel.add(t.task_id) : FILT.tasks.sel.delete(t.task_id)); render();
}
function nextTaskId() {
  let i = 1; const used = new Set(S.tasks.map(t => t.task_id));
  while (used.has("K" + pad(i))) i++;
  return "K" + pad(i);
}
function taskForm(id) {
  const t = S.tasks.find(x => x.task_id === id) || null;
  const owners = Array.from(new Set(peopleNames().concat(S.tasks.map(x => x.owner).filter(Boolean))));
  const body = '<div class="form">' +
    '<div class="sect">基本信息</div>' +
    '<div class="fld"><label>任务 ID <span class="req">*</span><span class="hint">字母/数字/_/-，≤20 位</span></label>' +
    '<input class="inp" id="f_id" value="' + esc(t ? t.task_id : nextTaskId()) + '"' + (t ? " readonly style=\"background:#F5F5F1\"" : "") + ' oninput="taskChkId()"><div class="err" id="e_id">ID 非法或已存在</div></div>' +
    '<div class="fld full"><label>所属项目 <span class="req">*</span></label>' +
    '<div style="display:flex;gap:8px;align-items:center">' +
    sel("f_proj", S.projects.map(p => [p.project_id, p.project_id + " " + p.name]), t ? t.project_id : S.projects[0].project_id, "") +
    '<button type="button" class="btn xs ghost" style="white-space:nowrap" onclick="projQuickToggle()">＋ 新建项目</button></div>' +
    '<div id="qp_box" style="display:none;margin-top:10px;padding:10px;border:1px dashed #E2D6C8;border-radius:8px;background:#FCF8F3">' +
      '<div class="fld" style="margin:0 0 8px"><label>项目名称 <span class="req">*</span></label><input class="inp" id="qp_name" placeholder="如：冬季山地拉练"></div>' +
      '<div class="fld" style="margin:0 0 8px"><label>项目分类</label>' + sel("qp_cat", PROJ_CATS.map(c => [c[1], c[1]]), "培训", "projQuickHint()") + '<div class="mini" id="qp_idhint"></div></div>' +
      '<div style="display:flex;gap:8px"><input class="inp" type="date" id="qp_s" value="' + curDate() + '"><input class="inp" type="date" id="qp_e" value="' + addDays(curDate(), 30) + '"></div>' +
      '<div style="margin-top:8px;text-align:right"><button type="button" class="btn xs" onclick="projQuickSave()">保存并选中</button></div>' +
    '</div></div>' +
    '<div class="fld full"><label>标题 <span class="req">*</span></label><input class="inp" id="f_title" value="' + esc(t ? t.title : "") + '" placeholder="例：培训场地确认与布置"><div class="err" id="e_title">标题必填</div></div>' +
    '<div class="sect">分派与时限</div>' +
    '<div class="fld"><label>类别</label>' + sel("f_cat", ["培训", "考核", "物资", "队务", "活动"], t ? t.category : "培训", "") + "</div>" +
    '<div class="fld"><label>负责人 <span class="req">*</span><span class="hint">每项任务须明确责任人</span></label>' + sel("f_owner", [["", "请选择负责人"]].concat(owners.map(o => [o, o])), t ? t.owner : "", "") + '<div class="err" id="e_owner">负责人必填</div></div>' +
    '<div class="fld"><label>开始日期 <span class="req">*</span><span class="hint">任务起始时间（v2.0 新增）</span></label><input class="inp" type="date" id="f_start" value="' + esc(t ? (t.start_date || "") : curDate()) + '"><div class="err" id="e_start">开始日期必填</div></div>' +
    '<div class="fld"><label>截止日期 <span class="req">*</span><span class="hint">每项任务须明确完成时限</span></label><input class="inp" type="date" id="f_due" value="' + esc(t ? t.due_date : "") + '"><div class="err" id="e_due">截止日期必填</div></div>' +
    '<div class="fld"><label>优先级</label>' + sel("f_pri", ["高", "中", "低"], t ? t.priority : "中", "") + "</div>" +
    '<div class="fld"><label>状态</label>' + sel("f_st", ["待办", "进行中", "完成"], t ? t.status : "待办", "") + "</div>" +
    '<div class="fld"><label>演示标识</label>' + sel("f_demo", [[1, "是（演示样例）"], [0, "否（真实记录）"]], t ? num(t.is_demo) : 1, "") + "</div>" +
    '<div class="sect">补充</div>' +
    '<div class="fld full"><label>说明 / 备注</label><textarea id="f_note" placeholder="可写关联物资编号、验收动作等">' + esc(t ? t.note : "") + "</textarea></div>" +
    "</div>";

  drawer(t ? "编辑任务 · " + esc(t.task_id) : "新建任务",
    "字段与 SRS 4.2 一致；保存后立即写入同一数据源，前台「02 任务中心」与「01 工作总览」同步更新",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button>' +
    (t ? '<button class="btn danger" onclick="taskDelFrom(\'' + t.task_id + '\')">删除</button>' : "") +
    '<button class="btn" onclick="taskSave(' + (t ? "'" + t.task_id + "'" : "null") + ')">' + (t ? "保存修改" : "创建任务") + "</button>");
}

function taskChkId() {
  const id = $("#f_id").value.trim();
  const ok = ID_RE.test(id) && !S.tasks.some(t => t.task_id === id && t.task_id !== taskForm._editing);
  $("#e_id").textContent = !ID_RE.test(id) ? "仅限字母/数字/_/-，1–20 位" : "任务 ID 已存在（全局唯一）";
  document.getElementById("f_id").closest(".fld").classList.toggle("bad", !ok);
  return ok;
}

/* v2.1：任务表单内直接新建项目（所有能建任务的角色可用），建完自动选中 */
function projQuickToggle() {
  const b = $("#qp_box"); if (!b) return;
  b.style.display = b.style.display === "none" ? "block" : "none";
  projQuickHint();
}
function projQuickHint() {
  const c = $("#qp_cat"), h = $("#qp_idhint");
  if (c && h && typeof nextProjId === "function") h.textContent = "保存后编号：" + nextProjId(c.value);
}
function projQuickSave() {
  const name = ($("#qp_name").value || "").trim();
  if (!name) return toast("项目名称必填");
  const cat = $("#qp_cat").value, s = $("#qp_s").value, e = $("#qp_e").value;
  if (s && e && s > e) return toast("结束日期不能早于开始日期");
  const id = nextProjId(cat);
  S.projects.push({ project_id: id, name, category: cat, goal: "", start_date: s, end_date: e, status: "进行中", is_demo: 0, updated_at: nowStr() });
  try { commit("快捷新建项目", id, name + "（" + cat + "）"); } catch (err) { save(); }
  const selEl = $("#f_proj");
  if (selEl) {
    selEl.innerHTML = S.projects.map(p => '<option value="' + esc(p.project_id) + '">' + esc(p.project_id + " " + p.name) + "</option>").join("");
    selEl.value = id;
  }
  $("#qp_box").style.display = "none";
  toast("已新建项目 " + id + "，已自动选中");
}

function taskSave(editId) { if(!need("tasks","edit")) return;
  taskForm._editing = editId || null;
  const id = $("#f_id").value.trim(), title = $("#f_title").value.trim();
  const owner = $("#f_owner").value, due = $("#f_due").value, start = $("#f_start").value;
  let ok = true;
  if (!ID_RE.test(id) || S.tasks.some(t => t.task_id === id && t.task_id !== editId)) { document.getElementById("f_id").closest(".fld").classList.add("bad"); ok = false; }
  if (!title) { document.getElementById("f_title").closest(".fld").classList.add("bad"); ok = false; }
  if (!owner) { document.getElementById("e_owner").textContent = "负责人必填：每项任务须明确责任人（v1.5 修订）"; document.getElementById("f_owner").closest(".fld").classList.add("bad"); ok = false; }
  if (!start) { document.getElementById("e_start").textContent = "开始日期必填：任务须有明确起止时间（v2.0 新增）"; document.getElementById("f_start").closest(".fld").classList.add("bad"); ok = false; }
  if (!due) { document.getElementById("e_due").textContent = "截止日期必填：每项任务须明确完成时限（v1.5 修订）"; document.getElementById("f_due").closest(".fld").classList.add("bad"); ok = false; }
  if (start && due && start > due) { document.getElementById("f_start").closest(".fld").classList.add("bad"); toast("开始日期不能晚于截止日期"); ok = false; }
  if (!ok) { toast("请先修正标红项"); return; }

  const patch = {
    task_id: id, title, project_id: $("#f_proj").value, category: $("#f_cat").value,
    owner, start_date: start, due_date: due, priority: $("#f_pri").value,
    status: $("#f_st").value, note: $("#f_note").value.trim(), is_demo: num($("#f_demo").value),
    updated_at: nowStr()
  };
  if (editId) {
    const t = S.tasks.find(x => x.task_id === editId);
    const diff = Object.keys(patch).filter(k => String(t[k] == null ? "" : t[k]) !== String(patch[k]) && k !== "updated_at")
      .map(k => k + "：" + (t[k] || "空") + " → " + (patch[k] || "空"));
    Object.assign(t, patch);
    commit("编辑任务", id, diff.length ? diff.join("；").slice(0, 160) : "无字段变化");
    toast("已保存 " + id);
  } else {
    S.tasks.push(patch);
    commit("新建任务", id, title + " · " + patch.category + " · " + (patch.owner || "待确认") + " · 截止 " + (patch.due_date || "待确认"));
    toast("已创建 " + id);
  }
  closeDrawer();
}

function taskDone(id) {
  const t = S.tasks.find(x => x.task_id === id);
  t.status = "完成"; t.updated_at = nowStr();
  commit("流转任务", id, "状态 → 完成（总览完成率同步）");
  toast(id + " 已标为完成 · 总览完成率已同步");
}

function taskDel(id) { if(!need("tasks","admin")) return;
  const t = S.tasks.find(x => x.task_id === id);
  ask("删除任务 " + id + "？", "「" + esc(t.title) + "」将被移除，关联日志仍保留但引用会失效。删除动作会写入审计痕迹。", "确认删除",
    () => { S.tasks = S.tasks.filter(x => x.task_id !== id); commit("删除任务", id, t.title); toast("已删除 " + id); }, true);
}
function taskDelFrom(id) { closeDrawer(); setTimeout(() => taskDel(id), 160); }

function taskBulk(st) { if(!need("tasks","edit")) return;
  const ids = Array.from(FILT.tasks.sel);
  ids.forEach(id => { const t = S.tasks.find(x => x.task_id === id); if (t) { t.status = st; t.updated_at = nowStr(); } });
  FILT.tasks.sel.clear();
  commit("批量流转任务", ids.join("、").slice(0, 120), ids.length + " 条 → " + st);
  toast(ids.length + " 条已标为「" + st + "」");
}
function taskBulkOwner() { if(!need("tasks","edit")) return;
  const ids = Array.from(FILT.tasks.sel);
  const owners = peopleNames();
  drawer("批量指派负责人", "已选 " + ids.length + " 条任务： " + ids.join("、"),
    '<div class="form"><div class="fld full"><label>负责人 <span class="req">*</span><span class="hint">每项任务须明确责任人（v1.5 修订）</span></label>' + sel("b_owner", owners.map(o => [o, o]), owners[0] || "", "") + "</div></div>",
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="taskBulkOwnerSave()">确认指派</button>');
}
function taskBulkOwnerSave() { if(!need("tasks","edit")) return;
  const v = $("#b_owner").value, ids = Array.from(FILT.tasks.sel);
  ids.forEach(id => { const t = S.tasks.find(x => x.task_id === id); if (t) { t.owner = v; t.updated_at = nowStr(); } });
  FILT.tasks.sel.clear(); closeDrawer();
  commit("批量指派", ids.length + " 条", "负责人 → " + (v || "待确认"));
  toast("已指派 " + ids.length + " 条");
}
function taskBulkDel() { if(!need("tasks","admin")) return;
  const ids = Array.from(FILT.tasks.sel);
  ask("批量删除 " + ids.length + " 条任务？", "ID：" + ids.join("、") + "<br>该操作不可撤销（痕迹保留）。", "确认删除", () => {
    S.tasks = S.tasks.filter(t => !FILT.tasks.sel.has(t.task_id));
    FILT.tasks.sel.clear();
    commit("批量删除任务", ids.join("、").slice(0, 120), "共 " + ids.length + " 条");
    toast("已删除 " + ids.length + " 条");
  }, true);
}
function taskExport() {
  const rows = taskRows();
  const head_ = "task_id,title,project_id,category,owner,due_date,priority,status,note,is_demo";
  const body = rows.map(t => [t.task_id, t.title, t.project_id, t.category, t.owner, t.due_date, t.priority, t.status, t.note, t.is_demo].map(csvCell).join(",")).join("\r\n");
  download("tasks_" + sysToday() + ".csv", head_ + "\r\n" + body);
  toast("已导出 " + rows.length + " 条任务（CSV 仅作交换，不冒充完整备份）");
}

/* ================= 03 项目管理 ================= */
function vProjects(arg) {
  if (arg) UI.proj = arg;
  if (!S.projects.some(p => p.project_id === UI.proj)) UI.proj = S.projects[0] ? S.projects[0].project_id : "";
  const p = S.projects.find(x => x.project_id === UI.proj);
  const head_ = head("FR-03 · Projects", "03", "项目管理",
    "项目目标、起止、状态维护；详情页<b>四栏关联</b>（任务 / 知识 / 物资 / 日志）可互跳 · 物资为机构共享台账，只列需关注条目（B03 验收：P-WZ-01 → 物资台账一跳直达）",
    '<button class="btn" onclick="projForm()">＋ 新建项目</button>');

  const list = '<div class="listpane">' + S.projects.map(x => {
    const ts = S.tasks.filter(t => t.project_id === x.project_id), d = ts.filter(t => t.status === "完成").length;
    const pct = ts.length ? Math.round(d / ts.length * 100) : 0;
    return '<div class="listitem ' + (x.project_id === UI.proj ? "on" : "") + '" onclick="UI.proj=\'' + x.project_id + '\';render()">' +
      '<div class="t1"><span class="mono">' + esc(x.project_id) + "</span>" + esc(x.name) + "</div>" +
      '<div class="t2"><span>' + esc(x.start_date) + " ~ " + esc(x.end_date) + "</span>" + pill(x.status) + "</div>" +
      '<div class="prog ' + (pct >= 70 ? "teal" : "") + '" style="margin-top:7px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="mini" style="margin-top:3px">任务 ' + ts.length + " · 完成 " + d + " · " + pct + "%</div></div>";
  }).join("") + "</div>";

  if (!p) return head_ + empty("暂无项目", "点右上角新建项目");
  const ts = S.tasks.filter(t => t.project_id === p.project_id);
  const ks = S.kb.filter(k => k.project_id === p.project_id);
  const ls = S.logs.filter(l => l.project_id === p.project_id);
  const focusMats = S.materials.filter(m => m.status === "待检" || (m.status === "借用中" && m.due_return && m.due_return < curDate()));
  const done = ts.filter(t => t.status === "完成").length;
  const pct = ts.length ? Math.round(done / ts.length * 100) : 0;
  const tab = UI.projTab;

  const tabs = '<div class="tabs">' +
    [["task", "任务", ts.length], ["kb", "知识", ks.filter(k => k.version_status === "当前有效").length], ["mat", "物资", focusMats.length], ["log", "日志", ls.length], ["info", "项目信息", ""]]
      .map(t => '<div class="tab ' + (tab === t[0] ? "on" : "") + '" onclick="UI.projTab=\'' + t[0] + '\';render()">' + t[1] + (t[2] !== "" ? '<span class="n">' + t[2] + "</span>" : "") + "</div>").join("") + "</div>";

  let body = "";
  if (tab === "task") {
    body = '<table class="dt"><thead><tr><th style="width:60px">ID</th><th>标题</th><th style="width:60px">类别</th><th style="width:76px">负责人</th><th style="width:90px">截止</th><th style="width:62px">状态</th><th style="width:70px">操作</th></tr></thead><tbody>' +
      (ts.length ? ts.map(t => '<tr><td class="id">' + esc(t.task_id) + "</td><td>" + esc(t.title) + "</td><td>" + catPill(t.category) + "</td><td>" + pill(t.owner || null) + "</td><td class=\"t-date\">" + pill(t.due_date || null) + "</td><td>" + pill(t.status) + '</td><td><button class="btn xs ghost" onclick="taskForm(\'' + t.task_id + '\')">编辑</button></td></tr>').join("")
        : '<tr><td colspan="7">' + empty("该项目暂无任务", "到任务中心新建并选择本项目") + "</td></tr>") + "</tbody></table>";
  } else if (tab === "kb") {
    body = '<table class="dt"><thead><tr><th style="width:88px">编号</th><th>标题</th><th style="width:80px">分类</th><th style="width:80px">状态</th><th style="width:78px">操作</th></tr></thead><tbody>' +
      (ks.length ? ks.map(k => '<tr><td class="id">' + esc(k.kb_id) + "@" + esc(k.version) + "</td><td>" + esc(k.title) + "</td><td>" + esc(k.category) + "</td><td>" + pill(k.version_status) + '</td><td><button class="btn xs ghost" onclick="kbDetail(\'' + k.kb_id + '\')">版本链</button></td></tr>').join("")
        : '<tr><td colspan="5">' + empty("该项目暂无知识条目", "") + "</td></tr>") + "</tbody></table>";
  } else if (tab === "mat") {
    body = '<div class="pb"><div class="note" style="margin-bottom:10px"><span class="ni">i</span><div>物资是<b>机构共享台账</b>（不按项目拆分）。此处仅列需关注条目：待检 ' + S.materials.filter(m => m.status === "待检").length + " 条、逾期借用 " + S.materials.filter(m => m.status === "借用中" && m.due_return && m.due_return < curDate()).length + " 条。" +
      '<a href="javascript:go(\'mats\')">→ 打开物资台账（全部 ' + S.materials.length + " 条）</a></div></div>" +
      '<table class="dt"><thead><tr><th style="width:64px">ID</th><th>名称</th><th style="width:70px">数量</th><th style="width:80px">状态</th><th style="width:96px">库位</th><th style="width:110px">关注原因</th><th style="width:86px">操作</th></tr></thead><tbody>' +
      (focusMats.length ? focusMats.map(m => '<tr class="' + (m.status === "待检" ? "warnrow" : "risk") + '"><td class="id">' + esc(m.material_id) + "</td><td>" + esc(m.name) + "</td><td>" + esc(m.qty) + esc(m.unit) + "</td><td>" + pill(m.status) +
        "</td><td>" + esc(m.location) + "</td><td>" + (m.status === "待检" ? "待检 ≠ 可用" : "逾期未还 " + esc(m.due_return)) +
        '</td><td><button class="btn xs ghost" onclick="matFocus(\'' + m.material_id + '\')">台账定位</button></td></tr>').join("")
        : '<tr><td colspan="7">' + empty("暂无待检 / 逾期物资", "台账状态健康") + "</td></tr>") + "</tbody></table></div>";
  } else if (tab === "log") {
    body = '<table class="dt"><thead><tr><th style="width:60px">ID</th><th style="width:96px">日期</th><th>内容</th><th style="width:110px">证据</th><th style="width:76px">状态</th><th style="width:70px">操作</th></tr></thead><tbody>' +
      (ls.length ? ls.map(l => '<tr><td class="id">' + esc(l.log_id) + '</td><td class="t-date">' + esc(l.date) + "</td><td>" + esc(l.content) + "</td><td class=\"mono\">" + ((l.photos || []).length ? "📷 " + l.photos.length + " 张" : "—") + "</td><td>" + pill(l.status) + '</td><td><button class="btn xs ghost" onclick="logForm(\'' + l.log_id + '\')">编辑</button></td></tr>').join("")
        : '<tr><td colspan="6">' + empty("该项目暂无日志", "") + "</td></tr>") + "</tbody></table>";
  } else {
    body = '<div class="pb"><table class="kv">' +
      "<tr><td class='k'>项目编号</td><td><b class='mono'>" + esc(p.project_id) + "</b></td></tr>" +
      "<tr><td class='k'>项目名称</td><td><b>" + esc(p.name) + "</b></td></tr>" +
      "<tr><td class='k'>项目目标</td><td>" + esc(p.goal) + "</td></tr>" +
      "<tr><td class='k'>起止日期</td><td>" + esc(p.start_date) + " ~ " + esc(p.end_date) + "</td></tr>" +
      "<tr><td class='k'>状态</td><td>" + pill(p.status) + "</td></tr>" +
      "<tr><td class='k'>完成度</td><td>" + done + " / " + ts.length + " 任务 · " + pct + "%<div class='prog' style='margin-top:6px;max-width:260px'><i style='width:" + pct + "%'></i></div></td></tr>" +
      "<tr><td class='k'>演示标识</td><td>" + (p.is_demo ? '<span class="pill gray">演示样例</span>' : '<span class="pill ok">真实记录</span>') + "</td></tr>" +
      "</table><div class='row' style='margin-top:12px'><button class='btn sm' onclick=\"projForm('" + p.project_id + "')\">编辑项目</button></div></div>";
  }

  const detail = '<div class="panel" style="margin-bottom:0"><div class="ph"><span class="dot"></span><h3>' + esc(p.project_id) + " · " + esc(p.name) + "</h3>" +
    '<span class="sub">' + esc(p.goal) + "</span>" + '<div class="tools">' + pill(p.status) + '<button class="btn sm ghost" onclick="projForm(\'' + p.project_id + '\')">编辑</button>' +
      '<button class="btn sm danger" onclick="projDel(\'' + p.project_id + '\')">删除</button></div></div>' +
    tabs + body + "</div>";

  return head_ + '<div class="split">' + list + detail + "</div>";
}

/* ================= v1.5：日志删除 / 项目删除 ================= */
function logDel(id) {
  const l = S.logs.find(x => x.log_id === id); if (!l) return;
  ask("删除日志 " + id + "？", "「" + esc(String(l.content || "").slice(0, 30)) + "…」将被移除，删除写入审计痕迹。", "确认删除",
    () => { S.logs = S.logs.filter(x => x.log_id !== id); commit("删除日志", id, String(l.content || "").slice(0, 24)); toast("已删除 " + id); }, true);
}
function projDel(id) {
  const p = S.projects.find(x => x.project_id === id); if (!p) return;
  const nt = (S.tasks || []).filter(t => t.project_id === id).length,
        nl = (S.logs || []).filter(l => l.project_id === id).length,
        nk = (S.kb || []).filter(k => k.project_id === id).length;
  if (nt || nl || nk) return toast("项目仍关联 任务 " + nt + " / 日志 " + nl + " / 知识 " + nk + "，请先处理关联数据再删除");
  ask("删除项目 " + id + "？", "「" + esc(p.name) + "」将被移除，删除写入审计痕迹。", "确认删除",
    () => { S.projects = S.projects.filter(x => x.project_id !== id); commit("删除项目", id, p.name); toast("已删除 " + id); }, true);
}
function projForm(id) {
  const p = S.projects.find(x => x.project_id === id) || null;
  const body = '<div class="form">' +
    '<div class="fld"><label>项目分类 <span class="req">*</span><span class="hint">编号按分类自动编</span></label>' +
    sel("p_cat", PROJ_CATS.map(c => [c[1], c[1] + "（" + c[0] + "）"]), p ? (p.category || guessProjCat(p)) : "队务", "") + "</div>" +
    '<div class="fld"><label>项目编号 <span class="req">*</span></label><input class="inp" id="p_id" value="' + esc(p ? p.project_id : "保存时按分类自动编号") + '"' + (p ? " readonly" : " readonly") + " style=\"background:#F5F5F1\"></div>" +
    '<div class="fld"><label>状态</label>' + sel("p_st", ["未开始", "进行中", "已完成", "已归档"], p ? p.status : "进行中", "") + "</div>" +
    '<div class="fld full"><label>项目名称 <span class="req">*</span></label><input class="inp" id="p_name" value="' + esc(p ? p.name : "") + '"><div class="err" id="e_pname">名称必填</div></div>' +
    '<div class="fld full"><label>项目目标</label><textarea id="p_goal">' + esc(p ? p.goal : "") + "</textarea></div>" +
    '<div class="fld"><label>开始日期</label><input class="inp" type="date" id="p_s" value="' + esc(p ? p.start_date : curDate()) + '"></div>' +
    '<div class="fld"><label>结束日期</label><input class="inp" type="date" id="p_e" value="' + esc(p ? p.end_date : curDate()) + '"></div>' +
    "</div>" +
    '<div class="note gray" style="margin-top:12px"><span class="ni">i</span><div>编号规则：P-分类码-序号（如 P-PX-01）。改分类会按新分类重新编号，并同步任务 / 知识 / 资料 / 日志的引用。</div></div>';
  drawer(p ? "编辑项目 " + esc(p.project_id) : "新建项目", "项目是任务、知识、日志的归属维度；物资为共享台账不挂项目",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="projSave(' + (p ? "'" + p.project_id + "'" : "null") + ')">' + (p ? "保存" : "创建") + "</button>");
}
function projSave(id) { if(!need("projects","edit")) return;
  const name = $("#p_name").value.trim();
  if (!name) { document.getElementById("p_name").closest(".fld").classList.add("bad"); return; }
  const cat = $("#p_cat").value;
  if (id) {
    const p = S.projects.find(x => x.project_id === id);
    const oldId = id, oldCat = p.category;
    p.name = name; p.goal = $("#p_goal").value.trim(); p.start_date = $("#p_s").value; p.end_date = $("#p_e").value;
    p.status = $("#p_st").value; p.category = cat; p.updated_at = nowStr();
    if (cat !== oldCat) {
      const nid = nextProjId(cat);
      ["tasks", "kb", "res", "logs"].forEach(k => (S[k] || []).forEach(x => { if (x.project_id === oldId) x.project_id = nid; }));
      p.project_id = nid; UI.proj = nid;
      commit("项目改分类", name, oldId + " → " + nid + "（" + cat + "）");
      toast("已改分类并重新编号为 " + nid);
    } else {
      commit("编辑项目", id, name); toast("已保存");
    }
  } else {
    const nid = nextProjId(cat);
    S.projects.push({ project_id: nid, name, category: cat, goal: $("#p_goal").value.trim(), start_date: $("#p_s").value,
      end_date: $("#p_e").value, status: $("#p_st").value, is_demo: 0, updated_at: nowStr() });
    UI.proj = nid;
    commit("新建项目", nid, name + "（" + cat + "）"); toast("已创建项目 " + nid);
  }
  closeDrawer();
}
function matFocus(mid) { FILT.mats.q = mid; FILT.mats.status = ""; FILT.mats.cat = ""; UI.matTab = "all"; go("mats"); toast("已在台账定位 " + mid); }

/* ================= 04 知识库 ================= */
function vKB() {
  const tab = UI.kbTab, F = FILT.kb;
  const head_ = head("FR-04 · Knowledge", "04", "知识库",
    "KB 队务知识 · RES 项目资料 · <b>PRO 专业标准库（环球计划 / Sphere / CHS 四份原件 7815 条页级索引，前台支持全文检索）</b> · 版本管理 · 来源路径 · 空结果标「待补充」禁止编造",
    tab === "kb" ? '<button class="btn" onclick="kbNew()">＋ 新建条目</button>'
      : '<button class="btn ghost" onclick="resForm()">＋ 新增资料</button>');

  const tabs = '<div class="tabs">' +
    '<div class="tab ' + (tab === "kb" ? "on" : "") + '" onclick="UI.kbTab=\'kb\';render()">知识条目 KB<span class="n">' + S.kb.length + " 版本</span></div>" +
    '<div class="tab ' + (tab === "res" ? "on" : "") + '" onclick="UI.kbTab=\'res\';render()">项目资料 RES<span class="n">' + S.res.length + "</span></div>" +
    '<div class="tab ' + (tab === "pro" ? "on" : "") + '" onclick="UI.kbTab=\'pro\';render()">专业标准库 PRO<span class="n">4 原件</span></div>' +
    "</div>";

  let body = "";
  if (tab === "pro") {
    const pro = [
      ["SP18-ZH", "环球计划 2018 中文版", "../prodocs/环球计划2018中文版最终版.pdf", "436 页级索引 · 453 页"],
      ["SP18-EN", "Sphere 手册 2018 英文版", "../prodocs/Sphere-Handbook-2018-EN.pdf", "445 页级索引 · 458 页"],
      ["CHS24-EN", "CHS 2024 英文版", "../prodocs/ENG_CHS_2024.pdf", "20 页级索引 · 20 页"],
      ["SP18-JSON", "Sphere 双语结构化 v2（53 标准）", "../prodocs/环球计划2018中文版最终版.pdf", "6914 结构化条目 · 引用需回核原 PDF"]
    ];
    body = '<div class="note" style="margin-bottom:12px"><span class="ni">i</span><div>专业标准库为<b>只读检索库</b>：数据文件 data/prokb.json（7815 条）随服务同源加载，不写入业务数据；前台「知识库」页支持跨四份原件正文检索、片段高亮与「打开原件 PDF 对应页」。Sphere 2018 共 <b>53 个最低标准</b>（供水 / 食物保障与营养 / 住所与安置 / 医疗卫生四大章），前台提供标准目录树点击直达检索。</div></div>' +
      '<table class="dt"><thead><tr><th style="width:110px">来源编号</th><th>原件</th><th style="width:280px">索引规模</th><th style="width:150px">原文入口</th></tr></thead><tbody>' +
      pro.map(p => '<tr><td class="id">' + p[0] + '</td><td class="t-title">' + esc(p[1]) + "</td><td>" + esc(p[3]) + '</td><td><a class="btn sm ghost" href="' + p[2] + '" target="_blank">📄 打开原件</a></td></tr>').join("") +
      "</tbody></table>";
  } else if (tab === "kb") {
    /* 按 kb_id 聚合：当前版 + 历史版本 */
    const groups = {};
    S.kb.forEach(k => { (groups[k.kb_id] = groups[k.kb_id] || []).push(k); });
    let list = Object.keys(groups).map(id => {
      const vs = groups[id].sort((a, b) => b.version.localeCompare(a.version));
      const cur = vs.find(v => v.version_status === "当前有效") || vs[0];
      return { id, cur, vs };
    });
    if (F.q) { const q = F.q.toLowerCase(); list = list.filter(x => (x.id + " " + x.cur.title + " " + x.cur.body).toLowerCase().includes(q)); }
    if (F.cat) list = list.filter(x => x.cur.category === F.cat);
    list.sort((a, b) => a.id.localeCompare(b.id));

    const bar = '<div class="tbar">' +
      '<input class="inp search w200" id="kq" placeholder="按编号 / 标题 / 正文搜索" value="' + esc(F.q) + '" oninput="onKbQ(this.value)">' +
      sel("kcat", [["", "全部分类"], "培训管理", "物资管理", "队务管理", "复盘与报告", "资料归档", "AI使用"], F.cat, "onKbCat(this.value)") +
      '<span class="grow"></span><span class="mini">共 ' + list.length + ' 个条目 · ' + S.kb.length + ' 个版本</span>' +
      '<button class="btn sm ghost" onclick="FILT.kb.q=\'\';FILT.kb.cat=\'\';render()">重置</button></div>';

    body = bar + '<table class="dt"><thead><tr><th style="width:84px">编号</th><th>标题</th><th style="width:76px">分类</th><th style="width:96px">当前版本</th>' +
      '<th style="width:70px">版本数</th><th style="width:270px">来源路径</th><th style="width:96px">关联项目</th><th style="width:168px">操作</th></tr></thead><tbody>' +
      (list.length ? list.map(x => '<tr>' +
        '<td class="id">' + esc(x.id) + "</td>" +
        '<td class="t-title">' + esc(x.cur.title) + "</td>" +
        "<td>" + esc(x.cur.category) + "</td>" +
        "<td>" + pill(x.cur.version + " · " + x.cur.version_status, x.cur.version_status === "当前有效" ? "ok" : "gray") + "</td>" +
        '<td class="num">' + x.vs.length + "</td>" +
        '<td class="mono" style="font-size:11px;color:#6C6B65">' + esc(x.cur.source) + "</td>" +
        "<td>" + esc(x.cur.project_id || "—") + "</td>" +
        '<td><div class="rowacts"><button class="btn xs ghost" onclick="kbDetail(\'' + x.id + '\')">版本链</button>' +
        '<button class="btn xs ghost" onclick="kbEdit(\'' + x.id + '\')">编辑</button>' +
        '<button class="btn xs soft" onclick="kbUpgrade(\'' + x.id + '\')">发布新版</button></div></td></tr>').join("")
        : '<tr><td colspan="8">' + empty("无匹配条目", "换个关键词，或检查是否只命中历史版本") + "</td></tr>") + "</tbody></table>";

    body = '<div class="panel">' + '<div class="ph"><span class="dot"></span><h3>知识条目</h3><span class="sub">默认展示当前有效版本，历史版本可查</span>' +
      '<div class="tools"><span class="pill info">正文检索 · 内存匹配</span></div></div>' + body + "</div>" +
      '<div class="panel"><div class="ph"><span class="dot"></span><h3>检索可用性自检</h3><span class="sub">验收动作：搜「先登记」应命中 KB02@v2 片段</span></div>' +
      '<div class="pb"><div class="row"><input class="inp w200" id="kbtest" placeholder="输入关键词，如：先登记" value="先登记">' +
      '<button class="btn sm" onclick="kbSearchTest(\'inline\')">检索</button><span class="mini">空结果会如实标「待补充」，不生成内容</span></div>' +
      '<div id="kbresult" style="margin-top:9px"></div></div></div>';
  } else {
    body = '<div class="panel"><div class="ph"><span class="dot"></span><h3>项目资料（RES）</h3><span class="sub">与 KB 分开编号 · 正文来自分发包 04_资料索引.csv</span></div>' +
      '<table class="dt"><thead><tr><th style="width:80px">编号</th><th>标题</th><th style="width:86px">分类</th><th style="width:250px">来源路径</th><th style="width:80px">关联项目</th><th style="width:130px">操作</th></tr></thead><tbody>' +
      (S.res.length ? S.res.map(r => '<tr><td class="id">' + esc(r.res_id) + "</td><td>" + esc(r.title) + "</td><td>" + esc(r.category) + "</td>" +
        '<td class="mono" style="font-size:11px;color:#6C6B65">' + esc(r.source) + "</td><td>" + esc(r.project_id || "—") + "</td>" +
        '<td><div class="rowacts"><button class="btn xs ghost" onclick="resView(\'' + r.res_id + '\')">正文</button><button class="btn xs ghost" onclick="resForm(\'' + r.res_id + '\')">编辑</button></div></td></tr>').join("")
        : '<tr><td colspan="6">' + empty("暂无项目资料", "点右上角新增") + "</td></tr>") + "</tbody></table></div>";
  }
  return head_ + '<div class="panel" style="padding:0;border:0;box-shadow:none;background:transparent">' + tabs + "</div>" + body;
}

function onKbQ(v) { FILT.kb.q = v; deferRender("kq"); }
function onKbCat(v) { FILT.kb.cat = v; render(); }

function kbDetail(id) {
  const vs = S.kb.filter(k => k.kb_id === id).sort((a, b) => b.version.localeCompare(a.version));
  const body = '<div class="tl">' + vs.map(v => '<div class="it ' + (v.version_status === "当前有效" ? "ok" : "") + '">' +
    '<div class="t">' + esc(v.version) + " · " + esc(v.version_status) + " · " + esc(v.source) + "</div>" +
    '<div class="d"><b>' + esc(v.title) + "</b><div style=\"margin-top:4px;color:#33322C;font-size:12px;line-height:1.8\">" + esc(v.body) + "</div>" +
    '<div class="row" style="margin-top:7px;gap:6px">' +
    (v.version_status === "历史" ? '<button class="btn xs ghost" onclick="kbSetCurrent(\'' + v.kb_id + '\',\'' + v.version + '\')">设为当前有效</button>' : "") +
    '<button class="btn xs ghost" onclick="kbEditVersion(\'' + v.kb_id + '\',\'' + v.version + '\')">编辑正文</button>' +
    '<button class="btn xs ghost" onclick="kbUpgrade(\'' + v.kb_id + '\')">基于此发布新版</button>' +
    "</div></div></div>").join("") + "</div>" +
    '<div class="note gray" style="margin-top:10px"><span class="ni">i</span><div>KB 与 RES 分开编号，不混用；历史版本只在显式查看时出现，默认检索只命中当前有效版本。</div></div>';
  drawer("版本链 · " + esc(id), vs.length + " 个版本（当前 " + esc((vs.find(v => v.version_status === "当前有效") || {}).version || "—") + "）",
    body, '<button class="btn ghost" onclick="closeDrawer()">关闭</button><button class="btn" onclick="kbUpgrade(\'' + id + '\')">发布新版本</button>');
}

function kbEdit(id) {
  const k = S.kb.find(x => x.kb_id === id && x.version_status === "当前有效") || S.kb.find(x => x.kb_id === id);
  kbEditVersion(k.kb_id, k.version);
}
function kbEditVersion(id, ver) {
  const k = S.kb.find(x => x.kb_id === id && x.version === ver);
  const body = '<div class="form">' +
    '<div class="fld"><label>编号</label><input class="inp" value="' + esc(k.kb_id) + '@' + esc(k.version) + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld"><label>分类</label>' + sel("k_cat", ["培训管理", "物资管理", "队务管理", "复盘与报告", "资料归档", "AI使用"], k.category, "") + "</div>" +
    '<div class="fld full"><label>标题 <span class="req">*</span></label><input class="inp" id="k_title" value="' + esc(k.title) + '"><div class="err" id="e_kt">标题必填</div></div>' +
    '<div class="fld full"><label>正文（检索对象）</label><textarea id="k_body" style="min-height:140px">' + esc(k.body) + "</textarea></div>" +
    '<div class="fld full"><label>来源路径</label><input class="inp" id="k_src" value="' + esc(k.source) + '"></div>' +
    '<div class="fld"><label>关联项目</label>' + sel("k_proj", S.projects.map(p => [p.project_id, p.project_id + " " + p.name]), k.project_id, "") + "</div>" +
    "</div>";
  drawer("编辑正文 · " + esc(k.kb_id) + "@" + esc(k.version), "直接修改当前版本正文会覆盖原文；如需保留旧版请用「发布新版本」",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="kbSaveEdit(\'' + k.kb_id + '\',\'' + k.version + '\')">保存</button>');
}
function kbSaveEdit(id, ver) { if(!need("kb","edit")) return;
  const k = S.kb.find(x => x.kb_id === id && x.version === ver);
  const title = $("#k_title").value.trim();
  if (!title) { document.getElementById("k_title").closest(".fld").classList.add("bad"); return; }
  const body = $("#k_body").value.trim();
  Object.assign(k, { title, body, category: $("#k_cat").value, source: $("#k_src").value.trim(), project_id: $("#k_proj").value });
  commit("编辑知识正文", id + "@" + ver, title + " · 正文 " + body.length + " 字");
  closeDrawer(); toast("已保存 " + id + "@" + ver);
}

function kbUpgrade(id) {
  const cur = S.kb.filter(k => k.kb_id === id).sort((a, b) => b.version.localeCompare(a.version))[0];
  const nextV = "v" + (num(cur.version.replace("v", "")) + 1);
  const body = '<div class="form">' +
    '<div class="sect">新版本</div>' +
    '<div class="fld"><label>编号</label><input class="inp" value="' + esc(id) + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld"><label>版本号</label><input class="inp" value="' + nextV + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld full"><label>标题</label><input class="inp" id="u_title" value="' + esc(cur.title) + '"></div>' +
    '<div class="fld full"><label>新版正文 <span class="req">*</span><span class="hint">写清新增规则，便于引用时核对</span></label>' +
    '<textarea id="u_body" style="min-height:150px">' + esc(cur.body) + "</textarea></div>" +
    '<div class="fld full"><label>来源文件</label><input class="inp" id="u_src" value="' + esc(cur.source.replace(/\.(\w+)$/, "_" + nextV + ".$1")) + '"></div>' +
    '<div class="fld"><label>分类</label>' + sel("u_cat", ["培训管理", "物资管理", "队务管理", "复盘与报告", "资料归档", "AI使用"], cur.category, "") + "</div>" +
    '<div class="fld"><label>关联项目</label>' + sel("u_proj", S.projects.map(p => [p.project_id, p.project_id + " " + p.name]), cur.project_id, "") + "</div>" +
    "</div>" +
    '<div class="note" style="margin-top:12px"><span class="ni">!</span><div>发布后：原当前版本自动转为「历史」（仍可查），新版本为「当前有效」，默认检索只命中新版。动作写入审计痕迹。</div></div>';
  drawer("发布新版本 · " + esc(id) + " → " + nextV, "当前版本 " + esc(cur.version) + " 将转为历史版本",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="kbUpgradeSave(\'' + id + '\',\'' + nextV + '\')">发布并设为当前</button>');
}
function kbUpgradeSave(id, nextV) { if(!need("kb","edit")) return;
  const cur = S.kb.filter(k => k.kb_id === id).sort((a, b) => b.version.localeCompare(a.version))[0];
  const body = $("#u_body").value.trim();
  if (!body) { toast("新版正文不能为空"); return; }
  S.kb.forEach(k => { if (k.kb_id === id) k.version_status = "历史"; });
  S.kb.push({
    kb_id: id, version: nextV, version_status: "当前有效", category: $("#u_cat").value,
    title: $("#u_title").value.trim() || cur.title, body, source: $("#u_src").value.trim(),
    project_id: $("#u_proj").value, is_demo: cur.is_demo
  });
  commit("发布知识新版本", id + "@" + nextV, "原 " + cur.version + " 转为历史；默认检索切换至新版");
  closeDrawer(); toast("已发布 " + id + "@" + nextV + "，旧版转为历史");
}
function kbSetCurrent(id, ver) { if(!need("kb","admin")) return;
  S.kb.forEach(k => { if (k.kb_id === id) k.version_status = (k.version === ver ? "当前有效" : "历史"); });
  commit("切换当前版本", id + "@" + ver, "版本状态调整");
  closeDrawer(); toast("已将 " + id + "@" + ver + " 设为当前有效");
}

function kbNew() {
  const nid = "KB" + pad(S.kb.length ? Math.max(...S.kb.map(k => num(k.kb_id.replace(/\D/g, "")))) + 1 : 1);
  const body = '<div class="form">' +
    '<div class="fld"><label>编号</label><input class="inp" id="n_id" value="' + nid + '"><div class="err" id="e_nid">编号已存在</div></div>' +
    '<div class="fld"><label>分类</label>' + sel("n_cat", ["培训管理", "物资管理", "队务管理", "复盘与报告", "资料归档", "AI使用"], "队务", "") + "</div>" +
    '<div class="fld full"><label>标题 <span class="req">*</span></label><input class="inp" id="n_title" placeholder="例：装备保养周期"><div class="err" id="e_nt">标题必填</div></div>' +
    '<div class="fld full"><label>正文 <span class="req">*</span></label><textarea id="n_body" style="min-height:140px" placeholder="正文是检索对象，请按段落写清规则"></textarea></div>' +
    '<div class="fld full"><label>来源路径</label><input class="inp" id="n_src" value="docs/KB_' + "新增条目.docx" + '"></div>' +
    '<div class="fld"><label>关联项目</label>' + sel("n_proj", S.projects.map(p => [p.project_id, p.project_id + " " + p.name]), S.projects[0].project_id, "") + "</div>" +
    "</div>";
  drawer("新建知识条目", "新条目以 v1 当前有效状态入库",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="kbNewSave()">创建</button>');
}
function kbNewSave() { if(!need("kb","edit")) return;
  const id = $("#n_id").value.trim(), title = $("#n_title").value.trim(), body = $("#n_body").value.trim();
  if (!ID_RE.test(id) || S.kb.some(k => k.kb_id === id)) { document.getElementById("n_id").closest(".fld").classList.add("bad"); toast("编号非法或已存在"); return; }
  if (!title) { document.getElementById("n_title").closest(".fld").classList.add("bad"); return; }
  if (!body) { toast("正文不能为空"); return; }
  S.kb.push({ kb_id: id, version: "v1", version_status: "当前有效", category: $("#n_cat").value, title, body, source: $("#n_src").value.trim(), project_id: $("#n_proj").value, is_demo: 1 });
  commit("新建知识条目", id + "@v1", title);
  closeDrawer(); toast("已创建 " + id + "@v1");
}

function kbSearchTest(inline) {
  const q = inline ? $("#kbtest").value.trim() : (FILT.kb.q || "");
  if (!q) { toast("请输入检索关键词"); return; }
  const pool = S.kb.filter(k => k.version_status === "当前有效").map(k => ({ code: k.kb_id + "@" + k.version, ...k }))
    .concat(S.res.map(r => ({ code: r.res_id, ...r, version: "v1" })));
  const hits = pool.filter(x => (x.body + x.title).includes(q));
  const box = inline ? $("#kbresult") : null;
  const html = hits.length
    ? hits.map(h => {
      const body = h.body, i = body.indexOf(q);
      const pre = body.slice(Math.max(0, i - 34), i), post = body.slice(i + q.length, i + q.length + 46);
      return '<div style="border:1px solid var(--line);border-radius:9px;padding:9px 11px;margin-bottom:7px;background:#FCFCFA">' +
        '<div class="row" style="gap:7px;margin-bottom:3px"><b class="mono" style="color:var(--brand-d)">' + esc(h.code) + "</b>" + pill("当前有效") +
        '<span class="mini">' + esc(h.title) + "</span><span class=\"grow\"></span><span class=\"mini mono\">" + esc(h.source) + "</span></div>" +
        '<div style="font-size:12px;line-height:1.85;color:#33322C">…' + esc(pre) + '<span class="hl">' + esc(q) + "</span>" + esc(post) + "…</div></div>";
    }).join("")
    : '<div class="empty"><b>未命中 · 命中条目待补充</b>按 SRS FR-04：空结果必须如实提示「待补充」，不得编造内容</div>';
  if (box) { box.innerHTML = html; }
  else {
    drawer("检索测试 · " + esc(q), "检索池：KB 当前有效版本 " + S.kb.filter(k => k.version_status === "当前有效").length + " 条 + RES " + S.res.length + " 条（历史版本不参与）",
      html + '<div class="note gray" style="margin-top:10px"><span class="ni">i</span><div>命中片段带编号 + 版本 + 来源路径，可直接回查原文件；默认只命中当前有效版本。</div></div>',
      '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
  }
  trace("检索知识库", q, "命中 " + hits.length + " 条"); saveS();
}

function resForm(id) {
  const r = S.res.find(x => x.res_id === id) || null;
  const body = '<div class="form">' +
    '<div class="fld"><label>编号</label><input class="inp" id="r_id" value="' + esc(r ? r.res_id : "RES" + pad(S.res.length + 1)) + '"' + (r ? " readonly" : "") + "></div>" +
    '<div class="fld"><label>关联项目</label>' + sel("r_proj", S.projects.map(p => [p.project_id, p.project_id + " " + p.name]), r ? r.project_id : S.projects[0].project_id, "") + "</div>" +
    '<div class="fld full"><label>标题 <span class="req">*</span></label><input class="inp" id="r_title" value="' + esc(r ? r.title : "") + '"></div>' +
    '<div class="fld full"><label>正文</label><textarea id="r_body" style="min-height:140px">' + esc(r ? r.body : "") + "</textarea></div>" +
    '<div class="fld full"><label>来源路径</label><input class="inp" id="r_src" value="' + esc(r ? r.source : "docs/RES_新增.md") + '"></div></div>';
  drawer(r ? "编辑专业资料 " + esc(r.res_id) : "新增专业资料", "RES 与 KB 分开编号，检索时同池但来源独立",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="resSave(' + (r ? "'" + r.res_id + "'" : "null") + ')">保存</button>');
}
function resSave(id) {
  const title = $("#r_title").value.trim();
  if (!title) { toast("标题必填"); return; }
  const patch = { res_id: $("#r_id").value.trim(), title, body: $("#r_body").value.trim(), source: $("#r_src").value.trim(), project_id: $("#r_proj").value, category: "专业资料", is_demo: 1 };
  if (id) { Object.assign(S.res.find(x => x.res_id === id), patch); commit("编辑专业资料", id, title); }
  else { S.res.push(patch); commit("新增专业资料", patch.res_id, title); }
  closeDrawer(); toast("已保存");
}
function resView(id) {
  const r = S.res.find(x => x.res_id === id);
  drawer(r.res_id + " · " + esc(r.title), "来源：" + esc(r.source) + " · 关联 " + esc(r.project_id),
    '<div style="font-size:12.8px;line-height:1.95;color:#33322C">' + esc(r.body) + "</div>",
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}
