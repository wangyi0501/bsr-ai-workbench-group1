/* ============================================================
   后台管理 · 视图层（四）账号与审核 / 角色与权限
   FR-10 账号与审核 · FR-11 角色与权限（v1.2 新增）
   ============================================================ */
"use strict";

/* ================= 10 账号与审核 ================= */
const ROLE_PILL = { super: "bad", captain: "brand", clerk: "info", keeper: "warn", trainer: "ok", member: "gray" };
const ACC_PILL = { "启用": "ok", "待审核": "warn", "停用": "gray", "已驳回": "gray" };

function vAccounts() {
  const F = FILT.accounts;
  let rows = (S.accounts || []).slice();
  if (F.status) rows = rows.filter(a => a.status === F.status);
  if (F.role) rows = rows.filter(a => a.role === F.role);
  if (F.q) { const q = F.q.toLowerCase(); rows = rows.filter(a => (a.user_id + a.name + a.account + a.phone + a.dept).toLowerCase().includes(q)); }

  /* v3.0：演示账号（is_demo=1）在云端不存在，不能登录也不能审核——不占待审队列 */
  const pending = (S.accounts || []).filter(a => a.status === "待审核" && a.is_demo !== 1);
  const CLOUD_MODE = (typeof CLOUD_ON !== "undefined" && CLOUD_ON);
  const addBtn = CLOUD_MODE
    ? '<button class="btn" onclick="accInvite()">＋ 邀请入队</button>'
    : '<button class="btn" onclick="accForm()">＋ 新建账号</button>';
  const head_ = head("FR-10 · Accounts", "10", "账号与审核",
    "系统登录账号全生命周期：<b>注册审核 → 启用 → 角色分配 → 停用 / 重置</b> · 注册由前台「注册入队」提交，邀请码统一发放 · 审核结果与前台实时同源 · 全部操作写入审计痕迹" +
    (CLOUD_MODE ? " · <b>已上云：账号由队员用手机号自助注册，档案与权限以云端为准</b>" : ""),
    '<button class="btn ghost" onclick="inviteRegen()">⟳ 重发邀请码</button>' +
    (CLOUD_MODE ? '<button class="btn ghost" onclick="accRefreshCloud()">⟳ 刷新云端注册</button>' : "") + addBtn);

  const stats = '<div class="stats c4">' +
    stat({ label: "账号总数", value: (S.accounts || []).length, foot: "演示 " + (S.accounts || []).filter(a => a.is_demo === 1).length + " · 自建 " + (S.accounts || []).filter(a => a.is_demo !== 1).length, pct: (S.accounts || []).length * 8 }) +
    stat({ label: "启用中", value: (S.accounts || []).filter(a => a.status === "启用").length, foot: "可正常登录前后台", pct: (S.accounts || []).length ? (S.accounts || []).filter(a => a.status === "启用").length / (S.accounts || []).length * 100 : 0 }) +
    stat({ label: "待审核", value: pending.length, tone: pending.length ? "warn" : "", foot: pending.length ? "点击下方卡片尽快处理" : "暂无待处理申请", pct: pending.length * 25 }) +
    stat({ label: "停用 / 驳回", value: (S.accounts || []).filter(a => a.status === "停用" || a.status === "已驳回").length, foot: "不可登录，档案保留", pct: 20 }) +
    "</div>";

  const pendHtml = pending.length ?
    '<div class="panel"><div class="ph"><span class="dot warn"></span><h3>待审核申请</h3><span class="sub">' + pending.length + " 条 · 前台注册提交，邀请码 " + esc(S.config.invite) + " 已校验通过</span>" +
    '<div class="tools"><span class="mini">通过后默认授予「队员」角色，可再调整</span></div></div>' +
    '<div class="pendlist">' + pending.map(a =>
      '<div class="pendcard"><div class="pl"><span class="av">' + esc((a.name || "?").slice(0, 1)) + "</span>" +
      '<div><b>' + esc(a.name) + '</b> <span class="mono mini">' + esc(a.user_id) + '</span>' +
      '<div class="mini">' + esc(a.phone) + " · " + esc(a.dept || "未分组") + " · 申请于 " + esc(a.created_at) + "</div>" +
      '<div class="mini note2">' + esc(a.note || "（无申请说明）") + "</div></div></div>" +
      '<div class="pr">' + sel("apr_" + a.user_id, (S.roles || []).slice().sort((x, y) => x.rank - y.rank).map(r => [r.key, r.name]), "member", "") +
      '<button class="btn sm" onclick="accApprove(\'' + a.user_id + '\')">✓ 通过</button>' +
      '<button class="btn sm danger" onclick="accReject(\'' + a.user_id + '\')">✕ 驳回</button></div></div>').join("") +
    "</div></div>"
    : "";

  const roleOpts = (S.roles || []).slice().sort((x, y) => x.rank - y.rank);
  return head_ + stats + pendHtml +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>账号列表</h3><span class="sub">共 ' + rows.length + " 个账号 · 角色变更立即生效（受「角色与权限」矩阵约束）</span>" +
    '<div class="tools"><input class="inp search w160" id="acq" placeholder="搜索姓名 / 账号 / 手机" value="' + esc(F.q) + '" oninput="FILT.accounts.q=this.value;deferRender(\'acq\')">' +
    sel("acst", [["", "全部状态"], ["启用", "启用"], ["待审核", "待审核"], ["停用", "停用"], ["已驳回", "已驳回"]], F.status, "FILT.accounts.status=this.value;FILT.accounts.page=1;render()") +
    sel("acrl", [["", "全部角色"]].concat(roleOpts.map(r => [r.key, r.name])), F.role, "FILT.accounts.role=this.value;FILT.accounts.page=1;render()") + "</div></div>" +
    '<table class="dt"><thead><tr><th style="width:64px">编号</th><th style="width:88px">姓名</th><th style="width:110px">登录账号</th><th style="width:118px">手机号</th>' +
    '<th style="width:136px">身份证号</th>' +
    '<th style="width:128px">角色</th><th style="width:70px">组别</th><th style="width:74px">状态</th><th style="width:140px">最近登录</th><th style="width:196px">操作</th></tr></thead><tbody>' +
    (rows.length ? rows.map(a => {
      const editable = can("accounts", "admin");
      const self = ME && ME.user_id === a.user_id;
      const seeId = canSeeId(a);
      return '<tr' + (a.status === "启用" ? "" : ' style="opacity:.62"') + '><td class="id">' + esc(a.user_id) + "</td>" +
        '<td><b>' + esc(a.name) + "</b>" + (self ? ' <span class="mini" style="color:var(--brand)">（我）</span>' : "") +
        (a.is_demo === 1 ? ' <span class="mini" title="原型演示账号，云端不存在，无法登录">演示</span>' : "") + "</td>" +
        '<td class="mono" style="font-size:11.5px">' + esc(a.account) + "</td>" +
        '<td class="mono" style="font-size:11.5px">' + esc(a.phone) + "</td>" +
        '<td class="mono" style="font-size:11px">' + (seeId ? (a.idcard ? esc(a.idcard) : '<span class="tbd">待录入</span>') : '<span class="mini" title="仅管理员及本人可见">🔒 私密</span>') + "</td>" +
        '<td>' + (editable
          ? sel("rl_" + a.user_id, roleOpts.map(r => [r.key, r.name]), a.role, "accRoleSet('" + a.user_id + "',this.value)", "xs")
          : '<span class="pill ' + (ROLE_PILL[a.role] || "gray") + '">' + esc(roleOf(a).name) + "</span>") + "</td>" +
        "<td>" + esc(a.dept || "—") + "</td>" +
        '<td>' + pill(a.status, ACC_PILL[a.status] || "gray") + "</td>" +
        '<td class="mono" style="font-size:11px;color:#8B8B84">' + esc(a.last_login || "从未登录") + "</td>" +
        '<td><div class="rowacts">' +
        (editable
          ? '<button class="btn xs ghost" onclick="accForm(\'' + a.user_id + '\')">编辑</button>' +
          (a.is_demo === 1 && CLOUD_MODE
            ? '<span class="mini" style="color:#8B8B84">演示账号 · 不能登录云端</span>'
            : (self ? '<span class="mini" style="color:#8B8B84">当前身份</span>' :
              (a.status === "待审核"
                ? '<button class="btn xs" onclick="accApprove(\'' + a.user_id + '\')">通过</button><button class="btn xs danger" onclick="accReject(\'' + a.user_id + '\')">驳回</button>'
                : '<button class="btn xs ' + (a.status === "启用" ? "danger" : "") + '" onclick="accToggle(\'' + a.user_id + '\')">' + (a.status === "启用" ? "停用" : "启用") + "</button>") +
              '<button class="btn xs ghost" onclick="accResetPwd(\'' + a.user_id + '\')">重置密码</button>'))
          : '<span class="mini" style="color:#8B8B84">只读</span>') +
        "</div></td></tr>";
    }).join("") : '<tr><td colspan="10">' + empty("无匹配账号", "调整筛选条件或新建账号") + "</td></tr>") + "</tbody></table></div>" +
    '<div class="note gray"><span class="ni">i</span><div>演示密码统一 <b>123456</b>；原型以明文存储仅用于演示，正式版由服务端加盐哈希（SRS NFR-S 系列）。「队员档案」（FR-02/05）是业务数据，与本页系统账号通过 member_id 关联，互不混用。<b>身份证号</b>为敏感字段：仅超管、队长、账号管理员及本人可见，不出现在任何导出文件中。</div></div>';
}

