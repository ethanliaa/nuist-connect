// Kept as a classic script so it can report failures before the module runs.
(function () {
  var panel = document.getElementById('startup');
  var version = /(?:Chrome|Version)\/(\d+)/.exec(navigator.userAgent.replace(/Version\/\S+ /,''));
  var ready = false;
  function fail(code) {
    if (ready && code !== 'UI') return;
    clearTimeout(timer);
    panel.hidden = false;
    document.getElementById('boot-message').textContent = code === 'DATA'
      ? '无法读取本机数据。请检查可用空间，保留应用数据后重试。'
      : '页面加载失败。请重试，仍然失败时请更新系统 WebView 或浏览器。';
    document.getElementById('boot-detail').textContent = code + (version ? ' · 内核 ' + version[1] : '');
    document.getElementById('boot-retry').hidden = false;
  }
  var timer = setTimeout(function () { fail('TIME'); },12000);
  document.getElementById('boot-retry').onclick = function () { location.reload(); };
  window.addEventListener('error',function (e) {
    if (e.target && e.target.tagName === 'SCRIPT') fail('JS');
    else if (e.message) fail('START');
  },true);
  window.startupFailed = fail;
  window.startupReady = function () {
    ready = true;
    clearTimeout(timer);
    panel.hidden = true;
  };
})();