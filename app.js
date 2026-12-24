"use strict";

const $ = id => document.getElementById(id);

let expression = "";
let lastAnswer = 0;
let angleMode = "DEG";
let justCalculated = false;

const history = JSON.parse(localStorage.getItem("calculatorHistory") || "[]");

function showPage(id) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  $(id).classList.add("active");
  $("welcome").style.display = id === "calculator-page" ? "block" : "none";
}

function updateDisplay() {
  $("display").textContent = expression || "0";
  $("expression-display").textContent = "";
}

function addValue(value) {
  if (justCalculated && /[0-9.(]/.test(value)) expression = "";
  justCalculated = false;
  if (expression.length < 100) expression += value;
  updateDisplay();
}

function clearDisplay() {
  expression = "";
  updateDisplay();
}

function deleteNumber() {
  expression = expression.slice(0, -1);
  updateDisplay();
}

function tokenize(input) {
  const tokens = input.match(/(?:\d+\.?\d*|\.\d+)|(?:Ans|PI|E)|[+\-*/^()%]/gi);
  if (!tokens || tokens.join("") !== input.replace(/\s/g, "")) {
    throw Error("Invalid expression");
  }
  return tokens.map(t => t.toUpperCase() === "ANS" ? String(lastAnswer) :
    t.toUpperCase() === "PI" ? String(Math.PI) :
    t.toUpperCase() === "E" ? String(Math.E) : t);
}

function evaluate(input) {
  const tokens = tokenize(input);
  let pos = 0;

  function parseExpression() {
    let value = parseTerm();
    while (tokens[pos] === "+" || tokens[pos] === "-") {
      const op = tokens[pos++];
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  function parseTerm() {
    let value = parsePower();
    while (["*", "/", "%"].includes(tokens[pos])) {
      const op = tokens[pos++];
      const right = parsePower();
      if (op === "/" && right === 0) throw Error("Cannot divide by zero");
      if (op === "%") value %= right;
      else value = op === "*" ? value * right : value / right;
    }
    return value;
  }

  function parsePower() {
    let value = parseUnary();
    if (tokens[pos] === "^") {
      pos++;
      value = Math.pow(value, parsePower());
    }
    return value;
  }

  function parseUnary() {
    if (tokens[pos] === "+") { pos++; return parseUnary(); }
    if (tokens[pos] === "-") { pos++; return -parseUnary(); }
    return parsePrimary();
  }

  function parsePrimary() {
    let value;
    const token = tokens[pos++];

    if (token === "(") {
      value = parseExpression();
      if (tokens[pos++] !== ")") throw Error("Missing bracket");
    } else if (token && !isNaN(Number(token))) {
      value = Number(token);
    } else {
      throw Error("Invalid expression");
    }

    while (tokens[pos] === "%") {
      pos++;
      value /= 100;
    }
    return value;
  }

  const result = parseExpression();
  if (pos !== tokens.length || !Number.isFinite(result)) {
    throw Error("Invalid calculation");
  }
  return result;
}

function saveHistory(question, answer) {
  history.unshift({ question, answer, time: new Date().toLocaleString() });
  if (history.length > 100) history.pop();
  localStorage.setItem("calculatorHistory", JSON.stringify(history));
}

function calculate() {
  if (!expression) return;
  try {
    const question = expression;
    const answer = evaluate(expression);
    lastAnswer = answer;
    expression = String(Number(answer.toPrecision(12)));
    saveHistory(question, expression);
    $("expression-display").textContent = question + " =";
    $("display").textContent = expression;
    justCalculated = true;
  } catch (error) {
    $("display").textContent = error.message || "Error";
    justCalculated = true;
  }
}

function scientificFunction(name) {
  let x;
  try {
    x = expression ? evaluate(expression) : Number($("display").textContent);
    const angle = angleMode === "DEG" ? Math.PI / 180 : 1;
    let result;

    switch (name) {
      case "sin": result = Math.sin(x * angle); break;
      case "cos": result = Math.cos(x * angle); break;
      case "tan": result = Math.tan(x * angle); break;
      case "asin": result = Math.asin(x) / angle; break;
      case "acos": result = Math.acos(x) / angle; break;
      case "atan": result = Math.atan(x) / angle; break;
      case "sqrt": result = Math.sqrt(x); break;
      case "square": result = x * x; break;
      case "cube": result = x * x * x; break;
      case "log": result = Math.log10(x); break;
      case "ln": result = Math.log(x); break;
      case "reciprocal": result = 1 / x; break;
      case "factorial":
        if (x < 0 || !Number.isInteger(x) || x > 170) throw Error("Factorial requires a whole number from 0 to 170");
        result = 1;
        for (let i = 2; i <= x; i++) result *= i;
        break;
      case "pi": addValue(String(Math.PI)); return;
      case "e": addValue(String(Math.E)); return;
      case "open": addValue("("); return;
      case "close": addValue(")"); return;
      case "power": addValue("^"); return;
      case "ans": addValue("Ans"); return;
      default: return;
    }

    if (!Number.isFinite(result)) throw Error("Math error");
    lastAnswer = result;
    expression = String(Number(result.toPrecision(12)));
    $("expression-display").textContent = name + "(" + x + ")";
    $("display").textContent = expression;
    justCalculated = true;
  } catch (error) {
    $("display").textContent = error.message || "Math error";
  }
}

document.querySelectorAll(".keypad button").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    const value = button.dataset.value;
    if (action === "clear") clearDisplay();
    else if (action === "delete") deleteNumber();
    else if (action === "calculate") calculate();
    else if (action === "copy") {
      navigator.clipboard?.writeText($("display").textContent)
        .then(() => button.textContent = "COPIED")
        .catch(() => button.textContent = "ERROR");
      setTimeout(() => button.textContent = "COPY", 1200);
    }
    else if (value) addValue(value);
  });
});

