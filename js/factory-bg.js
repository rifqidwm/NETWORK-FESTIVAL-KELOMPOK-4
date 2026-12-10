/* Latar pabrik bergerak untuk Checkpoint Kurir (SVG + CSS, tanpa gambar latar).
   Hanya dekorasi: aria-hidden, tidak bisa diklik, disembunyikan di layar sempit. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  // path roda gigi: gigi trapesium + lubang tengah (evenodd)
  function gearPath(teeth, rOut, rIn, rHole) {
    var d = '', step = Math.PI * 2 / teeth;
    for (var i = 0; i < teeth; i++) {
      var a = i * step;
      var pts = [[a, rIn], [a + step * .12, rOut], [a + step * .42, rOut], [a + step * .54, rIn]];
      pts.forEach(function (p, k) {
        var x = (Math.cos(p[0]) * p[1]).toFixed(1), y = (Math.sin(p[0]) * p[1]).toFixed(1);
        d += (i === 0 && k === 0 ? 'M' : 'L') + x + ' ' + y + ' ';
      });
    }
    d += 'Z M' + rHole + ' 0 A' + rHole + ' ' + rHole + ' 0 1 0 ' + (-rHole) + ' 0 A' + rHole + ' ' + rHole + ' 0 1 0 ' + rHole + ' 0 Z';
    return d;
  }
  function gear(cls, size, teeth, dir, dur) {
    var r = size / 2;
    return '<svg class="fx-gear ' + cls + '" viewBox="' + (-r) + ' ' + (-r) + ' ' + size + ' ' + size + '" style="--dir:' + dir + ';--dur:' + dur + 's">' +
      '<path fill-rule="evenodd" d="' + gearPath(teeth, r - 2, r * .78, r * .22) + '"/>' +
      '<circle r="' + (r * .5) + '" class="hub"/><circle r="' + (r * .1) + '" class="axle"/></svg>';
  }
  function roller() {
    return '<svg class="fx-roller" viewBox="-12 -12 24 24"><circle r="10"/><path d="M-9 0H9M0 -9V9"/></svg>';
  }

  var hang = '';
  for (var i = 0; i < 8; i++) hang += '<div class="fx-hook"><span class="fx-cable"></span><img src="assets/img/box.webp" alt=""></div>';
  var rollers = '';
  for (var j = 0; j < 40; j++) rollers += roller();
  var floorBoxes = '';
  for (var b = 0; b < 4; b++) floorBoxes += '<img class="fx-fbox" style="--d:' + (b * -4.5) + 's" src="assets/img/box.webp" alt="">';

  var el = document.createElement('div');
  el.className = 'factory';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML =
    '<div class="fx-wall"></div>' +
    // rel gantung di atas
    '<div class="fx-rail"><div class="fx-rail-bar"></div><div class="fx-hooks">' + hang + hang + '</div></div>' +
    // pipa kiri dan kanan
    '<svg class="fx-pipe left" viewBox="0 0 120 600" preserveAspectRatio="none"><path class="tube" d="M60 0 V360 Q60 420 0 420"/><path class="flow" d="M60 0 V360 Q60 420 0 420"/></svg>' +
    '<svg class="fx-pipe right" viewBox="0 0 120 600" preserveAspectRatio="none"><path class="tube" d="M60 600 V240 Q60 180 120 180"/><path class="flow" d="M60 600 V240 Q60 180 120 180"/></svg>' +
    // roda gigi saling bertaut
    gear('g1', 260, 18, 'normal', 40) + gear('g2', 150, 11, 'reverse', 24) + gear('g3', 190, 14, 'reverse', 32) + gear('g4', 110, 9, 'normal', 18) +
    // mesin press
    '<div class="fx-press"><div class="fx-frame"></div><div class="fx-piston"><span class="rod"></span><span class="head"></span></div><div class="fx-anvil"></div></div>' +
    // lampu indikator mesin
    '<div class="fx-panel"><i></i><i></i><i></i></div>' +
    // konveyor lantai
    '<div class="fx-floor"><div class="fx-boxes">' + floorBoxes + '</div><div class="fx-belt"><div class="fx-rollers">' + rollers + '</div></div></div>';
  document.body.insertBefore(el, document.body.firstChild);
})();
