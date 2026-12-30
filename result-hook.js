/* ------------------------------------------------------------------
   Online MCQ Portal - result add-on for teachers' own quiz pages.
   The admin page adds this file to every uploaded quiz page. It:
   1. sends students to the details form (name, class, section, roll)
      if they open the quiz page directly;
   2. shows the student's details at the top of the quiz page;
   3. when the student submits, sends the result to the teacher's
      Google Sheet (the "resultsEndpoint" in config.js).
   A quiz page can also report its own result by calling
   window.reportResult({ score: 18, total: 25, correct: 18, wrong: 5,
   unattempted: 2, timeTaken: "12:40" }).
------------------------------------------------------------------- */
(function () {
  'use strict';
  var me = document.currentScript;
  var quizId = me ? me.getAttribute('data-quiz-id') : '';
  var base = me && me.src ? me.src.replace(/result-hook\.js(\?.*)?$/, '') : '../';
  var CFG = window.PORTAL_CONFIG || {};
  var OUTBOX = 'mcq:outbox';

  var st = null;
  try { st = JSON.parse(sessionStorage.getItem('mcq:student')); } catch (e) { }
  if (quizId && (!st || st.quizId !== quizId)) {
    location.replace(base + 'quiz.html?id=' + encodeURIComponent(quizId));
    return;
  }
  st = st || {};

  function el(tag, css, text) { var e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; }
  function txt(id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function num(s) { var m = String(s).match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : ''; }

  /* ---------- student strip at the top of the page ---------- */
  function addStrip() {
    if (!st.name) return;
    var bar = el('div', 'font:600 14px/1.4 system-ui,Segoe UI,Arial,sans-serif;background:#0b2a5b;color:#fff;padding:8px 16px;text-align:center;position:relative;z-index:60');
    bar.setAttribute('role', 'note');
    bar.textContent = 'Student: ' + st.name + '  |  Class ' + st.cls + (st.section ? '-' + st.section : '') + '  |  Roll no. ' + st.roll;
    document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ---------- small message box ---------- */
  var box = null;
  function notice(message, ok) {
    if (!box) {
      box = el('div', 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);max-width:92vw;z-index:2147483647;' +
        'font:600 15px/1.4 system-ui,Segoe UI,Arial,sans-serif;padding:12px 18px;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.25)');
      box.setAttribute('role', 'status'); box.className = 'no-print';
      document.body.appendChild(box);
    }
    box.style.background = ok ? '#e3f4ea' : '#fdecec';
    box.style.color = ok ? '#0b4725' : '#7a1212';
    box.style.border = '2px solid ' + (ok ? '#1e7b45' : '#b42318');
    box.textContent = message;
    clearTimeout(box._t);
    if (ok) box._t = setTimeout(function () { box.style.display = 'none'; }, 8000);
    box.style.display = 'block';
  }

  /* ---------- sending (keeps unsent results and retries later) ---------- */
  function post(p) {
    return fetch(CFG.resultsEndpoint, {
      method: 'POST', mode: 'no-cors', keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p)
    });
  }
  function readBox() { try { return JSON.parse(localStorage.getItem(OUTBOX)) || []; } catch (e) { return []; } }
  function writeBox(a) { try { localStorage.setItem(OUTBOX, JSON.stringify(a)); } catch (e) { } }
  function flush() {
    if (!CFG.resultsEndpoint) return;
    var a = readBox(); if (!a.length) return;
    writeBox([]);
    a.forEach(function (p) { post(p).catch(function () { var b = readBox(); b.push(p); writeBox(b); }); });
  }

  var attempt = 0;
  function send(r) {
    attempt++;
    var p = {
      time: new Date().toISOString(),
      name: st.name || '', studentClass: st.cls || '', section: st.section || '', roll: st.roll || '',
      quizTitle: st.quizTitle || document.title, quizClass: st.quizClass || '', subject: st.subject || '', chapter: st.chapter || '',
      score: r.score, total: r.total, percent: r.percent !== undefined && r.percent !== '' ? r.percent : (r.total ? Math.round(r.score / r.total * 100) : ''),
      correct: r.correct, wrong: r.wrong, unattempted: r.unattempted, timeTaken: r.timeTaken || '', grade: r.grade || '',
      attempt: attempt, quizId: quizId || st.quizId || ''
    };
    if (!CFG.resultsEndpoint) return;
    post(p).then(function () {
      notice('Your result has been sent to your teacher.', true);
    }).catch(function () {
      var b = readBox(); b.push(p); writeBox(b);
      notice('No internet right now, so your result could not be sent. It will be sent the next time you open this website on this device. Please show this screen to your teacher.', false);
    });
  }
  window.reportResult = function (r) { if (r) send(r); };

  /* ---------- automatic reading of the quiz page's result screen ---------- */
  function watchResultScreen() {
    var rs = document.getElementById('results-screen');
    if (!rs || !document.getElementById('res-score-big')) return;
    var done = false;
    function check() {
      var visible = !rs.classList.contains('hidden') && rs.style.display !== 'none';
      if (!visible) { done = false; return; }
      if (done) return;
      var sb = txt('res-score-big'), m = sb.match(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
      if (!m) return;
      done = true;
      send({
        score: Number(m[1]), total: Number(m[2]), percent: num(txt('res-pct-big')),
        correct: num(txt('stat-correct')), wrong: num(txt('stat-incorrect')), unattempted: num(txt('stat-unattempted')),
        timeTaken: txt('stat-time'), grade: txt('res-grade-badge').replace(/^CBSE Readiness\s*•\s*/i, '')
      });
    }
    new MutationObserver(function () { setTimeout(check, 60); }).observe(rs, { attributes: true, attributeFilter: ['class', 'style'] });
    check();
  }

  function start() { addStrip(); watchResultScreen(); flush(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
