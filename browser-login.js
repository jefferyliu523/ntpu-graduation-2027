document.querySelectorAll("[data-browser-login]").forEach(help => {
  const button = help.querySelector("button");
  const manual = help.querySelector("label");
  const input = manual.querySelector("input");
  const status = help.querySelector('[role="status"]');
  const url = new URL(location.pathname, location.origin).href;

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(url);
      manual.hidden = true;
      status.textContent = "已複製。請開啟手機瀏覽器，把網址貼到網址列。";
    } catch {
      input.value = url;
      manual.hidden = false;
      input.focus();
      input.select();
      status.textContent = "請長按網址複製，再貼到手機瀏覽器的網址列。";
    }
  });
});
