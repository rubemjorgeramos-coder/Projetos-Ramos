(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const fmt = (n, max = 8) => {
    if (!Number.isFinite(n)) return "Valor não definido";
    return new Intl.NumberFormat("pt-PT", { maximumFractionDigits: max }).format(Number(n.toPrecision(12)));
  };
  const safeNumber = (id) => {
    const n = Number($(id).value);
    if ($(id).value.trim() === "" || !Number.isFinite(n)) throw new Error("Preenche todos os campos com números válidos.");
    return n;
  };

  // Navegação entre ferramentas
  const viewNames = {
    calculadora: "Calculadora científica", temperatura: "Temperaturas",
    conversor: "Conversor de unidades", porcentagem: "Percentagens",
    geometria: "Geometria", financeiro: "Finanças", sobre: "Tipos de cálculos"
  };
  document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === `view-${btn.dataset.view}`));
    $("crumb").textContent = viewNames[btn.dataset.view];
    window.scrollTo({ top: 0, behavior: "smooth" });
  }));
  $("year").textContent = new Date().getFullYear();
  $("themeToggle").addEventListener("click", () => document.body.classList.toggle("dark"));

  // Calculadora científica: parser próprio, sem eval().
  let expression = "";
  let angleMode = "DEG";
  const exprEl = $("expression"), resultEl = $("result");
  const renderCalc = () => { exprEl.textContent = expression || "Pronto para calcular"; };
  const append = (v) => {
    if (resultEl.dataset.finished === "yes" && /[0-9.(π]/.test(v)) expression = "";
    resultEl.dataset.finished = "no";
    expression += v; renderCalc();
  };
  const clearCalc = () => { expression = ""; resultEl.textContent = "0"; resultEl.dataset.finished = "no"; renderCalc(); };
  const deleteCalc = () => { expression = expression.slice(0, -1); renderCalc(); };
  $("angleMode").addEventListener("click", () => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    $("angleMode").textContent = `${angleMode} ▾`;
  });

  function tokenize(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
      const rest = input.slice(i);
      if (/^\s+/.test(rest)) { i += rest.match(/^\s+/)[0].length; continue; }
      const num = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      if (num) { tokens.push({type:"number", value:Number(num[0])}); i += num[0].length; continue; }
      const fn = rest.match(/^(sin|cos|tan|log|ln|sqrt)/i);
      if (fn) { tokens.push({type:"fn", value:fn[0].toLowerCase()}); i += fn[0].length; continue; }
      if (input[i] === "π") { tokens.push({type:"number", value:Math.PI}); i++; continue; }
      if ("+-−*/×÷^()%!".includes(input[i])) {
        const ch = input[i++];
        tokens.push({type:"op", value:({"−":"-","×":"*","÷":"/"}[ch] || ch)});
        continue;
      }
      throw new Error(`Carácter não reconhecido: ${input[i]}`);
    }
    // Multiplicação implícita: 2(3), 2π, )(, 2sin(...)
    const out = [];
    for (const t of tokens) {
      const p = out[out.length-1];
      const prevEnd = p && (p.type === "number" || p.type === "close" || (p.type === "op" && p.value === ")") || p.type === "factorial");
      const nextStart = t.type === "number" || t.type === "fn" || (t.type === "op" && t.value === "(");
      if (prevEnd && nextStart) out.push({type:"op",value:"*"});
      out.push(t);
      if (t.type === "op" && t.value === "(") t.type = "open";
      if (t.type === "op" && t.value === ")") t.type = "close";
      if (t.type === "op" && t.value === "!") t.type = "factorial";
    }
    return out;
  }
  function parse(input) {
    const tokens = tokenize(input);
    let pos = 0;
    const peek = () => tokens[pos];
    const eat = (v) => { if (peek() && peek().value === v) { pos++; return true; } return false; };
    const primary = () => {
      const t = peek();
      if (!t) throw new Error("Expressão incompleta.");
      if (t.type === "number") { pos++; return t.value; }
      if (t.type === "open") { pos++; const n = add(); if (!eat(")")) throw new Error("Falta fechar parênteses."); return n; }
      if (t.type === "fn") {
        pos++;
        let x;
        if (eat("(")) { x = add(); if (!eat(")")) throw new Error("Falta fechar parênteses."); }
        else x = primary();
        if (t.value === "sqrt") return Math.sqrt(x);
        if (t.value === "log") return Math.log10(x);
        if (t.value === "ln") return Math.log(x);
        const angle = angleMode === "DEG" ? x * Math.PI / 180 : x;
        if (t.value === "sin") return Math.sin(angle);
        if (t.value === "cos") return Math.cos(angle);
        if (t.value === "tan") {
          if (Math.abs(Math.cos(angle)) < 1e-12) throw new Error("Tangente não definida neste ângulo.");
          return Math.tan(angle);
        }
      }
      if (eat("+")) return primary();
      if (eat("-")) return -primary();
      throw new Error("Verifica a expressão e os parênteses.");
    };
    const postfix = () => {
      let x = primary();
      while (peek() && peek().type === "factorial") {
        pos++;
        if (x < 0 || !Number.isInteger(x) || x > 170) throw new Error("O fatorial requer um inteiro entre 0 e 170.");
        let f = 1; for (let i=2;i<=x;i++) f*=i; x=f;
      }
      if (eat("%")) x /= 100;
      return x;
    };
    const power = () => { let x=postfix(); if (eat("^")) x=Math.pow(x,power()); return x; };
    const mul = () => { let x=power(); while (peek() && ["*","/"].includes(peek().value)) { const op=tokens[pos++].value, y=power(); x=op==="*"?x*y:x/y; } return x; };
    const add = () => { let x=mul(); while (peek() && ["+","-"].includes(peek().value)) { const op=tokens[pos++].value, y=mul(); x=op==="+"?x+y:x-y; } return x; };
    const answer = add();
    if (pos < tokens.length) throw new Error("Não foi possível interpretar toda a expressão.");
    if (!Number.isFinite(answer)) throw new Error("Resultado fora do intervalo válido.");
    return answer;
  }
  function calculateCalc() {
    if (!expression.trim()) return;
    try {
      const ans = parse(expression);
      resultEl.textContent = fmt(ans, 10);
      resultEl.dataset.finished = "yes";
      const li = document.createElement("li");
      li.textContent = `${expression} = ${fmt(ans, 8)}`;
      $("historyList").prepend(li);
      while ($("historyList").children.length > 5) $("historyList").lastElementChild.remove();
      $("historyEmpty").style.display = "none";
    } catch (err) { resultEl.textContent = err.message || "Expressão inválida"; resultEl.dataset.finished = "no"; }
  }
  document.querySelectorAll(".key").forEach(btn => btn.addEventListener("click", () => {
    if (btn.dataset.action === "clear") clearCalc();
    else if (btn.dataset.action === "delete") deleteCalc();
    else if (btn.dataset.action === "equals") calculateCalc();
    else append(btn.dataset.value);
  }));
  document.addEventListener("keydown", e => {
    if (["INPUT","SELECT","TEXTAREA"].includes(document.activeElement.tagName)) return;
    if (/^[0-9.]$/.test(e.key)) append(e.key);
    else if (e.key === "+") append("+");
    else if (e.key === "-") append("−");
    else if (e.key === "*") append("×");
    else if (e.key === "/") { e.preventDefault(); append("÷"); }
    else if (e.key === "(" || e.key === ")") append(e.key);
    else if (e.key === "Enter" || e.key === "=") { e.preventDefault(); calculateCalc(); }
    else if (e.key === "Backspace") deleteCalc();
    else if (e.key === "Escape") clearCalc();
  });

  // Temperaturas
  const tempUnits = {C:"°C",F:"°F",K:"K"};
  function toC(value, unit) {
    if (unit === "C") return value;
    if (unit === "F") return (value - 32) * 5/9;
    return value - 273.15;
  }
  function fromC(c, unit) {
    if (unit === "C") return c;
    if (unit === "F") return c * 9/5 + 32;
    return c + 273.15;
  }
  function updateTemp() {
    const raw = Number($("tempValue").value), from = $("tempFrom").value, to = $("tempTo").value;
    if ($("tempValue").value.trim() === "" || !Number.isFinite(raw)) { $("tempResult").textContent = "Insere um valor válido"; $("tempFormula").textContent = ""; return; }
    const c = toC(raw, from);
    if (c < -273.15 - 1e-10) { $("tempResult").textContent = "Temperatura abaixo do zero absoluto"; $("tempFormula").textContent = "O valor não é fisicamente válido."; return; }
    const ans = fromC(c, to);
    $("tempResult").textContent = `${fmt(ans)} ${tempUnits[to]}`;
    $("tempFormula").textContent = `${fmt(raw)} ${tempUnits[from]} → ${fmt(ans)} ${tempUnits[to]}`;
  }
  ["tempValue","tempFrom","tempTo"].forEach(id => $(id).addEventListener("input", updateTemp));
  document.querySelectorAll("[data-temp]").forEach(btn => btn.addEventListener("click", () => { $("tempValue").value=btn.dataset.temp; $("tempFrom").value="C"; $("tempTo").value="K"; updateTemp(); }));
  updateTemp();

  // Conversor de unidades, usando fatores relativos à unidade-base de cada categoria.
  const units = {
    length:{m:["Metro (m)",1],km:["Quilómetro (km)",1000],cm:["Centímetro (cm)",.01],mm:["Milímetro (mm)",.001],mi:["Milha (mi)",1609.344],ft:["Pé (ft)",.3048],in:["Polegada (in)",.0254]},
    mass:{kg:["Quilograma (kg)",1],g:["Grama (g)",.001],mg:["Miligrama (mg)",.000001],lb:["Libra (lb)",.45359237],t:["Tonelada (t)",1000]},
    area:{m2:["Metro quadrado (m²)",1],km2:["Quilómetro quadrado (km²)",1e6],cm2:["Centímetro quadrado (cm²)",.0001],ha:["Hectare (ha)",10000],acre:["Acre",4046.8564224]},
    volume:{l:["Litro (L)",1],ml:["Mililitro (mL)",.001],m3:["Metro cúbico (m³)",1000],gal:["Galão americano (gal)",3.785411784]},
    speed:{ms:["Metro por segundo (m/s)",1],kmh:["Quilómetro por hora (km/h)",1/3.6],mph:["Milha por hora (mph)",.44704],knot:["Nó (kn)",.514444]},
    data:{B:["Byte (B)",1],KB:["Kilobyte decimal (kB)",1000],MB:["Megabyte decimal (MB)",1e6],GB:["Gigabyte decimal (GB)",1e9],KiB:["Kibibyte (KiB)",1024],MiB:["Mebibyte (MiB)",1048576],GiB:["Gibibyte (GiB)",1073741824]},
    time:{s:["Segundo (s)",1],min:["Minuto (min)",60],h:["Hora (h)",3600],day:["Dia",86400],week:["Semana",604800]}
  };
  function populateUnits() {
    const cat = $("unitCategory").value, list = units[cat];
    const makeOptions = (select, selected) => {
      select.innerHTML = "";
      Object.entries(list).forEach(([key, val]) => { const opt=document.createElement("option"); opt.value=key; opt.textContent=val[0]; select.append(opt); });
      if (list[selected]) select.value=selected;
    };
    const oldFrom=$("unitFrom").value, oldTo=$("unitTo").value;
    makeOptions($("unitFrom"), oldFrom || Object.keys(list)[0]);
    makeOptions($("unitTo"), oldTo || Object.keys(list)[1] || Object.keys(list)[0]);
    if ($("unitFrom").value === $("unitTo").value && Object.keys(list).length>1) $("unitTo").selectedIndex=1;
    updateUnits();
  }
  function updateUnits() {
    const cat=$("unitCategory").value, from=$("unitFrom").value, to=$("unitTo").value, raw=Number($("unitValue").value);
    if ($("unitValue").value.trim()==="" || !Number.isFinite(raw)) { $("unitResult").textContent="Insere um valor válido"; $("unitDetail").textContent=""; return; }
    const ans=raw*units[cat][from][1]/units[cat][to][1];
    $("unitResult").textContent=`${fmt(ans)} ${to}`;
    $("unitDetail").textContent=`${fmt(raw)} ${units[cat][from][0]} = ${fmt(ans)} ${units[cat][to][0]}`;
  }
  $("unitCategory").addEventListener("change", populateUnits);
  ["unitValue","unitFrom","unitTo"].forEach(id => $(id).addEventListener("input", updateUnits));
  populateUnits();

  // Percentagens
  const percentConfig = {
    of:[["percent","Percentagem (%)","10"],["base","Valor base","2500"]],
    is:[["part","Parte / valor X","50"],["whole","Valor total Y","200"]],
    change:[["old","Valor inicial","100"],["new","Valor final","125"]],
    discount:[["price","Preço original","10000"],["percent","Desconto (%)","15"]],
    increase:[["price","Preço original","10000"],["percent","Aumento (%)","15"]]
  };
  function renderPercentInputs() {
    $("percentInputs").innerHTML="";
    percentConfig[$("percentType").value].forEach(([id,label,value])=>{
      const wrap=document.createElement("label"); wrap.textContent=label;
      const input=document.createElement("input"); input.id=`p_${id}`; input.type="number"; input.step="any"; input.inputMode="decimal"; input.value=value;
      wrap.append(input); $("percentInputs").append(wrap);
    });
  }
  function calculatePercent() {
    try {
      const vals={}; percentConfig[$("percentType").value].forEach(([id])=>{const el=$(`p_${id}`); if(!el.value.trim()) throw new Error("Preenche todos os campos."); vals[id]=Number(el.value); if(!Number.isFinite(vals[id])) throw new Error("Insere valores válidos.");});
      let result, detail;
      switch($("percentType").value) {
        case "of": result=vals.percent*vals.base/100; detail=`${fmt(vals.percent)}% de ${fmt(vals.base)} = ${fmt(result)}`; break;
        case "is": if(vals.whole===0) throw new Error("O valor total não pode ser zero."); result=vals.part/vals.whole*100; detail=`${fmt(vals.part)} é ${fmt(result)}% de ${fmt(vals.whole)}.`; result=`${fmt(result)}%`; break;
        case "change": if(vals.old===0) throw new Error("O valor inicial não pode ser zero."); result=(vals.new-vals.old)/Math.abs(vals.old)*100; detail=result>0?"Aumento percentual":result<0?"Redução percentual":"Sem alteração"; result=`${result>0?"+":""}${fmt(result)}%`; break;
        case "discount": if(vals.price<0||vals.percent<0||vals.percent>100) throw new Error("O preço deve ser positivo e o desconto entre 0 e 100%."); result=vals.price*(1-vals.percent/100); detail=`Poupança: ${fmt(vals.price-result)} • Preço final: ${fmt(result)}`; break;
        case "increase": if(vals.price<0||vals.percent<0) throw new Error("Usa valores não negativos."); result=vals.price*(1+vals.percent/100); detail=`Aumento: ${fmt(result-vals.price)} • Preço final: ${fmt(result)}`; break;
      }
      $("percentResult").textContent=typeof result==="string"?result:fmt(result); $("percentDetail").textContent=detail||"";
    } catch(err) { $("percentResult").textContent=err.message; $("percentDetail").textContent=""; }
  }
  $("percentType").addEventListener("change",()=>{renderPercentInputs();calculatePercent();});
  $("percentCalculate").addEventListener("click",calculatePercent);
  renderPercentInputs(); calculatePercent();

  // Geometria
  const shapeConfig = {
    circle:[["r","Raio","5"]], rectangle:[["w","Largura","8"],["h","Altura","4"]],
    triangle:[["b","Base","6"],["h","Altura","4"]], square:[["s","Lado","5"]],
    sphere:[["r","Raio","5"]], cube:[["s","Aresta","5"]], cylinder:[["r","Raio","3"],["h","Altura","8"]]
  };
  function renderShapeInputs() {
    $("shapeInputs").innerHTML="";
    shapeConfig[$("shapeType").value].forEach(([id,label,value])=>{
      const wrap=document.createElement("label"); wrap.textContent=label;
      const input=document.createElement("input"); input.id=`s_${id}`; input.type="number"; input.step="any"; input.min="0"; input.inputMode="decimal"; input.value=value;
      wrap.append(input); $("shapeInputs").append(wrap);
    });
  }
  function calculateShape() {
    try {
      const type=$("shapeType").value, v={};
      shapeConfig[type].forEach(([id])=>{const el=$(`s_${id}`); if(!el.value.trim()) throw new Error("Preenche todas as medidas."); v[id]=Number(el.value); if(!Number.isFinite(v[id])||v[id]<0) throw new Error("As medidas devem ser números não negativos.");});
      let main="", detail="";
      if(type==="circle"){main=`Área: ${fmt(Math.PI*v.r*v.r)}`;detail=`Perímetro: ${fmt(2*Math.PI*v.r)} • Raio: ${fmt(v.r)}`;}
      if(type==="rectangle"){main=`Área: ${fmt(v.w*v.h)}`;detail=`Perímetro: ${fmt(2*(v.w+v.h))}`;}
      if(type==="triangle"){main=`Área: ${fmt(v.b*v.h/2)}`;detail="Área calculada com base × altura ÷ 2. O perímetro exige os três lados.";}
      if(type==="square"){main=`Área: ${fmt(v.s*v.s)}`;detail=`Perímetro: ${fmt(4*v.s)}`;}
      if(type==="sphere"){main=`Volume: ${fmt(4/3*Math.PI*v.r**3)}`;detail=`Área da superfície: ${fmt(4*Math.PI*v.r*v.r)}`;}
      if(type==="cube"){main=`Volume: ${fmt(v.s**3)}`;detail=`Área da superfície: ${fmt(6*v.s*v.s)}`;}
      if(type==="cylinder"){main=`Volume: ${fmt(Math.PI*v.r*v.r*v.h)}`;detail=`Área total: ${fmt(2*Math.PI*v.r*(v.r+v.h))}`;}
      $("shapeResult").textContent=main; $("shapeDetail").textContent=detail;
    } catch(err) {$("shapeResult").textContent=err.message;$("shapeDetail").textContent="";}
  }
  $("shapeType").addEventListener("change",()=>{renderShapeInputs();calculateShape();});
  $("shapeCalculate").addEventListener("click",calculateShape);
  renderShapeInputs(); calculateShape();

  // Juros simples e compostos
  function calculateInterest() {
    try {
      const capital=safeNumber("capital"), rate=safeNumber("rate"), years=safeNumber("years");
      if(capital<0||rate<0||years<0) throw new Error("Usa valores não negativos.");
      const r=rate/100, type=$("interestType").value;
      const amount=type==="simple"?capital*(1+r*years):capital*Math.pow(1+r,years);
      $("interestResult").textContent=fmt(amount);
      $("interestDetail").textContent=`Juros estimados: ${fmt(amount-capital)} • Capital inicial: ${fmt(capital)} • Período: ${fmt(years)} ano(s)`;
    } catch(err) {$("interestResult").textContent=err.message;$("interestDetail").textContent="";}
  }
  $("interestCalculate").addEventListener("click",calculateInterest);
  $("interestType").addEventListener("change",calculateInterest);
  ["capital","rate","years"].forEach(id=>$(id).addEventListener("input",calculateInterest));
  calculateInterest();
})();