// FND Transformed: small page behaviours. No tracking, no cookies.
(function () {
  'use strict';

  // Copy buttons for the call script and email template
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-copy]');
    if (!btn) return;
    var box = document.getElementById(btn.getAttribute('data-copy'));
    if (!box) return;
    var text = Array.prototype.map.call(box.querySelectorAll('p'), function (p) {
      return p.innerText.trim();
    }).join('\n\n');
    var label = btn.textContent;
    function done(ok) {
      btn.textContent = ok ? 'Copied' : 'Select the text and copy it';
      setTimeout(function () { btn.textContent = label; }, 2500);
    }
    try {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } catch (err) { done(false); }
  });

  // Video slots: paste a YouTube video id into data-youtube="" and the player appears.
  Array.prototype.forEach.call(document.querySelectorAll('.video[data-youtube]'), function (v) {
    var id = (v.getAttribute('data-youtube') || '').trim();
    if (!/^[\w-]{6,}$/.test(id)) return;
    var frame = v.querySelector('.frame');
    var title = (v.querySelector('h3') || {}).textContent || 'FND Transformed video';
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id;
    f.title = title;
    f.loading = 'lazy';
    f.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    frame.textContent = '';
    frame.style.padding = '0';
    frame.appendChild(f);
  });
})();
