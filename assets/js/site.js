/* Docqly.com — Minimal Site Navigation & Contact Form Helper */
(function () {
  'use strict';

  var menuBtn = document.getElementById('dq-menu-btn');
  var mobileNav = document.getElementById('dq-mobile-nav');

  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', function () {
      var isOpen = mobileNav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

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

  // Copy email helper button on Contact page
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
