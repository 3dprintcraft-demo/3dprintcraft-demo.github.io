/* Runs first, before the page paints (loaded without defer, ~300 bytes).
   Sets two classes so CSS can lay out the right version from the first frame:
     .js     JavaScript runs (enables entrance reveals)
     .webgl  this browser can draw 3D, so the homepage reserves room for the 3D scenes
   Deciding this before paint avoids the layout jumping when the 3D arrives. */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try {
    var c = document.createElement('canvas');
    var gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) { d.classList.add('webgl'); var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
  } catch (e) { /* no 3D: the static version is complete */ }
})();
