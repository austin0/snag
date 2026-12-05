// navigator.clipboard needs a focused document, which an offscreen page never is,
// so this uses the older execCommand path, which works here.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.target !== "offscreen" || msg.type !== "copy") return;
  const t = document.getElementById("t");
  t.value = msg.text;
  t.select();
  reply(document.execCommand("copy"));
});
