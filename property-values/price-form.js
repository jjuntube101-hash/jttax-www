

(function (root) {
  'use strict';
  
  var DEADLINE_END_UTC = Date.UTC(2026, 11, 2, 15, 0, 0);

  function deadlineState(now) {
    return now >= DEADLINE_END_UTC ? 'closed' : 'open';
  }

  
  var DEADLINE_KST_DAY = Date.UTC(2026, 11, 2) / 86400000;
  function daysLeft(now) {
    return DEADLINE_KST_DAY - Math.floor((now + 9 * 3600000) / 86400000);
  }

  function applyDeadline(doc, now) {
    var badge = doc.getElementById('pr-deadline');
    var lede = doc.getElementById('pr-lede');
    if (!badge) return deadlineState(now);
    if (deadlineState(now) !== 'closed') {
      var d = daysLeft(now);
      badge.textContent = '국세청 · 2027년 기준시가(안) 의견제출 · 12월 2일(수) 마감 · ' + (d > 0 ? 'D-' + d : '오늘 마감');
      return 'open';
    }
    badge.dataset.state = 'closed';
    
    if (typeof doc.querySelectorAll === 'function') {
      Array.prototype.forEach.call(doc.querySelectorAll('[data-open-only]'), function (el) { el.hidden = true; });
      Array.prototype.forEach.call(doc.querySelectorAll('[data-closed-only]'), function (el) { el.hidden = false; });
    }
    badge.textContent = '2027년 기준시가(안) 의견제출은 12월 2일에 끝났습니다';
    if (lede) lede.textContent = '기준시가가 고시된 뒤에도 고시일부터 30일 안에 서면으로 재산정을 신청할 수 있습니다. 상속·증여나 양도를 앞두고 계시다면 세무사와 함께 확인해 보세요.';
    return 'closed';
  }

  function attach(form, env) {
    if (form.dataset.priceFormBound) return;
    if (form.dataset.priceForm !== 'price') return;
    if (typeof env.fetch !== 'function' || typeof env.FormData !== 'function') return;
    form.dataset.priceFormBound = 'true';
    var button = form.querySelector('[type="submit"]');
    var status = form.querySelector('[role="status"]');
    var busy = false, completed = false;
    function message(text) { status.textContent = text; }
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (busy || completed || !form.reportValidity()) return;
      busy = true;
      button.disabled = true;
      form.setAttribute('aria-busy', 'true');
      message('접수 중입니다. 잠시만 기다려 주세요.');
      var controller, timeout;
      try {
        var data = Object.fromEntries(new env.FormData(form));
        
        delete data.redirect;
        if (!data.access_key || !data.contact || !data.kind || !data.area || !data.plan ||
            data['개인정보동의'] !== '동의함' || data['국외이전동의'] !== '동의함') {
          throw new Error('invalid');
        }
        controller = new env.AbortController();
        timeout = env.setTimeout(function () { controller.abort(); }, 20000);
        var response = await env.fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data), signal: controller.signal
        });
        var result = await response.json();
        if (!response.ok || !result || result.success !== true) throw new Error('unconfirmed');
      } catch (_) {
        
        message('접수 결과를 확인하지 못했습니다. 중복 접수를 피하려면 전화(02-554-6405)나 카카오톡으로 먼저 확인해 주세요.');
        busy = false;
        button.disabled = false;
        return;
      } finally {
        env.clearTimeout(timeout);
        form.setAttribute('aria-busy', 'false');
      }
      completed = true;
      message('검토 요청이 접수되었습니다. 잠시 후 완료 화면으로 이동합니다.');
      form.reset();
      var navigated = false;
      function finish() {
        if (navigated) return;
        navigated = true;
        env.location.assign('/property-values/thanks.html');
      }
      env.setTimeout(finish, 1200);
      try {
        if (typeof env.gtag === 'function') {
          env.gtag('event', 'property_values_submit', {
            send_to: 'G-ETRXTFKLFE', channel: 'form', location: 'property_values',
            event_callback: finish, event_timeout: 1000
          });
        } else finish();
      } catch (_) { finish(); }
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { attach: attach, applyDeadline: applyDeadline, deadlineState: deadlineState, daysLeft: daysLeft, DEADLINE_END_UTC: DEADLINE_END_UTC };
  } else {
    applyDeadline(root.document, Date.now());
    
    var left = DEADLINE_END_UTC - Date.now();
    if (left > 0) setTimeout(function () { applyDeadline(root.document, Date.now()); }, Math.min(left + 1000, 2147483647));
    root.document.addEventListener('visibilitychange', function () {
      if (!root.document.hidden) applyDeadline(root.document, Date.now());
    });
    root.document.querySelectorAll('form[data-price-form]').forEach(function (form) { attach(form, root); });
  }
})(typeof window === 'undefined' ? {} : window);
