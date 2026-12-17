import { useId, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CaretRight, WarningCircle,
} from "@phosphor-icons/react";
import { ProductToolIcon } from "./ProductToolIcon.jsx";
import "./admin-overview.css";

const format = (value, locale, options) => Number.isFinite(value) ? value.toLocaleString(locale, options) : "—";
const percent = (value, locale) => format(value, locale, { style: "percent", maximumFractionDigits: 1 });

function fileSize(bytes, locale) {
  if (!Number.isFinite(bytes)) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let index = 0;
  while (bytes >= 1024 && index < units.length - 1) {
    bytes /= 1024;
    index++;
  }
  return `${format(bytes, locale, { maximumFractionDigits: 1 })} ${units[index]}`;
}

function money(amountMinor, currency, locale) {
  const amount = format(amountMinor / 100, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return ({ CNY: "¥", USD: "$", EUR: "€" }[currency] ?? currency + " ") + amount;
}

function Comparison({ value, previous, locale, currency }) {
  const en = locale === "en";
  if (!Number.isFinite(previous) || !Number.isFinite(value)) return <span>—</span>;
  const label = en ? "vs. yesterday" : "较昨日同期";
  const baseline = currency ? money(previous, currency, locale) : format(previous, locale);
  if (previous === 0 || previous === value) {
    return <span>{en ? "Yesterday at this time" : "昨日同期"} {baseline}</span>;
  }
  const up = value > previous;
  const Direction = up ? ArrowUpRight : ArrowDownRight;
  const ratio = Math.abs(value - previous) / previous;
  return <span className="ao-comparison" title={(en ? "Yesterday at this time: " : "昨日同期：") + baseline}>
    {label}
    <strong className={up ? "ao-rise" : "ao-fall"}>
      <Direction size={16} weight="bold" aria-label={up ? (en ? "Up" : "上升") : (en ? "Down" : "下降")} />
      {ratio < .001 ? "<0.1%" : percent(ratio, locale)}
    </strong>
  </span>;
}

function Today({ data, locale, link }) {
  const { today, paymentsByCurrency, meta } = data;
  const en = locale === "en";
  const [selected, setSelected] = useState(null);
  if (!today) return null;
  const billing = Array.isArray(today.payments);
  const currencyCodes = [...new Set([
    ...(today.payments ?? []), ...(today.previous.payments ?? []), ...(paymentsByCurrency ?? []),
  ].map(p => p.currency))];
  const currency = currencyCodes.includes(selected) ? selected
    : today.payments?.[0]?.currency ?? currencyCodes[0] ?? meta.currency ?? "CNY";
  const payment = today.payments?.find(p => p.currency === currency);
  const previous = today.previous.payments?.find(p => p.currency === currency);
  const columns = [
    ...(billing ? [["orders", en ? "Orders today" : "今日订单", "commerce"]] : []),
    ["registrations", en ? "New users today" : "今日新增用户", "users"],
    ["tasks", en ? "Tasks today" : "今日任务量", "analytics"],
  ];
  const jump = link("commerce");
  return <section className={"ao-today" + (billing ? "" : " ao-limited")} aria-label={en ? "Today in Shanghai" : "今日经营（北京时间）"}>
    {billing && <div className="ao-receipts">
      <div className="ao-label">
        {jump ? <button onClick={jump}>{en ? "Payments today" : "今日实收"}<ArrowUpRight size={16} /></button> : (en ? "Payments today" : "今日实收")}
        {currencyCodes.length > 1 && <label>
          <select aria-label={en ? "Currency" : "选择币种"} value={currency} onChange={event => setSelected(event.target.value)}>
            {currencyCodes.map(code => <option key={code}>{code}</option>)}
          </select>
        </label>}
      </div>
      <div className="ao-figure">{money(payment?.amountMinor ?? 0, currency, locale)}</div>
      <div className="ao-receipt-note"><span>{format(payment?.count ?? 0, locale)}{en ? " paid" : " 笔到账"}</span>
        <Comparison value={payment?.amountMinor ?? 0} previous={previous?.amountMinor ?? 0} locale={locale} currency={currency} />
      </div>
    </div>}
    {columns.map(([key, label, view]) => {
      const open = link(view);
      return <div className="ao-day-value" key={key}>
        <div className="ao-label">{open ? <button onClick={open}>{label}<ArrowUpRight size={16} /></button> : label}</div>
        <div className="ao-figure">{format(today[key], locale)}</div>
        <Comparison value={today[key]} previous={today.previous[key]} locale={locale} />
      </div>;
    })}
  </section>;
}

// The API groups a rolling window into UTC calendar dates. Both endpoints can
// be partial days. Do not connect the two sides of a missing day.
const dayMs = 86400000;
function trendDays(rows, end, days) {
  if (!Number.isFinite(end) || !Number.isInteger(days) || days <= 0) return [];
  const byDate = new Map(rows?.map(row => [row.day, row]));
  const last = Math.floor(end / dayMs);
  return Array.from({ length: days + 1 }, (_, i) => {
    const day = new Date((last - days + i) * dayMs).toISOString().slice(0, 10);
    return byDate.get(day) ?? { day };
  });
}

// Break the curve at gaps. Cubic segments use horizontal tangents at
// extrema so smoothing cannot suggest a higher peak or a negative count.
function seriesPath(rows, key, x, y) {
  const runs = [];
  rows.forEach((row, index) => {
    if (!Number.isFinite(row[key])) return;
    if (!Number.isFinite(rows[index - 1]?.[key])) runs.push([]);
    runs.at(-1).push([x(index), y(row[key])]);
  });
  return runs.map(points => {
    const [start] = points;
    const slope = i => {
      if (!i || i === points.length - 1) return 0;
      const a = points[i][1] - points[i - 1][1];
      const b = points[i + 1][1] - points[i][1];
      return a * b > 0 ? 2 * a * b / (a + b) : 0;
    };
    let line = "M" + start;
    for (let i = 1; i < points.length; i++) {
      const [px, py] = points[i - 1];
      const [cx, cy] = points[i];
      const dx = (cx - px) / 3;
      line += `C${px + dx},${py + slope(i - 1) / 3} ${cx - dx},${cy - slope(i) / 3} ${cx},${cy}`;
    }
    return points.length === 1 ? { line: line + "h.001", area: null }
      : { line, area: line + `V100H${start[0]}Z` };
  });
}

function TrendChart({ rows, series, locale }) {
  const shade = useId();
  const [hover, setHover] = useState(null);
  const en = locale === "en";
  const peak = Math.max(...rows.flatMap(row => series.map(([key]) => row[key])).filter(Number.isFinite));
  if (!Number.isFinite(peak)) {
    return <div className="ao-empty">{en ? "No events recorded in this period." : "本时段暂无记录"}</div>;
  }
  const last = rows.length - 1;
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, peak / 4)));
  const step = Math.max(1, Math.ceil(peak / (4 * unit))) * unit;
  const x = i => 100 * i / last;
  const y = value => 100 - 100 * value / (4 * step);
  const active = rows[hover ?? last];
  const readout = series.map(([key, label]) => [label, format(active[key], locale)]);
  const shortDate = i => rows[i].day.slice(5).replace("-", "/");
  const ticks = Array.from({ length: 7 }, (_, i) => Math.round(last * i / 6));
  const move = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const position = Math.round((event.clientX - rect.left) / rect.width * last);
    setHover(Math.max(0, Math.min(last, position)));
  };

  return <div className="ao-chart">
    {[0, 1, 2, 3, 4].map(i => <div className="ao-gridline" key={i} style={{ top: `${100 - i * 25}%` }}>
      <span>{format(i * step, locale, i * step >= 10000 ? { notation: "compact" } : {})}</span>
    </div>)}
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={shade} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="var(--ao-blue)" stopOpacity=".17" />
          <stop offset="1" stopColor="var(--ao-blue)" stopOpacity=".015" />
        </linearGradient>
      </defs>
      {series.map(([key], index) => <g key={key}>
        {seriesPath(rows, key, x, y).map(({ line, area }, part) => <g key={part}>
          {index === 0 && area && <path d={area} fill={`url(#${shade})`} stroke="none" />}
          <path d={line} vectorEffect="non-scaling-stroke" strokeWidth={area ? 2.5 : 5} />
        </g>)}
      </g>)}
    </svg>
    {hover === null && series.map(([key]) => Number.isFinite(active[key]) &&
      <i key={key} className={"ao-end " + key} style={{ top: `${y(active[key])}%` }} />)}
    <div className="ao-dates">
      {ticks.map(i => <time key={i} dateTime={rows[i].day} style={{ left: `${x(i)}%` }}>{shortDate(i)}</time>)}
    </div>
    {hover !== null && <>
      <div className="ao-cursor" style={{ left: `${x(hover)}%` }}>
        {series.map(([key]) => Number.isFinite(active[key])
          ? <i key={key} className={key} style={{ top: `${y(active[key])}%` }} /> : null)}
      </div>
      <div className="ao-tooltip" style={{ [hover < last / 2 ? "left" : "right"]: `${Math.min(x(hover) + 3, 103 - x(hover), 50)}%` }}>
        <time>{active.day}</time>
        {readout.map(([label, value]) => <span key={label}>{label}<b>{value}</b></span>)}
      </div>
    </>}
    <input type="range" min={0} max={last} value={hover ?? last}
      aria-label={en ? "Daily activity (UTC)" : "每日数据（UTC）"}
      aria-valuetext={[active.day, ...readout.map(item => item.join(" "))].join(", ")}
      onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}
      onChange={event => setHover(Number(event.target.value))}
      onFocus={() => setHover(i => i ?? last)} onBlur={() => setHover(null)} />
  </div>;
}

