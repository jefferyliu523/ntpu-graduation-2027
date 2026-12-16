document.querySelectorAll("[data-browser-login]").forEach(help => {
  const manual = help.querySelector("label");
  const input = manual.querySelector("input");
  const status = help.querySelector('[role="status"]');
  const pageUrl = new URL(location.pathname, location.origin);
  const lineUrl = new URL(pageUrl);
  lineUrl.searchParams.set("openExternalBrowser", "1");

  help.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", async () => {
      const isLineLink = button.hasAttribute("data-line-link");
      const url = isLineLink ? lineUrl.href : pageUrl.href;
      const destination = isLineLink ? "貼到 LINE 聊天室，再點聊天室裡的連結。" : "貼到手機瀏覽器的網址列。";
      try {
        await navigator.clipboard.writeText(url);
        manual.hidden = true;
        status.textContent = "已複製。請" + destination;
      } catch {
        input.value = url;
        manual.hidden = false;
        input.focus();
        input.select();
        status.textContent = "請長按網址複製，再" + destination;
      }
    });
  });
});
