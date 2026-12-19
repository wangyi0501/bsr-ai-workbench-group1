/* ============================================================
   后台管理 · 视图层（三）设置与备份 / 审计痕迹 + 路由表 + 启动
   ============================================================ */
"use strict";

/* ================= 09 设置与备份 ================= */
function vSettings() {
  const T = UI.setTab;
  const head_ = head("FR-09 · Settings", "09", "设置与备份",
    "运行环境 / 业务时区 / 数据与资料位置 / 最近操作结果 · <b>备份覆盖数据库与关联资料</b>（导出 CSV 不得冒充完整备份）· 恢复先预检再落盘 · 清理样例前列出影响范围并需确认，只删样例不删用户记录",
    '<button class="btn" onclick="backupNow()">＋ 立即备份</button>');

  const tabs = '<div class="tabs">' +
    [["env", "运行环境与备份"], ["clean", "清理与版本记录"], ["dict", "数据字典（12 表）"]]
      .map(t => '<div class="tab ' + (T === t[0] ? "on" : "") + '" onclick="UI.setTab=\'' + t[0] + '\';render()">' + t[1] + "</div>").join("") + "</div>";

  let body = "";
  if (T === "env") {
    const backups = (S.backups || []).slice().sort((a, b) => b.at.localeCompare(a.at));
    body = '<div class="panel">' + tabs + '<div class="pb">' +
      '<div class="g2"><div>' +
      '<div class="sec-title first">运行环境</div>' +
      '<table class="kv">' +
      "<tr><td class='k'>系统形态</td><td>后台管理（Web）+ 前台小程序原型 · 同一数据源</td></tr>" +
      "<tr><td class='k'>运行时</td><td>原型：浏览器 + localStorage；正式版：Node.js 22 内置 http + node:sqlite（零依赖）</td></tr>" +
      "<tr><td class='k'>数据位置</td><td>浏览器本地键 <code class='mono'>" + LS_KEY + "</code><br><span class='mini'>正式版：data/workbench.db（journal_mode=TRUNCATE，断电可恢复）</span></td></tr>" +
      "<tr><td class='k'>资料位置</td><td><code class='mono'>docs/</code> · KB 6 条目 / 7 版本 + RES 4 份</td></tr>" +
      "<tr><td class='k'>备份位置</td><td>浏览器本地备份区（可导出 JSON 到本机）· 正式版：backups/</td></tr>" +
      "<tr><td class='k'>业务时区</td><td>Asia/Shanghai（GMT+8）· 演示日期 " + esc(S.demoDate || "系统当日") + "</td></tr>" +
      "<tr><td class='k'>版本</td><td>后台 v1.6 · 前台原型 v1.8 · 统一入口 v1.3 · SRS v1.2.0</td></tr>" +
      "<tr><td class='k'>当前身份</td><td><b>" + esc(whoName()) + "</b> · " + esc(whoRole()) + "（" + esc(ME ? ME.account : "—") + "）</td></tr>" +
      "</table></div>" +
      '<div><div class="sec-title first">数据量</div>' +
      '<table class="kv">' +
      "<tr><td class='k'>任务</td><td><b>" + S.tasks.length + "</b> 条（含考核 " + S.tasks.filter(t => t.category === "考核").length + "）</td></tr>" +
      "<tr><td class='k'>物资</td><td><b>" + S.materials.length + "</b> 条 · 变更历史 " + S.mhistory.length + " 条</td></tr>" +
      "<tr><td class='k'>知识 / 资料</td><td><b>" + S.kb.length + "</b> 个版本 · RES " + S.res.length + " 份</td></tr>" +
      "<tr><td class='k'>日志</td><td><b>" + S.logs.length + "</b> 条（草稿 " + S.logs.filter(l => l.status === "草稿").length + "）</td></tr>" +
      "<tr><td class='k'>任务包 / 报告</td><td><b>" + (S.packs || []).length + "</b> / " + (S.reports || []).length + "</td></tr>" +
      "<tr><td class='k'>导入批次</td><td><b>" + (S.batches || []).length + "</b></td></tr>" +
      "<tr><td class='k'>审计痕迹</td><td><b>" + S.traces.length + "</b> 条（只追加，无改删通道）</td></tr>" +
      "</table></div></div></div></div>" +

      '<div class="panel"><div class="ph"><span class="dot"></span><h3>备份</h3><span class="sub">覆盖全部业务数据 + 变更历史 + 痕迹；CSV 导出不视为备份</span>' +
      '<div class="tools"><button class="btn sm" onclick="backupNow()">立即备份</button></div></div>' +
      (backups.length ? '<table class="dt"><thead><tr><th style="width:110px">备份 ID</th><th style="width:150px">时间</th><th style="width:80px">操作人</th><th>内容</th><th style="width:80px">大小</th><th style="width:210px">操作</th></tr></thead><tbody>' +
        backups.map(b => '<tr><td class="id">' + esc(b.backup_id) + '</td><td class="t-date">' + esc(b.at) + "</td><td>" + esc(b.by) + "</td>" +
          "<td>" + esc(b.summary) + "</td><td class='num'>" + b.size + " KB</td>" +
          '<td><div class="rowacts"><button class="btn xs ghost" onclick="backupDownload(\'' + b.backup_id + '\')">下载</button>' +
          '<button class="btn xs soft" onclick="restorePreview(\'' + b.backup_id + '\')">恢复</button>' +
          '<button class="btn xs danger" onclick="backupDel(\'' + b.backup_id + '\')">删除</button></div></td></tr>').join("") + "</tbody></table>"
        : '<div class="pb">' + empty("暂无备份", "任务书红线：导出 CSV 不得冒充完整备份；点「立即备份」生成完整快照") + "</div>") +
      '<div class="pb"><div class="note gray"><span class="ni">i</span><div>恢复采用<b>先预检、后落盘</b>：展示备份行数与当前差异，确认后才覆盖；覆盖前自动生成「恢复前快照」，保证可回退。</div></div></div></div>';
  } else if (T === "clean") {
    const demo = {
      tasks: S.tasks.filter(t => t.is_demo).length, materials: S.materials.filter(m => m.is_demo).length,
      kb: S.kb.filter(k => k.is_demo).length, res: S.res.filter(r => r.is_demo).length,
      logs: S.logs.filter(l => l.is_demo).length, projects: S.projects.filter(p => p.is_demo).length
    };
    const userRows = (S.tasks.length - demo.tasks) + (S.materials.length - demo.materials) + (S.logs.length - demo.logs);
    body = '<div class="panel">' + tabs + '<div class="pb">' +
      '<div class="g2"><div>' +
      '<div class="sec-title first">清理演示样例（只删样例，不删用户验收记录）</div>' +
      '<table class="kv">' +
      "<tr><td class='k'>项目</td><td>" + demo.projects + " 条将被清理</td></tr>" +
      "<tr><td class='k'>任务</td><td>" + demo.tasks + " 条将被清理</td></tr>" +
      "<tr><td class='k'>物资</td><td>" + demo.materials + " 条将被清理</td></tr>" +
      "<tr><td class='k'>知识 / 资料</td><td>" + demo.kb + " 个版本 / " + demo.res + " 份将被清理</td></tr>" +
      "<tr><td class='k'>日志</td><td>" + demo.logs + " 条将被清理</td></tr>" +
      "<tr><td class='k'>用户记录</td><td><b style='color:var(--teal)'>" + userRows + " 条保留</b>（is_demo=0）</td></tr>" +
      "</table>" +
      '<div class="note bad" style="margin-top:10px"><span class="ni">!</span><div>清理前会自动生成快照；清理只删 <b>is_demo=1</b> 的记录，用户自己新建的验收记录不受影响。重开后样例不会自动回灌。</div></div>' +
      '<div class="row" style="margin-top:12px"><input class="inp w160" id="purgeWord" placeholder="输入「清理」确认"><button class="btn danger" onclick="purgeDemo()">执行清理</button></div>' +
      '<div class="mini" style="margin-top:6px">提示：演示环境建议保留样例，交付验收时再按需清理。</div></div>' +
      '<div><div class="sec-title first">数据维护</div>' +
      '<div class="row" style="margin-bottom:8px"><button class="btn ghost sm" onclick="backupNow()">生成快照</button>' +
      '<button class="btn ghost sm" onclick="exportAll()">导出全量 JSON</button>' +
      '<button class="btn ghost sm" onclick="resetDemo()">还原演示初始态</button></div>' +
      '<table class="kv">' +
      "<tr><td class='k'>全量导出</td><td>含 12 张表全部字段 + 变更历史 + 痕迹，可直接作为迁移数据</td></tr>" +
      "<tr><td class='k'>还原初始态</td><td>丢弃本机全部改动，恢复 SRS 5.5 演示数据（谨慎）</td></tr>" +
      "<tr><td class='k'>自动快照</td><td>清理 / 恢复 / 导入前均自动留一份，可在备份列表回退</td></tr>" +
      "</table></div></div></div></div>" +

      '<div class="panel"><div class="ph"><span class="dot"></span><h3>版本记录</h3><span class="sub">版本号 / 变更人 / 受影响模块 / 保留数据检查 / 复核人</span>' +
      '<div class="tools"><button class="btn sm ghost" onclick="versionForm()">＋ 记录一次变更</button></div></div>' +
      '<table class="dt"><thead><tr><th style="width:74px">版本号</th><th style="width:96px">日期</th><th style="width:76px">变更人</th><th>受影响模块</th><th style="width:130px">保留数据检查</th><th style="width:70px">复核人</th><th style="width:76px">说明</th></tr></thead><tbody>' +
      ((S.versions || []).length ? S.versions.slice().reverse().map(v => '<tr><td class="id">' + esc(v.version) + '</td><td class="t-date">' + esc(v.at) + "</td><td>" + esc(v.by) + "</td>" +
        "<td>" + esc(v.modules) + "</td><td>" + pill(v.check, v.check === "通过" ? "ok" : "warn") + "</td><td>" + esc(v.reviewer || "—") + "</td>" +
        '<td><button class="btn xs ghost" onclick="versionView(\'' + v.version + '\')">查看</button></td></tr>').join("")
        : '<tr><td colspan="7">' + empty("暂无版本记录", "每次交付或结构变更后记录一条，可回退可复核") + "</td></tr>") + "</tbody></table></div>";
  } else {
    const DICT = [
      ["tasks", "task_id", "任务主表（含 category 类别、owner 负责人、due_date 截止、status 状态、is_demo）", "FR-01/02/03", S.tasks.length],
      ["projects", "project_id", "项目主表（name、goal、start_date、end_date、status）", "FR-03", S.projects.length],
      ["knowledge", "kb_id + version", "知识条目（version、version_status、category、body 正文、source 来源）", "FR-04", S.kb.length],
      ["resources", "resource_id", "专业资料 RES01–04，与 KB 分开编号", "FR-04", S.res.length],
      ["materials", "material_id", "物资台账（qty、unit、status、location、borrower、due_return）", "FR-05", S.materials.length],
      ["material_history", "id", "变更流水（field、old_val、new_val、at、by_who、source）", "FR-05", S.mhistory.length],
      ["logs", "log_id", "工作日志（date、project_id、task_id、content、evidence_id、status）", "FR-06", S.logs.length],
      ["ai_packs", "pack_id", "AI 任务包（title、items、cmd、result、checks、status）", "FR-07", (S.packs || []).length],
      ["reports", "report_id", "周报（pack_id、period、body、status、adopted_at）", "FR-07", (S.reports || []).length],
      ["members", "member_id", "队员档案 V001–V012（name、role）", "FR-02/05", S.members.length],
      ["import_batches", "batch_id", "导入批次（total、added、updated、conflicts、skipped）", "FR-08", (S.batches || []).length],
      ["traces", "id 自增", "操作痕迹（at、who、act、target、detail），只追加不可改删", "NFR-S8", S.traces.length]
    ];
    body = '<div class="panel">' + tabs +
      '<table class="dt"><thead><tr><th style="width:120px">表名</th><th style="width:130px">主键</th><th>说明</th><th style="width:100px">关联需求</th><th style="width:80px">当前行数</th></tr></thead><tbody>' +
      DICT.map(d => '<tr><td class="id">' + esc(d[0]) + '</td><td class="mono">' + esc(d[1]) + "</td><td>" + esc(d[2]) + "</td><td>" + esc(d[3]) + '</td><td class="num"><b>' + d[4] + "</b></td></tr>").join("") +
      "</tbody></table>" +
      '<div class="pb"><div class="note gray"><span class="ni">i</span><div>完整建表语句见交付包 <code class="mono">01_工程/server.js</code>；本页行数为浏览器本地库实时统计，与前台一致。</div></div></div></div>';
  }

  return head_ + body;
}

