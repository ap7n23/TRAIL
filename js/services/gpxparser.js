export function parseGpxToWaypoints(gpxText) {
  const xml = new DOMParser().parseFromString(gpxText, 'text/xml');

  // GPX tracks usually store points in <trkpt lat=".." lon=".."><ele>..</ele></trkpt>
  const pts = [...xml.querySelectorAll('trkpt')];

  return pts.map(pt => {
    const lat = Number(pt.getAttribute('lat'));
    const lon = Number(pt.getAttribute('lon'));
    const eleEl = pt.querySelector('ele');
    const ele = eleEl ? Number(eleEl.textContent) : 0;

    return { longitude: lon, latitude: lat, height: ele };
  }).filter(p => Number.isFinite(p.longitude) && Number.isFinite(p.latitude));
}