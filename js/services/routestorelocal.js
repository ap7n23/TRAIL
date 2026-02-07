class RouteStoreLocal {
  save(route) {
    localStorage.setItem('savedRoute', JSON.stringify(route));
  }

  load() {
    return JSON.parse(localStorage.getItem('savedRoute') || '[]');
  }
}
export default RouteStoreLocal;