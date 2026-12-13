"use strict";
const $ = (id) => document.getElementById(id),
  all = (q) => [...document.querySelectorAll(q)];
const put = (id, v) => {
    $(id).innerHTML = v;
  },
  txt = (id, v) => {
    $(id).textContent = v;
  };
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const num = (x, d = 0) =>
  Number.isFinite(x)
    ? x.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })
    : "—";
const pct = (x, d = 1) => (Number.isFinite(x) ? num(x * 100, d) + "%" : "—");
const clock = (t) =>
  t ? new Date(t * 1000).toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul" }) : "—";
function duration(s) {
  if (!(s >= 0) || s == null) return "—";
  s = Math.floor(s);
  return s >= 3600
    ? Math.floor(s / 3600) + "시간 " + Math.floor((s % 3600) / 60) + "분"
    : Math.floor(s / 60) + "분 " + (s % 60) + "초";
}
let data,
  run,
  cfg,
  page,
  chosen = "",
  epoch = 0,
  unit = "n",
  curve = "roc",
  loading = false;
const status = {
  held: "보류",
  training: "학습 중",
  queued: "대기",
  starting: "준비 중",
  validating: "검증 중",
  complete: "완료",
  stale: "로그 지연",
  saving: "저장 중",
  retry: "재시도 대기",
  stopped: "중단",
};
const cycle = () => data.runs.filter((j) => j.status !== "held");
const cycleText = () =>
  data.hold_after == null
    ? ""
    : data.ready.includes(String(data.hold_after))
      ? "Seed " + data.hold_after + " 평가 완료 · 다음 시드 보류"
      : cycle().every((j) => j.status === "complete")
        ? "Seed " + data.hold_after + " 평가 " + (data.busy ? "진행 중" : "대기")
        : "Seed " + data.hold_after + " 평가 후 대기";
const signal = (s) =>
  ["training", "validating", "saving", "starting"].includes(s)
    ? "ok"
    : ["stale", "stopped", "retry"].includes(s)
      ? "bad"
      : "";
const pill = (s) => `<span class="pill ${signal(s)}"><i></i>${status[s]}</span>`;
const icon = (i) =>
  `<svg viewBox="0 0 24 24"><path d="${["M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5", "M4 20v-6m5 6V9m5 11V4m5 16V7", "M2 6l7 7 4-4 9 9m-7 0h7v-7", "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2", "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"][i]}"/></svg>`;
const bar = (v) =>
  `<div class="track"><div style="width:${100 * Math.min(1, Math.max(0, v))}%"></div></div>`;
function cards(id, rows) {
  put(
    id,
    rows
      .map(
        ([k, v, h, p], i) =>
          `<div class="card"><div class="kt">${k}${icon(i)}</div><div class="value">${v}</div>${p == null ? "" : bar(p)}<div class="detail">${h}</div></div>`,
      )
      .join(""),
  );
}
const empty = (s, h = "") => `<div class="empty">${icon(3)}<b>${s}</b><span>${h}</span></div>`;
const pairs = (rows) =>
  rows.map(([k, v]) => `<div class="pair"><span>${k}</span><b>${v}</b></div>`).join("");
