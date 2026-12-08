/*
 * Burbuja de chat del Copiloto para incrustar en cualquier web:
 *   <script src="https://TU-DOMINIO/embed.js" data-business="thalia" async></script>
 * Opcionales: data-lang="es|en|pt", data-color="#5b4cc4", data-label="¿Te ayudo?"
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var slug = script.getAttribute("data-business");
  if (!slug || document.getElementById("copiloto-chat-bubble")) return;
  var origin = new URL(script.src).origin;
  var color = script.getAttribute("data-color") || "#5b4cc4";
  var lang = script.getAttribute("data-lang");
  var label = script.getAttribute("data-label") || "💬";
  var src = origin + "/chat/" + encodeURIComponent(slug) + "?embed=1" + (lang ? "&lang=" + encodeURIComponent(lang) : "");

  var button = document.createElement("button");
  button.id = "copiloto-chat-bubble";
  button.type = "button";
  button.setAttribute("aria-label", "Abrir chat");
  button.textContent = label;
  button.style.cssText =
    "position:fixed;right:20px;bottom:20px;z-index:2147483646;min-width:56px;height:56px;padding:0 16px;border:none;border-radius:28px;" +
    "background:" + color + ";color:#fff;font:600 16px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);cursor:pointer";

  var frame = null;
  button.addEventListener("click", function () {
    if (!frame) {
      frame = document.createElement("iframe");
      frame.src = src;
      frame.title = "Chat";
      frame.style.cssText =
        "position:fixed;right:20px;bottom:88px;z-index:2147483647;width:min(380px,calc(100vw - 40px));height:min(560px,calc(100vh - 120px));" +
        "border:none;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.25);background:#fff";
      document.body.appendChild(frame);
    } else {
      frame.style.display = frame.style.display === "none" ? "block" : "none";
    }
  });
  document.body.appendChild(button);
})();
