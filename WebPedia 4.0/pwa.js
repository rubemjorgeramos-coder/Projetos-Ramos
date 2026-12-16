/* Instalação como app e atualização automática */
(function () {
  "use strict";

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function () {
        var tinhaControlo = !!navigator.serviceWorker.controller;
        var recarregou = false;
        navigator.serviceWorker.addEventListener("controllerchange", function () {
          /* Nova versão ativa: recarrega uma vez para mostrar as novidades */
          if (tinhaControlo && !recarregou) { recarregou = true; location.reload(); }
          tinhaControlo = true;
        });
      });
    });
  }

  var botao = document.getElementById("instalar");
  var pedido = null;
  window.addEventListener("beforeinstallprompt", function (ev) {
    ev.preventDefault();
    pedido = ev;
    if (botao) botao.hidden = false;
  });
  if (botao) {
    botao.addEventListener("click", function () {
      if (!pedido) return;
      pedido.prompt();
      pedido.userChoice.then(function () { pedido = null; botao.hidden = true; });
    });
  }
  window.addEventListener("appinstalled", function () { if (botao) botao.hidden = true; });
})();
