/* ------------------------------------------------------------------
   Online MCQ Portal - helpers shared by all pages
------------------------------------------------------------------- */
(function () {
  'use strict';

  var CFG = window.PORTAL_CONFIG || {};

  /* Escape plain text for safe use inside HTML */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Allow only a few harmless formatting tags inside questions/options */
  var ALLOWED = ['B', 'I', 'U', 'EM', 'STRONG', 'SUB', 'SUP', 'BR', 'CODE', 'PRE', 'P', 'UL', 'OL', 'LI', 'SPAN'];
  var DROP = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META'];

  function sanitize(html) {
    var doc = new DOMParser().parseFromString('<body>' + String(html == null ? '' : html) + '</body>', 'text/html');
    var out = document.createElement('div');
    (function walk(src, dst) {
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) {
          dst.appendChild(document.createTextNode(n.nodeValue));
        } else if (n.nodeType === 1) {
          if (ALLOWED.indexOf(n.tagName) > -1) {
            var el = document.createElement(n.tagName.toLowerCase());
            walk(n, el);
            dst.appendChild(el);
          } else if (DROP.indexOf(n.tagName) === -1) {
            walk(n, dst);
          }
        }
      });
    })(doc.body, out);
    return out.innerHTML;
  }

  function toText(html) {
    var d = document.createElement('div');
    d.innerHTML = sanitize(html);
    return d.textContent.replace(/\s+/g, ' ').trim();
  }

  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'x';
  }

  /* 65 -> "1 min 5 sec" style text and clock text */
  /* Results that could not be sent (no internet) are kept on the device
     by result-hook.js and sent again the next time the site is opened. */
  function flushOutbox() {
    var ep = (window.PORTAL_CONFIG || {}).resultsEndpoint, a;
    if (!ep) return;
    try { a = JSON.parse(localStorage.getItem('mcq:outbox')) || []; } catch (e) { return; }
    if (!a.length) return;
    try { localStorage.setItem('mcq:outbox', '[]'); } catch (e) { return; }
    a.forEach(function (p) {
      fetch(ep, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(p) })
        .catch(function () { var b; try { b = JSON.parse(localStorage.getItem('mcq:outbox')) || []; b.push(p); localStorage.setItem('mcq:outbox', JSON.stringify(b)); } catch (e) { } });
    });
  }

  function fmtClock(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var mm = (m < 10 ? '0' : '') + m, ss = (s < 10 ? '0' : '') + s;
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }
  function fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m === 0) return s + ' sec';
    return m + ' min' + (s ? ' ' + s + ' sec' : '');
  }
  function round2(n) { return Math.round(n * 100) / 100; }

  /* Read and check a quiz HTML file (text) made from the quiz template */
  function parseQuiz(htmlText) {
    var doc = new DOMParser().parseFromString(htmlText, 'text/html');
    var node = doc.getElementById('quiz-data');
    if (!node) throw new Error('This file has no quiz-data block. Please create the quiz from the quiz template.');
    var data;
    try { data = JSON.parse(node.textContent); }
    catch (e) { throw new Error('The quiz data is not valid JSON (' + e.message + '). Check commas and quotation marks.'); }
    if (!data || !Array.isArray(data.questions) || !data.questions.length) throw new Error('The quiz has no questions.');

    var letters = 'ABCDEF';
    var defMarks = Number(data.marksPerQuestion) > 0 ? Number(data.marksPerQuestion) : 1;
    var total = 0;
    var questions = data.questions.map(function (q, i) {
      var n = i + 1;
      if (!q || typeof q.q !== 'string' || !q.q.trim()) throw new Error('Question ' + n + ' has no question text ("q").');
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) throw new Error('Question ' + n + ' must have 2 to 6 options.');
      if (typeof q.answer !== 'string' || !/^[A-Fa-f]$/.test(q.answer.trim())) throw new Error('Question ' + n + ': "answer" must be a letter such as "A", "B", "C" or "D".');
      var idx = letters.indexOf(q.answer.trim().toUpperCase());
      if (idx >= q.options.length) throw new Error('Question ' + n + ': the answer letter does not match any option.');
      var marks = Number(q.marks) > 0 ? Number(q.marks) : defMarks;
      total += marks;
      return {
        q: q.q,
        options: q.options.map(String),
        answer: idx,
        explanation: q.explanation ? String(q.explanation) : '',
        marks: marks
      };
    });

    return {
      title: String(data.title || 'Untitled Quiz'),
      durationMinutes: Number(data.durationMinutes) > 0 ? Number(data.durationMinutes) : questions.length,
      negativeMarks: Math.max(0, Number(data.negativeMarks) || 0),
      instructions: Array.isArray(data.instructions) ? data.instructions.map(String) : [],
      questions: questions,
      totalMarks: round2(total)
    };
  }

  /* The list of all uploaded quizzes */
  function loadIndex() {
    return fetch('quizzes/index.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Could not load the quiz list (error ' + r.status + ').');
      return r.json();
    }).then(function (j) { return Array.isArray(j.quizzes) ? j.quizzes : []; });
  }

  window.MCQ = {
    CFG: CFG, esc: esc, sanitize: sanitize, toText: toText, slug: slug,
    flushOutbox: flushOutbox,
    fmtClock: fmtClock, fmtDuration: fmtDuration, round2: round2,
    parseQuiz: parseQuiz, loadIndex: loadIndex
  };
})();
