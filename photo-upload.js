/* Enquiry photos: shrink each photo in the browser, upload it, and add the links to the enquiry. */
(function () {
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('shrink')); }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('read')); };
      img.src = url;
    });
  }
  window.rpPhotos = function (form) {
    var fd = new FormData(form);
    var input = form.querySelector('input[type=file][name=photos]');
    fd.delete('photos');
    var files = input && input.files ? Array.prototype.slice.call(input.files, 0, 3) : [];
    if (!files.length) return Promise.resolve(fd);
    return Promise.all(files.map(function (f) {
      return shrink(f).then(function (b) {
        return fetch('/api/photo', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: b });
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    })).then(function (rs) {
      var links = rs.filter(function (r) { return r && r.url; }).map(function (r) { return r.url; });
      fd.append('photos', links.length ? links.join('\n') : files.length + ' photo(s) chosen but did not upload, ask them to text it');
      return fd;
    });
  };
  document.addEventListener('change', function (e) {
    var i = e.target;
    if (!i.matches || !i.matches('input[type=file][name=photos]')) return;
    var n = i.files ? i.files.length : 0, out = i.closest('.photo-field').querySelector('.photo-count');
    if (n > 3) out.textContent = 'Only the first 3 photos will be sent';
    else out.textContent = n ? n + (n === 1 ? ' photo added' : ' photos added') : 'Optional, up to 3';
  });
})();
