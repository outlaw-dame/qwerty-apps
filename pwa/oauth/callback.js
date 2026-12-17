// The https return address for the installed apps. When the app's link rules (see deploy/README.md) are in place the system
// hands this address to the app and this page never shows. When it does show, the sign-in code in the address is of no use
// to a page, so it is removed from the address bar and from history before anything else can read it. Nothing is sent anywhere.
(function () {
  'use strict';
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* the address stays as it is */ }
})();
