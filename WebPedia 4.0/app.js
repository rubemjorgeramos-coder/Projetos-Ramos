(function () {
  "use strict";

  /* ---------- Utilitários ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[<>]/g, "");
  const rico = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");

  /* Imagem de exemplo usada nas pré-visualizações (foto.jpg) */
  const IMG = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="150">' +
    '<rect width="300" height="150" fill="#1d4ed8"/>' +
    '<circle cx="90" cy="75" r="40" fill="#ffd166"/>' +
    '<rect x="170" y="40" width="90" height="70" rx="8" fill="#b8204f"/></svg>'
  );

  const BASE_PREVIEW =
    "body{font:16px/1.5 system-ui,sans-serif;color:#14213d;margin:14px;background:#fff}" +
    ".caixa{background:#dbe4ff;padding:12px;border-radius:6px}" +
    ".pai{background:#f1f3f9;border:1px dashed #9aa5ba;padding:8px}" +
    ".item,.topo,.lado,.conteudo{background:#9db4ff;padding:8px 12px;border-radius:4px}" +
    "table{border-collapse:collapse}th,td{border:1px solid #9aa5ba;padding:4px 8px}";

  /* ---------- Preparar dados ---------- */
  const entradas = (window.DICIONARIO || []).map((e) => {
    e.id = e.t + "-" + e.n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    e.cabeca = e.dn || (e.t === "html" ? "<" + e.n + ">" : e.n);
    e.nn = norm(e.n).replace(/^[:@]+/, "");
    e.kk = norm(e.k || "");
    e.dd = norm(e.d);
    e.hay = norm([e.c, e.o || "", e.u || ""].join(" "));
    return e;
  });
  entradas.sort((a, b) => (a.t !== b.t ? (a.t === "html" ? -1 : 1) : a.nn.localeCompare(b.nn)));

  const total = {
    todos: entradas.length,
    html: entradas.filter((e) => e.t === "html").length,
    css: entradas.filter((e) => e.t === "css").length,
  };

  /* ---------- Estado e elementos ---------- */
  const estado = { q: "", tipo: "todos", cat: "" };
  let atual = null;

  const el = {
    q: $("#q"),
    lista: $("#lista"),
    contagem: $("#contagem"),
    categoria: $("#categoria"),
    detalhe: $("#detalhe"),
    abas: document.querySelectorAll(".aba"),
    tema: $("#tema"),
  };

  const ecraPequeno = () => window.matchMedia("(max-width: 900px)").matches;

  /* ---------- Pesquisa ---------- */
  function pontuar(e, tokens) {
    let total = 0;
    for (const t of tokens) {
      if (e.nn === t) total += 100;
      else if (e.nn.startsWith(t)) total += 60;
      else if (e.nn.includes(t)) total += 40;
      else if (e.kk.includes(t)) total += 30;
      else if (e.dd.includes(t)) total += 10;
      else if (e.hay.includes(t)) total += 5;
      else return 0;
    }
    return total;
  }

  function resultados() {
    const tokens = norm(estado.q).split(/\s+/).map((t) => t.replace(/^[:@]+/, "")).filter(Boolean);
    let out = entradas.filter(
      (e) => (estado.tipo === "todos" || e.t === estado.tipo) && (!estado.cat || e.c === estado.cat)
    );
    if (tokens.length) {
      out = out
        .map((e) => [e, pontuar(e, tokens)])
        .filter((p) => p[1] > 0)
        .sort((a, b) => b[1] - a[1])
        .map((p) => p[0]);
    }
    return out;
  }

  /* ---------- Lista ---------- */
  function desenharLista() {
    const res = resultados();
    el.contagem.textContent = res.length + (res.length === 1 ? " resultado" : " resultados");

    if (!res.length) {
      el.lista.innerHTML =
        '<li class="vazio"><p>Nada encontrado para <strong>' + esc(estado.q) +
        "</strong>.</p><p>Tenta outro termo, por exemplo <code>flex</code>, <code>margin</code> ou <code>img</code>.</p>" +
        '<button type="button" class="aba" data-limpar>Limpar pesquisa</button></li>';
      return;
    }

    el.lista.innerHTML = res
      .map(
        (e) =>
          '<li><a class="entrada ' + e.t + (e.id === atual ? " ativo" : "") + '" href="#' + e.id + '">' +
          '<span class="nome"><span>' + esc(e.cabeca) + '</span><span class="tipo">' + e.t + "</span></span>" +
          '<span class="resumo">' + esc(e.d) + "</span></a></li>"
      )
      .join("");
  }

  function marcarAtivo() {
    el.lista.querySelectorAll("a.entrada").forEach((a) => {
      const ativo = a.getAttribute("href") === "#" + atual;
      a.classList.toggle("ativo", ativo);
      if (ativo && !ecraPequeno()) a.scrollIntoView({ block: "nearest" });
    });
  }

  function desenharCategorias() {
    const cats = [];
    entradas.forEach((e) => {
      if ((estado.tipo === "todos" || e.t === estado.tipo) && !cats.includes(e.c)) cats.push(e.c);
    });
    if (estado.cat && !cats.includes(estado.cat)) estado.cat = "";
    el.categoria.innerHTML =
      '<option value="">Todas as categorias</option>' +
      cats.map((c) => '<option value="' + esc(c) + '"' + (c === estado.cat ? " selected" : "") + ">" + esc(c) + "</option>").join("");
  }

  /* ---------- Realce de código ---------- */
  function percorrer(src, re, fn) {
    let out = "", ultimo = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(src))) {
      out += esc(src.slice(ultimo, m.index)) + fn(m);
      ultimo = re.lastIndex;
      if (m[0] === "") re.lastIndex++;
    }
    return out + esc(src.slice(ultimo));
  }

  function realcarHTML(src) {
    return src.replace(/<!--[\s\S]*?-->|<\/?[a-zA-Z!][^>]*>|[^<]+|</g, (m) => {
      if (m.startsWith("<!--")) return '<span class="tk-c">' + esc(m) + "</span>";
      if (m[0] !== "<" || m.length === 1) return esc(m);
      const p = m.match(/^(<\/?)([^\s>\/]+)([\s\S]*?)(\/?>)$/);
      if (!p) return esc(m);
      const attrs = percorrer(
        p[3],
        /(\s+)([^\s=\/>]+)(?:(=)("[^"]*"|'[^']*'|[^\s"'>]+))?/g,
        (a) =>
          a[1] + '<span class="tk-a">' + esc(a[2]) + "</span>" +
          (a[3] ? '<span class="tk-p">=</span><span class="tk-s">' + esc(a[4]) + "</span>" : "")
      );
      return esc(p[1]) + '<span class="tk-t">' + esc(p[2]) + "</span>" + attrs + esc(p[4]);
    });
  }

  function realcarCSS(src) {
    const re = /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(@[\w-]+)|([\w-]+)(\s*:)(?=[^{};]*[;}])|(#[0-9a-fA-F]{3,8}\b)|((?<![\w-])-?\d*\.?\d+(?:px|rem|em|%|vh|vw|fr|ms|s|deg|ch)?(?![\w-]))/g;
    return percorrer(src, re, (m) => {
      if (m[1]) return '<span class="tk-c">' + esc(m[1]) + "</span>";
      if (m[2]) return '<span class="tk-s">' + esc(m[2]) + "</span>";
      if (m[3]) return '<span class="tk-at">' + esc(m[3]) + "</span>";
      if (m[4]) return '<span class="tk-k">' + esc(m[4]) + '</span><span class="tk-p">' + esc(m[5]) + "</span>";
      if (m[6] || m[7]) return '<span class="tk-n">' + esc(m[6] || m[7]) + "</span>";
      return esc(m[0]);
    });
  }

  function blocoCodigo(rotulo, codigo, linguagem) {
    const html = linguagem === "css" ? realcarCSS(codigo) : realcarHTML(codigo);
    return (
      '<figure class="codigo"><figcaption><span>' + rotulo +
      '</span><button type="button" class="copiar">Copiar</button></figcaption>' +
      "<pre><code>" + html + "</code></pre></figure>"
    );
  }

  /* ---------- Entrada ---------- */
  function secao(titulo, corpo) {
    return '<h2 class="sec">' + titulo + "</h2>" + corpo;
  }

  function procurar(nome, tipo) {
    return entradas.find((x) => x.n === nome && x.t === tipo) || entradas.find((x) => x.n === nome);
  }

  function documentoPreview(e) {
    const troca = (s) => s.replace(/foto\.jpg/g, IMG);
    if (e.t === "html") {
      return "<!DOCTYPE html><meta charset='utf-8'><style>" + BASE_PREVIEW + "</style>" + troca(e.x);
    }
    const html = e.h || '<div class="caixa">Olá, mundo</div>';
    return "<!DOCTYPE html><meta charset='utf-8'><style>" + BASE_PREVIEW + troca(e.x) + "</style>" + troca(html);
  }

  function desenharEntrada(e) {
    let h = '<article class="' + e.t + '">';
    h += '<button type="button" class="voltar">‹ Voltar à lista</button>';
    h += '<h1 class="palavra">' + esc(e.cabeca) + "</h1>";
    h += '<p class="meta"><span class="selo">' + (e.t === "html" ? "HTML" : "CSS") + "</span><span>" + esc(e.c) + "</span></p>";

    h += secao("O que faz", '<p class="texto">' + rico(e.d) + "</p>");
    if (e.o) h += secao("Onde usar", '<p class="texto">' + rico(e.o) + "</p>");
    if (e.u) h += secao("Como usar", '<p class="texto">' + rico(e.u) + "</p>");

    h += secao("Exemplo", "");
    if (e.t === "html") {
      h += blocoCodigo("HTML", e.x, "html");
    } else {
      h += blocoCodigo("CSS", e.x, "css");
      if (e.h) h += blocoCodigo("HTML", e.h, "html");
    }
    if (!e.np) {
      h += '<p class="rotulo-resultado">Resultado</p><div class="resultado"><iframe title="Resultado do exemplo" sandbox="allow-same-origin"></iframe></div>';
    }

    if (e.a && e.a.length) {
      h += secao(e.t === "html" ? "Atributos úteis" : "Valores comuns",
        '<dl class="valores">' + e.a.map((a) => "<dt>" + esc(a[0]) + "</dt><dd>" + rico(a[1]) + "</dd>").join("") + "</dl>");
    }

    if (e.nt) h += '<div class="nota"><strong>Bom saber</strong>' + rico(e.nt) + "</div>";

    const rel = (e.r || []).map((n) => procurar(n, e.t)).filter(Boolean);
    if (rel.length) {
      h += secao("Ver também",
        '<div class="relacionados">' + rel.map((r) => '<a href="#' + r.id + '">' + esc(r.cabeca) + "</a>").join("") + "</div>");
    }

    h += "</article>";
    el.detalhe.innerHTML = h;

    const iframe = $("iframe", el.detalhe);
    if (iframe) {
      iframe.addEventListener("load", () => {
        try {
          const alturaDoc = iframe.contentDocument.documentElement.scrollHeight;
          iframe.style.height = e.ph ? e.ph + "px" : Math.min(Math.max(alturaDoc + 2, 70), 380) + "px";
        } catch (err) { /* ignora */ }
      });
      iframe.srcdoc = documentoPreview(e);
    }
  }

  function desenharBoasVindas() {
    const sugestoes = ["img", "flex", "centrar", "sombra", "@media", "tabela", "formulario", "grid"];
    el.detalhe.innerHTML =
      '<section class="boas-vindas">' +
      "<h1>Dicionário de HTML e CSS</h1>" +
      "<p>Pesquisa uma tag ou uma propriedade e vê o que faz, onde se usa e como se escreve, com um exemplo que podes copiar e ver a funcionar.</p>" +
      '<div class="contagens"><span class="c-html"><b>' + total.html + "</b>tags HTML</span>" +
      '<span class="c-css"><b>' + total.css + "</b>entradas CSS</span></div>" +
      "<h2>Experimenta pesquisar</h2>" +
      '<div class="sugestoes">' + sugestoes.map((s) => '<button type="button" data-q="' + esc(s) + '">' + esc(s) + "</button>").join("") + "</div>" +
      "<h2>Dicas</h2>" +
      "<ul>" +
      "<li>Escreve o nome (<code>margin</code>, <code>img</code>) ou a ideia (centrar, negrito, sombra).</li>" +
      "<li>Prime <code>/</code> para saltar para a pesquisa.</li>" +
      "<li>Usa as setas ↑ ↓ para percorrer a lista.</li>" +
      "<li>Filtra por HTML ou CSS e por categoria no painel à esquerda.</li>" +
      "</ul></section>";
  }

  /* ---------- Navegação por endereço (#id) ---------- */
  function rota() {
    let id = "";
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (err) { id = ""; }
    const e = entradas.find((x) => x.id === id);
    atual = e ? e.id : null;
    document.body.classList.toggle("tem-entrada", !!e);
    if (e) {
      desenharEntrada(e);
      document.title = e.cabeca + " · Dicionário Web";
    } else {
      desenharBoasVindas();
      document.title = "Dicionário Web · Tags HTML e estilos CSS";
    }
    marcarAtivo();
    window.scrollTo(0, 0);
    el.detalhe.scrollTop = 0;
  }

  function irParaLista() {
    history.replaceState(null, "", location.pathname + location.search);
    rota();
  }

  /* ---------- Filtros ---------- */
  function atualizarAbas() {
    el.abas.forEach((b) => {
      const t = b.dataset.tipo;
      b.setAttribute("aria-pressed", String(t === estado.tipo));
      const n = b.querySelector(".n");
      if (n) n.textContent = total[t];
    });
  }

  function aplicarFiltros() {
    desenharCategorias();
    desenharLista();
    marcarAtivo();
  }

  /* ---------- Eventos ---------- */
  el.q.addEventListener("input", () => {
    estado.q = el.q.value;
    if (atual && ecraPequeno()) irParaLista();
    desenharLista();
    marcarAtivo();
  });

  el.q.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") {
      const a = el.lista.querySelector("a");
      if (a) { ev.preventDefault(); a.focus(); }
    } else if (ev.key === "Escape") {
      el.q.value = ""; estado.q = ""; desenharLista(); marcarAtivo();
    }
  });

  el.lista.addEventListener("keydown", (ev) => {
    const a = document.activeElement;
    if (!a || a.tagName !== "A") return;
    if (ev.key === "ArrowDown") {
      const n = a.parentElement.nextElementSibling;
      if (n && n.querySelector("a")) { ev.preventDefault(); n.querySelector("a").focus(); }
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      const p = a.parentElement.previousElementSibling;
      if (p && p.querySelector("a")) p.querySelector("a").focus(); else el.q.focus();
    }
  });

  el.abas.forEach((b) => b.addEventListener("click", () => {
    estado.tipo = b.dataset.tipo;
    atualizarAbas();
    aplicarFiltros();
  }));

  el.categoria.addEventListener("change", () => {
    estado.cat = el.categoria.value;
    desenharLista();
    marcarAtivo();
  });

  document.addEventListener("click", (ev) => {
    const alvo = ev.target.closest("button");
    if (!alvo) return;

    if (alvo.dataset.q !== undefined) {
      estado.q = alvo.dataset.q;
      el.q.value = estado.q;
      if (atual) irParaLista();
      desenharLista();
      marcarAtivo();
      if (ecraPequeno()) window.scrollTo(0, 0);
    } else if (alvo.hasAttribute("data-limpar")) {
      el.q.value = ""; estado.q = ""; estado.cat = ""; estado.tipo = "todos";
      atualizarAbas(); aplicarFiltros();
    } else if (alvo.classList.contains("voltar")) {
      irParaLista();
    } else if (alvo.classList.contains("copiar")) {
      const texto = alvo.closest("figure").querySelector("pre").textContent;
      copiar(texto).then(() => {
        alvo.textContent = "Copiado";
        setTimeout(() => { alvo.textContent = "Copiar"; }, 1500);
      });
    }
  });

  document.addEventListener("keydown", (ev) => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    if (ev.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
      ev.preventDefault();
      el.q.focus();
      el.q.select();
    }
  });

  function copiar(texto) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto);
    return new Promise((ok) => {
      const t = document.createElement("textarea");
      t.value = texto;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      try { document.execCommand("copy"); } catch (err) { /* ignora */ }
      t.remove();
      ok();
    });
  }

  /* ---------- Tema claro/escuro ---------- */
  function definirTema(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("tema", t); } catch (err) { /* ignora */ }
    el.tema.textContent = t === "dark" ? "Tema claro" : "Tema escuro";
    el.tema.setAttribute("aria-pressed", String(t === "dark"));
  }
  el.tema.addEventListener("click", () => {
    definirTema(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });
  definirTema(document.documentElement.getAttribute("data-theme") || "light");

  /* ---------- Arranque ---------- */
  window.addEventListener("hashchange", rota);
  atualizarAbas();
  desenharCategorias();
  desenharLista();
  rota();
})();
