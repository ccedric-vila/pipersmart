import axios from 'axios';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

const OPEN_METEO_API = 'https://api.open-meteo.com/v1/forecast';
const PHILIPPINE_TIME_ZONE = 'Asia/Manila';
const WEATHER_CACHE_PREFIX = 'pipersmart.weather.cache.v1';

const getWeatherCacheKey = (latitude, longitude) => (
  `${WEATHER_CACHE_PREFIX}:${Number(latitude).toFixed(3)}:${Number(longitude).toFixed(3)}`
);

const formatPhilippineHourLabel = (value) => {
  const hour = new Intl.DateTimeFormat('en-US', {
    timeZone: PHILIPPINE_TIME_ZONE,
    hour: 'numeric',
    hour12: false,
  }).format(new Date(value));

  return `${Number(hour)}:00`;
};

const formatPhilippineDayLabel = (value) => new Intl.DateTimeFormat('en-US', {
  timeZone: PHILIPPINE_TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
}).format(new Date(value));

/**
 * Get weather data for black pepper farming
 * Includes temperature, humidity, rainfall, and agricultural data
 */
export const getWeatherData = async (latitude = null, longitude = null, options = {}) => {
  const hasLatitude = latitude !== null && latitude !== undefined;
  const hasLongitude = longitude !== null && longitude !== undefined;

  if (hasLatitude || hasLongitude) {
    if (!hasLatitude || !hasLongitude) {
      throw new Error('Both latitude and longitude are required to fetch weather.');
    }

    return getWeatherByCoordinates(latitude, longitude, options);
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission is required to fetch local weather.');
  }

  const location = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });
  return getWeatherByCoordinates(location.coords.latitude, location.coords.longitude, options);
};

/**
 * Fetch weather data from Open-Meteo API by coordinates
 */
const getWeatherByCoordinates = async (latitude, longitude) => {
  if (
    !Number.isFinite(Number(latitude)) ||
    !Number.isFinite(Number(longitude)) ||
    Number(latitude) < -90 ||
    Number(latitude) > 90 ||
    Number(longitude) < -180 ||
    Number(longitude) > 180
  ) {
    throw new Error('Valid latitude and longitude are required to fetch weather.');
  }

  try {
    const cacheKey = getWeatherCacheKey(latitude, longitude);
    const response = await axios.get(OPEN_METEO_API, {
      timeout: 12000,
      params: {
        latitude: latitude,
        longitude: longitude,
        current:
          'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation',
        hourly: 'temperature_2m,precipitation_probability,weather_code,soil_moisture_0_to_10cm',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
        forecast_days: 7,
        timezone: 'auto',
      },
    });

    const current = response.data.current;
    const daily = response.data.daily;
    const hourly = response.data.hourly;

    // Process hourly data (next 24 hours)
    const hourlyData = hourly.time.slice(0, 24).map((time, index) => ({
      time: formatPhilippineHourLabel(time),
      temp: Math.round(hourly.temperature_2m[index]),
      rainProbability: hourly.precipitation_probability[index],
      weatherCode: hourly.weather_code[index],
    }));

    // Process daily data (next 7 days)
    const dailyData = daily.time.map((time, index) => ({
      date: formatPhilippineDayLabel(time),
      maxTemp: Math.round(daily.temperature_2m_max[index]),
      minTemp: Math.round(daily.temperature_2m_min[index]),
      rainProbability: daily.precipitation_probability_max[index],
      rainAmount: daily.precipitation_sum[index],
      weatherCode: daily.weather_code[index],
    }));

    const weather = {
      temp: Math.round(current.temperature_2m),
      humidity: current.relative_humidity_2m,
      condition: getWeatherCondition(current.weather_code),
      windSpeed: current.wind_speed_10m,
      precipitation: current.precipitation || 0,
      soilMoisture: hourly.soil_moisture_0_to_10cm?.[0] || 0,
      maxTemp: Math.round(daily.temperature_2m_max[0]),
      minTemp: Math.round(daily.temperature_2m_min[0]),
      precipitation: current.precipitation || 0,
      maxTemp: Math.round(daily.temperature_2m_max[0]),
      minTemp: Math.round(daily.temperature_2m_min[0]),
      rainProbability: daily.precipitation_probability_max[0],
      rainForecast: daily.precipitation_sum[0] || 0,
      weatherCode: current.weather_code,
      hourly: hourlyData,
      daily: dailyData,
      source: 'Open-Meteo forecast',
      isFallback: false,
      updatedAt: new Date().toISOString(),
    };

    AsyncStorage.setItem(cacheKey, JSON.stringify(weather)).catch((cacheError) => {
      console.warn('Could not cache weather forecast:', cacheError);
    });
    return weather;
  } catch (error) {
    console.error('Error fetching weather data:', error);
    const cacheKey = getWeatherCacheKey(latitude, longitude);
    try {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        return {
          ...JSON.parse(cached),
          source: 'Saved forecast (offline)',
          isFallback: true,
          errorMessage: 'Could not refresh the forecast. Showing the last saved forecast.',
        };
      }
    } catch (cacheError) {
      console.warn('Could not read cached weather forecast:', cacheError);
    }

    throw error;
  }
};