/* ---- 账号操作 ---- */
/* v3.1：手动拉取云端最新数据（新注册的待审核档案在 wb_members，登录时才装载；此按钮免重新登录） */
async function accRefreshCloud() {
  if (!(typeof cloudRefreshData === "function") || !(typeof CLOUD_ON !== "undefined" && CLOUD_ON)) return toast("本地演示模式无云端可刷新");
  toast("正在刷新云端数据…");
  try {
    const ok = await cloudRefreshData();
    if (!ok) return toast("云端未连接");
    render();
    toast("已刷新：待审核 " + (S.accounts || []).filter(a => a.status === "待审核" && a.is_demo !== 1).length + " 条");
  } catch (e) { toast("刷新失败：" + (e && e.message || e)); }
}
function accApprove(id) {
  if (!can("accounts", "edit")) { navLock("accounts"); return; }
  const a = (S.accounts || []).find(x => x.user_id === id);
  if (!a) return toast("账号不存在");
  const selEl = document.getElementById("apr_" + id);
  const role0 = selEl ? selEl.value : (a.role || "member");
  const roles = (S.roles || []).map(r => [r.key, r.name]);
  const depts = DEPTS;
  const body = '<div class="form">' +
    '<div class="fld full"><label>申请账号</label><input class="inp" readonly style="background:#F5F5F1" value="' + esc(a.name + " · " + a.phone) + '"></div>' +
    '<div class="fld"><label>授予角色 <span class="req">*</span></label>' + sel("apr_role", roles, role0, "") + "</div>" +
    '<div class="fld"><label>所属组别 <span class="req">*</span><span class="hint">v2.0：注册时不再自选，由审核人确定</span></label>' +
    sel("apr_dept", [["", "请选择"]].concat(depts.map(d => [d, d])), a.dept || "", "") + '<div class="err">所属组别必填</div></div>' +
    '<div class="fld"><label>入队时间 <span class="req">*</span><span class="hint">由审核人填写</span></label><input class="inp" type="date" id="apr_join" value="' + esc(a.join_at || curDate()) + '"><div class="err">入队时间必填</div></div>' +
    "</div>" +
    '<div class="note gray" style="margin-top:12px"><span class="ni">i</span><div>通过后账号状态改为「启用」，前台立即可用手机号登录；组别与入队时间之后由管理员在「账号与审核」统一维护。</div></div>';
  drawer("审核通过 · " + esc(a.name), "授予角色并分配组别与入队时间（本人不可自选）",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn ok" onclick="accApproveSave(\'' + id + '\')">确认通过</button>');
}
async function accApproveSave(id) {
  if (!can("accounts", "edit")) { navLock("accounts"); return; }
  const a = (S.accounts || []).find(x => x.user_id === id);
  if (!a) return toast("账号不存在");
  const role = $("#apr_role").value, dept = $("#apr_dept").value, join = $("#apr_join").value;
  if (!dept) { $("#apr_dept").closest(".fld").classList.add("bad"); toast("请选择所属组别"); return; }
  if (!join) { document.getElementById("apr_join").closest(".fld").classList.add("bad"); toast("请填写入队时间"); return; }
  const r = roleOf({ role });
  /* v3.0：先写云端档案（status/role_key 在云端才是权威），本地只做镜像 */
  const cl = await adminSetMember(a.user_id, { status: "已通过", role, dept, join, name: a.name });
  if (!cl.ok) return toast("审核未生效：" + cl.error);
  a.status = "启用"; a.role = role; a.dept = dept; a.join_at = join;
  a.note = (a.note ? a.note + " · " : "") + "审核通过 by " + whoName();
  commit("审核通过", a.user_id, a.name + " · " + r.name + " · " + dept + " · 入队 " + join + (cl.local ? "（仅本地演示账号）" : ""));
  closeDrawer(); render();
  toast("已通过：" + a.name + "（" + r.name + " · " + dept + "）" + (cl.local ? " · 演示账号仅本地生效" : " · 云端已生效"));
}
function accReject(id) {
  if (!can("accounts", "edit")) { navLock("accounts"); return; }
  const a = (S.accounts || []).find(x => x.user_id === id);
  if (!a) return toast("账号不存在");
  ask("驳回 " + a.name + " 的注册申请？", "状态改为「已驳回」，该账号将无法登录；档案保留可追溯。", "确认驳回", async () => {
    const cl = await adminSetMember(a.user_id, { status: "已驳回" });
    if (!cl.ok) return toast("驳回未生效：" + cl.error);
    a.status = "已驳回"; a.note = (a.note ? a.note + " · " : "") + "驳回 by " + whoName();
    commit("审核驳回", a.user_id, a.name + (cl.local ? "（仅本地演示账号）" : ""));
    toast("已驳回：" + a.name);
  }, true);
}
function accToggle(id) {
  const a = (S.accounts || []).find(x => x.user_id === id);
  if (!a) return toast("账号不存在");
  if (ME && a.user_id === ME.user_id) return toast("不能停用当前登录身份");
  if (a.role === "super" && (S.accounts || []).filter(x => x.role === "super" && x.status === "启用").length <= 1) return toast("系统至少保留一个启用的超级管理员");
  const to = a.status === "启用" ? "停用" : "启用";
  ask((to === "停用" ? "停用" : "重新启用") + "账号 " + a.name + "？",
    to === "停用" ? "停用后该账号无法登录前台与后台；已产生的痕迹与数据保留。" : "恢复登录能力，角色与权限不变。",
    "确认" + to, async () => {
      const cl = await adminSetMember(a.user_id, { status: to === "启用" ? "已通过" : "停用" });
      if (!cl.ok) return toast("操作未生效：" + cl.error);
      a.status = to;
      commit(to + "账号", a.user_id, a.name + (cl.local ? "（仅本地演示账号）" : ""));
      toast(a.name + " 已" + to + (cl.local ? "" : " · 云端已生效"));
    }, to === "停用");
}
function accResetPwd(id) {
  const a = (S.accounts || []).find(x => x.user_id === id);
  if (!a) return toast("账号不存在");
  /* 云账号的密码由云认证托管，后台没有重置接口 —— 只能引导本人用短信验证码自助重设 */
  if (isCloudAccount(a)) {
    ask("重置 " + a.name + " 的密码？",
      "云账号密码由云认证托管，后台<b>无权直接改</b>（这是安全边界，不是缺陷）。正确做法：请本人用手机号 <b>" +
      esc(a.phone || "") + "</b> 在登录页选「验证码登录」，进入后在「我的 → 修改密码」自助重设。", "知道了", () => { }, false);
    return;
  }
  ask("重置 " + a.name + " 的密码？", "密码将重置为演示初始密码 <b>123456</b>，并写入审计痕迹。", "确认重置", () => {
    a.pwd = "123456";
    commit("重置密码", a.user_id, a.name);
    toast("密码已重置为 123456");
  });
}
async function accRoleSet(id, roleKey) {
  if (!need("accounts", "admin")) return render();
  const a = (S.accounts || []).find(x => x.user_id === id);
  const r = roleOf({ role: roleKey });
  if (!a) return toast("账号不存在");
  if (ME && a.user_id === ME.user_id && roleKey !== "super" && a.role === "super") { toast("不能降级当前登录的超级管理员身份"); return render(); }
  if (a.role === "super" && roleKey !== "super" && (S.accounts || []).filter(x => x.role === "super" && x.status === "启用").length <= 1) { toast("系统至少保留一个启用的超级管理员"); return render(); }
  const cl = await adminSetMember(a.user_id, { role: roleKey });
  if (!cl.ok) { toast("角色未变更：" + cl.error); return render(); }
  a.role = roleKey;
  commit("调整角色", a.user_id, a.name + " → " + r.name + (cl.local ? "（仅本地演示账号）" : ""));
  toast(a.name + " 的角色已调整为 " + r.name + (cl.local ? "" : " · 云端已生效"));
}
function accForm(id) {
  if (!need("accounts", "admin")) return;
  /* 已上云：账号由本人用手机号自助注册，后台不再代建（代建的本地账号登不进云端） */
  if (!id && typeof CLOUD_ON !== "undefined" && CLOUD_ON) { accInvite(); return; }
  const a = (S.accounts || []).find(x => x.user_id === id) || null;
  const body = '<div class="form">' +
    '<div class="fld"><label>编号</label><input class="inp" value="' + esc(a ? a.user_id : "U" + pad((S.accounts || []).length + 1)) + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld"><label>登录账号 <span class="req">*</span></label><input class="inp" id="af_acc" value="' + esc(a ? a.account : "") + '" placeholder="字母 / 数字，如 zhangsan"></div>' +
    '<div class="fld"><label>姓名 <span class="req">*</span></label><input class="inp" id="af_name" value="' + esc(a ? a.name : "") + '"></div>' +
    '<div class="fld"><label>手机号 <span class="req">*</span></label><input class="inp" id="af_phone" maxlength="11" value="' + esc(a ? a.phone : "") + '"></div>' +
    '<div class="fld full"><label>身份证号<span class="hint">敏感字段：仅超管 / 队长 / 账号管理员及本人可见；不入任何导出</span></label><input class="inp" id="af_idcard" maxlength="18" value="' + esc(a ? (a.idcard || "") : "") + '" placeholder="18 位（选填）"></div>' +
    '<div class="fld"><label>角色</label>' + sel("af_role", (S.roles || []).slice().sort((x, y) => x.rank - y.rank).map(r => [r.key, r.name]), a ? a.role : "member", "") + "</div>" +
    '<div class="fld"><label>组别</label>' + sel("af_dept", DEPTS, a ? (a.dept || "队务") : "队务", "") + "</div>" +
    '<div class="fld"><label>入队时间</label><input class="inp" id="af_join" type="date" value="' + esc(a ? a.join_at || "" : sysToday()) + '"></div>' +
    '<div class="fld"><label>状态</label>' + sel("af_status", ["启用", "停用"], a ? a.status : "启用", "") + "</div>" +
    '<div class="fld full"><label>应急联系人</label><input class="inp" id="af_emg" value="' + esc(a ? a.emergency || "" : "") + '" placeholder="姓名 + 电话"></div>' +
    '<div class="fld full"><label>备注</label><textarea id="af_note" placeholder="职责说明 / 申请备注等">' + esc(a ? a.note || "" : "") + "</textarea></div>" +
    (a ? "" : '<div class="fld full"><div class="note gray"><span class="ni">i</span><div>新建账号初始密码为 <b>123456</b>，首次登录后可在前台个人中心修改。</div></div></div>') +
    "</div>";
  drawer(a ? "编辑账号 " + esc(a.user_id) : "新建账号", "全部变更写入审计痕迹 · 角色决定可见模块与操作范围",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="accSave(' + (a ? "'" + a.user_id + "'" : "null") + ')">保存</button>');
}
/* v3.0 上云：不入伍就自己注册 —— 后台只发邀请码 + 审核 */
function accInvite() {
  if (!need("accounts", "admin")) return;
  const code = (S.config && S.config.invite) || "FD-2026";
  const link = location.origin + location.pathname.replace(/admin\/[^/]*$/, "") + "index.html?mode=reg";
  const body = '<div class="form">' +
    '<div class="fld full"><label>入队邀请码<span class="hint">前台注册页必填，用于挡住外部注册</span></label>' +
    '<div style="display:flex;gap:8px;align-items:center"><input class="inp mono" id="iv_code" readonly value="' + esc(code) + '" style="font-size:20px;letter-spacing:3px;font-weight:700">' +
    '<button class="btn ghost" onclick="ivCopy(\'iv_code\')">复制</button></div></div>' +
    '<div class="fld full"><label>注册链接<span class="hint">发到队内群，队员点开即到注册页</span></label>' +
    '<div style="display:flex;gap:8px"><input class="inp mono" id="iv_link" readonly value="' + esc(link) + '" style="font-size:11.5px">' +
    '<button class="btn ghost" onclick="ivCopy(\'iv_link\')">复制</button></div></div>' +
    '<div class="fld full"><div class="note gray"><span class="ni">i</span><div>' +
    '<b>已上云后，账号不再由后台代建</b>（代建的本地账号登不进云端）。流程改为：<br>' +
    '① 队员用手机号 + 验证码在注册页自助注册，设置密码，填邀请码；<br>' +
    '② 注册后账号为「待审核」，本页出现待审卡片；<br>' +
    '③ 管理员在这里授予角色、组别、入队时间，点「通过」后该队员才能登录。<br>' +
    '密码由云认证托管，后台看不到也改不了；忘记密码走「验证码登录」自助重设。' +
    '</div></div></div></div>';
  drawer("邀请队员入队", "邀请码 + 注册链接 · 注册后进入待审核队列",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}
function ivCopy(id) {
  const el = document.getElementById(id); if (!el) return;
  el.select(); el.setSelectionRange(0, 9999);
  try { document.execCommand("copy"); toast("已复制"); }
  catch (e) { toast("复制失败，请手动选中复制"); }
}

async function accSave(id) {
  const acc = $("#af_acc").value.trim();
  const name = $("#af_name").value.trim();
  const phone = $("#af_phone").value.trim();
  if (!acc || !ID_RE.test(acc)) { toast("登录账号必填，限字母 / 数字 / _ / -"); return; }
  if (!name) { toast("姓名必填"); return; }
  if (!validPhone(phone)) { toast("手机号格式不正确（11 位、以 1 开头）"); return; }
  const idcard = $("#af_idcard").value.trim().toUpperCase();
  const idc = validIdCard(idcard);
  if (!idc.ok) { toast(idc.msg); return; }
  if ((S.accounts || []).some(a => a.account === acc && a.user_id !== id)) { toast("登录账号已存在"); return; }
  if ((S.accounts || []).some(a => a.phone === phone && a.user_id !== id)) { toast("手机号已被其他账号使用"); return; }
  const patch = {
    account: acc, name, phone, idcard, role: $("#af_role").value, dept: $("#af_dept").value,
    join_at: $("#af_join").value, status: $("#af_status").value, emergency: $("#af_emg").value.trim(), note: $("#af_note").value.trim()
  };
  if (id) {
    const a = (S.accounts || []).find(x => x.user_id === id);
    if (ME && a.user_id === ME.user_id && patch.status !== "启用") { toast("不能停用当前登录身份"); return; }
    /* 云端档案同步（姓名 / 组别 / 入队时间 / 角色 / 状态） */
    const cl = await adminSetMember(a.user_id, {
      name: patch.name, dept: patch.dept, join: patch.join_at,
      role: patch.role, status: patch.status === "启用" ? "已通过" : (patch.status === "待审核" ? "待审核" : (patch.status === "已驳回" ? "已驳回" : "停用"))
    });
    if (!cl.ok) return toast("未保存：" + cl.error);
    Object.assign(a, patch);
    commit("编辑账号", id, name + " · " + roleOf(a).name + " · " + patch.status + (cl.local ? "（仅本地演示账号）" : ""));
  } else {
    const maxNo = (S.accounts || []).reduce((m, x) => Math.max(m, Number(String(x.user_id).replace(/\D/g, "")) || 0), 0);
    S.accounts.push(Object.assign({ user_id: "U" + pad(maxNo + 1), pwd: "123456", member_id: "", is_demo: 0, created_at: nowStr(), last_login: "" }, patch));
    commit("新建账号", patch.account, name + " · " + roleOf({ role: patch.role }).name);
  }
  closeDrawer(); toast("已保存");
}
function inviteRegen() {
  if (!need("accounts", "admin")) return;
  const code = "FD-" + String(Math.floor(1000 + Math.random() * 9000));
  ask("重新生成入队邀请码？", "当前邀请码 <b>" + esc(S.config.invite) + "</b> 将立即失效，新码为 <b>" + code + "</b>；新码通过队内渠道发放。", "确认重发", () => {
    S.config.invite = code;
    commit("重发邀请码", code, "旧码 " + (S.config.invite || "") + " 失效");
    toast("新邀请码：" + code + "（前台注册页即时可见）");
  });
}

/* ================= 11 角色与权限 ================= */
function vRoles() {
  const editable = can("roles", "admin");
  const roles = (S.roles || []).slice().sort((x, y) => x.rank - y.rank || x.key.localeCompare(y.key));
  const head_ = head("FR-11 · Roles & Permissions", "11", "角色与权限",
    "权限模型：<b>角色 × 模块 × 等级</b>（none 无权限 → view 只读 → edit 可编辑 → admin 可管理）· 点击矩阵单元格循环切换等级，保存后前后台即时生效 · 内置角色可调整，超级管理员固定全权",
    (editable
      ? '<button class="btn ghost" onclick="rolesReset()">⟳ 恢复默认矩阵</button><button class="btn" onclick="roleForm()">＋ 新建角色</button>'
      : '<span class="mini" style="color:#8B8B84">当前角色只读，不可修改权限矩阵</span>'));

  const cards = '<div class="rolecards">' + roles.map(r => {
    const cnt = (S.accounts || []).filter(a => a.role === r.key && a.status === "启用").length;
    const adminCnt = AUTH_MODULES.filter(m => r.perms[m[0]] === "admin").length;
    return '<div class="rolecard"><div class="rch"><b>' + esc(r.name) + "</b>" +
      (r.builtin ? '<span class="rtag">内置</span>' : '<button class="btn xs danger" onclick="roleDel(\'' + r.key + '\')">删除</button>') + "</div>" +
      '<div class="rdesc">' + esc(r.desc || "—") + "</div>" +
      '<div class="rmeta"><span>账号 <b>' + cnt + "</b></span><span>可管理模块 <b>" + adminCnt + "</b>/" + AUTH_MODULES.length + "</span></div></div>";
  }).join("") + "</div>";

  const matrix = '<div class="panel"><div class="ph"><span class="dot"></span><h3>权限矩阵</h3><span class="sub">' +
    (editable ? "点击单元格循环切换：无 → 只读 → 可编辑 → 可管理" : "只读视图 · 由超级管理员维护") + "</span>" +
    '<div class="tools"><span class="legend"><i class="ln lv0"></i>无</span><span class="legend"><i class="ln lv1"></i>只读</span><span class="legend"><i class="ln lv2"></i>可编辑</span><span class="legend"><i class="ln lv3"></i>可管理</span></div></div>' +
    '<table class="dt pmatrix"><thead><tr><th style="width:150px">模块</th><th style="width:92px">FR</th>' +
    roles.map(r => "<th" + (r.key === "super" ? ' class="supcol"' : "") + ">" + esc(r.name) + "</th>").join("") + "</tr></thead><tbody>" +
    AUTH_MODULES.map(m => "<tr><td><b>" + esc(m[1]) + '</b></td><td class="mono" style="font-size:10.5px;color:#8B8B84">' +
      ({ dash: "FR-01", tasks: "FR-02", projects: "FR-03", kb: "FR-04", mats: "FR-05", logs: "FR-06", ai: "FR-07", import: "FR-08", members: "FR-02/05", accounts: "FR-10", roles: "FR-11", settings: "FR-09", traces: "NFR-S8" }[m[0]] || "—") + "</td>" +
      roles.map(r => {
        const lv = r.perms[m[0]] || "none";
        const locked = r.key === "super" || !editable;
        const lvNo = PERM_LEVELS.indexOf(lv);
        return '<td><button class="pcell lv' + lvNo + (locked ? " lock" : "") + '" ' +
          (locked ? 'title="超级管理员固定全权，不可修改"' : 'onclick="permCycle(\'' + r.key + '\',\'' + m[0] + '\')"') +
          ">" + PERM_TEXT[lv] + "</button></td>";
      }).join("") + "</tr>").join("") +
    "</tbody></table>" +
    '<div class="pb"><div class="note gray"><span class="ni">i</span><div>等级语义：<b>只读</b>＝可查看列表与详情；<b>可编辑</b>＝可新增 / 修改 / 流转；<b>可管理</b>＝含删除、审核、导出与危险操作（备份恢复、清理样例）。修改即时写库并留痕，前台导航与按钮状态刷新后同步变化。</div></div></div></div>';

  return head_ +
    '<div class="stats c4">' +
    stat({ label: "角色数", value: roles.length, foot: "内置 " + roles.filter(r => r.builtin).length + " · 自定义 " + roles.filter(r => !r.builtin).length, pct: roles.length * 9 }) +
    stat({ label: "权限点", value: roles.length * AUTH_MODULES.length, foot: "角色 × 模块 全量矩阵", pct: 80 }) +
    stat({ label: "可管理模块最多的角色", value: Math.max.apply(null, roles.map(r => AUTH_MODULES.filter(m => r.perms[m[0]] === "admin").length)), foot: roles.slice().sort((a, b) => AUTH_MODULES.filter(m => b.perms[m[0]] === "admin").length - AUTH_MODULES.filter(m => a.perms[m[0]] === "admin").length)[0].name, pct: 95 }) +
    stat({ label: "登录账号", value: (S.accounts || []).filter(a => a.status === "启用").length, foot: "在「账号与审核」中维护", pct: (S.accounts || []).filter(a => a.status === "启用").length * 12 }) +
    "</div>" + cards + matrix;
}

function permCycle(roleKey, modKey) {
  if (!need("roles", "admin")) return render();
  const r = (S.roles || []).find(x => x.key === roleKey);
  if (!r) return toast("角色不存在");
  if (roleKey === "super") { toast("超级管理员固定全权，不可修改"); return; }
  const cur = r.perms[modKey] || "none";
  const next = PERM_LEVELS[(PERM_LEVELS.indexOf(cur) + 1) % PERM_LEVELS.length];
  const m = (AUTH_MODULES.find(x => x[0] === modKey) || ["", modKey])[1];
  r.perms[modKey] = next;
  commit("调整权限", r.name + " · " + m, PERM_TEXT[cur] + " → " + PERM_TEXT[next]);
  toast(r.name + " · " + m + "：" + PERM_TEXT[next] + (next === "none" && ME && myRole().key === roleKey ? "（注意：你自己的角色已失去该权限）" : ""));
}
function roleForm() {
  if (!need("roles", "admin")) return;
  const body = '<div class="form">' +
    '<div class="fld full"><label>角色名称 <span class="req">*</span></label><input class="inp" id="rf_name" placeholder="例：装备审核员"></div>' +
    '<div class="fld"><label>权限层级</label>' + sel("rf_rank", [["2", "2 · 仅次于超管"], ["3", "3 · 业务骨干"], ["4", "4 · 普通层级"]], "3", "") + "</div>" +
    '<div class="fld"><label>复制权限自</label>' + sel("rf_copy", (S.roles || []).map(r => [r.key, r.name + (r.builtin ? "（内置）" : "")]), "member", "") + "</div>" +
    '<div class="fld full"><label>职责描述</label><textarea id="rf_desc" placeholder="一句话说明该角色的职责边界"></textarea></div>' +
    '<div class="fld full"><div class="note gray"><span class="ni">i</span><div>创建后可在下方矩阵中按模块逐格调整权限。</div></div></div></div>';
  drawer("新建角色", "自定义角色可随时删除；内置角色不可删除", body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="roleSave()">创建</button>');
}
function roleSave() {
  const name = $("#rf_name").value.trim();
  if (!name) { toast("角色名称必填"); return; }
  if ((S.roles || []).some(r => r.name === name)) { toast("已存在同名角色"); return; }
  const src = (S.roles || []).find(r => r.key === $("#rf_copy").value) || ROLE_NONE;
  const key = "c_" + Date.now().toString(36);
  S.roles.push({
    key, name, rank: Number($("#rf_rank").value) || 3, builtin: 0,
    desc: $("#rf_desc").value.trim() || "自定义角色",
    perms: Object.assign({}, src.perms)
  });
  commit("新建角色", name, "复制自 " + src.name);
  closeDrawer(); toast("角色已创建，请在矩阵中调整权限");
}
function roleDel(key) {
  if (!need("roles", "admin")) return;
  const r = (S.roles || []).find(x => x.key === key);
  if (!r) return toast("角色不存在");
  if (r.builtin) { toast("内置角色不可删除"); return; }
  const used = (S.accounts || []).filter(a => a.role === key).length;
  if (used) { toast("仍有 " + used + " 个账号使用该角色，请先在「账号与审核」中重新分配"); return; }
  ask("删除角色「" + esc(r.name) + "」？", "删除后不可恢复；未发现账号正在使用。", "确认删除", () => {
    S.roles = S.roles.filter(x => x.key !== key);
    commit("删除角色", r.name, "");
    toast("角色已删除");
  }, true);
}
function rolesReset() {
  if (!need("roles", "admin")) return;
  ask("恢复默认权限矩阵？", "全部角色（含自定义角色的权限）将重置为交付基线；账号本身不受影响。", "确认恢复", () => {
    S.roles = JSON.parse(JSON.stringify(ROLE_SEED));
    commit("恢复默认权限矩阵", "全表", "以 ROLE_SEED 为基线");
    render(); toast("权限矩阵已恢复默认");
  });
}
