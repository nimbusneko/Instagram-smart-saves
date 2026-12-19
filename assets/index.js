const $ = (id) => document.getElementById(id),
  fmt = (x) => Math.round(x).toLocaleString();
function num(id) {
  let v = $(id).value;
  return v === "" ? NaN : Number(v);
}
function calc() {
  let e = num("eligible"),
    p = num("prevalence"),
    a = num("adopt"),
    t = num("tasks"),
    s = num("saved");
  if (
    [e, p, a, t, s].every(Number.isFinite) &&
    e >= 0 &&
    p >= 0 &&
    p <= 100 &&
    a >= 0 &&
    a <= 100 &&
    t >= 0 &&
    s >= 0
  ) {
    let n = ((((e * p) / 100) * a) / 100) * t;
    $("opp").textContent =
      fmt(n) +
      " affected tasks / month · " +
      fmt((n * s) / 60) +
      " potential minutes saved / month";
  } else
    $("opp").textContent =
      "Enter valid, nonnegative inputs and percentages from 0 to 100.";
  let b = num("base") / 100,
    d = num("mde") / 100,
    l = num("loss") / 100,
    q = b + d,
    m = (b + q) / 2;
  if (
    [b, d, l].every(Number.isFinite) &&
    b > 0 &&
    b < 1 &&
    d > 0 &&
    q < 1 &&
    l >= 0 &&
    l < 1
  ) {
    let n = Math.ceil(
        (1.96 * Math.sqrt(2 * m * (1 - m)) +
          0.8416 * Math.sqrt(b * (1 - b) + q * (1 - q))) **
          2 /
          d ** 2,
      ),
      adj = Math.ceil(n / (1 - l));
    $("ab").textContent =
      fmt(n) +
      " analyzable users / arm · " +
      fmt(adj) +
      " enrolled / arm · " +
      fmt(2 * adj) +
      " total";
  } else
    $("ab").textContent =
      "Enter a positive lift with baseline + lift below 100%, and missing follow-up below 100%.";
}
document
  .querySelectorAll("input")
  .forEach((x) => x.addEventListener("input", calc));
calc();