/**
 * Convert WMO weather codes to human-readable conditions
 * Optimized for black pepper farming
 */
const getWeatherCondition = (code) => {
  // WMO Weather interpretation codes
  const weatherCodes = {
    0: 'Clear Sky',
    1: 'Mostly Clear',
    2: 'Partly Cloudy',
    3: 'Overcast',
    45: 'Foggy',
    48: 'Depositing Rime Fog',
    51: 'Light Drizzle',
    53: 'Moderate Drizzle',
    55: 'Dense Drizzle',
    61: 'Slight Rain',
    63: 'Moderate Rain',
    65: 'Heavy Rain',
    71: 'Slight Snow',
    73: 'Moderate Snow',
    75: 'Heavy Snow',
    77: 'Snow Grains',
    80: 'Slight Rain Showers',
    81: 'Moderate Rain Showers',
    82: 'Violent Rain Showers',
    85: 'Slight Snow Showers',
    86: 'Heavy Snow Showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with Slight Hail',
    99: 'Thunderstorm with Heavy Hail',
  };

  return weatherCodes[code] || 'Unknown';
};

/**
 * Get farming recommendations based on weather
 * Specifically for black pepper cultivation
 */
export const getFarmingRecommendations = (weather) => {
  const recommendations = [];

  // Temperature recommendations
  if (weather.temp < 20) {
    recommendations.push({
      type: 'warning',
      title: 'Low Temperature',
      message: 'Temperature is below optimal for black pepper (20-30°C). Reduce irrigation.',
    });
  }

  if (weather.temp > 35) {
    recommendations.push({
      type: 'warning',
      title: 'High Temperature',
      message: 'Temperature exceeds optimal range. Ensure adequate irrigation and shade.',
    });
  }

  // Humidity recommendations
  if (weather.humidity > 85) {
    recommendations.push({
      type: 'info',
      title: 'High Humidity',
      message: 'High humidity detected. Monitor for fungal diseases.',
    });
  }

  if (weather.humidity < 50) {
    recommendations.push({
      type: 'warning',
      title: 'Low Humidity',
      message: 'Low humidity detected. Increase irrigation frequency.',
    });
  }

  // Rain recommendations
  if (weather.rainProbability > 70) {
    recommendations.push({
      type: 'info',
      title: 'Rain Expected',
      message: 'High rain probability. Delay fertilizer application.',
    });
  }

  // Soil moisture
  if (weather.soilMoisture < 20) {
    recommendations.push({
      type: 'warning',
      title: 'Dry Soil',
      message: 'Soil moisture is low. Increase irrigation.',
    });
  }

  return recommendations;
};
