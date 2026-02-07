export default class RouteGpxService {
  toGpx(waypoints, { name = 'Route', time = null } = {}) {
    const esc = (s) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const nowIso = (time ?? new Date()).toISOString();

    const trkpts = waypoints.map(wp => {
      const ele = (wp.height != null && Number.isFinite(wp.height)) ? `<ele>${wp.height}</ele>` : '';
      return `      <trkpt lat="${wp.latitude}" lon="${wp.longitude}">
${ele}
      </trkpt>`;
    }).join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="YourApp" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${esc(name)}</name>
    <time>${nowIso}</time>
  </metadata>
  <trk>
    <name>${esc(name)}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
  }

  downloadGpx(gpxString, filename = 'route.gpx') {
    const blob = new Blob([gpxString], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
  }
}