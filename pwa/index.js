// The front door of /app/. It runs from <head>, before anything is drawn, and sends the visitor to one of three pages:
//   - a sign-in answer from the server (code, state, error and friends in the query): to oauth/callback.html, address kept as it is,
//     because that page is the one that deals with it. Nothing here reads or removes it.
//   - a visitor with a stored, unexpired session in this tab: to the app.
//   - everyone else: to the guided onboarding.
// location.replace, so Back does not return to this page and bounce again. The token is only looked at, never put in an address.
// The app is the Newsfeed page because it is the one with the live-server code (see NOTES.md, "Entry page").
(function () {
  'use strict';
  var ONBOARDING = 'Onboarding.dc.html';
  var APP = 'AniF7v4%20Newsfeed.dc.html'; // the file name has a space, so it is written encoded
  var CALLBACK = 'oauth/callback.html';
  var RETURN_KEYS = ['code', 'state', 'iss', 'error', 'error_description', 'error_uri'];

  function isSignInReturn() {
    try {
      var q = new URLSearchParams(location.search);
      return RETURN_KEYS.some(function (k) { return q.has(k); });
    } catch (e) { return false; }
  }

  // live-core.js owns the storage format and the expiry check, so its reader is used and nothing is parsed here.
  function signedIn() {
    try {
      var s = window.QwertyAuth && window.QwertyAuth.session();
      // open() hands back a token only for the confirmed server, and not past its expiry, so a token here is a live session.
      return !!(s && typeof s.token === 'string' && s.token);
    } catch (e) { return false; }
  }

  location.replace(isSignInReturn() ? CALLBACK + location.search + location.hash : signedIn() ? APP : ONBOARDING);
})();