document.querySelectorAll("[data-science]").forEach(button => {
  button.addEventListener("click", () => scientificFunction(button.dataset.science));
});

$("scientific-toggle").addEventListener("click", () => {
  $("scientific-panel").classList.toggle("hidden");
});

$("angle-toggle").addEventListener("click", () => {
  angleMode = angleMode === "DEG" ? "RAD" : "DEG";
  $("angle-indicator").textContent = angleMode;
  $("angle-toggle").textContent = angleMode + " mode";
});

$("currency-open").addEventListener("click", () => showPage("currency-page"));
$("length-open").addEventListener("click", () => showPage("length-page"));
$("history-open").addEventListener("click", () => {
  renderHistory();
  showPage("history-page");
});
$("menu-open").addEventListener("click", () => showPage("settings-page"));
$("theme-toggle").addEventListener("click", () => document.body.classList.toggle("light-mode"));

document.querySelectorAll("[data-back]").forEach(button => {
  button.addEventListener("click", () => showPage("calculator-page"));
});

function renderHistory() {
  $("history-list").innerHTML = "";
  if (!history.length) {
    $("history-list").textContent = "No calculations yet.";
    return;
  }
  history.forEach(item => {
    const div = document.createElement("div");
    div.className = "history-item";
    const question = document.createElement("div");
    question.textContent = item.question;
    const answer = document.createElement("strong");
    answer.textContent = "= " + item.answer;
    const time = document.createElement("small");
    time.textContent = item.time;
    div.append(question, answer, time);
    $("history-list").appendChild(div);
  });
}

$("history-clear").addEventListener("click", () => {
  history.length = 0;
  localStorage.removeItem("calculatorHistory");
  renderHistory();
});

function updateClock() {
  $("clock").textContent = new Date().toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit"
  });
}
updateClock();
setInterval(updateClock, 1000);

// CURRENCY CONVERTER
const currencies = [
  ["NGN","Nigerian Naira"],["USD","US Dollar"],["EUR","Euro"],
  ["GBP","British Pound"],["CAD","Canadian Dollar"],["AUD","Australian Dollar"],
  ["GHS","Ghanaian Cedi"],["KES","Kenyan Shilling"],["ZAR","South African Rand"],
  ["INR","Indian Rupee"],["JPY","Japanese Yen"],["CNY","Chinese Yuan"],
  ["AED","UAE Dirham"],["SAR","Saudi Riyal"],["CHF","Swiss Franc"],
  ["XOF","West African CFA Franc"],["XAF","Central African CFA Franc"],
  ["BRL","Brazilian Real"],["MXN","Mexican Peso"],["EGP","Egyptian Pound"],
  ["TRY","Turkish Lira"],["NZD","New Zealand Dollar"],["SGD","Singapore Dollar"],
  ["SEK","Swedish Krona"],["NOK","Norwegian Krone"],["DKK","Danish Krone"],
  ["PLN","Polish Zloty"],["HKD","Hong Kong Dollar"],["THB","Thai Baht"],
  ["PKR","Pakistani Rupee"],["BDT","Bangladeshi Taka"],["IDR","Indonesian Rupiah"],
  ["MYR","Malaysian Ringgit"],["PHP","Philippine Peso"],["UGX","Ugandan Shilling"],
  ["TZS","Tanzanian Shilling"],["RWF","Rwandan Franc"],["MAD","Moroccan Dirham"]
];

const currencyFrom = $("currency-from");
const currencyTo = $("currency-to");

currencies.forEach(([code, name]) => {
  currencyFrom.add(new Option(code + " - " + name, code));
  currencyTo.add(new Option(code + " - " + name, code));
});
currencyFrom.value = "NGN";
currencyTo.value = "USD";