const table = (head, rows) =>
  "<table><thead><tr>" +
  head.map((h) => "<th>" + h + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(([a, ...cells]) => "<tr " + a + ">" + cells.map((x) => "<td>" + x + "</td>").join("") + "</tr>")
    .join("") +
  "</tbody></table>";
function options(id, arr, value) {
  const el = $(id),
    html = arr.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join("");
  if (el.dataset.items !== html) {
    el.innerHTML = html;
    el.dataset.items = html;
  }
  if (arr.some(([v]) => String(v) === String(value))) el.value = value;
}
function devices(h) {
  if (!h?.gpus.length || data.now - h.at > 20) return put("gpu", empty("GPU 수집 지연"));
  put(
    "gpu",
    h.gpus
      .map((g, i) => {
        const points = h.history
          .filter((p) => Number.isFinite(p[i + 1]) && h.at - p[0] <= 600)
          .map((p) => [600 + p[0] - h.at, 42 - p[i + 1] * 0.4]);
        const path = points.length
          ? `<polygon fill="url(#g${i})" points="${points[0][0]},44 ${points.join(" ")} 600,44"/><polyline points="${points.join(" ")}" fill="none" stroke="#235dec" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`
          : "";
        return `<div class="gpuBlock"><div class="device"><span><span class="chip">GPU ${g.id}</span>${esc(g.name.replace("NVIDIA ", "").replace(" Generation", ""))}</span><strong>${num(g.util)}%</strong></div>
 <div class="spark"><svg viewBox="0 0 600 44" preserveAspectRatio="none"><defs><linearGradient id="g${i}" x2="0" y2="1"><stop stop-color="#dbe7ff"/><stop offset="1" stop-color="#f8fbff"/></linearGradient></defs>${path}</svg></div>
 <div class="barrow">메모리<b>${num(g.used == null ? null : g.used / 1024, 1)} / ${num(g.total == null ? null : g.total / 1024, 1)} GiB</b></div>${g.used != null && g.total ? bar(g.used / g.total) : ""}
 <div class="info"><span>온도<b>${num(g.temp)}°C</b></span><span>전력<b>${num(g.power)} W</b></span><span>클럭<b>${num(g.clock)} MHz</b></span><span>팬<b>${num(g.fan)}%</b></span></div></div>`;
      })
      .join(""),
  );
}
function overview() {
  const r = run,
    p = r.live,
    end = r.status === "complete" || !data.busy ? r.updated : data.now;
  const speed = p?.step ? p.seconds / p.step : null;
  cards("kpi", [
    [
      "현재 Epoch",
      (r.epoch || "—") + " <small>/ " + cfg.epochs + "</small>",
      "검증 완료 " + r.epochs.length + "회 · 최대 " + cfg.epochs + "회",
    ],
    [
      "Epoch 진행률",
      pct(r.step / cfg.steps),
      num(r.step) + " / " + num(cfg.steps) + " 스텝",
      r.step / cfg.steps,
    ],
    ["최근 배치 손실", num(p?.loss, 5), "Rank 0 · " + clock(p?.t) + " 기록"],
    [
      "학습 경과 시간",
      duration(r.began ? end - r.began : null),
      speed && r.status === "training"
        ? "검증까지 약 " + duration((cfg.steps - r.step) * speed) + " (로그 기준)"
        : status[r.status],
    ],
  ]);
  devices(data.hardware);
  put(
    "trainFoot",
    [
      ["학습률", r.lr?.toExponential(1) ?? "—"],
      ["초/스텝", num(speed, 3)],
      ["AMP 배율", num(p?.scale)],
      ["건너뛴 스텝", num(p?.skipped)],
      ["최근 로그", clock(r.updated)],
    ]
      .map(([k, v]) => `<span>${k}<b>${v}</b></span>`)
      .join(""),
  );
  put(
    "specs",
    '<div class="definition">' +
      pairs([
        ["학습 샘플", num(cfg.train_n)],
        ["검증 샘플", num(cfg.validation_n)],
        ["학습 양성 샘플", num(cfg.train_cancer)],
        ["배치 크기", cfg.batch + " × " + cfg.world],
        ["옵티마이저", cfg.optimizer],
        ["초기 학습률", cfg.lr],
        ["Weight decay", cfg.decay],
        ["조기 종료 대기", cfg.patience + "회"],
        ["CPU", num(data.hardware?.cpu, 1) + "%"],
        ["RAM", num(data.hardware?.ram, 1) + "%"],
        ["남은 디스크", num(data.hardware?.freeGB) + " GB"],
        ["최근 학습 로그", clock(r.updated)],
      ]) +
      "</div>",
  );
  txt(
    "total",
    data.runs.filter((x) => x.status === "complete").length +
      " / " +
      cycle().length +
      " 완료" +
      (cycleText() ? " · " + cycleText() : ""),
  );
  put(
    "grid",
    table(
      ["모델", ...cfg.seeds.map((s) => "Seed " + s)],
      cfg.arms.map((a) => [
        "",
        "<b>" + a + "</b>",
        ...cfg.seeds.map((s) => {
          const j = data.runs.find((t) => t.id === s + "_" + a);
          return `<button data-pick="${j.id}" class="cell ${j === r ? "sel" : ""}"><i class="${signal(j.status)}"></i>${status[j.status]}<small>${j.epoch ? "E" + j.epoch : ""}</small></button>`;
        }),
      ]),
    ),
  );
  put("overviewVal", historyTable(r.epochs.slice(-3)));
  trainChart();
}
const blue = "#235dec",
  ink = "#15191e",
  raw = "#b0bac9";
function plot(id, rows, lines, xname, { fixed = false, steps = false, percent = false, ylab = "" } = {}) {
  const el = $(id);
  if (!rows.length) {
    el.onpointermove = null;
    put(id, empty("기록 대기 중"));
    return;
  }
  const w = el.clientWidth,
    h = el.clientHeight,
    l = 57,
    b = h - 33,
    r = w - 19,
    t = 18;
  const vals = rows.flatMap((p) => p.slice(1, lines.length + 1));
  const x0 = fixed ? 0 : rows[0][0],
    x1 = fixed ? 1 : Math.max(x0 + 1, rows.at(-1)[0]);
  let min = Math.min(...vals),
    max = Math.max(...vals);
  const pad = (max - min || max || 1) * 0.1;
  let lo = fixed ? 0 : Math.max(0, min - pad),
    hi = fixed ? 1 : max + pad;
  const x = (a) => l + ((r - l) * (a - x0)) / (x1 - x0),
    y = (a) => b - ((b - t) * (a - lo)) / (hi - lo);
  const show = (v) => (percent ? pct(v, 0) : hi < 0.001 ? v.toExponential(1) : num(v, 2));
  const label = (a, b, v, anchor = "middle") =>
    `<text x="${a}" y="${b}" text-anchor="${anchor}" fill="#58616e" font-size="11.5">${v}</text>`;
  let svg = `<svg viewBox="0 0 ${w} ${h}" aria-label="${lines.map((p) => p[0]).join(", ")}" role="img">`;
  for (let i = 0; i <= 4; i++) {
    const a = lo + (i * (hi - lo)) / 4;
    svg +=
      `<path d="M${l} ${y(a)}H${r}" stroke="#e1e6ed" stroke-dasharray="3 4"/>` +
      label(l - 10, y(a) + 4, show(a), "end");
  }
  const ticks = Math.min(w < 430 ? 4 : 7, fixed ? 5 : x1 - x0);
  for (let i = 0; i <= ticks; i++) {
    if (i && rows.length === 1) continue;
    const v = fixed ? i / ticks : Math.round(x0 + ((x1 - x0) * i) / ticks);
    svg += label(x(v), b + 22, fixed ? pct(v, 0) : num(v));
  }
  if (id === "curve" && curve === "roc")
    svg += `<path d="M${l} ${b}L${r} ${t}" stroke="#adb4bf" stroke-dasharray="4 5"/>`;
  if (ylab) svg += label(l, 11, ylab, "start");
  lines.forEach(([name, col], i) => {
    const pts = rows.map((p) => [x(p[0]), y(p[i + 1])]);
    const path = pts
      .map(([a, b], j) => (j && steps ? "H" + a + "V" + b : (j ? "L" : "M") + a + "," + b))
      .join("");
    if (id === "trainChart" && col === blue)
      svg += `<defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#235dec" stop-opacity=".12"/><stop offset="1" stop-color="#235dec" stop-opacity="0"/></linearGradient></defs><path d="${path}V${b}H${l}Z" fill="url(#area)"/>`;
    svg += `<path d="${path}" stroke="${col}" stroke-width="${col === raw ? 1.4 : 2.3}" stroke-linejoin="round" stroke-linecap="round" fill="none"/>`;
    if (id !== "curve")
      svg += (pts.length <= 65 ? pts : pts.slice(-1))
        .map(
          ([a, b], j) =>
            `<circle cx="${a}" cy="${b}" r="${col === raw ? 2 : 3.3}" fill="${col}" stroke="white" stroke-width=".8"/>`,
        )
        .join("");
  });
  put(id, svg + `<line y1="${t}" y2="${b}" stroke="#6b747f" stroke-dasharray="3 3" opacity="0"/></svg>`);
  const guide = el.querySelector("line"),
    tip = $("tip");
  el.onpointermove = (e) => {
    const box = el.getBoundingClientRect(),
      px = e.clientX - box.left;
    const row = rows.reduce((a, p) => (Math.abs(x(p[0]) - px) < Math.abs(x(a[0]) - px) ? p : a));
    guide.setAttribute("x1", x(row[0]));
    guide.setAttribute("x2", x(row[0]));
    guide.setAttribute("opacity", 1);
    tip.hidden = false;
    txt(
      "tip",
      (row[lines.length + 1] || xname + " " + (fixed ? pct(row[0], 2) : num(row[0]))) +
        "\n" +
        lines
          .map(
            ([k], i) =>
              k +
              "  " +
              (percent
                ? pct(row[i + 1], 2)
                : hi < 0.001
                  ? row[i + 1].toExponential(4)
                  : num(row[i + 1], 5)),
          )
          .join("\n"),
    );
    tip.style.left = Math.max(4, Math.min(e.clientX + 13, innerWidth - tip.offsetWidth - 6)) + "px";
    tip.style.top = Math.max(4, Math.min(e.clientY + 13, innerHeight - tip.offsetHeight - 6)) + "px";
  };
  el.onpointerleave = () => {
    tip.hidden = true;
    guide.setAttribute("opacity", 0);
  };
}
function trainChart() {
  const mode = $("chartMode").value;
  const sampled = mode === "loss",
    lr = mode === "lr";
  const lines = sampled
    ? [
        ["배치 손실", raw],
        ["5개 기록 이동평균", blue],
      ]
    : [[lr ? "학습률" : "평균 손실", blue]];
  txt("lossTitle", lr ? "학습률" : "학습 손실");
  put(
    "trainLegend",
    lines.map(([k, c]) => `<span class="${c === raw ? "raw" : ""}">${k}</span>`).join("") +
      '<small style="margin-left:auto">' +
      (sampled ? "누적 스텝" : "Epoch") +
      "</small>",
  );
  const history = run.history.filter((p) => Number.isFinite(p[2]));
  const points = sampled
    ? history.map(([e, s, v], i) => {
        const window = history.slice(Math.max(i - 4, 0), i + 1).filter((p) => p[0] === e);
        return [
          (e - 1) * cfg.steps + s,
          v,
          window.reduce((a, p) => a + p[2], 0) / window.length,
          "Epoch " + e + " · 스텝 " + num(s),
        ];
      })
    : run.epochs.map((e) => [e.epoch, lr ? e.lr : e.losses.loss]);
  if (lr && run.lr != null && points.at(-1)?.[0] !== run.epoch) points.push([run.epoch, run.lr]);
  plot("trainChart", points, lines, "Epoch", { steps: lr });
}
const best = (r) => r.epochs.filter((e) => e.best).at(-1);
const vstatus = (e) =>
  ({
    verified: "검증 일치",
    pending: "집계 대기",
    failed: "재추론 오류",
    running: "재추론 " + pct(e.processed / e.n, 0),
    starting: "재추론 준비",
    waiting: "GPU 대기",
  })[e.status] || "집계 대기";
const bestText = (e) => (e === best(run) ? " · 최고 AP" : "");
function historyTable(rows, cut = "sp95") {
  if (!rows.length)
    return empty(
      run.status === "validating" ? "검증 중" : "검증 대기 중",
      "Epoch 종료 시 검증군 " + num(cfg.validation_n) + "건의 결과가 표시됩니다.",
    );
  return table(
    ["Epoch", "AP", "AUROC", "검증 BCE", "민감도", "특이도", "정밀도", "F1", "경과 시간", "혼동행렬"],
    [...rows].reverse().map((e) => {
      const m = e.operating[cut];
      return [
        `data-val="${e.epoch}" class="${page === "validation" && e.epoch === (epoch || rows.at(-1).epoch) ? "chosen" : ""}"`,
        "<button>" + e.epoch + bestText(e) + "</button>",
        num(e.ap, 5),
        num(e.auc, 5),
        num(e.bce, 5),
        pct(m?.sensitivity, 2),
        pct(m?.specificity, 2),
        pct(m?.precision, 2),
        num(m?.f1, 4),
        duration(e.seconds),
        vstatus(e),
      ];
    }),
  );
}
const cache = new Map();
async function detail(id, url, render) {
  const el = $(id);
  el.dataset.url = url;
  if (cache.has(url)) return render(cache.get(url));
  put(id, empty("불러오는 중"));
  try {
    const d = await get(url);
    cache.set(url, d);
    if (el.dataset.url === url) render(d);
  } catch (e) {
    if (el.dataset.url === url) put(id, empty("자료 조회 실패", "다음 갱신에서 다시 시도합니다."));
  }
}
function validation() {
  const rows = run.epochs,
    e = rows.find((t) => t.epoch === epoch) || rows.at(-1),
    cut = $("cut").value,
    m = e?.operating[cut],
    verified = e?.status === "verified";
  options(
    "epoch",
    [
      [0, e ? "최신 · Epoch " + rows.at(-1).epoch : "검증 대기"],
      ...[...rows].reverse().map((v) => [v.epoch, "Epoch " + v.epoch + bestText(v)]),
    ],
    epoch,
  );
  $("best").disabled = !best(run);
  $("epoch").disabled = !e;
  let note = !e
    ? "학습기의 검증 결과가 저장되면 AP와 AUROC가 표시됩니다."
    : verified
      ? "원본 검증 AP·AUROC 일치 · " +
        (cut === "p50" ? "고정 임계값 0.5" : "검증군에서 목표 특이도를 만족하는 최대 민감도 기준") +
        " · 화면 선택은 학습 및 시험에 영향을 주지 않습니다."
      : "혼동행렬 " + vstatus(e) + " · 체크포인트를 다시 추론하고 원본 AP·AUROC와 대조합니다.";
  if (!verified && !data.watcher) note += "  재추론 서비스의 응답이 지연되고 있습니다.";
  txt("valnote", note);
  cards("valcards", [
    ["Average Precision", num(e?.ap, 5), e ? "최고 AP · Epoch " + best(run)?.epoch : "모델 선택 지표"],
    ["AUROC", num(e?.auc, 5), "샘플 단위"],
    ["검증 BCE", num(e?.bce, 5), "샘플 단위 평균"],
    [
      "검증 건수",
      num(e?.n || cfg.validation_n),
      e ? "Epoch " + e.epoch + " · " + clock(e.end) + " 종료" : "예정된 검증군",
    ],
  ]);
  const wait = empty(
    !e ? "검증 대기 중" : verified ? "선택한 기준에 유효한 임계값 없음" : vstatus(e),
    e && !verified ? num(e.processed) + " / " + num(e.n) + "건 처리" : "",
  );
  if (m) {
    const neg = m.tn + m.fp,
      pos = m.tp + m.fn;
    const cell = (k, n, total) =>
      `<div class="block" style="background:rgba(35,93,236,${0.04 + (0.19 * n) / total})">${k}<b>${unit === "n" ? num(n) : pct(n / total, 2)}</b><small>${unit === "n" ? pct(n / total, 2) : num(n) + "건"}</small></div>`;
    put(
      "matrix",
      `<div class="matrix"><div>실제 ↓ &nbsp; 예측 →</div><div>음성</div><div>양성</div><div>음성</div>${cell("TN", m.tn, neg)}${cell("FP", m.fp, neg)}<div>양성</div>${cell("FN", m.fn, pos)}${cell("TP", m.tp, pos)}</div><div class="mxnote">실제 음성 ${num(neg)}건　·　양성 ${num(pos)}건　·　각 행의 합 100%</div>`,
    );
    txt("cutlabel", "예측 확률 ≥ 약 " + num(1 / (1 + Math.exp(-m.cut)), 6));
    put(
      "classification",
      pairs([
        ["민감도", pct(m.sensitivity, 2)],
        ["특이도", pct(m.specificity, 2)],
        ["정밀도", pct(m.precision, 2)],
        ["음성 예측도", pct(m.npv, 2)],
        ["정확도", pct(m.accuracy, 2)],
        ["균형 정확도", pct(m.balanced, 2)],
        ["F1", num(m.f1, 4)],
        ["MCC", num(m.mcc, 4)],
        ["위음성률", pct(m.fn / pos, 2)],
        ["위양성률", pct(m.fp / neg, 2)],
      ]),
    );
  } else {
    put("matrix", wait);
    txt("cutlabel", "");
    put("classification", wait);
  }
  plot(
    "metricChart",
    rows.map((p) => [p.epoch, p.ap, p.auc]),
    [
      ["AP", blue],
      ["AUROC", ink],
    ],
    "Epoch",
  );
  const roc = curve === "roc";
  txt("curveTitle", roc ? "ROC 곡선" : "PR 곡선");
  if (verified)
    detail("curve", "/api/epoch/" + run.id + "/" + e.epoch, (d) =>
      plot("curve", d[curve], [[roc ? "민감도" : "정밀도", blue]], roc ? "위양성률" : "재현율", {
        percent: true,
        fixed: true,
        ylab: roc ? "민감도 ↑　/　위양성률 →" : "정밀도 ↑　/　재현율 →",
      }),
    );
  else {
    $("curve").dataset.url = "";
    put("curve", wait);
  }
  put("history", historyTable(rows, cut));
  put(
    "parts",
    !e
      ? wait
      : table(
          [
            "Epoch",
            "최종 손실",
            "샘플 BCE",
            "Side",
            "Ranking",
            "Mark CE",
            "학습률",
            "건너뛴 스텝",
            "양성 추출 수",
          ],
          [...rows]
            .reverse()
            .map((p) => [
              "",
              p.epoch,
              ...["loss", "exam", "side", "ranking", "mark_ce"].map((k) => num(p.losses[k], 5)),
              p.lr.toExponential(4),
              num(p.skipped),
              num(p.positive),
            ]),
        ),
  );
}

function draw() {
  if (!data) return;
  page = ["validation", "compare"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "overview";
  all(".page").forEach((x) => (x.hidden = x.id !== page));
  all("nav a").forEach((x) => x.classList.toggle("on", x.hash === "#" + page));
  run =
    data.runs.find((x) => x.id === (chosen || data.active)) ||
    data.runs.filter((x) => x.epoch).at(-1) ||
    data.runs[0];
  cfg = data.config;
  if (!chosen && $("seed").value + "_" + $("arm").value !== run.id) epoch = 0;
  const [s, a] = run.id.split("_");
  options(
    "arm",
    cfg.arms.map((v) => [v, v]),
    a,
  );
  options(
    "seed",
    cfg.seeds.map((v) => [v, "Seed " + v]),
    s,
  );
  $("tools").hidden = page === "compare";
  $("follow").classList.toggle("on", !chosen);
  txt("title", { overview: "학습 현황", validation: "검증 분석", compare: "실험 비교" }[page]);
  put("badge", page === "compare" ? "" : pill(run.status));
  const label = cfg.labels || {};
  txt(
    "subtitle",
    page === "compare"
      ? cfg.arms.length + "개 모델 · " + (cycleText() || cfg.seeds.length + "개 시드")
      : a +
          (label[a] ? " · "+label[a] : "") +
          "　/　Seed " +
          s +
          "　·　" +
          cfg.optimizer +
          "　·　배치 " +
          cfg.batch * cfg.world +
          "　·　" +
          cfg.world +
          " GPUs",
  );
  txt("runid", cfg.name);
  $("tip").hidden = true;
  if (page === "overview") overview();
  else if (page === "validation") validation();
  else comparison();
  all("[data-csv]").forEach(
    (b) =>
      (b.disabled =
        b.dataset.csv === "val" ? !run.epochs.length : b.dataset.csv === "train" && !run.history.length),
  );
}
async function get(url) {
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const resp = await fetch(url, { cache: "no-store", signal: ctrl.signal });
    if (!resp.ok) throw Error("HTTP " + resp.status);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}
async function refresh() {
  if (loading) return;
  loading = true;
  try {
    data = await get("/api/live");
    draw();
    txt("sync", clock(data.now) + " 갱신");
    $("lamp").className = "ok";
    $("warning").hidden = true;
  } catch (e) {
    console.error(e);
    txt("sync", "재연결 중");
    $("lamp").className = "bad";
    $("warning").hidden = false;
    txt(
      "warning",
      "갱신 실패 (" +
        e.message +
        ") · " +
        (data ? clock(data.now) + " 기준으로 표시 중 · " : "") +
        "5초 후 다시 시도합니다.",
    );
  } finally {
    loading = false;
  }
}
function pick(v) {
  chosen = v;
  epoch = 0;
  draw();
}
$("arm").onchange = $("seed").onchange = () => pick($("seed").value + "_" + $("arm").value);
$("follow").onclick = () => pick("");
$("refresh").onclick = refresh;
window.onhashchange = () => {
  draw();
  scrollTo(0, 0);
};
const filtered = () =>
  data.runs.filter((r) => !$("filter").value || r.id.split("_")[0] === $("filter").value);
function comparison() {
  const done = data.runs.filter((j) => j.status === "complete").length;
  const hist = data.runs.flatMap((j) => j.epochs);
  cards("queueCards", [
    [
      "완료 실험",
      done + " <small>/ " + cycle().length + "</small>",
      "이번 일정 중 " + pct(done / cycle().length),
      done / cycle().length,
    ],
    [
      "실행 중",
      data.active && data.busy ? data.active.replace("_", " · ") : "—",
      cycleText() || "시드 · 모델",
    ],
    [
      "검증 완료",
      hist.length + " <small>회</small>",
      "혼동행렬 " + hist.filter((e) => e.status === "verified").length + "회 집계",
    ],
    [
      "실행 대기",
      data.runs.filter((j) => j.status === "queued").length + " <small>개</small>",
      "실험당 최대 " + cfg.epochs + " Epoch",
    ],
  ]);
  options(
    "filter",
    [["", "전체 시드"], ...cfg.seeds.map((s) => [s, "Seed " + s])],
    $("filter").dataset.items ? $("filter").value : (data.hold_after ?? ""),
  );
  put(
    "jobs",
    table(
      [
        "모델",
        "시드",
        "상태",
        "Epoch",
        "스텝 진행률",
        "최고 Epoch",
        "검증 AP",
        "검증 AUROC",
        "경과 시간",
      ],
      filtered().map((r) => {
        const [s, a] = r.id.split("_"),
          e = best(r);
        return [
          `data-pick="${r.id}"`,
          "<button>" + a + " ↗</button>",
          s,
          pill(r.status),
          r.epoch || "—",
          r.epoch ? pct(r.step / cfg.steps) : "—",
          e?.epoch || "—",
          num(e?.ap, 5),
          num(e?.auc, 5),
          duration(
            r.began ? (r.status === "complete" || !data.busy ? r.updated : data.now) - r.began : null,
          ),
        ];
      }),
    ),
  );
  const seeds = data.ready.filter((s) => s !== "all_seeds");
  for (const id of ["cohort", "resultseed"]) $(id).hidden = !seeds.length;
  if (!seeds.length)
    return put(
      "tests",
      empty("최종 평가 대기 중", "시드별 평가 보고서가 완성되면 코호트별 성능이 표시됩니다."),
    );
  options(
    "resultseed",
    seeds.map((s) => [s, "Seed " + s]),
    $("resultseed").value,
  );
  detail("tests", "/api/results/" + $("resultseed").value, (arr) => {
    const cohorts = [...new Set(arr.map((t) => t.cohort))].filter((t) => t !== "val");
    options(
      "cohort",
      cohorts.map((v) => [v, v]),
      $("cohort").value || "test",
    );
    put(
      "tests",
      table(
        ["모델", "건수", "양성", "AP", "AUROC", "민감도", "특이도", "TP", "FP"],
        arr
          .filter((t) => t.cohort === $("cohort").value)
          .map((t) => [
            "",
            esc(t.model),
            num(t.n),
            num(t.cases),
            num(t.AP, 5),
            num(t.AUROC, 5),
            pct(t.sens, 2),
            pct(t.spec, 2),
            num(t.tp),
            num(t.fp),
          ]),
      ),
    );
  });
}
function download(kind) {
  const cols = [
    "tn",
    "fp",
    "fn",
    "tp",
    "cut",
    "sensitivity",
    "specificity",
    "precision",
    "npv",
    "accuracy",
    "balanced",
    "mcc",
    "f1",
  ];
  const rows =
    kind === "train"
      ? [["run", "epoch", "step", "rank0_loss", "unix_time"], ...run.history.map((p) => [run.id, ...p])]
      : kind === "val"
        ? [
            [
              "run",
              "epoch",
              "n",
              "AP",
              "AUROC",
              "BCE",
              "status",
              "criterion",
              ...cols.map((k) => (k === "cut" ? "logit_threshold" : k)),
            ],
            ...run.epochs.map((e) => [
              run.id,
              e.epoch,
              e.n,
              e.ap,
              e.auc,
              e.bce,
              e.status,
              $("cut").value,
              ...cols.map((k) => e.operating[$("cut").value]?.[k]),
            ]),
          ]
        : [
            ["run", "status", "epoch", "step", "best_epoch", "val_AP", "val_AUROC"],
            ...filtered().map((r) => [
              r.id,
              r.status,
              r.epoch,
              r.step,
              best(r)?.epoch,
              best(r)?.ap,
              best(r)?.auc,
            ]),
          ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + rows.map((r) => r.join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }),
  );
  a.download =
    [
      cfg.name,
      kind === "compare" ? $("filter").value || "all" : run.id,
      kind,
      kind === "val" ? $("cut").value : "",
    ]
      .filter(Boolean)
      .join("_") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
all("[data-csv]").forEach((b) => {
  b.insertAdjacentHTML("afterbegin", icon(4));
  b.onclick = () => download(b.dataset.csv);
});
$("epoch").onchange = () => {
  epoch = Number($("epoch").value);
  validation();
};
$("best").onclick = () => {
  epoch = best(run).epoch;
  validation();
};
for (const id of ["chartMode", "filter", "cohort", "resultseed", "cut"]) $(id).onchange = draw;
for (const k of ["unit", "curve"])
  all("[data-" + k + "]").forEach(
    (b) =>
      (b.onclick = () => {
        if (k === "unit") unit = b.dataset.unit;
        else curve = b.dataset.curve;
        all("[data-" + k + "]").forEach((t) => t.classList.toggle("on", t === b));
        draw();
      }),
  );
let debounce;
window.onresize = () => {
  clearTimeout(debounce);
  debounce = setTimeout(draw, 120);
};
window.addEventListener(
  "scroll",
  () => {
    $("tip").hidden = true;
  },
  { passive: true },
);
document.onclick = (e) => {
  const b = e.target.closest("[data-pick]"),
    row = e.target.closest("[data-val]");
  if (b) {
    pick(b.dataset.pick);
    location.hash = "overview";
    scrollTo(0, 0);
  }
  if (row) {
    epoch = +row.dataset.val;
    if (page === "overview") $("cut").value = "sp95";
    location.hash = "validation";
    draw();
    scrollTo(0, 0);
  }
};
$("boot").hidden = true;
refresh();
setInterval(refresh, 5000);
