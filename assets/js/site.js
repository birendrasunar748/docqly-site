/* Docqly.com — Mobile Slide-Down Menu + Backdrop, Privacy Drawer (hidden attr) & Contact Helper (v3.0) */
(function () {
  'use strict';

  var menuBtn = document.getElementById('dq-menu-btn');
  var mobileNav = document.getElementById('dq-mobile-nav');
  var backdrop = null;

  function setMenuState(open) {
    if (!menuBtn || !mobileNav) return;
    mobileNav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('dq-menu-open', open);
    if (backdrop) {
      backdrop.classList.toggle('is-open', open);
    }
  }

  if (menuBtn && mobileNav) {
    // Inject clean translucent backdrop automatically so every page gets it cleanly
    backdrop = document.createElement('div');
    backdrop.className = 'dq-nav-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(backdrop);

    menuBtn.addEventListener('click', function () {
      var willOpen = !mobileNav.classList.contains('is-open');
      setMenuState(willOpen);
    });

    backdrop.addEventListener('click', function () {
      setMenuState(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) {
        setMenuState(false);
        menuBtn.focus();
      }
    });
  }

  // Privacy Verification Drawer using native HTML `hidden` attribute
  var proofToggle = document.getElementById('dq-proof-toggle');
  var proofDrawer = document.getElementById('dq-proof-drawer');
  if (proofToggle && proofDrawer) {
    proofToggle.addEventListener('click', function () {
      var isCurrentlyHidden = proofDrawer.hasAttribute('hidden');
      if (isCurrentlyHidden) {
        proofDrawer.removeAttribute('hidden');
        proofDrawer.classList.add('is-open');
        proofToggle.setAttribute('aria-expanded', 'true');
        proofToggle.textContent = 'Hide';
      } else {
        proofDrawer.setAttribute('hidden', '');
        proofDrawer.classList.remove('is-open');
        proofToggle.setAttribute('aria-expanded', 'false');
        proofToggle.textContent = 'Verify';
      }
    });
  }

  function updateNetworkIndicator() {
    var netPill = document.getElementById('dq-net-pill');
    if (!netPill) return;
    if (navigator.onLine === false) {
      netPill.textContent = 'Offline Mode Active';
    } else {
      netPill.textContent = 'Airplane-Mode Ready';
    }
  }
  updateNetworkIndicator();
  window.addEventListener('online', updateNetworkIndicator);
  window.addEventListener('offline', updateNetworkIndicator);

  // Contact page client-side mailto & validation handler
  var contactForm = document.getElementById('dq-contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (document.getElementById('dq-contact-name').value || '').trim();
      var email = (document.getElementById('dq-contact-email').value || '').trim();
      var topic = (document.getElementById('dq-contact-topic').value || 'General Inquiry').trim();
      var message = (document.getElementById('dq-contact-message').value || '').trim();
      var status = document.getElementById('dq-contact-status');

      if (!name || !email || !message) {
        status.className = 'dq-form-status is-visible is-err';
        status.textContent = 'Please complete your name, email address, and message before sending.';
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.className = 'dq-form-status is-visible is-err';
        status.textContent = 'Please enter a valid email address.';
        return;
      }

      var subject = encodeURIComponent('[Docqly Support — ' + topic + '] from ' + name);
      var body = encodeURIComponent(
        'Name: ' + name + '\n' +
        'Reply-To Email: ' + email + '\n' +
        'Topic: ' + topic + '\n\n' +
        'Message:\n' + message
      );

      window.location.href = 'mailto:support@docqly.com?subject=' + subject + '&body=' + body;
      status.className = 'dq-form-status is-visible is-ok';
      status.textContent = 'Your email app has been opened with your drafted message to support@docqly.com. If it did not open automatically, please email support@docqly.com directly.';
    });
  }

  var copyEmailBtn = document.getElementById('dq-copy-email');
  if (copyEmailBtn) {
    copyEmailBtn.addEventListener('click', function () {
      var addr = 'support@docqly.com';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(addr).then(function () {
          copyEmailBtn.textContent = 'Copied: support@docqly.com';
          setTimeout(function () {
            copyEmailBtn.textContent = 'Copy Email Address';
          }, 2500);
        });
      }
    });
  }
})();