let ratesCache = JSON.parse(localStorage.getItem("mubasheerCurrencyRates") || "{}");

function currencyResult(rate, from, to, amount) {
  $("currency-result").textContent = (amount * rate).toLocaleString(undefined, {
    maximumFractionDigits: 6
  }) + " " + to;
  $("currency-rate").textContent = "1 " + from + " = " + rate + " " + to;
}

async function convertCurrency() {
  const from = currencyFrom.value;
  const to = currencyTo.value;
  const amount = Number($("currency-amount").value);

  if (!Number.isFinite(amount) || amount < 0) {
    $("currency-status").textContent = "Enter a valid amount.";
    return;
  }
  if (from === to) {
    currencyResult(1, from, to, amount);
    $("currency-status").textContent = "Same currency.";
    return;
  }

  const key = from + "_" + to;
  const cached = ratesCache[key];

  if (cached) {
    currencyResult(cached.rate, from, to, amount);
    $("currency-status").textContent = "Using saved rate from " + cached.date + ".";
  } else {
    $("currency-result").textContent = "No saved rate";
    $("currency-rate").textContent = "Connect to the internet to get a rate.";
  }

  try {
    const response = await fetch(
      "https://api.frankfurter.app/latest?from=" + encodeURIComponent(from) +
      "&to=" + encodeURIComponent(to)
    );
    if (!response.ok) throw Error("Rate service unavailable");
    const data = await response.json();
    const rate = data.rates[to];
    if (!rate) throw Error("Rate not available for this currency.");

    ratesCache[key] = { rate, date: data.date };
    ratesCache[to + "_" + from] = { rate: 1 / rate, date: data.date };
    localStorage.setItem("mubasheerCurrencyRates", JSON.stringify(ratesCache));

    currencyResult(rate, from, to, amount);
    $("currency-status").textContent = "Latest available rate. Updated " + data.date + ".";
  } catch (error) {
    $("currency-status").textContent = cached
      ? "Offline: showing your saved rate."
      : "Could not update. No saved rate is available for this pair.";
  }
}

$("currency-convert").addEventListener("click", convertCurrency);
$("update-rates").addEventListener("click", convertCurrency);
$("currency-swap").addEventListener("click", () => {
  const old = currencyFrom.value;
  currencyFrom.value = currencyTo.value;
  currencyTo.value = old;
  convertCurrency();
});
currencyFrom.addEventListener("change", convertCurrency);
currencyTo.addEventListener("change", convertCurrency);

// LENGTH CONVERTER
const units = [
  ["mm","Millimetre",0.001],["cm","Centimetre",0.01],
  ["m","Metre",1],["km","Kilometre",1000],
  ["in","Inch",0.0254],["ft","Foot",0.3048],
  ["yd","Yard",0.9144],["mi","Mile",1609.344],
  ["nmi","Nautical mile",1852]
];

const lengthFrom = $("length-from");
const lengthTo = $("length-to");

units.forEach(([code, name]) => {
  lengthFrom.add(new Option(name + " (" + code + ")", code));
  lengthTo.add(new Option(name + " (" + code + ")", code));
});
lengthFrom.value = "m";
lengthTo.value = "km";

function convertLength() {
  const amount = Number($("length-amount").value);
  const from = units.find(u => u[0] === lengthFrom.value);
  const to = units.find(u => u[0] === lengthTo.value);

  if (!Number.isFinite(amount)) {
    $("length-result").textContent = "Enter a valid amount";
    return;
  }

  const result = amount * from[2] / to[2];
  $("length-result").textContent = result.toLocaleString(undefined, {
    maximumFractionDigits: 10
  }) + " " + to[0];
  $("length-rate").textContent = amount + " " + from[0] + " = " +
    result.toLocaleString(undefined, { maximumFractionDigits: 10 }) + " " + to[0];
}

$("length-convert").addEventListener("click", convertLength);
$("length-swap").addEventListener("click", () => {
  const old = lengthFrom.value;
  lengthFrom.value = lengthTo.value;
  lengthTo.value = old;
  convertLength();
});
lengthFrom.addEventListener("change", convertLength);
lengthTo.addEventListener("change", convertLength);
$("length-amount").addEventListener("input", convertLength);
$("currency-amount").addEventListener("input", () => {
  if (ratesCache[currencyFrom.value + "_" + currencyTo.value]) {
    const item = ratesCache[currencyFrom.value + "_" + currencyTo.value];
    currencyResult(item.rate, currencyFrom.value, currencyTo.value, Number($("currency-amount").value));
  }
});

// Initial setup
updateDisplay();
renderHistory();
convertLength();
$("currency-result").textContent = "--";
$("currency-status").textContent = "Rates update when internet is available.";

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
