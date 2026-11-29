function coordinates(location) {
  if (location?.latitude == null || location.longitude == null || location.latitude === '' || location.longitude === '') return null;
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

export async function lookupWeather({ ip, location, fetcher = fetch } = {}) {
  const options = { signal: AbortSignal.timeout(6500), redirect: 'error' };
  const get = async (url) => {
    const response = await fetcher(url, options);
    if (!response.ok) throw new Error('Weather provider unavailable');
    return response.json();
  };
  let point = coordinates(location);
  if (!point) {
    const lookup = new URL('https://ipwho.is/');
    if (ip) lookup.pathname = '/' + encodeURIComponent(ip);
    lookup.search = new URLSearchParams({ fields: 'success,city,region,latitude,longitude', lang: 'zh-CN' });
    location = await get(lookup);
    point = location.success && coordinates(location);
    if (!point) throw new Error('IP location unavailable');
  }
  const forecast = new URL('https://api.open-meteo.com/v1/forecast');
  forecast.search = new URLSearchParams({ latitude: point.latitude.toFixed(2), longitude: point.longitude.toFixed(2), current: 'temperature_2m,weather_code,is_day' });
  const { current } = await get(forecast);
  if (!Number.isFinite(current?.temperature_2m) || !Number.isInteger(current.weather_code)) throw new Error('Weather response incomplete');
  const city = [location.city, location.region].find((value) => typeof value === 'string' && value.trim()) || '访问地';
  return { city: city.trim().slice(0, 48), temperature: Math.round(current.temperature_2m), code: current.weather_code, day: current.is_day !== 0 };
}
