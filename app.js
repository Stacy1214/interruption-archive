(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CARDS = {};
  (window.CARDS || []).forEach(function (c) { CARDS[c.no] = c; });

  var views = ['home', 'case'];

  // Wording for the pop-up box: story cards vs. signal cards
  var WORDS = {
    story: {
      button: 'Tell your story',
      hint: 'Did this card remind you of an interruption of your own? Write it down here.',
      placeholder: 'Type your story…',
      label: 'Your story',
      thanks: 'Thanks for sharing! Your story is saved.'
    },
    signal: {
      button: 'Share your signal',
      hint: 'Do you have your own way of showing you don’t want to be disturbed? Upload a photo of it and tell us how it works.',
      placeholder: 'Describe your signal…',
      label: 'Your signal',
      thanks: 'Thanks for sharing! Your signal is saved.'
    }
  };
  var visit = null; // one visit = one person looking at one card = one row in the sheet

  function show(v) {
    views.forEach(function (x) { $(x).classList.toggle('hide', x !== v); });
    window.scrollTo(0, 0);
    requestAnimationFrame(zig);
  }

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Send data to Google Sheets ---------- */
  function send(withPhoto) {
    var data = {
      visitId: visit.id,
      card: visit.card,
      goodBad: visit.goodBad,
      severity: visit.severity,
      signal: visit.signal,
      story: visit.story
    };
    if (withPhoto && photoData) data.photo = photoData;
    if (!window.SCRIPT_URL) { console.log('[test mode, not saved]', data.photo ? Object.assign({}, data, { photo: '(image ' + Math.round(data.photo.length / 1024) + ' KB)' }) : data); return; }
    fetch(window.SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(data)
    }).catch(function (e) { console.warn('Could not save', e); });
  }

  var savedTimer;
  function flashSaved() {
    $('saved').classList.add('on');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () { $('saved').classList.remove('on'); }, 1600);
  }

  /* ---------- Case page ---------- */
  function openCard(n) {
    var c = CARDS[n];
    if (!c) return false;
    visit = { id: newId(), card: n, goodBad: null, severity: null, signal: null, story: null };
    // New card = fresh story box
    $('text').value = '';
    $('sent').textContent = '';
    $('submit').textContent = 'Submit';
    clearPhoto();
    $('photoBox').classList.toggle('hide', !c.signal);
    // Signal cards ask for a signal (with an optional photo) instead of a story
    var w = c.signal ? WORDS.signal : WORDS.story;
    $('toStory').textContent = w.button;
    $('storyTitle').textContent = w.button;
    $('storyHint').textContent = w.hint;
    $('text').placeholder = w.placeholder;
    $('text').setAttribute('aria-label', w.label);

    $('cTitle').textContent = c.title;
    $('cNo').textContent = 'No. ' + String(n).padStart(2, '0');
    $('cMeta').textContent = c.place + ', ' + (c.signal ? 'a signal' : 'from ' + c.from);
    $('cStory').textContent = c.story;

    var v = $('cVideo');
    v.innerHTML = '';
    if (c.video) {
      v.classList.add('has');
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(c.video) + '?rel=0';
      f.title = c.title;
      f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture';
      f.allowFullscreen = true;
      v.appendChild(f);
    } else {
      v.classList.remove('has');
      v.textContent = 'Video coming soon';
    }

    $('voteInt').classList.toggle('hide', c.signal);
    $('voteSig').classList.toggle('hide', !c.signal);
    document.querySelectorAll('.opt').forEach(function (b) { b.classList.remove('on'); });
    $('sev').value = 50;
    setBubble();
    $('sevOut').classList.remove('on');
    $('saved').classList.remove('on');

    show('case');
    setBubble(); // position the % label now that the slider is visible
    return true;
  }

  $('findForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var n = parseInt($('num').value.replace(/\D/g, ''), 10);
    if (openCard(n)) {
      $('err').textContent = '';
    } else {
      $('err').textContent = 'This card number doesn’t exist. Please check the number on your card.';
    }
  });

  // Good / Bad and Yes / No buttons
  function bindChoice(groupId, field) {
    $(groupId).addEventListener('click', function (e) {
      var b = e.target.closest('.opt');
      if (!b) return;
      $(groupId).querySelectorAll('.opt').forEach(function (x) { x.classList.toggle('on', x === b); });
      visit[field] = b.dataset.v;
      send();
      flashSaved();
    });
  }
  bindChoice('goodBad', 'goodBad');
  bindChoice('sigWorks', 'signal');

  // Severity slider: live % above the thumb, saved when released
  function setBubble() {
    var s = $('sev'), out = $('sevOut');
    var val = +s.value;
    out.textContent = val + '%';
    var thumb = 26;
    var x = (val / 100) * (s.offsetWidth - thumb) + thumb / 2;
    out.style.left = x + 'px';
  }
  $('sev').addEventListener('input', function () { setBubble(); $('sevOut').classList.add('on'); });
  $('sev').addEventListener('change', function () {
    visit.severity = +$('sev').value;
    send();
    flashSaved();
  });
  window.addEventListener('resize', setBubble);

  /* ---------- Navigation ---------- */
  function goHome() {
    closeStory();
    $('num').value = '';
    $('err').textContent = '';
    show('home');
    setTimeout(function () { $('num').focus(); }, 50);
  }
  $('another').addEventListener('click', goHome);

  /* ---------- Tell your story pop-up ----------
     Closing only hides the box; the text stays until the visitor opens another card. */
  function openStory() {
    $('storyBox').classList.remove('hide');
    document.body.classList.add('locked');
    setTimeout(function () { $('text').focus(); }, 30);
  }
  function closeStory() {
    if ($('storyBox').classList.contains('hide')) return;
    $('storyBox').classList.add('hide');
    document.body.classList.remove('locked');
    $('toStory').focus();
  }
  $('toStory').addEventListener('click', openStory);
  $('closeStory').addEventListener('click', closeStory);
  $('storyBox').addEventListener('click', function (e) { if (e.target === this) closeStory(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeStory(); });

  $('text').addEventListener('input', function () {
    if (visit && visit.story && $('text').value.trim() !== visit.story) $('sent').textContent = '';
  });
  /* ---------- Photo (signal cards) ----------
     Shrunk in the browser before sending, so uploads stay small and fast. */
  var photoData = null, photoSent = false;
  function clearPhoto() {
    photoData = null; photoSent = false;
    $('photoIn').value = '';
    $('photoImg').removeAttribute('src');
    $('preview').classList.add('hide');
    $('pick').classList.remove('hide');
  }
  $('photoIn').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    var img = new Image();
    var url = URL.createObjectURL(f);
    img.onload = function () {
      var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
      var k = Math.min(1, max / Math.max(w, h));
      var cv = document.createElement('canvas');
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      photoData = cv.toDataURL('image/jpeg', 0.82);
      photoSent = false;
      $('photoImg').src = photoData;
      $('preview').classList.remove('hide');
      $('pick').classList.add('hide');
      $('sent').textContent = '';
    };
    img.onerror = function () { URL.revokeObjectURL(url); $('sent').textContent = 'This file can’t be opened. Please choose a photo.'; };
    img.src = url;
  });
  $('removePhoto').addEventListener('click', function () { clearPhoto(); $('sent').textContent = ''; });

  $('submit').addEventListener('click', function () {
    var s = $('text').value.trim();
    if (!s && !photoData) { $('text').focus(); return; }
    visit.story = s || null;
    send(!photoSent); // the photo is uploaded once; editing the text later only updates the text
    if (photoData) photoSent = true;
    $('sent').textContent = (CARDS[visit.card].signal ? WORDS.signal : WORDS.story).thanks;
    $('submit').textContent = 'Update';
  });

  /* ---------- Zigzag edges like the printed cards ---------- */
  function zig() {
    document.querySelectorAll('.zz').forEach(function (el) {
      var w = el.offsetWidth, h = el.offsetHeight;
      if (!w) return;
      var small = window.innerWidth <= 600;
      var s = small ? 10 : 14, d = small ? 6 : 9, pts = []; // finer teeth on phones
      // Even counts so every edge starts and ends on a point: all 4 corners look the same
      var nx = Math.max(4, 2 * Math.round(w / s / 2)), ny = Math.max(4, 2 * Math.round(h / s / 2));
      var sx = w / nx, sy = h / ny, i, j;
      for (i = 0; i <= nx; i++) pts.push([i * sx, i % 2 ? d : 0]);
      for (j = 1; j <= ny; j++) pts.push([j % 2 ? w - d : w, j * sy]);
      for (i = nx - 1; i >= 0; i--) pts.push([i * sx, (nx - i) % 2 ? h - d : h]);
      for (j = ny - 1; j > 0; j--) pts.push([(ny - j) % 2 ? d : 0, j * sy]);
      el.style.clipPath = 'polygon(' + pts.map(function (p) { return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')';
    });
  }
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(zig);
    document.querySelectorAll('.zz').forEach(function (el) { ro.observe(el); });
  }
  if (document.fonts) document.fonts.ready.then(zig);
  zig();
})();