function backupNow() { if(!need("settings","admin")) return;
  const snap = JSON.parse(JSON.stringify(S));
  const json = JSON.stringify(snap);
  const bid = "BK" + String((S.backups || []).length + 1).padStart(3, "0");
  const size = Math.round(json.length / 1024);
  (S.backups = S.backups || []).unshift({
    backup_id: bid, at: nowStr(), by: whoName(), size,
    summary: "任务 " + S.tasks.length + " · 物资 " + S.materials.length + " · 知识 " + S.kb.length + " · 日志 " + S.logs.length + " · 痕迹 " + S.traces.length,
    data: json
  });
  commit("生成备份", bid, size + " KB · 完整快照（含变更历史与痕迹）");
  toast("备份 " + bid + " 已生成（" + size + " KB）");
}
function backupDownload(id) { if(!need("settings","admin")) return;
  const b = (S.backups || []).find(x => x.backup_id === id);
  const blob = new Blob([b.data], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "workbench_" + id + "_" + b.at.slice(0, 10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  trace("导出备份", id, b.summary); saveS();
  toast("已下载 " + id);
}
function restorePreview(id) { if(!need("settings","admin")) return;
  const b = (S.backups || []).find(x => x.backup_id === id);
  let d; try { d = JSON.parse(b.data); } catch (e) { toast("备份文件损坏"); return; }
  const rows = ["tasks", "materials", "kb", "logs", "traces"].map(k => k + " " + ((d[k] || []).length) + " 行").join(" · ");
  ask("恢复到 " + id + "？", "备份时间 " + esc(b.at) + "（" + esc(b.by) + "）<br>备份内容：" + esc(rows) +
    "<br><br>恢复会覆盖当前数据；系统将先自动生成「恢复前快照」，可再次回退。原备份与当前数据均不会被破坏。",
    "确认恢复", () => {
      backupNowSilent();
      const keepBackups = S.backups;
      S = d;
      ["res", "mhistory", "packs", "reports", "batches", "backups", "traces", "members", "versions"].forEach(k => { if (!S[k]) S[k] = []; });
      /* v1.2：老备份补种账号与角色，恢复后重新校验登录态 */
      if (!Array.isArray(S.accounts) || !S.accounts.length) S.accounts = JSON.parse(JSON.stringify(ACCOUNT_SEED));
      if (!Array.isArray(S.roles) || !S.roles.length) S.roles = JSON.parse(JSON.stringify(ROLE_SEED));
      if (!S.config) S.config = { org: "毕节市蓝天救援队 · 方片组", invite: "FD-2026", pwd_min: 6, reg_open: 1 };
      S.backups = keepBackups;
      trace("恢复备份", id, "恢复前已自动生成快照");
      meLoad();
      saveS();
      if (!ME) { showGate(); toast("已恢复，但当前登录账号已不存在，请重新登录"); return; }
      render();
      toast("已恢复到 " + id + "（原数据已留快照）");
    });
}
function backupNowSilent() {
  const json = JSON.stringify(S);
  (S.backups = S.backups || []).unshift({
    backup_id: "BK" + String((S.backups || []).length + 1).padStart(3, "0") + "-pre",
    at: nowStr(), by: whoName(), size: Math.round(json.length / 1024),
    summary: "恢复前自动快照 · 任务 " + S.tasks.length + " · 物资 " + S.materials.length, data: json
  });
  saveS();
}
function backupDel(id) { if(!need("settings","admin")) return;
  ask("删除备份 " + id + "？", "仅删除本地备份记录，不影响当前数据。", "删除", () => {
    S.backups = (S.backups || []).filter(b => b.backup_id !== id);
    commit("删除备份", id, "");
    toast("已删除备份");
  }, true);
}

function purgeDemo() { if(!need("settings","admin")) return;
  const w = $("#purgeWord").value.trim();
  if (w !== "清理") { toast("请输入「清理」二字以确认"); return; }
  const counts = {
    projects: S.projects.filter(x => x.is_demo).length, tasks: S.tasks.filter(x => x.is_demo).length,
    materials: S.materials.filter(x => x.is_demo).length, kb: S.kb.filter(x => x.is_demo).length,
    res: S.res.filter(x => x.is_demo).length, logs: S.logs.filter(x => x.is_demo).length
  };
  ask("确认清理演示样例？", "将删除：项目 " + counts.projects + " · 任务 " + counts.tasks + " · 物资 " + counts.materials +
    " · 知识 " + counts.kb + " · 资料 " + counts.res + " · 日志 " + counts.logs + "<br>用户自建记录（is_demo=0）保留；清理前自动生成快照。",
    "确认清理", () => {
      backupNowSilent();
      S.projects = S.projects.filter(x => !x.is_demo);
      S.tasks = S.tasks.filter(x => !x.is_demo);
      S.materials = S.materials.filter(x => !x.is_demo);
      S.kb = S.kb.filter(x => !x.is_demo);
      S.res = S.res.filter(x => !x.is_demo);
      S.logs = S.logs.filter(x => !x.is_demo);
      trace("清理演示样例", "全表", JSON.stringify(counts));
      saveS(); render();
      toast("演示样例已清理，用户记录保留");
    }, true);
}
function exportAll() { if(!need("settings","admin")) return;
  download("workbench_full_" + sysToday() + ".json", JSON.stringify(S, null, 1), "application/json");
  toast("已导出全量 JSON（含 12 表与痕迹）");
}
function resetDemo() { if(!need("settings","admin")) return;
  ask("还原演示初始态？", "当前浏览器内<b>全部改动将被丢弃</b>（含新建任务、导入记录）。建议先点「生成快照」。", "确认还原", () => {
    backupNowSilent();
    const keep = S.backups;
    S = seed(); S.backups = keep;
    trace("还原演示初始态", "全表", "通过设置页还原");
    saveS(); render();
    toast("已还原演示初始数据");
  }, true);
}

function versionForm() {
  const body = '<div class="form">' +
    '<div class="fld"><label>版本号 <span class="req">*</span></label><input class="inp" id="v_no" value="v1.0.4"></div>' +
    '<div class="fld"><label>变更人</label><input class="inp" value="' + esc(whoName()) + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld full"><label>受影响模块</label><input class="inp" id="v_mod" placeholder="例：任务中心 / 物资台账 / SRS 4.5"></div>' +
    '<div class="fld"><label>保留数据检查</label>' + sel("v_chk", ["通过", "待复核"], "通过", "") + "</div>" +
    '<div class="fld"><label>复核人</label><input class="inp" id="v_rev" placeholder="如：张洋"></div>' +
    '<div class="fld full"><label>说明</label><textarea id="v_note" placeholder="本次改了什么、影响哪些模块"></textarea></div>' +
    "</div>";
  drawer("记录版本变更", "对应 SRS 4.9：版本号 / 变更人 / 受影响模块 / 保留数据检查 / 复核人",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="versionSave()">保存记录</button>');
}
function versionSave() { if(!need("settings","edit")) return;
  const v = $("#v_no").value.trim();
  if (!v) { toast("版本号必填"); return; }
  (S.versions = S.versions || []).push({
    version: v, at: sysToday(), by: whoName(), modules: $("#v_mod").value.trim() || "—",
    check: $("#v_chk").value, reviewer: $("#v_rev").value.trim(), note: $("#v_note").value.trim()
  });
  commit("记录版本变更", v, $("#v_mod").value.trim());
  closeDrawer(); toast("已记录 " + v);
}
function versionView(v) {
  const x = (S.versions || []).find(y => y.version === v);
  drawer("版本 " + esc(v), esc(x.at) + " · 变更人 " + esc(x.by),
    '<table class="kv"><tr><td class="k">受影响模块</td><td>' + esc(x.modules) + "</td></tr>" +
    "<tr><td class='k'>保留数据检查</td><td>" + pill(x.check, x.check === "通过" ? "ok" : "warn") + "</td></tr>" +
    "<tr><td class='k'>复核人</td><td>" + esc(x.reviewer || "—") + "</td></tr>" +
    "<tr><td class='k'>说明</td><td>" + esc(x.note || "—") + "</td></tr></table>",
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}

/* ================= 11 审计痕迹 ================= */
function vTraces() {
  const F = FILT.traces;
  let rows = S.traces.slice();
  const acts = Array.from(new Set(S.traces.map(t => t.act)));
  if (F.act) rows = rows.filter(t => t.act === F.act);
  if (F.who) rows = rows.filter(t => t.who === F.who);
  if (F.q) { const q = F.q.toLowerCase(); rows = rows.filter(t => (t.target + t.detail + t.act).toLowerCase().includes(q)); }
  const total = rows.length, pages = Math.max(1, Math.ceil(total / F.per));
  if (F.page > pages) F.page = pages;
  const view = rows.slice((F.page - 1) * F.per, F.page * F.per);
  const people = Array.from(new Set(S.traces.map(t => t.who)));

  const head_ = head("NFR-S8 · Audit", "13", "审计痕迹",
    "所有写操作自动落痕：<b>时间 / 操作人 / 动作 / 对象 / 详情</b> 五要素齐全 · <b>只追加，无修改与删除通道</b> · 最多保留最近 500 条 · 可用于验收回查与责任追溯",
    '<button class="btn ghost" onclick="traceExport()">⭳ 导出 CSV</button>');

  return head_ +
    '<div class="stats c4">' +
    stat({ label: "痕迹总数", value: S.traces.length, foot: "上限 500 条（超出自动截尾）", pct: Math.min(100, S.traces.length / 5) }) +
    stat({ label: "今日新增", value: S.traces.filter(t => t.at.slice(0, 10) === sysToday()).length, foot: sysToday(), pct: 60 }) +
    stat({ label: "涉及操作人", value: people.length, foot: people.join(" / ") || "—", pct: people.length * 16 }) +
    stat({ label: "动作类型", value: acts.length, foot: "新增 / 编辑 / 流转 / 借用 / 校验 …", pct: 80 }) +
    "</div>" +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>痕迹流水</h3><span class="sub">按时间倒序 · 只追加</span></div>' +
    '<div class="tbar"><input class="inp search w200" id="trq" placeholder="搜索动作 / 对象 / 详情" value="' + esc(F.q) + '" oninput="FILT.traces.q=this.value;deferRender(\'trq\')">' +
    sel("tract", [["", "全部动作"]].concat(acts.map(a => [a, a])), F.act, "FILT.traces.act=this.value;FILT.traces.page=1;render()") +
    sel("trwho", [["", "全部操作人"]].concat(people.map(p => [p, p])), F.who || "", "FILT.traces.who=this.value;render()") +
    '<span class="grow"></span><span class="mini">第 ' + F.page + " / " + pages + " 页 · 共 " + total + " 条</span></div>" +
    '<table class="dt"><thead><tr><th style="width:150px">时间</th><th style="width:80px">操作人</th><th style="width:150px">动作</th><th style="width:170px">对象</th><th>详情</th></tr></thead><tbody>' +
    (view.length ? view.map(t => "<tr><td class='mono' style='font-size:11px'>" + esc(t.at) + "</td><td><b>" + esc(t.who) + "</b></td>" +
      "<td>" + pill(t.act, "brand") + "</td><td class='mono' style='font-size:11.5px;color:#6C6B65'>" + esc(t.target || "—") + "</td>" +
      "<td style='color:#33322C'>" + esc(t.detail || "") + "</td></tr>").join("")
      : '<tr><td colspan="5">' + empty("暂无痕迹", "所有写操作都会自动记录，无法手工新增或删除") + "</td></tr>") + "</tbody></table>" +
    pageN(total, F.per, F.page) + "</div>";
}

function traceExport() { if(!need("traces","admin")) return;
  const head_ = "at,who,act,target,detail";
  const body = S.traces.map(t => [t.at, t.who, t.act, t.target, t.detail].map(csvCell).join(",")).join("\r\n");
  download("traces_" + sysToday() + ".csv", head_ + "\r\n" + body);
  toast("已导出 " + S.traces.length + " 条痕迹");
}

/* ================= 路由表 ================= */
const VIEWS = {
  dash: vDash, tasks: vTasks, projects: vProjects, kb: vKB, mats: vMats,
  logs: vLogs, ai: vAI, import: vImport, members: vMembers,
  accounts: vAccounts, roles: vRoles,
  settings: vSettings, traces: vTraces
};

/* ================= 启动 ================= */
function initTopbar() {
  const d = document.getElementById("dsel");
  const dates = ["", "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30"];
  d.innerHTML = dates.map(x => '<option value="' + x + '"' + (String(S.demoDate || "") === x ? " selected" : "") + ">" + (x || "系统当日（" + sysToday() + "）") + "</option>").join("");
}

async function boot() {
  loadS();
  setupSync();
  initTopbar();
  /* v3.0：先看云端会话 —— 前台登录过的同一浏览器，点「后台」应免二次登录 */
  const c = (typeof cloudInit === "function") ? cloudInit() : null;
  if (c) {
    try {
      const { data: sess } = await c.auth.getSession();
      if (sess && sess.user) {
        const a = await cloudAdopt(sess.user);
        if (a.status === "启用" && canEnterAdminAny()) {
          ME = a;
          localStorage.setItem(AUSER_KEY, a.user_id);
          startApp();
          return;
        }
      }
    } catch (e) { console.warn("[admin cloud]", e && e.message); }
  }
  showGate();
}
function canEnterAdminAny() {
  const p = (myRole() && myRole().perms) || {};
  return Object.keys(p).some(k => p[k] === "admin");
}
function startApp() {
  hideGate();
  if (!location.hash) location.hash = "#/dash";
  render();
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeDrawer(); closeAsk(); }
  });
  document.getElementById("mask").addEventListener("click", closeDrawer);
  window.addEventListener("hashchange", () => render());
}

/* 搜索框防失焦（与前台同一套修复：debounce + 光标恢复 + 中文输入法兼容 v1.4） */
let _fr = null;
function deferRender(id) {
  const el = id ? document.getElementById(id) : null;
  if (el && el._cp) { el._pend = 1; return; }   /* 拼音组合输入中：暂不重绘，防止打断输入法 */
  _fr = el ? { id, pos: el.selectionStart } : null;
  clearTimeout(deferRender._h);
  deferRender._h = setTimeout(() => {
    render();
    if (_fr) {
      const e2 = document.getElementById(_fr.id);
      if (e2) { e2.focus(); try { e2.setSelectionRange(_fr.pos, _fr.pos); } catch (e) { } }
      _fr = null;
    }
  }, 220);
}
/* v1.4：中文输入法兼容 —— 组合输入期间挂起重绘，结束后统一刷新 */
document.addEventListener("compositionstart", e => { const t = e.target; if (t && t.id) t._cp = 1; });
document.addEventListener("compositionend", e => {
  const t = e.target;
  if (t && t._cp) { t._cp = 0; if (t._pend) { t._pend = 0; deferRender(t.id); } }
});