function Trends({ data, locale, tasks, setTasks, setDays }) {
  const en = locale === "en";
  const { metrics, toolUsage } = data;
  const series = tasks
    ? [["executions", en ? "Created" : "创建任务"], ["completed", en ? "Completed" : "已完成"]]
    : [["logins", en ? "Logins" : "登录次数"], ["registrations", en ? "New users" : "新增用户"]];
  const rows = trendDays(tasks ? data.taskTrends : data.trends, data.meta.generatedAt, data.windowDays);
  const total = key => rows.reduce((sum, row) => sum + (row[key] ?? 0), 0);
  const rate = toolUsage.executions > 0 && Number.isFinite(toolUsage.completed)
    ? toolUsage.completed / toolUsage.executions : null;
  return <section className="ao-panel ao-trends">
    <header>
      <h2>{en ? "Activity" : "运营趋势"}</h2>
      <div className="ao-switch" role="group" aria-label={en ? "Activity type" : "趋势类型"}>
        <button aria-pressed={!tasks} onClick={() => setTasks(false)}>{en ? "Users" : "用户"}</button>
        <button aria-pressed={tasks} onClick={() => setTasks(true)}>{en ? "Tasks" : "任务"}</button>
      </div>
      <div className="ao-period" role="group" aria-label={en ? "Date range" : "统计周期"}>
        {[7, 30, 90].map(n => <button key={n} aria-pressed={n === data.windowDays}
          onClick={() => setDays(n)}>{en ? n + " days" : "近 " + n + " 天"}</button>)}
      </div>
    </header>
    <dl className="ao-legend">
      {series.map(([key, label]) => <div key={key}>
        <dt>{label}</dt><dd>{format(total(key), locale)}</dd>
      </div>)}
      <div>
        <dt>{tasks ? (en ? "Completion" : "任务完成率") : (en ? "Active users" : "活跃用户")}</dt>
        <dd>{tasks ? percent(rate, locale) : format(metrics.activeUsers, locale)}</dd>
      </div>
    </dl>
    <TrendChart key={`${tasks}-${data.windowDays}`} rows={rows} series={series} locale={locale} />
    <div className="ao-chart-note">{en ? "Daily · UTC" : "按日统计 · UTC"}{rows.some(row => !Number.isFinite(row[series[0][0]]))
      && (en ? " · Gaps indicate no records" : " · 无记录的日期留空")}</div>
  </section>;
}

