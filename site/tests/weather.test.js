import test from 'node:test';
import assert from 'node:assert/strict';
import { lookupWeather } from '../src/server/application/weather.js';

test('weather sends the IP only for location lookup and returns current conditions', async () => {
  const requests = [];
  const weather = await lookupWeather({ ip: '203.0.113.12', fetcher: async (url) => {
    requests.push(new URL(url));
    const result = url.hostname === 'ipwho.is' ? { success: true, city: '杭州', latitude: 30.274, longitude: 120.124 } :
      { current: { temperature_2m: 23.4, weather_code: 0, is_day: 1 } };
    return new Response(JSON.stringify(result));
  } });
  assert.deepEqual(weather, { city: '杭州', temperature: 23, code: 0, day: true });
  assert.equal(requests[0].pathname, '/203.0.113.12');
  assert.equal(requests[1].searchParams.get('latitude'), '30.27');
  assert.ok(!requests[1].href.includes('203.0.113.12'));
});
