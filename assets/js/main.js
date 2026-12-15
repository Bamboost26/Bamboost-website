// Scroll nav effect
    window.addEventListener('scroll', function() {
      document.querySelector('.bam-nav').classList.toggle('scrolled', window.scrollY > 30);
    });
    // FAQ accordion
    document.querySelectorAll('.bam-faq-q').forEach(function(q) {
      q.addEventListener('click', function() {
        var item = this.closest('.bam-faq-item');
        var isOpen = item.classList.contains('open');
        document.querySelectorAll('.bam-faq-item').forEach(function(i){ i.classList.remove('open'); });
        if (!isOpen) item.classList.add('open');
      });
    });
    var hasIO = 'IntersectionObserver' in window;
    var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // Scroll reveal (without IntersectionObserver, show everything)
    var reveals = document.querySelectorAll('.reveal');
    if (hasIO) {
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(e, i){
          if(e.isIntersecting){ setTimeout(function(){ e.target.classList.add('up'); }, i * 80); io.unobserve(e.target); }
        });
      }, {threshold: 0.07});
      reveals.forEach(function(el){ io.observe(el); });
    } else {
      reveals.forEach(function(el){ el.classList.add('up'); });
    }
    // Counter animation. The HTML must already contain the final value
    // (e.g. data-count="98" data-prefix="21 → " → "21 → 98"), so crawlers, no-JS
    // and reduced-motion users always see the real number. The animation only
    // starts once the counter is on screen and always ends on the exact value.
    function countText(el, value){
      var target = parseFloat(el.dataset.count);
      var decimals = (String(el.dataset.count).split('.')[1] || '').length;
      var n = decimals ? value.toFixed(decimals) : String(value === target ? target : Math.floor(value));
      return (el.dataset.prefix || '') + n + (el.dataset.suffix || '');
    }
    function animCount(el){
      var target = parseFloat(el.dataset.count);
      if (isNaN(target)) return;
      var dur = 1600, start = performance.now();
      (function tick(t){
        var p = Math.min(Math.max((t-start)/dur,0),1), e = 1-Math.pow(1-p,3);
        el.textContent = p < 1 ? countText(el, e*target) : countText(el, target);
        if(p<1) requestAnimationFrame(tick);
      })(start);
    }
    var counters = document.querySelectorAll('[data-count]');
    if (hasIO && !reduceMotion && window.requestAnimationFrame) {
      var cio = new IntersectionObserver(function(entries){
        entries.forEach(function(e){ if(e.isIntersecting){ animCount(e.target); cio.unobserve(e.target); } });
      },{threshold:0.5});
      counters.forEach(function(el){ cio.observe(el); });
    }



//FAQ accordion
function toggleFaq(btn) {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('open');
    // Close all open items
    document.querySelectorAll('.faq-item.open').forEach(el => el.classList.remove('open'));
    // Open clicked item if it wasn't already open
    if (!isOpen) item.classList.add('open');
  }