const $ = id => document.getElementById(id);
const colors = ["#ff977e", "#79dcdf", "#ff977e", "#79dcdf"];
const modes = ["Left stance", "Right stance", "Double support", "Flight"];
let data, bounds, running = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let position = 0, frameIndex = 0, lastTime = 0, generation = 0;
const plots = [
  { canvas: $("torques"), select: row => row },
  { canvas: $("forces"), select: row => [row[1], row[3], row[0], row[2]] },
];

function surface(canvas) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ratio = devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return {ctx, width, height};
}

function robot() {
  const {ctx, width, height} = surface($("robot"));
  const scale = Math.min((width - 35) / (bounds.right - bounds.left), (height - 20) / bounds.top);
  const ground = height - 24;
  const map = ([x, z]) => [(width - (bounds.right - bounds.left) * scale) / 2 + (x - bounds.left) * scale, ground - z * scale];
  function line(points, color, stroke) {
    ctx.beginPath();
    for (const [index, point] of points.entries()) {
      const [x, y] = map(point);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color; ctx.lineWidth = stroke; ctx.lineCap = "round"; ctx.stroke();
  }
  line([[bounds.left, 0], [bounds.right, 0]], "#536467", 2);
  for (let tick = Math.ceil(bounds.left * 2) / 2; tick <= bounds.right; tick += 0.5) {
    line([[tick, 0], [tick, -0.045]], "#536467", 1);
    const [x] = map([tick, 0]);
    ctx.fillStyle = "#a6b7b6"; ctx.font = "11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(tick.toFixed(1) + " m", x, height - 4);
  }
  const [hip, torso, leftKnee, leftFoot, rightKnee, rightFoot] = data.q[frameIndex];
  line([hip, leftKnee, leftFoot], colors[0], 5);
  line([hip, rightKnee, rightFoot], colors[1], 5);
  line([hip, torso], "#d4ed95", 9);
  for (const point of [leftKnee, rightKnee, hip, torso]) {
    const [x, y] = map(point);
    ctx.fillStyle = "#eff5ef"; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 2 * Math.PI); ctx.fill();
  }
}

function chart(plot) {
  const {ctx, width, height} = surface(plot.canvas);
  const pad = {left: 43, right: 10, top: 8, bottom: 23};
  const w = width - pad.left - pad.right, h = height - pad.top - pad.bottom;
  const {low, high, rows} = plot;
  const x = t => pad.left + w * (t - data.t[0]) / duration();
  const y = v => pad.top + h * (high - v) / (high - low);
  ctx.font = "10px system-ui"; ctx.fillStyle = "#a6b7b6"; ctx.textAlign = "right";
  for (const tick of [low, 0, high]) {
    ctx.strokeStyle = "#324147"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad.left, y(tick)); ctx.lineTo(width - pad.right, y(tick)); ctx.stroke();
    ctx.fillText(tick.toFixed(0), pad.left - 6, y(tick) + 3);
  }
  for (let c = 0; c < 4; c++) {
    ctx.beginPath(); ctx.strokeStyle = colors[c]; ctx.lineWidth = 1.4; ctx.setLineDash(c < 2 ? [] : [4, 3]);
    rows.forEach((row, i) => i === 0 ? ctx.moveTo(x(data.t[i]), y(row[c])) : ctx.lineTo(x(data.t[i]), y(row[c])));
    ctx.stroke();
  }
  ctx.setLineDash([]); ctx.strokeStyle = "#d4ed95";
  ctx.beginPath(); ctx.moveTo(x(data.t[frameIndex]), pad.top); ctx.lineTo(x(data.t[frameIndex]), pad.top + h); ctx.stroke();
  ctx.textAlign = "left"; ctx.fillText("0 s", pad.left, height - 5);
  ctx.textAlign = "right"; ctx.fillText(duration().toFixed(2) + " s", width - pad.right, height - 5);
}

function duration() { return data.t.at(-1) - data.t[0]; }
function draw() {
  if (!data) return;
  $("time").value = frameIndex;
  $("clock").value = (data.t[frameIndex] - data.t[0]).toFixed(2) + " s";
  $("mode").textContent = modes[data.mode[frameIndex]] ?? "";
  $("play").textContent = running ? "Pause" : "Play";
  robot();
  plots.forEach(chart);
}
function animate(now) {
  if (running && data && lastTime) {
    position = (position + Math.min(now - lastTime, 100) / 1000) % duration();
    let lo = 0, hi = data.t.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (data.t[mid] - data.t[0] < position) lo = mid + 1;
      else hi = mid;
    }
    if (lo !== frameIndex) { frameIndex = lo; draw(); }
  }
  lastTime = now;
  requestAnimationFrame(animate);
}

async function load() {
  const token = ++generation;
  const trial = trials.find(t => t.id === $("trial").value);
  const gait = $("gait").value;
  const stem = "./trajectories/" + trial.id + "/" + gait;
  $("source").href = trial.source;
  $("download").href = stem + ".npz";
  const params = new URLSearchParams({trial:trial.id, gait});
  history.replaceState(null, "", "?" + params);
  document.querySelectorAll("nav a").forEach(a => a.setAttribute("aria-current",
    String(new URL(a.href).searchParams.get("trial") === trial.id)));
  $("status").textContent = "Loading " + gait + "…";
  try {
    const response = await fetch(stem + ".json");
    if (!response.ok) throw Error("Trajectory unavailable");
    const next = await response.json();
    if (token !== generation) return;
    data = next;
    const points = data.q.flat();
    bounds = {
      left: Math.min(...points.map(p => p[0])) - 0.22,
      right: Math.max(...points.map(p => p[0])) + 0.22,
      top: Math.max(...points.map(p => p[1])) + 0.18,
    };
    [data.u, data.f].forEach((values, i) => {
      const plot = plots[i];
      plot.rows = values.map(plot.select);
      const flat = values.flat();
      plot.low = Math.min(-1, ...flat) * 1.05;
      plot.high = Math.max(1, ...flat) * 1.05;
    });
    position = 0; frameIndex = 0; $("time").max = data.t.length - 1;
    $("status").textContent = trial.name + " · " + gait + " · " + duration().toFixed(2) + " s";
    draw();
  } catch (error) {
    if (token === generation) { data = null; $("status").textContent = error.message; }
  }
}

let trials;
try {
  const response = await fetch("./trials.json");
  if (!response.ok) throw Error("Could not load the archive");
  trials = await response.json();
  const params = new URLSearchParams(location.search);
  for (const {id, name} of trials) $("trial").add(new Option(name + (id === "human-reference" ? "" : " · " + id), id));
  $("trial").value = trials.some(t => t.id === params.get("trial")) ? params.get("trial") : "human-reference";
  $("gait").value = ["walk", "jump", "run"].includes(params.get("gait")) ? params.get("gait") : "run";
  $("trial").disabled = false;
  $("trial").addEventListener("change", load); $("gait").addEventListener("change", load);
  $("play").addEventListener("click", () => { running = !running; draw(); });
  $("time").addEventListener("input", () => {
    if (!data) return;
    running = false;
    frameIndex = Number($("time").value);
    position = data.t[frameIndex] - data.t[0];
    draw();
  });
  new ResizeObserver(draw).observe($("robot"));
  requestAnimationFrame(animate);
  await load();
} catch (error) {
  $("status").textContent = error.message;
}
