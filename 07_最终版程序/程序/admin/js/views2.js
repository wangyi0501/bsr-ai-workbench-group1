/* ============================================================
   后台管理 · 视图层（二）物资 / 日志 / AI 任务包 / 导入 / 队员 / 设置 / 痕迹
   ============================================================ */
"use strict";

/* ================= 05 物资台账 ================= */
function matRisk(m) { return m.status === "待检" || (m.status === "借用中" && m.due_return && m.due_return < curDate()); }

function vMats() {
  const F = FILT.mats;
  const alive = S.materials.filter(m => m.status !== "报废");
  const lost = S.materials.filter(m => m.status === "报废");
  const pending = alive.filter(m => m.status === "待检");
  const borrowed = alive.filter(m => m.status === "借用中");
  const over = borrowed.filter(m => m.due_return && m.due_return < curDate());

  let rows = alive.slice();
  if (UI.matTab === "pending") rows = rows.filter(m => m.status === "待检");
  if (UI.matTab === "over") rows = rows.filter(m => m.status === "借用中" && m.due_return && m.due_return < curDate());
  if (UI.matTab === "free") rows = rows.filter(m => m.status === "可用");
  if (F.cat) rows = rows.filter(m => m.category === F.cat);
  if (F.status) rows = rows.filter(m => m.status === F.status);
  if (F.q) { const q = F.q.toLowerCase(); rows = rows.filter(m => (m.material_id + (m.code || "") + m.name + (m.model || "") + m.location + (m.borrower || "") + (m.owner || "")).toLowerCase().includes(q)); }
  const cats = Array.from(new Set(S.materials.map(m => m.category)));

  const head_ = head("FR-05 · Materials", "05", "物资台账",
    "物资编码 / 型号 / 入库时间 + <b>借用人 / 借出时间 / 借用数量 / 预计归还</b> · <b>待检单列（待检 ≠ 可用）</b> · 归还需检核并留现场照片 · <b>报废物资移入耗损物资只读留档</b>",
    '<button class="btn ghost" onclick="matExport()">⭳ 导出 CSV</button><button class="btn ghost" onclick="matBorrow()">⇄ 借用登记</button><button class="btn" onclick="matEdit()">＋ 新增物资</button>');

  const tabs = '<div class="tabs">' +
    [["all", "全部", alive.length], ["pending", "待检", pending.length], ["over", "逾期借用", over.length], ["free", "可借出", alive.filter(m => m.status === "可用").length]]
      .map(t => '<div class="tab ' + (UI.matTab === t[0] ? "on" : "") + '" onclick="UI.matTab=\'' + t[0] + '\';render()">' + t[1] + '<span class="n">' + t[2] + "</span></div>").join("") + "</div>";

  const bar = '<div class="tbar">' +
    '<input class="inp search w160" id="mq" placeholder="搜索编号 / 编码 / 名称 / 型号 / 借用人" value="' + esc(F.q) + '" oninput="onMatQ(this.value)">' +
    sel("mcat", [["", "全部类别"]].concat(cats.map(c => [c, c])), F.cat, "FILT.mats.cat=this.value;render()") +
    sel("mst", [["", "全部状态"], "可用", "借用中", "待检"], F.status, "FILT.mats.status=this.value;render()") +
    '<span class="grow"></span><span class="mini">共 ' + rows.length + " 条</span>" +
    '<button class="btn sm ghost" onclick="FILT.mats.q=\'\';FILT.mats.cat=\'\';FILT.mats.status=\'\';render()">重置</button></div>';

  const table = '<table class="dt"><thead><tr>' +
    '<th style="width:120px">ID / 编码</th><th>名称 / 型号</th><th style="width:60px">类别</th><th style="width:52px">数量</th><th style="width:44px">单位</th>' +
    '<th style="width:78px">状态</th><th style="width:84px">库位</th><th style="width:66px">责任人</th><th style="width:110px">盘点 / 入库</th>' +
    '<th style="width:140px">借用情况</th><th style="width:200px">操作</th></tr></thead><tbody>' +
    (rows.length ? rows.map(m => {
      const od = m.status === "借用中" && m.due_return && m.due_return < curDate();
      return '<tr class="' + (m.status === "待检" ? "warnrow" : od ? "risk" : "") + '">' +
        '<td class="id"><b>' + esc(m.material_id) + '</b><div class="mini">' + esc(m.code || "—") + '</div></td>' +
        '<td class="t-title"><span class="matimgcell">' + (m.img ? '<img src="' + m.img + '" class="matimg" onclick="matViewImg(\'' + m.material_id + '\')" title="点击查看大图">' : "") + esc(m.name) + "</span>" + (m.model ? '<div class="mini">型号 ' + esc(m.model) + "</div>" : "") + "</td>" +
        "<td>" + esc(m.category) + "</td>" +
        '<td class="num">' + esc(m.qty) + "</td><td>" + esc(m.unit) + "</td>" +
        "<td>" + pill(m.status) + (od ? ' <span class="pill bad" style="font-size:9.5px">逾期</span>' : "") + "</td>" +
        "<td>" + esc(m.location) + "</td><td>" + esc(m.owner || "—") + '</td>' +
        '<td class="t-date">' + pill(m.check_date || null) + '<div class="mini">入库 ' + esc(m.in_date || "—") + "</div></td>" +
        "<td>" + (m.status === "借用中"
          ? "<b>" + esc(m.borrower || "待确认") + "</b>" + (m.borrow_qty ? " · " + esc(m.borrow_qty) + esc(m.unit) : "") +
            '<div class="mini">借出 ' + esc((m.borrow_at || "待确认").slice(0, 10)) + " · 应还 " + esc(m.due_return || "待确认") + "</div>"
          : '<span class="mini">—</span>') + "</td>" +
        '<td><div class="rowacts">' +
        (m.status === "待检" ? '<button class="btn xs ok" onclick="matCheck(\'' + m.material_id + '\')">送检完成</button>'
          : m.status === "借用中" ? '<button class="btn xs ok" onclick="matReturn(\'' + m.material_id + '\')">归还</button>'
            : '<button class="btn xs soft" onclick="matBorrow(\'' + m.material_id + '\')">借用</button>') +
        '<button class="btn xs ghost" onclick="matMaint(\'' + m.material_id + '\')">维护</button>' +
        '<button class="btn xs ghost" onclick="matEdit(\'' + m.material_id + '\')">编辑</button>' +
        '<button class="btn xs danger" onclick="matDel(\'' + m.material_id + '\')">删除</button>' +
        '<button class="btn xs ghost" onclick="matHistory(\'' + m.material_id + '\')">变更</button></div></td></tr>';
    }).join("") : '<tr><td colspan="11">' + empty("无匹配物资", "调整筛选条件") + "</td></tr>") + "</tbody></table>";

  const lossPanel = '<div class="panel"><div class="ph"><span class="dot" style="background:#8B8B84"></span><h3>耗损物资</h3><span class="sub">已报废 · 只读留档 · 不再参与借用与盘点</span>' +
    '<div class="tools"><span class="pill">' + lost.length + " 条</span></div></div>" +
    '<div class="pb">' + (lost.length ? '<table class="plain"><tbody><tr><th style="width:120px">ID / 编码</th><th>名称 / 型号</th><th style="width:70px">数量</th><th style="width:100px">报废时间</th><th style="width:180px">报废原因</th><th style="width:90px">经办人</th><th style="width:110px">操作</th></tr>' +
      lost.map(m => '<tr><td class="mono">' + esc(m.material_id) + '<div class="mini">' + esc(m.code || "—") + "</div></td>" +
        "<td><b>" + esc(m.name) + "</b>" + (m.model ? '<div class="mini">' + esc(m.model) + "</div>" : "") + "</td>" +
        '<td class="num">' + esc(m.qty + m.unit) + '</td><td class="t-date">' + esc(m.scrap_at || "—") + "</td>" +
        "<td>" + esc(m.scrap_reason || "—") + "</td><td>" + esc(m.scrap_by || "—") + "</td>" +
        '<td><button class="btn xs ghost" onclick="matLossArchive(\'' + m.material_id + '\')">查看留档</button></td></tr>').join("") + "</tbody></table>"
      : empty("暂无耗损物资", "维护 → 判报废，或前台归还检核为「损坏报废」后自动归档")) + "</div></div>";

  const alert = over.length ? '<div class="panel" style="border-color:var(--badline)"><div class="ph" style="background:var(--badbg)"><span class="dot" style="background:var(--bad)"></span>' +
    '<h3 style="color:var(--bad)">逾期未还 · 按 KB02@v2 请补记归还状态</h3><span class="sub">' + over.length + " 条</span></div>" +
    '<div class="pb tight"><table class="plain"><tbody>' + over.map(m => '<tr><td style="width:56px" class="mono">' + esc(m.material_id) + "</td><td><b>" + esc(m.name) + "</b>（" + esc(m.qty) + esc(m.unit) + "）</td>" +
      "<td>借用人 <b>" + esc(m.borrower || "待确认") + "</b></td><td>借出 " + esc((m.borrow_at || "待确认").slice(0, 10)) + " · 应还 " + esc(m.due_return) + '</td><td class="num" style="color:var(--bad)">已逾期</td>' +
      '<td style="width:120px"><button class="btn xs danger" onclick="matReturn(\'' + m.material_id + '\')">登记归还</button></td></tr>').join("") + "</tbody></table></div></div>" : "";

  return head_ +
    '<div class="stats c4">' +
    stat({ label: "在账物资", value: alive.length, foot: "共 " + cats.length + " 个类别 · 不同单位不直接合计", pct: 100 }) +
    stat({ label: "待检", value: pending.length, foot: "待检 ≠ 可用，须送检后才可借出", tone: "warn", pct: alive.length ? pending.length / alive.length * 100 : 0, go: "UI.matTab='pending';render()" }) +
    stat({ label: "借用中", value: borrowed.length, foot: "借用数量不减少，归还需检核", pct: alive.length ? borrowed.length / alive.length * 100 : 0, go: "UI.matTab='all';render()" }) +
    stat({ label: "耗损留档", value: lost.length, foot: "报废只读，不再参与借用", tone: "bad", pct: alive.length ? lost.length / (alive.length + lost.length) * 100 : 0 }) +
    "</div>" + alert +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>物资清单</h3><span class="sub">与前台「05 物资台账」同一份数据</span>' +
    '<div class="tools"><span class="pill ' + (pending.length ? "warn" : "ok") + '">待检 ' + pending.length + "</span></div></div>" +
    tabs + bar + table + "</div>" + lossPanel +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>最近变更（material_history）</h3><span class="sub">只追加，可还原每次数量与状态变化</span></div>' +
    '<div class="pb">' + (S.mhistory.length ? '<div class="tl">' + S.mhistory.slice(0, 8).map(h => '<div class="it">' +
      '<div class="t">' + esc(h.at) + " · " + esc(h.by_who || "—") + "</div>" +
      '<div class="d"><b class="mono">' + esc(h.material_id) + "</b> " + esc(h.field) + "：" + esc(h.old_val || "空") + ' <span style="color:var(--brand)">→</span> ' + esc(h.new_val || "空") +
      (h.source ? ' <span class="mini">— ' + esc(h.source) + "</span>" : "") + "</div></div>").join("") + "</div>"
      : empty("暂无变更记录", "借用登记、归还、更新物资后会逐条留痕")) + "</div></div>";
}
/* 耗损物资留档（只读） */
function matLossArchive(id) {
  const m = S.materials.find(x => x.material_id === id); if (!m) return;
  const his = S.mhistory.filter(h => h.material_id === id).slice(0, 12);
  const row = (k, v) => '<tr><td style="width:110px" class="mini">' + k + "</td><td>" + v + "</td></tr>";
  drawer("耗损物资留档 · " + esc(m.material_id), "已报废 · 不可修改，仅作记录",
    '<table class="plain"><tbody>' +
    row("名称", "<b>" + esc(m.name) + "</b>") + row("物资编码", '<span class="mono">' + esc(m.code || "—") + "</span>") +
    row("型号", esc(m.model || "—")) + row("类别 / 数量", esc(m.category) + " · " + esc(m.qty + m.unit)) +
    row("入库时间", esc(m.in_date || "—")) + row("库位", esc(m.location || "—")) +
    row("报废时间", esc(m.scrap_at || "—")) + row("报废原因", esc(m.scrap_reason || "—")) +
    row("经办人", esc(m.scrap_by || "—")) + row("现场照片", (m.ret_photos || []).length ? m.ret_photos.length + " 张（前台/手机端查看）" : "无") +
    "</tbody></table>" +
    '<div class="sect">相关留痕</div>' +
    (his.length ? '<div class="tl">' + his.map(h => '<div class="it"><div class="t">' + esc(h.at) + " · " + esc(h.by_who || "—") + '</div><div class="d">' + esc(h.field) + "：" + esc(h.old_val || "空") + " → <b>" + esc(h.new_val || "空") + "</b></div></div>").join("") + "</div>" : empty("无留痕", "")),
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}

function onMatQ(v) { FILT.mats.q = v; deferRender("mq"); }

function matEdit(id) {
  const m = S.materials.find(x => x.material_id === id) || null;
  const isLost = m && m.status === "报废";
  const body = '<div class="form">' +
    '<div class="fld"><label>物资 ID <span class="req">*</span></label><input class="inp" id="m_id" value="' + esc(m ? m.material_id : "M" + pad(S.materials.length + 1)) + '"' + (m ? " readonly" : "") + "></div>" +
    '<div class="fld"><label>物资编码 <span class="req">*</span><span class="hint">唯一，用于扫码识别</span></label><input class="inp" id="m_code" value="' + esc(m ? (m.code || "") : "WZ-" + pad(S.materials.length + 1)) + '"></div>' +
    '<div class="fld"><label>类别</label><input class="inp" id="m_cat" value="' + esc(m ? m.category : "") + '" placeholder="照明 / 防护 / 通信 / 医疗 …"></div>' +
    '<div class="fld"><label>型号</label><input class="inp" id="m_model" value="' + esc(m ? (m.model || "") : "") + '" placeholder="如 XR-200（没有可留空）"></div>' +
    '<div class="fld full"><label>名称 <span class="req">*</span></label><input class="inp" id="m_name" value="' + esc(m ? m.name : "") + '"><div class="err" id="e_mname">名称必填</div></div>' +
    '<div class="fld"><label>数量 <span class="req">*</span><span class="hint">非负整数</span></label><input class="inp" id="m_qty" type="number" min="0" step="1" value="' + esc(m ? m.qty : 1) + '"><div class="err" id="e_mqty">须为非负整数</div></div>' +
    '<div class="fld"><label>单位 <span class="req">*</span><span class="hint">不同单位不合计</span></label><input class="inp" id="m_unit" value="' + esc(m ? m.unit : "个") + '"></div>' +
    '<div class="fld"><label>状态</label>' + (isLost
      ? '<input class="inp" value="报废（已归档，不可改）" readonly style="background:#F5F5F1">'
      : sel("m_status", ["可用", "借用中", "待检"], m ? m.status : "可用", "")) + "</div>" +
    '<div class="fld"><label>入库时间 <span class="req">*</span></label><input class="inp" type="date" id="m_in" value="' + esc(m ? (m.in_date || "") : curDate()) + '"></div>' +
    '<div class="fld"><label>下次检验/有效期<span class="hint">到期前 30 天标黄提醒</span></label><input class="inp" type="date" id="m_exp" value="' + esc(m ? (m.expire_date || "") : "") + '"></div>' +
    '<div class="fld"><label>库位</label><input class="inp" id="m_loc" value="' + esc(m ? m.location : "") + '"></div>' +
    '<div class="fld"><label>责任人</label>' + sel("m_owner", [["", "待确认"]].concat(peopleNames().map(n => [n, n])), m ? m.owner : "", "") + "</div>" +
    '<div class="fld"><label>盘点时间<span class="hint">可空 → 待确认</span></label><input class="inp" type="date" id="m_chk" value="' + esc(m ? m.check_date : "") + '"></div>' +
    '<div class="fld full"><label>物资图片<span class="hint">可选 · 本机压缩后随台账保存</span></label>' +
    '<input type="file" accept="image/*" onchange="matImgPick(this)">' +
    '<div id="m_imgprev" style="margin-top:6px">' + (m && m.img ? '<img src="' + m.img + '" class="matimgbig" style="max-height:120px">' : '<span class="mini">尚未上传图片</span>') + "</div></div>" +
    '<div class="sect">借用信息（KB02@v2：先登记后使用）</div>' +
    '<div class="fld"><label>借用人</label>' + sel("m_brw", [["", "无（在库）"]].concat(peopleNames().map(n => [n, n])), m ? m.borrower : "", "") + "</div>" +
    '<div class="fld"><label>借出时间<span class="hint">只读，请在「借用登记」中填写</span></label><input class="inp" value="' + esc(m && m.borrow_at ? m.borrow_at : "—") + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld"><label>预计归还日期</label><input class="inp" type="date" id="m_due" value="' + esc(m ? m.due_return : "") + '"></div>' +
    "</div>" +
    '<div class="note gray" style="margin-top:12px"><span class="ni">i</span><div>状态不含「报废」：判报废请用「维护 → 判报废」，系统会自动移入耗损物资并锁定。数量变化会写入 material_history（前值 → 后值）。</div></div>';
  drawer(m ? "编辑物资 " + esc(m.material_id) : "新增物资", "字段与 SRS 5.4 materials 表一致",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="matSave(' + (m ? "'" + m.material_id + "'" : "null") + ')">保存</button>');
}
/* ================= v1.5：物资维护（维修保养登记 / 删除） ================= */
function matMaint(id) {
  const m = S.materials.find(x => x.material_id === id); if (!m) return;
  const body = '<div class="form">' +
    '<div class="fld"><label>类型</label>' + sel("mt_type", ["维修", "保养", "检查"], "维修", "") + "</div>" +
    '<div class="fld"><label>日期</label><input class="inp" type="date" id="mt_date" value="' + curDate() + '"></div>' +
    '<div class="fld full"><label>情况说明 <span class="req">*</span></label><textarea class="inp" id="mt_note" rows="2" placeholder="如：气瓶压力不足，送检充装"></textarea><div class="err" id="e_mtnote">情况说明必填（留痕需可追溯）</div></div>' +
    '<div class="fld"><label>处理结果</label>' + sel("mt_res", [["", "状态不变（" + esc(m.status) + "）"], ["可用", "恢复可用"], ["待检", "转待检"], ["报废", "判报废"]], "", "") + "</div>" +
    "</div>" +
    '<div class="note gray" style="margin-top:12px"><span class="ni">i</span><div>按 KB02@v2：待检 ≠ 可用，维修完成须复检合格才能转可用；登记写入变更历史与审计痕迹。</div></div>';
  drawer("维修保养 · " + esc(id) + " " + esc(m.name), "登记后写 material_history",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="matMaintSave(\'' + id + '\')">保存登记</button>');
}
function matMaintSave(id) {
  const m = S.materials.find(x => x.material_id === id); if (!m) return;
  const note = ($("#mt_note").value || "").trim();
  if (!note) { $("#e_mtnote").style.display = "block"; return; }
  const type = $("#mt_type").value, dt = $("#mt_date").value || curDate(), res = $("#mt_res").value;
  S.mhistory.unshift({ material_id: id, field: type, old_val: "状态 " + m.status, new_val: dt + " " + note + (res ? "；处理结果：" + res : ""), at: nowStr(), by_who: whoName() });
  if (res && res !== m.status) {
    S.mhistory.unshift({ material_id: id, field: "状态", old_val: m.status, new_val: res, at: nowStr(), by_who: whoName() });
    m.status = res;
  }
  if (res === "报废") {
    m.scrap_at = dt; m.scrap_reason = note; m.scrap_by = whoName();
    if (!Array.isArray(m.ret_photos)) m.ret_photos = [];
    S.mhistory.unshift({ material_id: id, field: "报废归档", old_val: "在账台账", new_val: "耗损物资（只读留档）· " + note, at: nowStr(), by_who: whoName(), source: "维护判报废" });
  }
  commit(type + "登记", id, note.slice(0, 40) + (res === "报废" ? " · 移入耗损物资" : ""));
  closeDrawer(); render();
  toast(id + " " + type + "已登记" + (res === "报废" ? "，已移入耗损物资（只读）" : (res ? "，状态改为 " + res : "")));
}
function matDel(id) {
  const m = S.materials.find(x => x.material_id === id); if (!m) return;
  if (m.status === "借用中") return toast("借用中的物资请先办理归还再删除");
  ask("删除物资 " + id + "？", "「" + esc(m.name) + "」将移出台账；删除写入审计痕迹与变更历史，可追溯。", "确认删除",
    () => {
      S.materials = S.materials.filter(x => x.material_id !== id);
      S.mhistory.unshift({ material_id: id, field: "删除", old_val: m.name + " · " + m.qty + m.unit, new_val: "已移出台账", at: nowStr(), by_who: whoName() });
      commit("删除物资", id, m.name); toast("已删除 " + id);
    }, true);
}
/* v1.4：物资图片 —— 本机压缩（≤640px JPEG）后随台账存 localStorage */
let _mImg = null, _mImgDel = false;
function matImgPick(input) {
  const f = input.files && input.files[0]; if (!f) return;
  if (!/^image\//.test(f.type)) { toast("请选择图片文件"); return; }
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => {
      const MAX = 640, sc = Math.min(1, MAX / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      _mImg = cv.toDataURL("image/jpeg", .72); _mImgDel = false;
      $("#m_imgprev").innerHTML = '<img src="' + _mImg + '" class="matimgbig" style="max-height:120px">';
      toast("图片已就绪，点「保存」生效");
    };
    img.onerror = () => toast("图片读取失败");
    img.src = fr.result;
  };
  fr.readAsDataURL(f);
}
function matViewImg(id) {
  const m = S.materials.find(x => x.material_id === id);
  if (!m || !m.img) return;
  drawer("物资图片 · " + esc(m.material_id) + " " + esc(m.name), "图片存于本机浏览器（原型口径）；正式版上传至服务端文件存储并校验格式与大小",
    '<img src="' + m.img + '" class="matimgbig">',
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}
function matSave(id) { if(!need("mats","edit")) return;
  const name = $("#m_name").value.trim(), qty = Number($("#m_qty").value);
  const code = ($("#m_code").value || "").trim(), inDate = $("#m_in").value;
  if (!name) { document.getElementById("m_name").closest(".fld").classList.add("bad"); return; }
  if (!Number.isInteger(qty) || qty < 1) { document.getElementById("m_qty").closest(".fld").classList.add("bad"); toast("数量须为正整数（0 请走判报废）"); return; }
  if (!code) { toast("物资编码必填"); return; }
  if (!inDate) { toast("入库时间必填"); return; }
  if (S.materials.some(x => (x.code || "") === code && x.material_id !== id)) { toast("物资编码重复：" + code); return; }
  const patch = {
    material_id: $("#m_id").value.trim(), code, name, model: ($("#m_model").value || "").trim(),
    category: $("#m_cat").value.trim() || "未分类", qty,
    unit: $("#m_unit").value.trim() || "个", status: $("#m_status") ? $("#m_status").value : "报废",
    location: $("#m_loc").value.trim(), in_date: inDate,
    owner: $("#m_owner").value, check_date: $("#m_chk").value, borrower: $("#m_brw").value,
    due_return: $("#m_due").value, expire_date: (($("#m_exp") || {}).value || ""), updated_at: nowStr()
  };
  if (id) {
    const m = S.materials.find(x => x.material_id === id);
    if (String(m.qty) !== String(qty)) S.mhistory.unshift({ material_id: id, field: "数量", old_val: m.qty, new_val: qty, at: nowStr(), by_who: whoName(), source: "台账编辑" });
    if (m.status !== patch.status) S.mhistory.unshift({ material_id: id, field: "状态", old_val: m.status, new_val: patch.status, at: nowStr(), by_who: whoName(), source: "台账编辑" });
    if ((m.code || "") !== patch.code) S.mhistory.unshift({ material_id: id, field: "物资编码", old_val: m.code || "空", new_val: patch.code, at: nowStr(), by_who: whoName(), source: "台账编辑" });
    if ((m.model || "") !== patch.model) S.mhistory.unshift({ material_id: id, field: "型号", old_val: m.model || "空", new_val: patch.model || "空", at: nowStr(), by_who: whoName(), source: "台账编辑" });
    if (_mImg) { patch.img = _mImg; S.mhistory.unshift({ material_id: id, field: "图片", old_val: m.img ? "原图" : "无", new_val: "已上传", at: nowStr(), by_who: whoName(), source: "台账编辑" }); trace("上传物资图片", id, ""); }
    if (_mImgDel && m.img) { patch.img = ""; trace("移除物资图片", id, ""); }
    _mImg = null; _mImgDel = false;
    Object.assign(m, patch);
    commit("编辑物资", id, "编码 " + patch.code + " · 数量 " + m.qty + " · " + patch.status);
    toast("已保存 " + id);
  } else {
    if (S.materials.some(x => x.material_id === patch.material_id)) { toast("物资 ID 已存在"); return; }
    if (_mImg) patch.img = _mImg;
    _mImg = null; _mImgDel = false;
    patch.borrow_at = ""; patch.borrow_qty = ""; patch.return_at = ""; patch.check_result = ""; patch.ret_photos = [];
    patch.borrow_photos = []; patch.loan_task = ""; patch.borrow_note = ""; patch.return_qty = ""; patch.partial_loss = 0; patch.loss_note = "";
    patch.scrap_at = ""; patch.scrap_reason = ""; patch.scrap_by = ""; patch.is_demo = 0;
    S.materials.push(patch);
    S.mhistory.unshift({ material_id: patch.material_id, field: "新增", old_val: "—", new_val: patch.name + " · " + patch.code + " · " + patch.qty + patch.unit + " · 入库 " + patch.in_date, at: nowStr(), by_who: whoName(), source: "新增物资" });
    commit("新增物资", patch.material_id, patch.name + "（" + patch.code + "）· " + patch.qty + patch.unit);
    toast("已新增 " + patch.material_id);
  }
  closeDrawer();
}

function matBorrow(id) {
  if (id) { const m0 = S.materials.find(x => x.material_id === id);
    if (m0 && m0.status !== "可用") return toast(id + " 当前为「" + m0.status + "」，仅「可用」物资可借出"); }
  const free = S.materials.filter(m => m.status === "可用" || m.material_id === id);
  const m = id ? S.materials.find(x => x.material_id === id) : null;
  const nowV = nowLocalInput();
  _bPhotos = [];
  const body = '<div class="form">' +
    '<div class="fld full"><label>借用物资 <span class="req">*</span></label>' +
    sel("b_mat", (m ? [m] : free).map(x => [x.material_id, (x.code || x.material_id) + " " + x.name + (x.model ? "（" + x.model + "）" : "")]), m ? m.material_id : "", "") + "</div>" +
    '<div class="fld"><label>借用人 <span class="req">*</span></label>' +
    sel("b_who", [["", "请选择"]].concat(peopleNames().map(n => [n, n])), "", "") +
    '<div class="err" id="e_bwho">借用人必填</div></div>' +
    '<div class="fld"><label>借用数量 <span class="req">*</span></label><input class="inp" id="b_qty" type="number" min="1" step="1" value="' + (m ? m.qty : 1) + '"><div class="err" id="e_bqty">须为正整数且不超过库存</div></div>' +
    '<div class="fld"><label>借出时间 <span class="req">*</span><span class="hint">v2.0 新增</span></label><input class="inp" type="datetime-local" id="b_at" value="' + nowV + '"><div class="err" id="e_bat">请填写借出时间</div></div>' +
    '<div class="fld"><label>预计归还日期 <span class="req">*</span></label><input class="inp" type="date" id="b_due" value="' + addDays(curDate(), 7) + '"><div class="err" id="e_bdue">请选择预计归还日期（须 ≥ 借出日期）</div></div>' +
    '<div class="fld full"><label>关联任务<span class="hint">可空 · 事后可追溯哪次出队用了哪些装备</span></label>' +
    sel("b_task", [["", "（不关联任务）"]].concat(S.tasks.filter(t => t.status !== "完成").map(t => [t.task_id, t.task_id + " " + t.title])), "", "") + "</div>" +
    '<div class="fld full"><label>借出照片 <span class="req">*</span><span class="hint">至少 1 张，记录借出时状态（自动压缩 ≤640px）</span></label>' +
    '<input type="file" accept="image/*" id="b_photo" onchange="borrowPhotoPick(this)">' +
    '<div id="b_wall" style="margin-top:8px"></div><div class="err" id="e_bphoto">借出照片必填（至少 1 张）</div></div>' +
    '<div class="fld"><label>用途说明</label><input class="inp" id="b_note" placeholder="如：外勤训练"></div>' +
    "</div>" +
    '<div class="note" style="margin-top:12px"><span class="ni">!</span><div>KB02@v2 <b>先登记再交接</b>：每笔写物资编码、名称、型号、借用人、<b>借出时间</b>、借用数量、计划归还日期；归还时必须检核完好情况。</div></div>';
  drawer("借用登记", "必填校验：借用人 / 数量 / 借出时间 / 预计归还",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="matBorrowSave()">确认借出</button>');
}
let _bPhotos = [];
function borrowPhotoPick(input) {
  const f = input.files && input.files[0]; if (!f) return;
  if (!/^image\//.test(f.type)) { toast("请选择图片文件"); return; }
  if (_bPhotos.length >= 3) { toast("借出照片最多 3 张"); input.value = ""; return; }
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => {
      const MAX = 640, sc = Math.min(1, MAX / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      _bPhotos.push({ pid: "", data: cv.toDataURL("image/jpeg", 0.7), at: nowStr(), by: whoName() });
      borrowWall();
      toast("已添加 " + _bPhotos.length + " 张借出照片");
    };
    img.src = fr.result;
  };
  fr.readAsDataURL(f);
  input.value = "";
}
function borrowWall() {
  const w = $("#b_wall"); if (!w) return;
  w.innerHTML = _bPhotos.length
    ? _bPhotos.map((p, i) => '<div style="position:relative;display:inline-block;margin:0 6px 6px 0"><img src="' + p.data + '" style="width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid #E2D6C8"><span onclick="_bPhotos.splice(' + i + ',1);borrowWall()" style="position:absolute;top:-4px;right:-4px;width:18px;height:18px;border-radius:50%;background:#B23A28;color:#fff;font-size:12px;line-height:18px;text-align:center;cursor:pointer">×</span></div>').join("")
    : '<span class="mini">尚未上传（必填 ≥1）</span>';
}
function matBorrowSave() {
  const mid = $("#b_mat").value, who = $("#b_who").value, qty = Number($("#b_qty").value),
    due = $("#b_due").value, at = $("#b_at").value;
  const m = S.materials.find(x => x.material_id === mid);
  if (!m) { toast("物资不存在"); return; }
  if (m.status !== "可用") { toast(mid + " 当前为「" + m.status + "」，仅「可用」物资可借出"); return; }
  let ok = true;
  if (!who) { $("#b_who").closest(".fld").classList.add("bad"); ok = false; }
  if (!Number.isInteger(qty) || qty <= 0 || qty > m.qty) { $("#b_qty").closest(".fld").classList.add("bad"); ok = false; }
  if (!at) { $("#b_at").closest(".fld").classList.add("bad"); ok = false; }
  if (!due) { $("#b_due").closest(".fld").classList.add("bad"); ok = false; }
  if (at && due && due < at.slice(0, 10)) { toast("预计归还日期不能早于借出时间"); return; }
  if (!ok) { toast("请先补齐必填项"); return; }
  if (!_bPhotos.length) { $("#b_photo").closest(".fld").classList.add("bad"); toast("借出照片必填：至少上传 1 张借出时的物资状态照片"); return; }
  const atStr = at.replace("T", " ");
  m.status = "借用中"; m.borrower = who; m.borrow_at = atStr; m.borrow_qty = qty; m.due_return = due; m.updated_at = nowStr();
  m.borrow_photos = _bPhotos.slice(); m.loan_task = ($("#b_task") || {}).value || ""; m.borrow_note = ($("#b_note").value || "").trim();
  S.mhistory.unshift({ material_id: mid, field: "借用登记", old_val: "在库", new_val: who + " · " + qty + m.unit + " · 借出 " + atStr + " · 应还 " + due, at: nowStr(), by_who: whoName(), source: "借用登记" });
  commit("借用登记", mid, who + " 借 " + qty + m.unit + "，借出 " + atStr + "，预计 " + due + " 归还");
  _bPhotos = [];
  closeDrawer(); render(); toast(mid + " 已登记借出（逾期将自动标红）");
}

function matReturn(id) {
  const m = S.materials.find(x => x.material_id === id);
  if (!m) return toast("物资不存在");
  if (m.status !== "借用中") return toast(id + " 当前为「" + m.status + "」，不在借用中，无需归还");
  const nowV = nowLocalInput();
  /* 借出时间必填；老数据没登记时按「应还-7天」反推默认值 */
  const batV = toLocalDT(m.borrow_at) || (m.due_return ? addDays(m.due_return, -7) + "T09:00" : nowV);
  const batHint = m.borrow_at ? "原登记 " + esc(m.borrow_at) + " · 可更正，改动写留痕" : "原登记未登记 · 已按应还日期反推，请核对";
  const body = '<div class="form">' +
    '<div class="fld full"><label>归还物资</label><input class="inp" value="' + esc(m.material_id + " " + m.name + " · " + (m.code || "")) + '" readonly style="background:#F5F5F1"></div>' +
    '<div class="fld"><label>借用人 <span class="hint">可更正登记错误</span></label>' +
    '<input class="inp" id="r_who" list="dl_rwho" value="' + esc(m.borrower || "") + '"><datalist id="dl_rwho">' +
    peopleNames().map(n => '<option value="' + esc(n) + '">').join("") + '</datalist></div>' +
    '<div class="fld"><label>借出时间 <span class="req">*</span><span class="hint">' + batHint + '</span></label><input class="inp" id="r_bat" type="datetime-local" value="' + batV + '"></div>' +
    '<div class="fld"><label>借出数量 <span class="hint">原登记 ' + esc(m.borrow_qty || m.qty) + esc(m.unit) + ' · 可更正</span></label>' +
    '<input class="inp" id="r_bq" type="number" min="1" step="1" value="' + esc(m.borrow_qty || m.qty) + '"></div>' +
    '<div class="fld"><label>归还时间 <span class="req">*</span></label><input class="inp" id="r_at" type="datetime-local" value="' + nowV + '"></div>' +
    '<div class="fld full"><label>检核结果 <span class="req">*</span></label>' +
    sel("r_res", [["完好", "完好（转可用）"], ["损坏可修复", "损坏 · 可修复（转待检）"], ["损坏报废", "损坏 · 报废（移入耗损物资）"]], "完好", "") + "</div>" +
    '<div class="fld"><label>核验数量 <span class="req">*</span><span class="hint">库管员当场核验</span></label><input class="inp" id="r_qty" type="number" min="0" step="1" value="' + esc(m.qty) + '"><div class="err">核验数量与台账不一致须说明</div></div>' +
    '<div class="fld full"><label>检核说明 <span class="req">*</span></label><input class="inp" id="r_note" placeholder="如：外观完好、功能正常 / 外壳破裂"><div class="err">检核说明必填</div></div></div>' +
    '<div class="note gray" style="margin-top:12px"><span class="ni">i</span><div>现场照片请在<b>前台/手机端</b>的「归还」中上传（后台不做图片上传）。损坏必须留照片，判报废后自动移入耗损物资。<br>' +
    (m.due_return && m.due_return < curDate() ? '该物资已逾期（应还 ' + esc(m.due_return) + "），归还记录会标注逾期。" : "") + "</div></div>";
  drawer("归还检核 · " + esc(id), "KB02@v2：归还时核验完好情况并登记",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn ok" onclick="matReturnSave(\'' + id + '\')">确认归还</button>');
}
function matReturnSave(id) {
  const m = S.materials.find(x => x.material_id === id);
  if (!m) { toast("物资不存在"); return; }
  if (m.status !== "借用中") { toast(id + " 当前为「" + m.status + "」，不在借用中，不能做归还登记"); return; }
  const q = Number($("#r_qty").value), at = $("#r_at").value, res = $("#r_res").value, note = ($("#r_note").value || "").trim();
  const who = ($("#r_who").value || "").trim(), bq = Number($("#r_bq").value);
  const bat = ($("#r_bat") ? $("#r_bat").value : "").trim();
  const oldQty = Number(m.borrow_qty || m.qty);
  if (!who) { toast("借用人不能为空（可更正，但不能清空）"); return; }
  if (!bat) { toast("借出时间必填：请补填借出日期与时间"); return; }
  if (!Number.isInteger(bq) || bq < 1 || bq > m.qty) { toast("借出数量须为 1–" + m.qty + " 的整数"); return; }
  if (!Number.isInteger(q) || q < 1) { toast("实际归还数量须为正整数"); return; }
  if (q > bq) { toast("实际归还数量不能大于借出数量（" + bq + "）"); return; }
  if (!at) { toast("请填写归还时间"); return; }
  if (bat > at) { toast("借出时间不能晚于归还时间"); return; }
  if (!note) { toast("检核说明必填"); return; }
  const od = m.due_return && m.due_return < curDate();
  const loss = bq - q;
  const old = (m.borrower || "—") + " · 借出 " + (m.borrow_at || "待确认") + " · 应还 " + (m.due_return || "待确认");
  if (who !== (m.borrower || "")) S.mhistory.unshift({ material_id: id, field: "借用人更正", old_val: m.borrower || "待确认", new_val: who, at: nowStr(), by_who: whoName(), source: "归还检核" });
  if (bq !== oldQty) S.mhistory.unshift({ material_id: id, field: "借出数量更正", old_val: oldQty + m.unit, new_val: bq + m.unit, at: nowStr(), by_who: whoName(), source: "归还检核" });
  const newBat = bat.replace("T", " ");
  if (newBat !== (m.borrow_at || "")) S.mhistory.unshift({ material_id: id, field: "借出时间更正", old_val: m.borrow_at || "未登记", new_val: newBat, at: nowStr(), by_who: whoName(), source: "归还检核" });
  m.return_qty = q; m.partial_loss = loss > 0 ? loss : 0;
  if (loss > 0) m.loss_note = "部分归还，短少 " + loss + m.unit + "：" + note;
  m.return_at = at.replace("T", " "); m.check_result = res; m.check_date = curDate();
  m.borrower = ""; m.borrow_at = ""; m.borrow_qty = ""; m.due_return = ""; m.loan_task = ""; m.updated_at = nowStr();
  m.status = (res === "完好" && loss === 0) ? "可用" : res === "损坏报废" ? "报废" : "待检";
  if (res === "损坏报废") { m.scrap_at = at.replace("T", " "); m.scrap_reason = note; m.scrap_by = whoName(); }
  S.mhistory.unshift({ material_id: id, field: loss > 0 ? "部分归还" : "归还", old_val: old, new_val: "检核 " + res + "（" + note + "）" + (od ? " · 逾期归还" : "") + " · 归还 " + q + "/" + bq + m.unit + (loss > 0 ? " · 差额 " + loss + m.unit + " 记损耗" : ""), at: nowStr(), by_who: whoName(), source: "归还核验" });
  commit("归还检核", id, res + " · 归还 " + q + "/" + bq + m.unit + (loss > 0 ? " · 短少 " + loss + m.unit : "") + (res === "损坏报废" ? " · 移入耗损物资" : ""));
  closeDrawer(); render();
  toast(res === "损坏报废" ? id + " 已判报废，移入耗损物资（只读）"
    : (loss > 0 ? id + " 已部分归还（" + q + "/" + bq + "），差额 " + loss + m.unit + " 记损耗 → " + m.status : id + " 已归还 → " + m.status));
}

function matCheck(id) { if(!need("mats","edit")) return;
  const m = S.materials.find(x => x.material_id === id);
  ask("送检完成 · " + id, "「" + esc(m.name) + "」将由 <b>待检</b> 转为 <b>可用</b>，并记录盘点时间 " + curDate() + "。", "确认完成送检", () => {
    m.status = "可用"; m.check_date = curDate(); m.updated_at = nowStr();
    S.mhistory.unshift({ material_id: id, field: "状态", old_val: "待检", new_val: "可用", at: nowStr(), by_who: whoName(), source: "送检完成" });
    commit("送检完成", id, "待检 → 可用");
    toast(id + " 已转为可用");
  });
}

function matHistory(id) {
  const m = S.materials.find(x => x.material_id === id);
  const hs = S.mhistory.filter(h => h.material_id === id);
  drawer("变更历史 · " + esc(id), esc(m.name) + " · 当前 " + esc(m.qty) + esc(m.unit) + " · " + esc(m.status),
    '<table class="plain"><thead><tr><th style="width:120px">时间</th><th style="width:66px">字段</th><th>前值</th><th>后值</th><th style="width:66px">操作人</th></tr></thead><tbody>' +
    (hs.length ? hs.map(h => "<tr><td class='mono' style='font-size:10.5px'>" + esc(h.at) + "</td><td>" + esc(h.field) + "</td><td>" + esc(h.old_val || "空") + "</td><td><b>" + esc(h.new_val || "空") + "</b></td><td>" + esc(h.by_who || "—") + "</td></tr>").join("")
      : '<tr><td colspan="5">' + empty("暂无变更", "借用 / 归还 / 编辑后自动留痕") + "</td></tr>") + "</tbody></table>" +
    '<div class="note gray" style="margin-top:10px"><span class="ni">i</span><div>每次变更一行，可完整还原 M03 等物资的数量变化（C05 验收）。</div></div>',
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>' + (m.status === "可用" ? '<button class="btn" onclick="closeDrawer();matBorrow(\'' + id + '\')">借用登记</button>' : ""));
}
function matExport() {
  const head_ = "material_id,name,category,qty,unit,status,location,owner,check_date,borrower,due_return";
  const body = S.materials.map(m => [m.material_id, m.name, m.category, m.qty, m.unit, m.status, m.location, m.owner, m.check_date, m.borrower, m.due_return].map(csvCell).join(",")).join("\r\n");
  download("materials_" + sysToday() + ".csv", head_ + "\r\n" + body);
  toast("已导出 " + S.materials.length + " 条物资");
}

/* ================= 06 工作日志 ================= */
function vLogs() {
  const F = FILT.logs;
  const drafts = S.logs.filter(l => l.status === "草稿"), sent = S.logs.filter(l => l.status === "已发送");
  const withPh = S.logs.filter(l => (l.photos || []).length).length;

  let rows = S.logs.slice();
  if (UI.logTab === "draft") rows = drafts;
  if (UI.logTab === "sent") rows = sent;
  if (F.proj) rows = rows.filter(l => l.project_id === F.proj);
  if (F.status) rows = rows.filter(l => l.status === F.status);
  if (F.q) { const q = F.q.toLowerCase(); rows = rows.filter(l => (l.log_id + l.content + (l.evidence_id || "")).toLowerCase().includes(q)); }
  rows.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const head_ = head("FR-06 · Worklog", "06", "工作日志",
    "字段：日期 / 事项 / 成果 / <b>证据 ID</b> / 问题和下一步 · 可关联项目与任务 · <b>草稿与已发送分列</b> · 任务数 / 物资数 / 日志数在总览、报表、日报三处口径一致（C06）",
    '<button class="btn ghost" onclick="logExport()">⭳ 导出 CSV</button><button class="btn" onclick="logForm()">＋ 新建日志</button>');

  const tabs = '<div class="tabs">' +
    [["all", "全部", S.logs.length], ["draft", "草稿", drafts.length], ["sent", "已发送", sent.length]]
      .map(t => '<div class="tab ' + (UI.logTab === t[0] ? "on" : "") + '" onclick="UI.logTab=\'' + t[0] + '\';render()">' + t[1] + '<span class="n">' + t[2] + "</span></div>").join("") + "</div>";

  const bar = '<div class="tbar">' +
    '<input class="inp search w200" id="lq" placeholder="搜索内容 / 证据 ID" value="' + esc(F.q) + '" oninput="onLogQ(this.value)">' +
    sel("lproj", [["", "全部项目"]].concat(S.projects.map(p => [p.project_id, p.project_id + " " + p.name])), F.proj, "FILT.logs.proj=this.value;render()") +
    '<span class="grow"></span>' +
    (F.sel.size ? '<span class="pill brand">已选 ' + F.sel.size + ' 条</span><button class="btn sm ok" onclick="logBulkSend()">批量发送</button>' : "") +
    '<span class="mini">共 ' + rows.length + " 条</span></div>";

  const table = '<table class="dt"><thead><tr>' +
    '<th style="width:32px"><input type="checkbox" class="ck" onclick="logSelAll(this.checked)"></th>' +
    '<th style="width:56px">ID</th><th style="width:92px">日期</th><th style="width:66px">项目</th><th style="width:66px">任务</th>' +
    '<th>内容</th><th style="width:104px">证据 ID</th><th style="width:72px">状态</th><th style="width:130px">操作</th></tr></thead><tbody>' +
    (rows.length ? rows.map(l => '<tr class="' + (F.sel.has(l.log_id) ? "sel" : "") + '">' +
      '<td><input type="checkbox" class="ck" ' + (F.sel.has(l.log_id) ? "checked" : "") + ' onclick="logSel(\'' + l.log_id + "',this.checked)\"></td>" +
      '<td class="id">' + esc(l.log_id) + '</td><td class="t-date">' + esc(l.date) + "</td><td>" + esc(l.project_id || "—") + "</td><td>" + esc(l.task_id || "—") + "</td>" +
      '<td style="line-height:1.7">' + esc(l.content) + "</td>" +
      '<td class="mono">' + (l.evidence_id ? esc(l.evidence_id) : '<span class="tbd">待补充</span>') + "</td>" +
      "<td>" + pill(l.status) + "</td>" +
      '<td><div class="rowacts"><button class="btn xs ghost" onclick="logForm(\'' + l.log_id + '\')">编辑</button>' +
      (l.status === "草稿" ? '<button class="btn xs ok" onclick="logSend(\'' + l.log_id + '\')">发送</button>' : "") +
      '<button class="btn xs danger" onclick="logDel(\'' + l.log_id + '\')">删除</button>' + "</div></td></tr>").join("")
      : '<tr><td colspan="9">' + empty("暂无日志", "点右上角新建") + "</td></tr>") + "</tbody></table>";

  return head_ +
    '<div class="stats c4">' +
    stat({ label: "日志总数", value: S.logs.length, foot: "覆盖 " + new Set(S.logs.map(l => l.project_id)).size + " 个项目", pct: 100 }) +
    stat({ label: "草稿", value: drafts.length, foot: "未发送，不计入日报统计", tone: "warn", pct: S.logs.length ? drafts.length / S.logs.length * 100 : 0, go: "UI.logTab='draft';render()" }) +
    stat({ label: "已发送", value: sent.length, foot: "可进入 AI 整理选材池", tone: "ok", pct: S.logs.length ? sent.length / S.logs.length * 100 : 0, go: "UI.logTab='sent';render()" }) +
    stat({ label: "现场照片率", value: (S.logs.length ? Math.round(withPh / S.logs.length * 100) : 0) + "%", foot: withPh + " / " + S.logs.length + " 条有现场照片", tone: "ok", pct: S.logs.length ? withPh / S.logs.length * 100 : 0 }) +
    "</div>" +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>日志列表</h3><span class="sub">与前台「06 工作日志」同一份数据</span></div>' + tabs + bar + table + "</div>" +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>三处口径一致性自检（C06）</h3><span class="sub">总览 / 报表 / 日报取同一数据源</span></div>' +
    '<div class="pb"><div class="g3">' +
    '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="mini">任务</div><div class="disp" style="font-size:23px;color:var(--ink)">' + S.tasks.length + '</div><div class="mini">含考核 ' + S.tasks.filter(t => t.category === "考核").length + " 条</div></div>" +
    '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="mini">物资</div><div class="disp" style="font-size:23px;color:var(--ink)">' + S.materials.length + '</div><div class="mini">待检 ' + S.materials.filter(m => m.status === "待检").length + " 条</div></div>" +
    '<div style="border:1px solid var(--line);border-radius:10px;padding:11px 13px"><div class="mini">日志</div><div class="disp" style="font-size:23px;color:var(--ink)">' + S.logs.length + '</div><div class="mini">草稿 ' + drafts.length + " 条</div></div>" +
    "</div>" +
    '<div class="note teal" style="margin-top:10px"><span class="ni">✓</span><div>三个数字全部由同一份本地数据实时计算（非硬编码），与前台工作台一致；差异如需解释，请在日志中写明。</div></div></div></div>';
}

function onLogQ(v) { FILT.logs.q = v; deferRender("lq"); }
function logSel(id, on) { on ? FILT.logs.sel.add(id) : FILT.logs.sel.delete(id); render(); }
function logSelAll(on) { S.logs.forEach(l => on ? FILT.logs.sel.add(l.log_id) : FILT.logs.sel.delete(l.log_id)); render(); }

function logForm(id) {
  const l = S.logs.find(x => x.log_id === id) || null;
  const tasks = S.tasks;
  const ops = peopleNames();
  const body = '<div class="form">' +
    '<div class="fld"><label>日志 ID <span class="req">*</span></label><input class="inp" id="g_id" value="' + esc(l ? l.log_id : "L" + pad(S.logs.length + 1)) + '"' + (l ? " readonly" : "") + "></div>" +
    '<div class="fld"><label>日期 <span class="req">*</span></label><input class="inp" type="date" id="g_date" value="' + esc(l ? l.date : curDate()) + '"></div>' +
    '<div class="fld"><label>关联项目</label>' + sel("g_proj", S.projects.map(p => [p.project_id, p.project_id + " " + p.name]), l ? l.project_id : (S.projects[0] || {}).project_id, "") + "</div>" +
    '<div class="fld"><label>关联任务</label>' + sel("g_task", [["", "不关联"]].concat(tasks.map(t => [t.task_id, t.task_id + " " + t.title])), l ? l.task_id : "", "") + "</div>" +
    '<div class="fld"><label>操作人员 <span class="req">*</span><span class="hint">记录人＝实际操作人</span></label>' +
    sel("g_op", [["", "请选择"]].concat(ops.map(n => [n, n])), l ? (l.operator || "") : ((ME && ME.name) || ""), "") + '<div class="err">操作人员必填</div></div>' +
    '<div class="fld full"><label>事项与成果 <span class="req">*</span><span class="hint">写清做了什么、结果如何</span></label><textarea id="g_content" style="min-height:110px">' + esc(l ? l.content : "") + '</textarea><div class="err">内容必填</div></div>' +
    '<div class="fld full"><label>现场照片<span class="hint">v2.0 起取代证据 ID；照片在手机端/前台拍摄上传</span></label>' +
    '<div class="mini">' + ((l && (l.photos || []).length) ? "已有 " + l.photos.length + " 张（" + l.photos.map(p => p.by || "—").join("、") + "）" : "暂无照片 · 请在前台「06 工作日志」中上传") + "</div></div>" +
    '<div class="fld"><label>状态</label>' + sel("g_st", ["草稿", "已发送"], l ? l.status : "草稿", "") + "</div>" +
    '<div class="fld full"><label>问题与下一步</label><input class="inp" id="g_next" value="' + esc(l ? (l.next || "") : "") + '" placeholder="如：送检单位联系方式待确认"></div>' +
    "</div>";
  drawer(l ? "编辑日志 " + esc(l.log_id) : "新建日志", "草稿 → 已发送 是明确的状态流转，发送后进入 AI 整理选材池",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="logSave(' + (l ? "'" + l.log_id + "'" : "null") + ')">' + (l ? "保存" : "创建") + "</button>");
}
function logSave(id) { if(!need("logs","edit")) return;
  const content = $("#g_content").value.trim();
  const op = $("#g_op").value;
  if (!content) { document.getElementById("g_content").closest(".fld").classList.add("bad"); return; }
  if (!op) { $("#g_op").closest(".fld").classList.add("bad"); toast("请选择操作人员"); return; }
  const old = id ? S.logs.find(x => x.log_id === id) : null;
  const patch = {
    log_id: $("#g_id").value.trim(), date: $("#g_date").value, project_id: $("#g_proj").value,
    task_id: $("#g_task").value, content, operator: op, status: $("#g_st").value,
    next: $("#g_next").value.trim(), is_demo: old ? old.is_demo : 0,
    photos: old ? (old.photos || []) : []
  };
  if (!ID_RE.test(patch.log_id)) { toast("日志 ID 非法"); return; }
  if (id) { Object.assign(old, patch); commit("编辑日志", id, patch.status + " · " + content.slice(0, 30)); }
  else {
    if (S.logs.some(x => x.log_id === patch.log_id)) { toast("日志 ID 已存在"); return; }
    S.logs.push(patch); commit("新建日志", patch.log_id, "记录人 " + op + " · " + content.slice(0, 30));
  }
  closeDrawer(); render(); toast("日志已保存（三处口径一致）");
}
function logSend(id) { if(!need("logs","edit")) return;
  const l = S.logs.find(x => x.log_id === id);
  l.status = "已发送"; commit("发送日志", id, "草稿 → 已发送（进入 AI 选材池）");
  toast(id + " 已发送");
}
function logBulkSend() { if(!need("logs","edit")) return;
  const ids = Array.from(FILT.logs.sel);
  ids.forEach(id => { const l = S.logs.find(x => x.log_id === id); if (l) l.status = "已发送"; });
  FILT.logs.sel.clear();
  commit("批量发送日志", ids.join("、").slice(0, 100), ids.length + " 条草稿 → 已发送");
  toast("已发送 " + ids.length + " 条");
}
function logExport() {
  const head_ = "log_id,date,project_id,task_id,content,evidence_id,status";
  const body = S.logs.map(l => [l.log_id, l.date, l.project_id, l.task_id, l.content, l.evidence_id, l.status].map(csvCell).join(",")).join("\r\n");
  download("logs_" + sysToday() + ".csv", head_ + "\r\n" + body);
  toast("已导出 " + S.logs.length + " 条日志");
}

/* ================= 07 AI 任务包 ================= */
function vAI() {
  const packs = (S.packs || []).slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const reports = (S.reports || []).slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const cur = packs.find(p => p.pack_id === UI.pack) || packs[0] || null;
  if (cur) UI.pack = cur.pack_id;

  const head_ = head("FR-07 · AI Workflow", "07", "AI 整理与周报",
    "选材 → 生成带<b>任务包 ID 与来源 ID</b> 的资料包与可复制指令 → 交 WorkBuddy 实际整理 → 结果导回 → <b>逐条校验</b> → 人工「已采纳 / 退回（写明原因）」· 事实引用必须带 <b>KBxx@vN</b> · 禁止固定答案冒充 AI",
    '<button class="btn ghost" onclick="aiCopyCmd()">⧉ 复制当前指令</button><button class="btn" onclick="aiNew()">＋ 新建任务包</button>');

  const tabs = '<div class="tabs">' +
    '<div class="tab ' + (UI.aiTab === "packs" ? "on" : "") + '" onclick="UI.aiTab=\'packs\';render()">任务包<span class="n">' + packs.length + "</span></div>" +
    '<div class="tab ' + (UI.aiTab === "reports" ? "on" : "") + '" onclick="UI.aiTab=\'reports\';render()">报告<span class="n">' + reports.length + "</span></div></div>";

  if (UI.aiTab === "reports") {
    return head_ + '<div class="panel">' + tabs +
      '<table class="dt"><thead><tr><th style="width:96px">报告 ID</th><th style="width:96px">任务包</th><th style="width:104px">周期</th><th>正文摘要</th><th style="width:76px">状态</th><th style="width:130px">采纳时间</th><th style="width:66px">操作</th></tr></thead><tbody>' +
      (reports.length ? reports.map(r => '<tr><td class="id">' + esc(r.report_id) + "</td><td>" + esc(r.pack_id) + "</td><td>" + esc(r.period || "—") + "</td>" +
        "<td>" + esc((r.body || "").slice(0, 60)) + "…</td><td>" + pill(r.status) + '</td><td class="t-date">' + esc((r.adopted_at || "—").slice(0, 16)) + "</td>" +
        '<td><button class="btn xs ghost" onclick="reportView(\'' + r.report_id + '\')">查看</button></td></tr>').join("")
        : '<tr><td colspan="7">' + empty("暂无报告", "在任务包中「采纳」后自动生成报告") + "</td></tr>") + "</tbody></table></div>";
  }

  const list = '<div class="listpane">' +
    (packs.length ? packs.map(p => '<div class="listitem ' + (cur && p.pack_id === cur.pack_id ? "on" : "") + '" onclick="UI.pack=\'' + p.pack_id + '\';render()">' +
      '<div class="t1"><span class="mono">' + esc(p.pack_id) + "</span>" + esc(p.title) + "</div>" +
      '<div class="t2">' + pill(p.status) + "<span>" + esc(p.items.length) + " 条选材</span><span>" + esc(p.created_at.slice(5, 16)) + "</span></div></div>").join("")
      : empty("暂无任务包", "点右上角新建，选择任务 / 日志 / 物资 / 知识条目")) + "</div>";

  let detail = "";
  if (!cur) {
    detail = '<div class="panel" style="margin-bottom:0"><div class="pb">' + empty("请先新建任务包", "选材结构一次写死，同一任务包可复现结构一致的结果") + "</div></div>";
  } else {
    const items = cur.items || [];
    const checks = cur.checks || [];
    const passed = checks.filter(c => c.ok).length;
    detail = '<div class="panel" style="margin-bottom:0"><div class="ph"><span class="dot"></span><h3>' + esc(cur.pack_id) + " · " + esc(cur.title) + "</h3>" +
      '<span class="sub">创建 ' + esc(cur.created_at) + " · " + esc(cur.by) + "</span>" +
      '<div class="tools">' + pill(cur.status) + '<button class="btn sm ghost" onclick="aiDel(\'' + cur.pack_id + '\')">删除</button></div></div>' +
      '<div class="pb">' +
      '<div class="sec-title first">① 选材（来源 ID 可逐条溯源）</div>' +
      '<div class="row" style="gap:6px;margin-bottom:12px">' + items.map(i => '<span class="chip">' + esc(i) + "</span>").join("") + "</div>" +
      '<div class="sec-title">② 指令（可复制到 WorkBuddy 执行）</div>' +
      '<div class="codebox" id="cmdbox">' + esc(cur.cmd) + "</div>" +
      '<div class="row" style="margin:8px 0 14px"><button class="btn sm ghost" onclick="aiCopyCmd()">复制指令</button>' +
      '<span class="mini">选材结构一次写死；事实引用必须带 KB 编号 + 版本，禁止编造</span></div>' +
      '<div class="sec-title">③ 结果导回</div>' +
      '<textarea id="airesult" style="width:100%;min-height:120px;font-family:Consolas,monospace;font-size:12px;border:1px solid var(--line);border-radius:9px;padding:10px;line-height:1.8;outline:none" placeholder="把 WorkBuddy 的真实输出粘贴到这里（含引用编号）">' + esc(cur.result || "") + "</textarea>" +
      '<div class="row" style="margin-top:8px">' +
      '<button class="btn sm" onclick="aiVerify(\'' + cur.pack_id + '\')">④ 逐条校验</button>' +
      '<button class="btn sm ghost" onclick="aiSimulate(\'' + cur.pack_id + '\',false)">填入合规输出示例</button>' +
      '<button class="btn sm ghost" onclick="aiSimulate(\'' + cur.pack_id + '\',true)">填入缺陷输出（演示退回）</button>' +
      '<span class="grow"></span><span class="mini">校验项：引用格式 / 事实可溯源 / 未通过单列</span></div>' +
      (checks.length ? '<div style="margin-top:12px"><div class="sec-title">⑤ 校验结果 ' + passed + " / " + checks.length + " 通过</div>" +
        checks.map(c => '<div style="display:flex;gap:8px;align-items:flex-start;padding:7px 10px;border:1px solid ' + (c.ok ? "var(--teal-line)" : "var(--badline)") + ";background:" + (c.ok ? "var(--teal-soft)" : "var(--badbg)") + ';border-radius:8px;margin-bottom:6px">' +
          '<b style="color:' + (c.ok ? "var(--teal)" : "var(--bad)") + '">' + (c.ok ? "✓" : "✗") + "</b><div style='font-size:12px;line-height:1.7'><b>" + esc(c.name) + "</b> — " + esc(c.msg) + "</div></div>").join("") +
        '<div class="row" style="margin-top:10px">' +
        '<button class="btn ok" ' + (checks.some(c => !c.ok) ? "disabled" : "") + ' onclick="aiAdopt(\'' + cur.pack_id + '\')">采纳并生成报告</button>' +
        '<button class="btn danger" onclick="aiReject(\'' + cur.pack_id + '\')">退回并写明原因</button>' +
        (checks.some(c => !c.ok) ? '<span class="mini" style="color:var(--bad)">存在未通过项，无法采纳（须退回并写明原因）</span>' : "") +
        "</div></div>" : "") +
      "</div></div>";
  }

  return head_ + '<div class="split w330">' + list + detail + "</div>" +
    '<div class="panel" style="margin-top:16px"><div class="ph"><span class="dot"></span><h3>校验规则</h3><span class="sub">与 SRS 4.7 一致</span></div>' +
    '<div class="pb"><div class="g3">' +
    '<div class="note gray"><b>引用格式</b><div style="margin-top:3px">事实后必须带 KBxx@vN，如「KB02@v2」；缺版本号视为不合格。</div></div>' +
    '<div class="note gray"><b>事实可溯源</b><div style="margin-top:3px">每条事实必须能指回任务 / 日志 / 物资的具体 ID，无法溯源的表述删除。</div></div>' +
    '<div class="note gray"><b>退回不静默</b><div style="margin-top:3px">未通过的单列显示；退回必须写明原因，保留在报告中可查。</div></div>' +
    "</div></div></div>";
}

function aiNew() {
  const tasks = S.tasks.filter(t => t.status !== "待办").slice(0, 20);
  const logs = S.logs.slice(0, 20);
  const mats = S.materials.filter(m => m.status === "待检" || m.status === "借用中").slice(0, 10);  /* 去重：待检与借用中不重复计入 */
  const kbs = S.kb.filter(k => k.version_status === "当前有效");
  const chk = (id, label, extra) => '<label style="display:flex;gap:7px;align-items:flex-start;padding:5px 0;font-size:12px;color:#33322C">' +
    '<input type="checkbox" class="ck ai-item" value="' + esc(id) + '" style="margin-top:3px">' +
    '<span><b class="mono" style="color:var(--brand-d)">' + esc(id) + "</b> " + esc(label) + (extra ? ' <span class="mini">' + esc(extra) + "</span>" : "") + "</span></label>";

  const body = '<div class="form">' +
    '<div class="fld full"><label>任务包标题 <span class="req">*</span></label><input class="inp" id="a_title" value="本周工作周报（' + curDate() + '）"><div class="err">标题必填</div></div>' +
    '<div class="fld full"><label>要回答的问题</label><input class="inp" id="a_q" value="本周物资借还与任务完成情况如何？逾期物资是否已上报？"></div>' +
    "</div>" +
    '<div class="sec-title" style="margin-top:14px">任务</div><div style="max-height:150px;overflow:auto;border:1px solid var(--line);border-radius:9px;padding:6px 10px">' +
    tasks.map(t => chk(t.task_id, t.title, t.status + " · " + (t.owner || "待确认"))).join("") + "</div>" +
    '<div class="sec-title" style="margin-top:12px">日志</div><div style="max-height:130px;overflow:auto;border:1px solid var(--line);border-radius:9px;padding:6px 10px">' +
    logs.map(l => chk(l.log_id, l.content.slice(0, 24), l.date + " · " + l.status)).join("") + "</div>" +
    '<div class="sec-title" style="margin-top:12px">物资事实</div><div style="max-height:120px;overflow:auto;border:1px solid var(--line);border-radius:9px;padding:6px 10px">' +
    mats.map(m => chk(m.material_id, m.name, m.qty + m.unit + " · " + m.status + (m.borrower ? " · " + m.borrower : ""))).join("") + "</div>" +
    '<div class="sec-title" style="margin-top:12px">知识条目（当前有效版本）</div><div style="max-height:150px;overflow:auto;border:1px solid var(--line);border-radius:9px;padding:6px 10px">' +
    kbs.map(k => chk(k.kb_id + "@" + k.version, k.title, k.category)).join("") + "</div>" +
    '<div class="note" style="margin-top:12px"><span class="ni">!</span><div>至少勾选 1 个知识条目与 1 条事实；引用必须带版本号，否则校验不过。</div></div>';

  drawer("新建任务包", "选材 → 生成指令；包 ID 自动编号，结构一次写死",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="aiCreate()">生成资料包与指令</button>');
}

function aiCreate() { if(!need("ai","edit")) return;
  const title = $("#a_title").value.trim();
  if (!title) { toast("请填写标题"); return; }
  const items = Array.from(document.querySelectorAll(".ai-item:checked")).map(x => x.value);
  const kbs = items.filter(i => /^KB\d+@v\d+$/.test(i));
  const facts = items.filter(i => !/^KB\d+@v\d+$/.test(i));
  if (!kbs.length) { toast("至少勾选 1 个知识条目（引用需带版本）"); return; }
  if (!facts.length) { toast("至少勾选 1 条任务 / 日志 / 物资事实"); return; }

  const pid = "AP" + pad((S.packs || []).length + 1);
  const cmd = [
    "【任务包 " + pid + "】" + title,
    "问题：" + ($("#a_q").value.trim() || "（未填写）"),
    "一、选材（共 " + items.length + " 项，来源 ID 不可改动）：",
    ...items.map(i => "  - " + i),
    "二、要求：",
    "  1) 每条事实后标注来源 ID；知识引用必须写成 KB编号@版本（例：KB02@v2）；",
    "  2) 无法溯源的内容一律不写，宁可缺项也不编造；",
    "  3) 输出分为「一、任务进展」「二、物资情况」「三、依据条目」三段；",
    "  4) 不要输出与选材无关的推测。"
  ].join("\n");

  (S.packs = S.packs || []).push({
    pack_id: pid, title, question: $("#a_q").value.trim(), items, status: "待校验",
    cmd, result: "", checks: [], created_at: nowStr(), by: whoName()
  });
  UI.pack = pid;
  commit("生成 AI 任务包", pid, items.length + " 条选材 · " + title);
  closeDrawer(); toast("已生成 " + pid + "，可复制指令交 WorkBuddy");
}

function aiCopyCmd() {
  const cur = (S.packs || []).find(p => p.pack_id === UI.pack);
  if (!cur) { toast("请先选择任务包"); return; }
  const t = cur.cmd;
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(() => toast("指令已复制")).catch(() => fallbackCopy(t));
  else fallbackCopy(t);
}
function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); toast("指令已复制"); } catch (e) { toast("复制失败，请手动选择"); }
  ta.remove();
}

function aiSimulate(id, defect) {
  const p = (S.packs || []).find(x => x.pack_id === id);
  const facts = p.items.filter(i => !/^KB/.test(i));
  const kbs = p.items.filter(i => /^KB/.test(i));
  const lines = ["【周报草稿 · 由 WorkBuddy 整理】", "一、任务进展："];
  facts.filter(f => /^K/.test(f)).forEach(f => {
    const t = S.tasks.find(x => x.task_id === f);
    if (t) lines.push("  " + f + " " + t.title + "：" + t.status + "（负责人 " + (t.owner || "待确认") + "）。");
  });
  if (!facts.some(f => /^K/.test(f))) lines.push("  （未勾选任务事实）");
  lines.push("二、物资情况：");
  facts.filter(f => /^M/.test(f)).forEach(f => {
    const m = S.materials.find(x => x.material_id === f);
    if (m) lines.push("  " + f + " " + m.name + " 共 " + m.qty + m.unit + "，状态 " + m.status + (m.borrower ? "，借用人 " + m.borrower + "，预计归还 " + m.due_return : "") + "。");
  });
  if (!facts.some(f => /^M/.test(f))) lines.push("  （未勾选物资事实）");
  facts.filter(f => /^L/.test(f)).forEach(f => {
    const l = S.logs.find(x => x.log_id === f);
    if (l) lines.push("  日志 " + f + "：" + l.content);
  });
  lines.push("三、依据条目：" + (defect ? kbs.map(k => k.split("@")[0]).join("、") + "（未标版本）" : kbs.join("、")));
  $("#airesult").value = lines.join("\n");
  toast(defect ? "已填入缺陷输出（缺版本号），可直接点校验演示退回" : "已填入合规输出示例");
}

function aiVerify(id) {
  const p = (S.packs || []).find(x => x.pack_id === id);
  const text = $("#airesult").value.trim();
  if (!text) { toast("请先粘贴导回结果"); return; }
  p.result = text;

  const kbs = p.items.filter(i => /^KB/.test(i));
  const facts = p.items.filter(i => !/^KB/.test(i));
  /* 先移除带版本的引用，再找裸 KB 编号（避免 KB02@v2 被回溯误判） */
  const badRefs = (text.replace(/KB\d+@v\d+/g, "").match(/KB\d+/g) || []);
  const citedKb = text.match(/KB\d+@v\d+/g) || [];
  const missingKb = kbs.filter(k => !text.includes(k));
  const citedFacts = facts.filter(f => text.includes(f));
  const unknownIds = (text.match(/\b(K|M|L)\d{2,}\b/g) || []).filter(x => !p.items.includes(x) && !facts.includes(x));

  const checks = [
    { name: "引用格式（KBxx@vN）", ok: badRefs.length === 0 && citedKb.length > 0, msg: badRefs.length ? "发现 " + badRefs.length + " 处缺版本号引用：" + Array.from(new Set(badRefs)).join("、") : (citedKb.length ? "全部引用带版本：" + citedKb.join("、") : "未发现任何知识引用") },
    { name: "知识条目覆盖", ok: missingKb.length === 0, msg: missingKb.length ? "选材中的 " + missingKb.join("、") + " 未在输出中引用" : "选材知识条目全部被引用" },
    { name: "事实可溯源", ok: citedFacts.length >= Math.min(2, facts.length) && unknownIds.length === 0, msg: unknownIds.length ? "出现选材外的 ID：" + unknownIds.join("、") : "命中 " + citedFacts.length + " / " + facts.length + " 条选材事实，均可指回原始记录" },
    { name: "禁止编造（无来源表述）", ok: !/(大概|据悉|据了解|估摸|或许差不多)/.test(text), msg: /(大概|据悉|据了解|估摸|或许差不多)/.test(text) ? "存在推测性表述，需删除或补来源（字段名「预计归还」不算）" : "未发现推测性表述" }
  ];
  p.checks = checks;
  p.status = checks.every(c => c.ok) ? "待采纳" : "待校验";
  commit("AI 结果校验", id, checks.filter(c => c.ok).length + " / " + checks.length + " 通过");
  toast("校验完成：" + checks.filter(c => c.ok).length + " / " + checks.length + " 通过");
}

function aiAdopt(id) { if(!need("ai","edit")) return;
  const p = (S.packs || []).find(x => x.pack_id === id);
  if (!p.checks || !p.checks.length) { toast("请先校验"); return; }
  if (p.checks.some(c => !c.ok)) { toast("存在未通过项，不能采纳"); return; }
  const rid = "RP" + pad((S.reports || []).length + 1);
  ask("采纳并生成报告？", "将生成报告 <b>" + rid + "</b>，采纳结果写入报告库与审计痕迹；任务包状态变为「已采纳」。", "确认采纳", () => {
    (S.reports = S.reports || []).push({
      report_id: rid, pack_id: p.pack_id, period: "第 45 周（" + (S.demoDate || sysToday()) + "）",
      body: p.result, status: "已采纳", created_at: nowStr(), adopted_at: nowStr(), by: whoName()
    });
    p.status = "已采纳";
    commit("采纳 AI 结果", p.pack_id, "生成报告 " + rid);
    toast("已采纳，报告 " + rid + " 已生成");
  });
}

function aiReject(id) {
  const p = (S.packs || []).find(x => x.pack_id === id);
  drawer("退回 · " + esc(id), "退回必须写明具体原因（SRS 4.7：不静默丢弃）",
    '<div class="form"><div class="fld full"><label>退回原因 <span class="req">*</span></label>' +
    '<textarea id="rj_reason" style="min-height:100px" placeholder="例：依据条目未标注版本号，KB02 应为 KB02@v2；物资逾期天数未给出">依据条目未标注版本号</textarea><div class="err">原因必填</div></div></div>',
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn danger" onclick="aiRejectSave(\'' + id + '\')">确认退回</button>');
}
function aiRejectSave(id) { if(!need("ai","edit")) return;
  const reason = $("#rj_reason").value.trim();
  if (!reason) { toast("请填写退回原因"); return; }
  const p = (S.packs || []).find(x => x.pack_id === id);
  p.status = "退回";
  (S.reports = S.reports || []).push({
    report_id: "RP" + pad((S.reports || []).length + 1), pack_id: p.pack_id, period: "第 45 周",
    body: p.result, status: "退回", created_at: nowStr(), adopted_at: "", by: whoName(), reason
  });
  commit("退回 AI 结果", id, reason.slice(0, 100));
  closeDrawer(); toast("已退回并记录原因");
}

function aiDel(id) { if(!need("ai","admin")) return;
  ask("删除任务包 " + id + "？", "选材、指令与校验记录将一并移除（痕迹保留）。", "确认删除", () => {
    S.packs = (S.packs || []).filter(p => p.pack_id !== id);
    UI.pack = "";
    commit("删除任务包", id, "");
    toast("已删除");
  }, true);
}

function reportView(id) {
  const r = (S.reports || []).find(x => x.report_id === id);
  drawer(r.report_id + " · " + (r.period || ""), "来源任务包 " + esc(r.pack_id) + " · " + esc(r.by) + " · " + esc(r.status),
    '<div class="codebox" style="max-height:none;background:#FCFCFA;color:#33322C;border:1px solid var(--line)">' + esc(r.body || "") + "</div>" +
    (r.reason ? '<div class="note bad" style="margin-top:10px"><span class="ni">!</span><div>退回原因：' + esc(r.reason) + "</div></div>" : ""),
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}

/* ================= 08 数据导入 ================= */
const IMP = { type: "tasks", text: "", strategy: "skip", preview: null };

const IMP_DEF = {
  tasks: { label: "任务", key: "task_id", cols: "task_id,title,project_id,category,owner,due_date,priority,status,note" },
  materials: { label: "物资", key: "material_id", cols: "material_id,name,category,qty,unit,status,location,owner,check_date" },
  projects: { label: "项目", key: "project_id", cols: "project_id,name,goal,start_date,end_date,status" },
  logs: { label: "日志", key: "log_id", cols: "log_id,date,project_id,task_id,content,evidence_id,status" }
};

function vImport() {
  const batches = (S.batches || []).slice().sort((a, b) => b.at.localeCompare(a.at));
  const head_ = head("FR-08 · Import", "08", "数据导入",
    "CSV 预览 → 字段检查 → <b>按 ID 幂等更新</b>（同一 ID 多次导入只保留最新、不新增行）· 重复 / 缺失 / 冲突提示 · 缺失不猜补 · 每批次落 import_batches 报告（total / added / updated / conflicts / skipped）· 支持任务 / 物资 / 项目 / 日志四类",
    '<button class="btn ghost" onclick="impSample()">⌁ 填示例数据</button><button class="btn ghost" onclick="impExportCur()">⭳ 导出当前类型</button><button class="btn" onclick="impPreview()">预览与字段检查 →</button>');

  const form = '<div class="panel"><div class="ph"><span class="dot"></span><h3>① 选择类型并上传 / 粘贴 CSV</h3><span class="sub">首行为字段名，逗号分隔</span>' +
    '<div class="tools">' + sel("imp_type", [["tasks", "任务"], ["materials", "物资"], ["projects", "项目"], ["logs", "日志"]], IMP.type, "IMP.type=this.value;IMP.preview=null;render()") + "</div></div>" +
    '<div class="pb">' +
    '<div class="note gray" style="margin-bottom:10px"><span class="ni">i</span><div>当前类型字段：<code class="mono">' + IMP_DEF[IMP.type].cols + "</code> · 主键 <b>" + IMP_DEF[IMP.type].key + "</b>（重复导入按此去重）</div></div>" +
    '<textarea id="imp_text" style="width:100%;min-height:170px;font-family:Consolas,monospace;font-size:11.8px;border:1px solid var(--line);border-radius:9px;padding:10px;line-height:1.75;outline:none" ' +
    'placeholder="' + esc(IMP_DEF[IMP.type].cols + "\nK11,示例任务,P-PX-01,培训,陈晨,2026-10-30,中,待办,") + '">' + esc(IMP.text) + "</textarea>" +
    '<div class="row" style="margin-top:9px"><label class="btn ghost sm" style="cursor:pointer">⭱ 选择 CSV 文件<input type="file" accept=".csv,text/csv" style="display:none" onchange="impFile(this)"></label>' +
    '<button class="btn sm" onclick="impPreview()">预览与字段检查</button>' +
    '<span class="mini">文件仅在本机解析，不上传</span></div></div></div>';

  const prev = IMP.preview;
  const prevHtml = prev ? '<div class="panel"><div class="ph"><span class="dot"></span><h3>② 预览与字段检查</h3><span class="sub">共 ' + prev.total + " 行 · 字段 " + prev.headers.length + " 列</span>" +
    '<div class="tools">' + (prev.missing.length ? '<span class="pill warn">缺列 ' + prev.missing.length + "</span>" : '<span class="pill ok">字段齐全</span>') +
    (prev.conflicts.length ? '<span class="pill bad">冲突 ' + prev.conflicts.length + "</span>" : '<span class="pill ok">无冲突</span>') + "</div></div>" +
    '<div class="pb">' +
    '<div class="stats c4" style="margin-bottom:12px">' +
    stat({ label: "总行数", value: prev.total, foot: "去表头后", pct: 100 }) +
    stat({ label: "新增", value: prev.added, foot: "ID 不存在 → 追加", tone: "ok", pct: prev.total ? prev.added / prev.total * 100 : 0 }) +
    stat({ label: "更新", value: prev.updated, foot: "ID 已存在 → 覆盖/跳过", tone: "warn", pct: prev.total ? prev.updated / prev.total * 100 : 0 }) +
    stat({ label: "跳过", value: prev.skipped, foot: "非法行 / 主键为空", tone: prev.skipped ? "bad" : "", pct: prev.total ? prev.skipped / prev.total * 100 : 0 }) +
    "</div>" +
    (prev.issues.length ? '<div class="note bad" style="margin-bottom:10px"><span class="ni">!</span><div>' + prev.issues.slice(0, 5).map(esc).join("<br>") + (prev.issues.length > 5 ? "<br>… 共 " + prev.issues.length + " 条" : "") + "</div></div>" : "") +
    '<div class="tw" style="max-height:300px;border:1px solid var(--line);border-radius:9px"><table class="dt"><thead><tr>' +
    prev.headers.map(h => "<th>" + esc(h) + "</th>").join("") + '<th style="width:70px">判定</th></tr></thead><tbody>' +
    prev.rows.slice(0, 30).map(r => "<tr>" + prev.headers.map(h => "<td>" + esc(r[h] || "") + "</td>").join("") +
      "<td>" + (r.__state === "新增" ? '<span class="pill ok">新增</span>' : r.__state === "更新" ? '<span class="pill warn">更新</span>' : '<span class="pill bad">跳过</span>') + "</td></tr>").join("") +
    "</tbody></table></div>" +
    '<div class="row" style="margin-top:12px"><span class="mini">冲突处理策略：</span>' +
    '<label class="chip ' + (IMP.strategy === "skip" ? "on" : "") + '" style="cursor:pointer"><input type="radio" name="stg" ' + (IMP.strategy === "skip" ? "checked" : "") + ' onclick="IMP.strategy=\'skip\'" style="display:none">跳过已存在（推荐）</label>' +
    '<label class="chip ' + (IMP.strategy === "overwrite" ? "on" : "") + '" style="cursor:pointer"><input type="radio" name="stg" ' + (IMP.strategy === "overwrite" ? "checked" : "") + ' onclick="IMP.strategy=\'overwrite\'" style="display:none">覆盖已存在</label>' +
    '<span class="grow"></span><button class="btn" onclick="impCommit()">③ 确认导入</button></div>' +
    '<div class="note" style="margin-top:10px"><span class="ni">i</span><div>幂等保证：同一 ID 重复导入不会新增行；导入只按主键更新，不覆盖用户新编辑内容而不提示（覆盖策略会在批次报告里逐条记录）。</div></div>' +
    "</div></div>" : "";

  const hist = '<div class="panel"><div class="ph"><span class="dot"></span><h3>导入批次报告</h3><span class="sub">每批次可回查 total / added / updated / conflicts / skipped</span></div>' +
    '<table class="dt"><thead><tr><th style="width:86px">批次</th><th style="width:100px">时间</th><th style="width:64px">类型</th><th style="width:60px">总行</th>' +
    '<th style="width:56px">新增</th><th style="width:56px">更新</th><th style="width:66px">冲突</th><th style="width:56px">跳过</th><th style="width:76px">操作人</th><th style="width:70px">明细</th></tr></thead><tbody>' +
    (batches.length ? batches.map(b => '<tr><td class="id">' + esc(b.batch_id) + '</td><td class="t-date">' + esc(b.at.slice(5, 16)) + "</td><td>" + esc(IMP_DEF[b.type] ? IMP_DEF[b.type].label : b.type) + "</td>" +
      '<td class="num">' + b.total + '</td><td class="num" style="color:var(--ok)">' + b.added + '</td><td class="num" style="color:var(--warn)">' + b.updated + "</td>" +
      '<td class="num" style="color:' + (b.conflicts ? "var(--bad)" : "inherit") + '">' + b.conflicts + '</td><td class="num">' + b.skipped + "</td><td>" + esc(b.by) + "</td>" +
      '<td><button class="btn xs ghost" onclick="impBatch(\'' + b.batch_id + '\')">查看</button></td></tr>').join("")
      : '<tr><td colspan="10">' + empty("暂无导入批次", "完成一次导入后自动生成可回查的批次报告") + "</td></tr>") + "</tbody></table></div>";

  return head_ + form + prevHtml + hist;
}

/* v1.4：按当前所选类型导出现有数据为 CSV（可再回传导入；身份证等敏感字段不导出） */
function impExportCur() {
  if(!need("import","edit")) return;
  const def = IMP_DEF[IMP.type];
  const target = IMP.type === "tasks" ? S.tasks : IMP.type === "materials" ? S.materials : IMP.type === "projects" ? S.projects : S.logs;
  const cols = def.cols.split(",");
  const body = target.map(r => cols.map(c => csvCell(r[c])).join(",")).join("\r\n");
  download(IMP.type + "_" + sysToday() + ".csv", def.cols + "\r\n" + body);
  toast("已导出 " + target.length + " 条" + def.label + "（可直接回传到本页导入）");
}

function impSample() {
  IMP.text = {    tasks: "task_id,title,project_id,category,owner,due_date,priority,status,note\nK11,装备保养计划制定,P-WZ-01,物资,何伟,2026-10-30,中,待办,按 KB02 借还规则\nK12,考核成绩录入,P-PX-01,考核,郑洁,2026-10-30,高,待办,理论+体能",
    materials: "material_id,name,category,qty,unit,status,location,owner,check_date\nM11,便携水泵,救援,2,台,可用,D架-2层,任磊,2026-10-28\nM12,应急电源,后勤,3,台,待检,仓库-角落,何伟,",
    projects: "project_id,name,goal,start_date,end_date,status\nP03,冬季训练筹备,完成冬训计划与装备检查,2026-11-01,2026-11-15,进行中",
    logs: "log_id,date,project_id,task_id,content,evidence_id,status\nL07,2026-10-28,P-PX-01,K09,理论考核试卷定稿,EV-DOC-020,已发送"
  }[IMP.type];
  render(); toast("已填入" + IMP_DEF[IMP.type].label + "示例数据，可直接预览");
}

function impFile(input) {
  const f = input.files[0]; if (!f) return;
  const fr = new FileReader();
  fr.onload = () => { IMP.text = String(fr.result || ""); IMP.preview = null; render(); toast("已读取 " + f.name); };
  fr.readAsText(f, "utf-8");
}

function parseCSV(text) {
  const lines = text.replace(/\r/g, "").split("\n").filter(l => l.trim() !== "");
  if (!lines.length) return { headers: [], rows: [] };
  const split = l => {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else { if (c === '"') q = true; else if (c === ",") { out.push(cur); cur = ""; } else cur += c; }
    }
    out.push(cur); return out.map(s => s.trim());
  };
  const headers = split(lines[0]).map(h => h.replace(/^\ufeff/, ""));
  const rows = lines.slice(1).map(l => { const cells = split(l); const o = {}; headers.forEach((h, i) => o[h] = cells[i] == null ? "" : cells[i]); return o; });
  return { headers, rows };
}

function impPreview() {
  const raw = $("#imp_text") ? $("#imp_text").value : IMP.text;
  if (!raw.trim()) { toast("请先粘贴或上传 CSV"); return; }
  IMP.text = raw;
  const def = IMP_DEF[IMP.type];
  const { headers, rows } = parseCSV(raw);
  const need = def.cols.split(",");
  const missing = need.filter(c => !headers.includes(c));
  const issues = [], out = [];
  let added = 0, updated = 0, skipped = 0, conflicts = 0;
  const target = IMP.type === "tasks" ? S.tasks : IMP.type === "materials" ? S.materials : IMP.type === "projects" ? S.projects : S.logs;
  const seen = new Set();

  rows.forEach((r, idx) => {
    const id = (r[def.key] || "").trim();
    r.__state = "新增";
    if (!id) { r.__state = "跳过"; skipped++; issues.push("第 " + (idx + 2) + " 行：主键 " + def.key + " 为空，已跳过"); }
    else if (seen.has(id)) { r.__state = "跳过"; skipped++; issues.push("第 " + (idx + 2) + " 行：ID " + id + " 在文件内重复，仅保留首条"); }
    else if (target.some(x => x[def.key] === id)) { r.__state = "更新"; updated++; conflicts++; }
    else { added++; }
    if (!ID_RE.test(id) && id) { r.__state = "跳过"; issues.push("第 " + (idx + 2) + " 行：ID「" + id + "」含非法字符"); }
    if (IMP.type === "materials" && r.qty && (!Number.isInteger(Number(r.qty)) || Number(r.qty) < 0)) { r.__state = "跳过"; issues.push("第 " + (idx + 2) + " 行：数量须为非负整数"); }
    seen.add(id); out.push(r);
  });
  if (missing.length) issues.unshift("缺少字段列：" + missing.join("、") + "（仍可导入，缺失字段留空标「待确认」）");

  IMP.preview = { headers, rows: out, total: rows.length, added, updated, skipped, conflicts, missing, issues };
  render();
  toast("预览完成：新增 " + added + " · 更新 " + updated + " · 跳过 " + skipped);
}

function impCommit() { if(!need("import","edit")) return;
  const p = IMP.preview; if (!p) { toast("请先预览"); return; }
  const def = IMP_DEF[IMP.type];
  const target = IMP.type === "tasks" ? S.tasks : IMP.type === "materials" ? S.materials : IMP.type === "projects" ? S.projects : S.logs;
  let added = 0, updated = 0, skipped = 0;
  const detail = [];

  p.rows.forEach(r => {
    if (r.__state === "跳过") { skipped++; detail.push("跳过 " + (r[def.key] || "（空 ID）")); return; }
    const rec = { ...r }; delete rec.__state;
    if (IMP.type === "materials" && rec.qty !== undefined) rec.qty = Number(rec.qty) || 0;
    const exist = target.find(x => x[def.key] === rec[def.key]);
    if (exist) {
      if (IMP.strategy === "skip") { skipped++; detail.push("跳过已存在 " + rec[def.key]); return; }
      Object.assign(exist, rec); updated++; detail.push("覆盖 " + rec[def.key]);
    } else {
      target.push(rec); added++; detail.push("新增 " + rec[def.key]);
    }
  });

  const bid = "IB" + String((S.batches || []).length + 1).padStart(3, "0");
  (S.batches = S.batches || []).unshift({
    batch_id: bid, at: nowStr(), type: IMP.type, by: whoName(),
    total: p.total, added, updated, conflicts: p.updated, skipped, detail
  });
  IMP.preview = null; IMP.text = "";
  commit("CSV 导入", bid, IMP_DEF[IMP.type].label + "：新增 " + added + " · 更新 " + updated + " · 跳过 " + skipped);
  toast("导入完成：新增 " + added + " 条，更新 " + updated + " 条（批次 " + bid + "）");
}

function impBatch(id) {
  const b = (S.batches || []).find(x => x.batch_id === id);
  drawer("批次报告 · " + esc(id), esc(b.at) + " · " + esc(IMP_DEF[b.type].label) + " · 操作人 " + esc(b.by),
    '<div class="stats c4" style="margin-bottom:12px">' +
    stat({ label: "总行", value: b.total, pct: 100 }) +
    stat({ label: "新增", value: b.added, tone: "ok", pct: b.total ? b.added / b.total * 100 : 0 }) +
    stat({ label: "更新", value: b.updated, tone: "warn", pct: b.total ? b.updated / b.total * 100 : 0 }) +
    stat({ label: "跳过", value: b.skipped, tone: b.skipped ? "bad" : "", pct: b.total ? b.skipped / b.total * 100 : 0 }) +
    "</div>" +
    '<table class="plain"><thead><tr><th style="width:40px">#</th><th>明细</th></tr></thead><tbody>' +
    (b.detail || []).map((d, i) => "<tr><td>" + (i + 1) + "</td><td>" + esc(d) + "</td></tr>").join("") + "</tbody></table>",
    '<button class="btn ghost" onclick="closeDrawer()">关闭</button>');
}

/* ================= 10 队员与角色 ================= */
function vMembers() {
  const F = FILT.members;
  const priv = canSeeHid();
  let rows = S.members.slice();
  if (!priv) rows = rows.filter(m => !m.hidden);              /* v1.4：隐藏队员仅超管/队长/档案管理员可见 */
  if (F.role) rows = rows.filter(m => m.role === F.role);
  if (F.q) { const q = F.q.toLowerCase(); rows = rows.filter(m => (m.member_id + m.name + m.role + (m.phone || "")).toLowerCase().includes(q)); }
  const roles = ["队务", "培训", "物资", "活动"];
  const hiddenN = S.members.filter(m => m.hidden).length;
  const head_ = head("MEM · Members", "09", "队员档案",
    "队员档案（V001–V012，队务 / 培训 / 物资 / 活动四组）· 是任务负责人与物资责任人的取值来源 · 档案缺项标<b>待确认</b>，不得臆补 · <b>身份证 / 联系方式仅超管、队长、档案管理员可见</b> · 支持<b>隐藏队员</b>（隐藏后普通成员不可见）",
    '<button class="btn" onclick="memberForm()">＋ 新增队员</button>');

  return head_ +
    '<div class="stats c4">' + roles.map(r => stat({
      label: r + "组", value: S.members.filter(m => m.role === r).length,
      foot: "任务 " + S.tasks.filter(t => S.members.some(m => m.name === t.owner && m.role === r)).length + " 条",
      pct: S.members.length ? S.members.filter(m => m.role === r).length / S.members.length * 100 : 0
    })).join("") + "</div>" +
    '<div class="panel"><div class="ph"><span class="dot"></span><h3>队员档案</h3><span class="sub">共 ' + S.members.length + " 人" + (priv && hiddenN ? " · 其中 <b>" + hiddenN + " 人已隐藏</b>" : "") + "</span>" +
    '<div class="tools"><input class="inp search w160" id="mq2" placeholder="搜索姓名 / 编号 / 电话" value="' + esc(F.q) + '" oninput="FILT.members.q=this.value;deferRender(\'mq2\')">' +
    sel("mrole", [["", "全部角色组"]].concat(roles.map(r => [r, r])), F.role, "FILT.members.role=this.value;render()") + "</div></div>" +
    '<table class="dt"><thead><tr><th style="width:66px">编号</th><th style="width:90px">姓名</th><th style="width:76px">角色组</th>' +
    '<th style="width:110px">联系方式</th><th style="width:140px">身份证号</th>' +
    '<th style="width:80px">负责任务</th><th style="width:80px">负责物资</th><th style="width:110px">资质证照</th><th>最近关联</th><th style="width:170px">操作</th></tr></thead><tbody>' +
    (rows.length ? rows.map(m => {
      const ts = S.tasks.filter(t => t.owner === m.name), ms = S.materials.filter(x => x.owner === m.name);
      const last = ts.slice().sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""))[0];
      const selfAcc = ME && S.accounts && S.accounts.find(a => a.member_id === m.member_id && a.user_id === ME.user_id);
      const seeId = canSeeId(selfAcc);
      return '<tr' + (m.hidden ? ' style="opacity:.6"' : "") + '><td class="id">' + esc(m.member_id) + "</td>" +
        "<td><b>" + esc(m.name) + "</b>" + (m.hidden ? ' <span class="pill gray" style="font-size:9.5px">已隐藏</span>' : "") + "</td>" +
        "<td>" + pill(m.role, "gray") + "</td>" +
        "<td>" + (seeId ? (m.phone ? '<span class="mono">' + esc(m.phone) + "</span>" : '<span class="tbd">待确认</span>') : '<span class="mini" title="仅管理员可见">🔒 私密</span>') + "</td>" +
        "<td>" + (seeId ? (m.idcard ? '<span class="mono" style="font-size:11px">' + esc(m.idcard) + "</span>" : '<span class="tbd">待确认</span>') : '<span class="mini" title="仅管理员可见">🔒 私密</span>') + "</td>" +
        '<td class="num">' + ts.length + '</td><td class="num">' + ms.length + "</td>" +
        "<td>" + certCell(m) + "</td>" +
        "<td>" + (last ? esc(last.task_id + " " + last.title) : '<span class="mini">—</span>') + "</td>" +
        '<td><div class="rowacts"><button class="btn xs ghost" onclick="memberForm(\'' + m.member_id + '\')">编辑</button>' +
        (priv ? '<button class="btn xs ' + (m.hidden ? "ok" : "soft") + '" onclick="memberHide(\'' + m.member_id + '\')">' + (m.hidden ? "恢复显示" : "隐藏") + "</button>" : "") +
        '<button class="btn xs ghost" onclick="go(\'tasks\');FILT.tasks.owner=\'' + esc(m.name) + '\';render()">看任务</button></div></td></tr>';
    }).join("") : '<tr><td colspan="10">' + empty("无匹配队员", "") + "</td></tr>") + "</tbody></table></div>" +
    '<div class="note gray"><span class="ni">i</span><div>队员是<b>业务数据</b>（任务/物资负责人取值来源），与<b>系统账号</b>（登录、角色、权限）不同：账号在「账号与审核」（FR-10）中管理，队员档案在此维护，两者通过 member_id 关联。<b>身份证 / 联系方式</b>为敏感字段：仅超管、队长、档案管理员可见；本人登录账号可见自己的。<b>隐藏</b>仅对有权限者展示「隐藏」按钮；隐藏后普通成员在任务/借用人员选择中不再出现。身份证不出现在任何导出文件中。</div></div>';
}

function memberHide(id) {
  if (!canSeeHid()) { toast("仅超管、队长、队员档案管理员可操作隐藏"); return; }
  const m = S.members.find(x => x.member_id === id);
  m.hidden = m.hidden ? 0 : 1;
  commit(m.hidden ? "隐藏队员" : "恢复队员", m.member_id, m.name + (m.hidden ? " · 隐藏后普通成员不可见" : " · 已恢复显示"));
  toast(m.hidden ? m.name + " 已隐藏（仅超管/管理员可见）" : m.name + " 已恢复显示");
}

let _certs = [];
function certCell(m) {
  const cs = m.certs || [];
  if (!cs.length) return '<span class="tbd">待确认</span>';
  const soon = cs.filter(c => c.expire && daysTo(c.expire) <= 30);
  const html = '<span class="mini">' + cs.length + ' 项</span>' + (soon.length ? '<div><span class="pill red" style="font-size:9.5px">' + soon.length + " 项到期</span></div>" : "");
  return '<span title="' + esc(cs.map(c => c.name + (c.expire ? "（" + c.expire + "）" : "")).join("；")) + '">' + html + "</span>";
}
function daysTo(d) { if (!d) return 99999; const a = new Date(curDate() + "T00:00:00"), b = new Date(d + "T00:00:00"); return Math.round((b - a) / 86400000); }
function certAdd() { _certs.push({ name: "", no: "", expire: "" }); certRender(); }
function certRender() {
  const b = $("#cert_box"); if (!b) return;
  b.innerHTML = _certs.length ? _certs.map((c, i) =>
    '<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center">' +
    '<input class="inp" style="flex:1" id="cn_' + i + '" placeholder="证照名称，如 急救员证" value="' + esc(c.name || "") + '">' +
    '<input class="inp" style="width:120px" id="cno_' + i + '" placeholder="编号" value="' + esc(c.no || "") + '">' +
    '<input class="inp" style="width:140px" type="date" id="ce_' + i + '" value="' + esc(c.expire || "") + '">' +
    '<button type="button" class="btn xs danger" onclick="_certs.splice(' + i + ',1);certRender()">删</button></div>').join("")
    : '<span class="mini">尚无资质记录（缺项标「待确认」，不臆补）</span>';
}
function memberForm(id) {
  const m = S.members.find(x => x.member_id === id) || null;
  _certs = m && m.certs ? JSON.parse(JSON.stringify(m.certs)) : [];
  const priv = canSeeHid();
  const body = '<div class="form">' +
    '<div class="fld"><label>编号</label><input class="inp" id="mb_id" value="' + esc(m ? m.member_id : "V" + pad(S.members.length + 1)) + '"' + (m ? " readonly" : "") + "></div>" +
    '<div class="fld"><label>角色组</label>' + sel("mb_role", ["队务", "培训", "物资", "活动"], m ? m.role : "队务", "") + "</div>" +
    '<div class="fld full"><label>姓名 <span class="req">*</span></label><input class="inp" id="mb_name" value="' + esc(m ? m.name : "") + '"></div>' +
    '<div class="fld"><label>联系方式<span class="hint">仅管理员可见</span></label><input class="inp" id="mb_phone" maxlength="11" value="' + esc(m ? (m.phone || "") : "") + '" placeholder="11 位手机号"></div>' +
    '<div class="fld"><label>身份证号<span class="hint">仅管理员可见 · 不入导出</span></label><input class="inp" id="mb_idcard" maxlength="18" value="' + esc(m ? (m.idcard || "") : "") + '" placeholder="18 位（选填）"></div>' +
    '<div class="fld full"><label>资质证照<span class="hint">急救证 / 绳索证 / 船员证等 · 到期前 30 天在列表与总览标黄</span></label>' +
    '<div id="cert_box"></div><button type="button" class="btn xs ghost" style="margin-top:6px" onclick="certAdd()">＋ 添加资质</button></div>' +
    (priv ? '<div class="fld full"><label>显示状态</label>' + sel("mb_hidden", [[0, "显示（正常）"], [1, "隐藏（普通成员不可见）"]], m ? num(m.hidden) : 0, "") +
      '<div class="hint">隐藏用于退役、流失或涉敏感信息的队员：普通成员界面不再出现，超管/管理员可随时恢复</div></div>' : "") +
    "</div>";
  drawer(m ? "编辑队员 " + esc(m.member_id) : "新增队员", "档案缺项标「待确认」，不得臆补；身份证/联系方式仅管理员可见",
    body,
    '<button class="btn ghost" onclick="closeDrawer()">取消</button><button class="btn" onclick="memberSave(' + (m ? "'" + m.member_id + "'" : "null") + ')">保存</button>');
  certRender();
}
function memberSave(id) { if(!need("members","edit")) return;
  const name = $("#mb_name").value.trim();
  if (!name) { toast("姓名必填"); return; }
  const phone = $("#mb_phone").value.trim();
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) { toast("联系方式格式不正确（11 位手机号）"); return; }
  const idcard = $("#mb_idcard").value.trim().toUpperCase();
  if (idcard && !/^\d{15}$|^\d{17}[0-9X]$/.test(idcard)) { toast("身份证号格式不正确（15 或 18 位）"); return; }
  const certs = _certs.map((c, i) => ({
    name: (($("#cn_" + i) || {}).value || "").trim(),
    no: (($("#cno_" + i) || {}).value || "").trim(),
    expire: (($("#ce_" + i) || {}).value || "")
  })).filter(c => c.name);
  const patch = { member_id: $("#mb_id").value.trim(), name, role: $("#mb_role").value, phone, idcard, certs, is_demo: 1 };
  if (canSeeHid() && $("#mb_hidden")) patch.hidden = num($("#mb_hidden").value);
  const chgId = id && (() => { const o = S.members.find(x => x.member_id === id); return (o.phone || "") !== phone || (o.idcard || "") !== idcard; })();
  if (id) { Object.assign(S.members.find(x => x.member_id === id), patch);
    commit("编辑队员", id, name + " · " + patch.role + (chgId ? " · 敏感字段已更新（值脱敏不记录）" : "")); }
  else { S.members.push(patch); commit("新增队员", patch.member_id, name + " · " + patch.role); }
  closeDrawer(); toast("已保存");
}