function Jump({ onClick, children }) {
  return onClick && <button className="ao-jump" onClick={onClick}>{children}<ArrowRight aria-hidden size={16} /></button>;
}

function Status({ data, locale, link }) {
  const en = locale === "en";
  const { metrics: m, meta, criticalAlerts, toolUsage } = data;
  const status = meta.monitoringStatus;
  const statusText = {
    healthy: en ? "Reporting" : "采集正常",
    stale: en ? "Metrics delayed" : "采集延迟",
    not_reporting: en ? "No metrics" : "监控未上报",
    failed: en ? "Collection failed" : "采集失败",
  }[status] ?? "—";
  const rows = [
    [en ? "Open alerts" : "待处理告警", m.openAlerts, link("operations", "alerts")],
    [en ? "Queued jobs" : "队列作业", m.queuedJobs, link("operations", "jobs")],
    [en ? "Email failures" : "邮件失败", m.emailFailures, link("operations", "jobs")],
    [en ? `Failed or waiting · ${data.windowDays}d` : `失败或等待运行 · 近 ${data.windowDays} 天`, toolUsage.failed, link("analytics")],
  ];
  const viewHealth = link("infrastructure");
  const StatusTag = viewHealth ? "button" : "span";
  return <section className="ao-panel ao-status">
    <header>
      <h2>{en ? "Operations" : "运行监控"}</h2>
      <StatusTag className={`ao-health ${status}`} onClick={viewHealth}>{statusText}</StatusTag>
    </header>
    <div className="ao-queue">
      {rows.map(([label, value, onClick]) => {
        const Tag = onClick ? "button" : "div";
        return <Tag key={label} onClick={onClick}>
          <span>{label}</span><strong className={value > 0 ? "ao-warning" : ""}>{format(value, locale)}</strong>{onClick && <CaretRight aria-hidden size={16} />}
        </Tag>;
      })}
    </div>
    <div className="ao-alert-title">
      <h3>{en ? "Recent alerts" : "近期告警"}</h3>
      <Jump onClick={link("operations", "alerts")}>{en ? "All alerts" : "全部告警"}</Jump>
    </div>
    {criticalAlerts?.length ? <ul>
      {criticalAlerts.map(alert => <li key={alert.id}>
        <WarningCircle size={18} weight="fill" className={alert.severity} aria-label={
          alert.severity === "critical" ? (en ? "Critical" : "严重") : (en ? "Warning" : "警告")
        } />
        <span>{alert.title}{alert.status === "acknowledged" && (en ? " (acknowledged)" : "（已确认）")}</span>
        {Number.isFinite(alert.createdAt) && <time dateTime={new Date(alert.createdAt).toISOString()}>
          {new Date(alert.createdAt).toLocaleString(locale, { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
        </time>}
      </li>)}
    </ul> : <p>{criticalAlerts ? (en ? "No unresolved alerts." : "暂无未解决的告警") : "—"}</p>}
  </section>;
}

function ToolRanking({ analytics, locale, link }) {
  const en = locale === "en";
  const tools = analytics?.tools?.filter(tool => tool.executions > 0).slice(0, 5);
  const message = analytics === undefined ? (en ? "Loading tools…" : "正在加载工具排行…")
    : !tools ? (en ? "Unable to load tool usage." : "工具排行加载失败，请刷新重试")
    : (en ? "No tool usage in this period." : "本时段暂无工具调用");
  return <section className="ao-panel ao-ranking">
    <header><h2>{en ? "Top tools" : "工具使用排行"}</h2>
      {analytics?.meta?.windowDays && <small>{en ? `Last ${analytics.meta.windowDays} days` : `近 ${analytics.meta.windowDays} 天`}</small>}
      <Jump onClick={link("analytics")}>{en ? "Tool analytics" : "工具分析"}</Jump>
    </header>
    {!tools?.length ? <div className="ao-empty" role="status">{message}</div> :
      <table>
        <thead><tr><th>{en ? "Tool" : "工具名称"}</th><th>{en ? "Runs" : "调用次数"}</th><th>{en ? "Completion" : "完成率"}</th></tr></thead>
        <tbody>{tools.map((tool, index) => {
          const name = (en ? tool.nameEn : tool.nameZh) || tool.slug;
          const manage = link("tools", tool.slug);
          return <tr key={tool.id}>
            <th scope="row"><div>
              <span>{index + 1}</span>
              <ProductToolIcon tool={tool} size={18} />
              <span title={name}>{manage ? <button onClick={manage}
                aria-label={(en ? "View tool: " : "查看工具：") + name}>{name}</button> : name}</span>
            </div></th>
            <td><div>
              <span aria-hidden><i style={{ width: `${100 * tool.executions / tools[0].executions}%` }} /></span>
              {format(tool.executions, locale)}
            </div></td>
            <td>{percent(tool.successRate, locale)}</td>
          </tr>;
        })}</tbody>
      </table>}
  </section>;
}

function Business({ data, locale, link }) {
  const en = locale === "en";
  const { metrics: m, paymentsByCurrency } = data;
  const n = value => format(value, locale);
  const rows = [
    [en ? "Total users" : "累计用户", n(m.users)],
    [en ? "Tasks created" : "累计任务", n(m.tasks)],
    ...(link("commerce") ? [
      [en ? "Paid volume" : "累计支付金额", paymentsByCurrency?.length ? paymentsByCurrency.map(({ currency, amountMinor }) =>
        <span key={currency}>{money(amountMinor, currency, locale)}</span>
      ) : "—"],
      [en ? "All orders" : "累计订单", n(m.orders)],
    ] : []),
    [en ? "Subscriptions incl. trials" : "有效订阅（含试用）", n(m.subscriptions)],
    [en ? "Credit balance" : "积分总余额", n(m.creditLiability)],
    [en ? "Verified emails" : "邮箱已验证用户", n(m.verifiedUsers)],
    [en ? "Storage" : "文件存储", fileSize(m.storageBytes, locale)],
  ];
  return <section className="ao-panel ao-business">
    <header><h2>{en ? "Platform totals" : "平台概况"}</h2>
      <Jump onClick={link("commerce")}>{en ? "Commerce & Credits" : "支付与积分"}</Jump>
    </header>
    <dl>{rows.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}

export function AdminOverview({ data, analytics, locale, canVisit, navigate, tasks, setTasks, setDays, loading }) {
  if (!data) return null;
  const link = (key, tab) => canVisit(key) ? () => navigate(key, tab) : undefined;
  return <div className="admin-overview">
    <Today data={data} locale={locale} link={link} />
    <div className="ao-grid" aria-busy={loading}>
      <Trends data={data} locale={locale} tasks={tasks} setTasks={setTasks} setDays={setDays} />
      <Status data={data} locale={locale} link={link} />
      {canVisit("analytics") && <ToolRanking analytics={analytics} locale={locale} link={link} />}
      <Business data={data} locale={locale} link={link} />
    </div>
  </div>;
}
