import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppTextInput from '../../shared/AppTextInput';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Keyboard,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import axios from 'axios';
import { BACKEND_URL } from 'react-native-dotenv';
import { getToken } from '../../utils/helpers';
import { getWeatherData, getFarmingRecommendations } from '../../../utils/weatherService';
import { getElevation } from '../../../utils/elevationService';
import {
  calculateSuitabilityScore,
  getSuitabilityRating,
  getDetailedRecommendations,
} from '../../../utils/suitabilityService';
import {
  getMacromappingDirectory,
  getMapPreferences,
  getSavedMapPlaces,
  saveMapPreferences,
  toggleSavedMapPlace,
} from '../../../utils/macromappingService';

const TEST_LOCATION = {
  latitude: 13.9419,
  longitude: 121.1644,
};
const MIN_LOCATION_PICK_ZOOM = 15;
const DIRECTORY_ITEMS = getMacromappingDirectory();
const mapSavedLocation = (savedLocation) => {
  const farm = savedLocation.farm;
  const directoryItem = DIRECTORY_ITEMS.find((item) => item.id === farm.id);
  return {
    ...(directoryItem || {}),
    id: farm.id,
    type: directoryItem?.type || 'Places',
    name: farm.name,
    location: farm.location,
    address: farm.address,
    specialty: farm.specialty,
    latitude: farm.latitude,
    longitude: farm.longitude,
    _id: savedLocation._id,
  };
};
const MAP_STYLES = [
  { id: 'streets-v12', label: 'Streets', subtitle: 'Roads and places', icon: 'map' },
  { id: 'outdoors-v12', label: 'Terrain', subtitle: 'Trails and landscape', icon: 'triangle' },
  { id: 'satellite-streets-v12', label: 'Satellite', subtitle: 'Aerial with road labels', icon: 'globe' },
  { id: 'light-v11', label: 'Light', subtitle: 'Minimal map', icon: 'sun' },
  { id: 'dark-v11', label: 'Dark', subtitle: 'Low-light map', icon: 'moon' },
];
const MAP_OVERLAYS = [
  { id: 'off', label: 'Off' },
  { id: 'suitability', label: 'Suitability' },
  { id: 'rainfall', label: 'Rain chance' },
];
const MAPBOX_ACCESS_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN || '';

const MAP_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link href="https://api.mapbox.com/mapbox-gl-js/v3.33.0/mapbox-gl.css" rel="stylesheet" />
  <link href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" rel="stylesheet" />
  <style>
    html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; }
    body { overflow: hidden; }
    .map-directory-marker {
      width: 30px; height: 30px; border: 2px solid #FFFFFF; border-radius: 50% 50% 50% 0;
      color: #FFFFFF; display: flex; align-items: center; justify-content: center;
      font: 700 12px sans-serif; transform: rotate(-45deg); box-shadow: 0 2px 7px rgba(0,0,0,.35);
    }
  </style>
  <script src="https://api.mapbox.com/mapbox-gl-js/v3.33.0/mapbox-gl.js"></script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
</head>
<body>
  <div id="map"></div>
  <script>
    const center = [${TEST_LOCATION.longitude}, ${TEST_LOCATION.latitude}];
    const accessToken = '${MAPBOX_ACCESS_TOKEN}';
    let map = null;
    let renderer = null;
    let mapReady = false;
    let fallbackStarted = false;
    let startMarker = null;
    let userMarker = null;
    let searchMarker = null;
    let selectedLocationMarker = null;
    let routeLayer = null;
    let routeGeometry = null;
    let activeRouteLayer = null;
    let activeRouteGeometry = null;
    let directoryMarkers = [];
    let analysisOverlay = null;

    const post = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));

    function ensureMapboxRouteLayers() {
      if (!map || renderer !== 'mapbox-gl' || !map.isStyleLoaded()) return false;

      if (!map.getSource('route')) {
        map.addSource('route', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }
      if (!map.getSource('active-route')) {
        map.addSource('active-route', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }
      if (!map.getLayer('route-casing')) {
        map.addLayer({
          id: 'route-casing',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 10, 'line-opacity': 0.95 },
        });
      }
      if (!map.getLayer('route-line')) {
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#075FE4', 'line-width': 6, 'line-opacity': 1 },
        });
      }
      if (!map.getLayer('active-route-casing')) {
        map.addLayer({
          id: 'active-route-casing',
          type: 'line',
          source: 'active-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 12, 'line-opacity': 1 },
        });
      }
      if (!map.getLayer('active-route-line')) {
        map.addLayer({
          id: 'active-route-line',
          type: 'line',
          source: 'active-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#F05A28', 'line-width': 8, 'line-opacity': 1 },
        });
      }
      map.moveLayer('route-casing');
      map.moveLayer('route-line');
      map.moveLayer('active-route-casing');
      map.moveLayer('active-route-line');
      return true;
    }

    function renderRouteOnMap(geometry, bottomPadding, activeSegment) {
      if (!geometry || !Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2) {
        post({ type: 'route-render-error', message: 'Route geometry is unavailable.' });
        return;
      }

      routeGeometry = geometry;
  activeRouteGeometry = activeSegment || null;
      if (renderer === 'leaflet') {
        if (!routeLayer) {
          routeLayer = L.geoJSON(null, {
            style: { color: '#075FE4', weight: 7, opacity: 0.95 },
          }).addTo(map);
        }
        routeLayer.clearLayers();
        routeLayer.addData({ type: 'Feature', properties: {}, geometry });
        if (activeRouteLayer) {
          map.removeLayer(activeRouteLayer);
          activeRouteLayer = null;
        }
        let bounds = routeLayer.getBounds();
        if (activeSegment?.coordinates?.length > 1) {
          activeRouteLayer = L.geoJSON(
            { type: 'Feature', properties: {}, geometry: activeSegment },
            { style: { color: '#F05A28', weight: 8, opacity: 1 } },
          ).addTo(map);
          activeRouteLayer.bringToFront();
          bounds = activeRouteLayer.getBounds();
        }
        map.fitBounds(bounds, {
          paddingTopLeft: [60, 90],
          paddingBottomRight: [60, bottomPadding || 130],
          maxZoom: 15,
        });
        post({ type: 'route-rendered' });
        return;
      }

      if (!map.isStyleLoaded()) {
        map.once('style.load', () => renderRouteOnMap(geometry, bottomPadding, activeSegment));
        return;
      }
      if (!ensureMapboxRouteLayers()) {
        post({ type: 'route-render-error', message: 'The map style is still loading. Tap “Show route on map” again.' });
        return;
      }

      map.getSource('route').setData({ type: 'Feature', properties: {}, geometry });
      map.getSource('active-route').setData(activeSegment
        ? { type: 'Feature', properties: {}, geometry: activeSegment }
        : { type: 'FeatureCollection', features: [] });
      const focusGeometry = activeSegment?.coordinates?.length > 1 ? activeSegment : geometry;
      const bounds = focusGeometry.coordinates.reduce(
        (result, coordinate) => result.extend(coordinate),
        new mapboxgl.LngLatBounds(focusGeometry.coordinates[0], focusGeometry.coordinates[0]),
      );
      map.fitBounds(bounds, {
        padding: { top: 90, right: 60, bottom: bottomPadding || 130, left: 60 },
        maxZoom: 15,
        duration: 900,
      });
      post({ type: 'route-rendered' });
    }

    const startRasterFallback = (reason) => {
      if (mapReady || fallbackStarted) return;
      fallbackStarted = true;
      renderer = 'leaflet';
      try {
        if (!accessToken) throw new Error('Mapbox token is missing. Set EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN in mobile/.env and restart Expo.');
        if (map) map.remove();
        if (!window.L) throw new Error('Leaflet could not be loaded');
        map = L.map('map').setView([center[1], center[0]], 13);
        map._piperTileLayer = L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256/{z}/{x}/{y}?access_token=${MAPBOX_ACCESS_TOKEN}', {
          maxZoom: 19,
          attribution: '© Mapbox © OpenStreetMap'
        }).addTo(map);
        map._piperTileLayer.on('tileerror', () => post({ type: 'map-tile-error' }));
        map.on('click', (event) => {
          const zoom = map.getZoom();
          post({
            type: zoom >= ${MIN_LOCATION_PICK_ZOOM} ? 'map-location-selected' : 'map-location-needs-zoom',
            latitude: event.latlng.lat,
            longitude: event.latlng.lng,
            zoom,
          });
        });
        startMarker = L.circleMarker([center[1], center[0]], {
          radius: 8, color: '#FFFFFF', weight: 2, fillColor: '#0E3B2E', fillOpacity: 1
        }).bindPopup('Lipa City, Batangas').addTo(map);
        routeLayer = L.geoJSON(null, {
          style: { color: '#075FE4', weight: 7, opacity: 0.95 }
        }).addTo(map);
        mapReady = true;
        post({ type: 'map-ready', renderer: 'mapbox-raster', reason: reason || 'WebGL unavailable' });
      } catch (error) {
        post({ type: 'map-error', message: error.message || 'Map initialization failed' });
      }
    };

    window.onerror = (message) => {
      post({ type: 'map-error', message: String(message) });
      startRasterFallback(String(message));
    };

    try {
      if (!window.mapboxgl || !mapboxgl.supported()) {
        startRasterFallback('WebGL is unavailable in this Android WebView');
      } else {
        mapboxgl.accessToken = accessToken;
        map = new mapboxgl.Map({
          container: 'map',
          style: 'mapbox://styles/mapbox/streets-v12',
          center,
          zoom: 13
        });
        renderer = 'mapbox-gl';
        map.addControl(new mapboxgl.NavigationControl(), 'top-right');
        startMarker = new mapboxgl.Marker({ color: '#0E3B2E' })
          .setLngLat(center)
          .setPopup(new mapboxgl.Popup({ offset: 25 }).setText('Lipa City, Batangas'))
          .addTo(map);
        map.on('error', (event) => {
          const message = event.error && event.error.message || 'Mapbox GL failed to load';
          post({ type: 'map-error', message });
          if (!mapReady) startRasterFallback(message);
        });
        map.on('click', (event) => {
          const zoom = map.getZoom();
          post({
            type: zoom >= ${MIN_LOCATION_PICK_ZOOM} ? 'map-location-selected' : 'map-location-needs-zoom',
            latitude: event.lngLat.lat,
            longitude: event.lngLat.lng,
            zoom,
          });
        });
        map.on('load', () => {
          ensureMapboxRouteLayers();
          mapReady = true;
          post({ type: 'map-ready', renderer });
        });
      }
    } catch (error) {
      startRasterFallback(error.message);
    }

    setTimeout(() => startRasterFallback('Mapbox GL did not finish loading'), 12000);

    const renderAnalysisOverlay = () => {
      if (!analysisOverlay || !mapReady) return;
      if (renderer === 'leaflet') {
        if (map._piperAnalysisLayer) map.removeLayer(map._piperAnalysisLayer);
        map._piperAnalysisLayer = L.circle(
          [analysisOverlay.latitude, analysisOverlay.longitude],
          {
            radius: analysisOverlay.radius,
            color: analysisOverlay.color,
            weight: 2,
            fillColor: analysisOverlay.color,
            fillOpacity: analysisOverlay.opacity,
          },
        ).addTo(map);
        return;
      }

      if (map.getLayer('site-analysis-fill')) map.removeLayer('site-analysis-fill');
      if (map.getLayer('site-analysis-outline')) map.removeLayer('site-analysis-outline');
      if (map.getSource('site-analysis')) map.removeSource('site-analysis');

      const latitudeScale = 111320;
      const longitudeScale = Math.max(1, latitudeScale * Math.cos(analysisOverlay.latitude * Math.PI / 180));
      const coordinates = [];
      for (let index = 0; index <= 48; index += 1) {
        const angle = index * Math.PI / 24;
        coordinates.push([
          analysisOverlay.longitude + (analysisOverlay.radius * Math.cos(angle)) / longitudeScale,
          analysisOverlay.latitude + (analysisOverlay.radius * Math.sin(angle)) / latitudeScale,
        ]);
      }
      map.addSource('site-analysis', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates: [coordinates] },
        },
      });
      map.addLayer({
        id: 'site-analysis-fill',
        type: 'fill',
        source: 'site-analysis',
        paint: { 'fill-color': analysisOverlay.color, 'fill-opacity': analysisOverlay.opacity },
      });
      map.addLayer({
        id: 'site-analysis-outline',
        type: 'line',
        source: 'site-analysis',
        paint: { 'line-color': analysisOverlay.color, 'line-width': 2, 'line-opacity': 0.8 },
      });
    };

    const watchTileErrors = (layer) => {
      layer.on('tileerror', () => post({ type: 'map-tile-error' }));
    };

    window.handleNativeMapMessage = (message) => {
      if (!message || !message.type || !mapReady) return;
      const point = [message.longitude, message.latitude];
      const isLeaflet = renderer === 'leaflet';

      if (message.type === 'user-location') {
        if (isLeaflet) {
          if (!userMarker) {
            userMarker = L.circleMarker([point[1], point[0]], {
              radius: 8, color: '#FFFFFF', weight: 2, fillColor: '#1687F8', fillOpacity: 1
            }).bindPopup('Your live location').addTo(map);
            userMarker.on('click', () => post({ type: 'current-location-selected' }));
            if (startMarker) map.removeLayer(startMarker);
          } else userMarker.setLatLng([point[1], point[0]]);
          if (message.recenter) map.flyTo([point[1], point[0]], 15);
        } else {
          if (!userMarker) {
            userMarker = new mapboxgl.Marker({ color: '#1687F8' })
              .setLngLat(point)
              .setPopup(new mapboxgl.Popup({ offset: 25 }).setText('Your live location'))
              .addTo(map);
            userMarker.getElement().addEventListener('click', () => post({ type: 'current-location-selected' }));
            startMarker.remove();
          } else userMarker.setLngLat(point);
          if (message.recenter) map.flyTo({ center: point, zoom: 15, duration: 700 });
        }
      } else if (message.type === 'set-map-style') {
        const styleId = message.styleId;
        if (isLeaflet) {
          if (renderer === 'leaflet' && map && map._piperTileLayer) {
            map.removeLayer(map._piperTileLayer);
          }
          map._piperTileLayer = L.tileLayer(
            'https://api.mapbox.com/styles/v1/mapbox/' + styleId + '/tiles/256/{z}/{x}/{y}?access_token=${MAPBOX_ACCESS_TOKEN}',
            { maxZoom: 19, attribution: '© Mapbox © OpenStreetMap' },
          ).addTo(map);
          watchTileErrors(map._piperTileLayer);
        } else {
          map.setStyle('mapbox://styles/mapbox/' + styleId);
          map.once('style.load', () => {
            ensureMapboxRouteLayers();
            if (routeGeometry) {
              map.getSource('route')?.setData({ type: 'Feature', properties: {}, geometry: routeGeometry });
            }
            if (activeRouteGeometry) {
              map.getSource('active-route')?.setData({
                type: 'Feature',
                properties: {},
                geometry: activeRouteGeometry,
              });
            }
            renderAnalysisOverlay();
          });
        }
      } else if (message.type === 'set-analysis-overlay') {
        analysisOverlay = message.mode === 'off' ? null : message;
        if (!analysisOverlay) {
          if (isLeaflet && map._piperAnalysisLayer) {
            map.removeLayer(map._piperAnalysisLayer);
            map._piperAnalysisLayer = null;
          } else if (!isLeaflet) {
            if (map.getLayer('site-analysis-fill')) map.removeLayer('site-analysis-fill');
            if (map.getLayer('site-analysis-outline')) map.removeLayer('site-analysis-outline');
            if (map.getSource('site-analysis')) map.removeSource('site-analysis');
          }
        } else {
          renderAnalysisOverlay();
        }
      } else if (message.type === 'clear-search-marker') {
        if (searchMarker) {
          if (isLeaflet) map.removeLayer(searchMarker);
          else searchMarker.remove();
          searchMarker = null;
        }
        if (selectedLocationMarker) {
          if (isLeaflet) map.removeLayer(selectedLocationMarker);
          else selectedLocationMarker.remove();
          selectedLocationMarker = null;
        }
      } else if (message.type === 'set-selected-location-marker') {
        if (searchMarker) {
          if (isLeaflet) map.removeLayer(searchMarker);
          else searchMarker.remove();
          searchMarker = null;
        }
        if (selectedLocationMarker) {
          if (isLeaflet) map.removeLayer(selectedLocationMarker);
          else selectedLocationMarker.remove();
        }
        if (isLeaflet) {
          selectedLocationMarker = L.circleMarker([point[1], point[0]], {
            radius: 9, color: '#FFFFFF', weight: 3, fillColor: '#D64545', fillOpacity: 1,
          }).bindPopup(message.name).addTo(map);
          map.flyTo([point[1], point[0]], Math.max(map.getZoom(), ${MIN_LOCATION_PICK_ZOOM}));
        } else {
          selectedLocationMarker = new mapboxgl.Marker({ color: '#D64545' })
            .setLngLat(point)
            .setPopup(new mapboxgl.Popup({ offset: 25 }).setText(message.name))
            .addTo(map);
          map.flyTo({
            center: point,
            zoom: Math.max(map.getZoom(), ${MIN_LOCATION_PICK_ZOOM}),
            duration: 700,
          });
        }
      } else if (message.type === 'search-location') {
        if (searchMarker) isLeaflet ? map.removeLayer(searchMarker) : searchMarker.remove();
        if (selectedLocationMarker) {
          if (isLeaflet) map.removeLayer(selectedLocationMarker);
          else selectedLocationMarker.remove();
          selectedLocationMarker = null;
        }
        if (isLeaflet) {
          searchMarker = L.circleMarker([point[1], point[0]], {
              radius: 8, color: '#FFFFFF', weight: 2, fillColor: '#D64545', fillOpacity: 1
            }).bindPopup(message.name).addTo(map);
          searchMarker.on('click', () => post({
            type: 'search-marker-selected',
            longitude: message.longitude,
            latitude: message.latitude,
            name: message.name,
          }));
        } else {
          searchMarker = new mapboxgl.Marker({ color: '#D64545' })
            .setLngLat(point)
            .setPopup(new mapboxgl.Popup({ offset: 25 }).setText(message.name))
            .addTo(map);
          searchMarker.getElement().addEventListener('click', () => post({
            type: 'search-marker-selected',
            longitude: message.longitude,
            latitude: message.latitude,
            name: message.name,
          }));
        }
        if (isLeaflet) map.flyTo([point[1], point[0]], 15);
        else map.flyTo({ center: point, zoom: 15, duration: 900 });
      } else if (message.type === 'show-route') {
        renderRouteOnMap(message.geometry, message.paddingBottom);
      } else if (message.type === 'show-route-step') {
        renderRouteOnMap(message.routeGeometry, message.paddingBottom, message.stepGeometry);
      } else if (message.type === 'clear-route') {
        routeGeometry = null;
        activeRouteGeometry = null;
        if (isLeaflet) {
          routeLayer.clearLayers();
          if (activeRouteLayer) {
            map.removeLayer(activeRouteLayer);
            activeRouteLayer = null;
          }
        } else {
          if (map.getSource('route')) map.getSource('route').setData({ type: 'FeatureCollection', features: [] });
          if (map.getSource('active-route')) map.getSource('active-route').setData({ type: 'FeatureCollection', features: [] });
        }
      } else if (message.type === 'show-directory') {
        directoryMarkers.forEach((marker) => {
          if (isLeaflet) map.removeLayer(marker);
          else marker.remove();
        });
        directoryMarkers = (message.items || []).map((item) => {
          const isFarm = item.type === 'Farms';
          const color = isFarm ? '#16845B' : item.type === 'Retailers' ? '#D97706' : '#6856C9';
          if (isLeaflet) {
            const marker = L.circleMarker([item.latitude, item.longitude], {
              radius: 8, color: '#FFFFFF', weight: 2, fillColor: color, fillOpacity: 1
            }).addTo(map);
            marker.on('click', () => post({ type: 'directory-selected', id: item.id, itemType: item.type }));
            marker.bindTooltip(item.name, { direction: 'top', offset: [0, -8] });
            return marker;
          }
          const element = document.createElement('div');
          element.className = 'map-directory-marker';
          element.style.backgroundColor = color;
          element.textContent = isFarm ? 'F' : item.type === 'Retailers' ? 'R' : 'P';
          element.setAttribute('aria-label', item.name);
          element.addEventListener('click', () => post({ type: 'directory-selected', id: item.id, itemType: item.type }));
          return new mapboxgl.Marker({ element, anchor: 'bottom' })
            .setLngLat([item.longitude, item.latitude])
            .addTo(map);
        });
      } else if (message.type === 'focus-directory') {
        if (isLeaflet) map.flyTo([message.latitude, message.longitude], 14);
        else map.flyTo({ center: [message.longitude, message.latitude], zoom: 14, duration: 700 });
      }
    };
  </script>
</body>
</html>`;

const formatDistance = (meters) => {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${Math.round(meters)} m`;
};

const formatDuration = (seconds) => {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`;
};

const getForecastIcon = (weatherCode) => {
  if ([0].includes(weatherCode)) return 'weather-sunny';
  if ([1, 2].includes(weatherCode)) return 'weather-partly-cloudy';
  if ([3, 45, 48].includes(weatherCode)) return 'weather-cloudy';
  if ([95, 96, 99].includes(weatherCode)) return 'weather-lightning-rainy';
  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) return 'weather-snowy';
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(weatherCode)) return 'weather-rainy';
  return 'weather-cloudy';
};

const getDistanceKm = (latitude1, longitude1, latitude2, longitude2) => {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const deltaLatitude = radians(latitude2 - latitude1);
  const deltaLongitude = radians(longitude2 - longitude1);
  const haversine = Math.sin(deltaLatitude / 2) ** 2
    + Math.cos(radians(latitude1)) * Math.cos(radians(latitude2))
    * Math.sin(deltaLongitude / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

const formatDistanceKm = (distanceKm) => (
  distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`
);

const formatWeatherUpdate = (updatedAt) => {
  if (!updatedAt) return 'Update time unavailable';
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return 'Update time unavailable';
  return `Updated ${date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
};

const getManeuverIcon = (modifier, type) => {
  if (type === 'arrive') return 'flag';
  if (type === 'depart') return 'navigation';
  if (modifier?.includes('left')) return 'corner-up-left';
  if (modifier?.includes('right')) return 'corner-up-right';
  if (modifier?.includes('uturn')) return 'corner-up-left';
  if (modifier === 'straight' || type === 'continue' || type === 'new name') return 'arrow-up';
  if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') return 'rotate-cw';
  return 'navigation';
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = 12000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

export default function TestMapScreen({ navigation }) {
  const webViewRef = React.useRef(null);
  const locationSubscription = React.useRef(null);
  const weatherDetailsScrollRef = React.useRef(null);
  const hasCenteredOnUser = React.useRef(false);
  const searchRequestId = React.useRef(0);
  const routeRequestId = React.useRef(0);
  const placeWeatherRequestId = React.useRef(0);
  const mapSelectionRequestId = React.useRef(0);
  const routeDestinationRef = React.useRef(null);
  const searchTimer = React.useRef(null);
  const skipSearchForValue = React.useRef(null);
  const liveLocationRef = React.useRef(null);
  const weatherSheetY = React.useRef(new Animated.Value(0)).current;
  const lastWeatherSheetY = React.useRef(0);
  const weatherSheetGeometry = React.useRef({ collapsedOffset: 0 }).current;

  const [mapLoading, setMapLoading] = React.useState(true);
  const [showMapGuide, setShowMapGuide] = React.useState(false);
  const [showSavedPlaces, setShowSavedPlaces] = React.useState(false);
  const [mapTapHint, setMapTapHint] = React.useState('');
  const [mapReady, setMapReady] = React.useState(false);
  const [mapRenderer, setMapRenderer] = React.useState('');
  const [mapHeight, setMapHeight] = React.useState(0);
  const [mapInstanceKey, setMapInstanceKey] = React.useState(0);
  const [mapError, setMapError] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [suggestions, setSuggestions] = React.useState([]);
  const [searching, setSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState('');
  const [liveLocation, setLiveLocation] = React.useState(null);
  const [locationStatus, setLocationStatus] = React.useState('Getting your location…');
  const [routing, setRouting] = React.useState(false);
  const [routeSummary, setRouteSummary] = React.useState(null);
  const [routeDetailsExpanded, setRouteDetailsExpanded] = React.useState(false);
  const [activeRouteStepIndex, setActiveRouteStepIndex] = React.useState(null);
  const [routeError, setRouteError] = React.useState('');
  const [routeDisplayError, setRouteDisplayError] = React.useState('');
  const [directoryFilter, setDirectoryFilter] = React.useState('All');
  const [selectedMapStyle, setSelectedMapStyle] = React.useState(MAP_STYLES[0]);
  const [mapOverlayMode, setMapOverlayMode] = React.useState('off');
  const [mapPreferencesLoaded, setMapPreferencesLoaded] = React.useState(false);
  const [showMapStylePicker, setShowMapStylePicker] = React.useState(false);
  const [localSavedPlaces, setLocalSavedPlaces] = React.useState([]);
  const [databaseSavedPlaces, setDatabaseSavedPlaces] = React.useState([]);
  const [selectedDirectoryItem, setSelectedDirectoryItem] = React.useState(null);
  const [placeConditions, setPlaceConditions] = React.useState(null);
  const [loadingPlaceConditions, setLoadingPlaceConditions] = React.useState(false);
  const [savingPlace, setSavingPlace] = React.useState(false);
  const [weatherSheetExpanded, setWeatherSheetExpanded] = React.useState(false);
  const [refreshingWeather, setRefreshingWeather] = React.useState(false);
  const [routeSectionY, setRouteSectionY] = React.useState(0);

  const savedPlaces = React.useMemo(
    () => [...databaseSavedPlaces, ...localSavedPlaces],
    [databaseSavedPlaces, localSavedPlaces],
  );
  const weatherSheetHeight = Math.max(0, Math.min(mapHeight - 8, 680));
  const weatherSheetCollapsedHeight = Math.min(210, Math.max(188, weatherSheetHeight * 0.46));
  weatherSheetGeometry.collapsedOffset = Math.max(0, weatherSheetHeight - weatherSheetCollapsedHeight);

  const weatherSheetPanResponder = React.useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => (
      Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx)
    ),
    onPanResponderGrant: () => {
      weatherSheetY.setOffset(lastWeatherSheetY.current);
      weatherSheetY.setValue(0);
    },
    onPanResponderMove: Animated.event([null, { dy: weatherSheetY }], {
      useNativeDriver: false,
    }),
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: (_, gesture) => {
      weatherSheetY.flattenOffset();
      const shouldExpand = gesture.dy < -42 || gesture.vy < -0.45;
      const shouldCollapse = gesture.dy > 42 || gesture.vy > 0.45;
      const target = shouldExpand
        ? 0
        : shouldCollapse
          ? weatherSheetGeometry.collapsedOffset
          : lastWeatherSheetY.current < weatherSheetGeometry.collapsedOffset / 2
            ? 0
            : weatherSheetGeometry.collapsedOffset;

      Animated.spring(weatherSheetY, {
        toValue: target,
        useNativeDriver: false,
        bounciness: 3,
      }).start(() => {
        lastWeatherSheetY.current = target;
        setWeatherSheetExpanded(target === 0);
      });
    },
  })).current;

  const filteredDirectoryItems = React.useMemo(() => {
    if (directoryFilter === 'Saved') {
      return savedPlaces;
    }
    if (directoryFilter === 'Farms' || directoryFilter === 'Retailers') {
      return DIRECTORY_ITEMS.filter((item) => item.type === directoryFilter);
    }
    return [
      ...DIRECTORY_ITEMS,
      ...savedPlaces.filter((place) => place.type === 'Places'),
    ];
  }, [directoryFilter, savedPlaces]);

  const sendMapMessage = React.useCallback((message) => {
    if (!mapReady) return;

    const serialized = JSON.stringify(message).replace(/</g, '\\u003c');
    webViewRef.current?.injectJavaScript(
      `window.handleNativeMapMessage && window.handleNativeMapMessage(${serialized}); true;`,
    );
  }, [mapReady]);

  const selectMapStyle = (style) => {
    setSelectedMapStyle(style);
    setShowMapStylePicker(false);
  };

  const retryMap = () => {
    setMapError('');
    setMapLoading(true);
    setMapReady(false);
    routeRequestId.current += 1;
    setRouting(false);
    setRouteSummary(null);
    setRouteDetailsExpanded(false);
    setActiveRouteStepIndex(null);
    setRouteError('');
    setMapInstanceKey((key) => key + 1);
  };

  const chooseMapOverlay = (mode) => {
    if (!selectedDirectoryItem && mode !== 'off') {
      Alert.alert('Choose a location first', 'Select a farm, retailer, search result, or your current location to view its map overlay.');
      return;
    }
    setMapOverlayMode(mode);
  };

  React.useEffect(() => {
    let mounted = true;

    const startLocationTracking = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!mounted) return;

        if (status !== 'granted') {
          setLocationStatus('Location permission is off');
          return;
        }

        const initial = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (!mounted) return;
        setLiveLocation(initial.coords);

        const subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 3000,
            distanceInterval: 5,
          },
          ({ coords }) => {
            if (mounted) setLiveLocation(coords);
          },
        );

        if (mounted) {
          locationSubscription.current = subscription;
        } else {
          subscription.remove();
        }
      } catch (error) {
        if (mounted) {
          setLocationStatus('Could not get your location');
        }
      }
    };

    startLocationTracking();

    return () => {
      mounted = false;
      locationSubscription.current?.remove();
      locationSubscription.current = null;
    };
  }, []);

  React.useEffect(() => {
    let mounted = true;
    const loadSavedPlaces = async () => {
      try {
        const [places, token] = await Promise.all([getSavedMapPlaces(), getToken()]);
        if (!mounted) return;
        setLocalSavedPlaces(places);
        if (!token) return;

        const response = await axios.get(`${BACKEND_URL}/api/v1/macromapping/saved`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (mounted) {
          setDatabaseSavedPlaces((response.data.savedLocations || []).map(mapSavedLocation));
        }
      } catch (error) {
        console.error('Could not load saved map locations:', error);
      }
    };

    loadSavedPlaces();
    getMapPreferences().then((preferences) => {
      if (!mounted) return;
      const savedStyle = MAP_STYLES.find((style) => style.id === preferences.mapStyleId);
      if (savedStyle) setSelectedMapStyle(savedStyle);
      if (['All', 'Farms', 'Retailers', 'Saved'].includes(preferences.directoryFilter)) {
        setDirectoryFilter(preferences.directoryFilter);
      }
      if (MAP_OVERLAYS.some((overlay) => overlay.id === preferences.overlayMode)) {
        setMapOverlayMode(preferences.overlayMode);
      }
      setMapPreferencesLoaded(true);
    });
    return () => { mounted = false; };
  }, []);

  React.useEffect(() => {
    if (!mapPreferencesLoaded) return;
    saveMapPreferences({
      mapStyleId: selectedMapStyle.id,
      directoryFilter,
      overlayMode: mapOverlayMode,
    }).catch(() => {});
  }, [directoryFilter, mapOverlayMode, mapPreferencesLoaded, selectedMapStyle]);

  React.useEffect(() => {
    if (!mapReady) return;
    sendMapMessage({ type: 'show-directory', items: filteredDirectoryItems });
  }, [filteredDirectoryItems, mapReady, sendMapMessage]);

  React.useEffect(() => {
    if (!mapReady || selectedDirectoryItem?.type !== 'Places') return;
    sendMapMessage({
      type: 'search-location',
      longitude: selectedDirectoryItem.longitude,
      latitude: selectedDirectoryItem.latitude,
      name: selectedDirectoryItem.name,
    });
  }, [mapInstanceKey, mapReady, selectedDirectoryItem, sendMapMessage]);

  React.useEffect(() => {
    if (!mapReady || !mapPreferencesLoaded) return;
    sendMapMessage({ type: 'set-map-style', styleId: selectedMapStyle.id });
  }, [mapInstanceKey, mapPreferencesLoaded, mapReady, selectedMapStyle, sendMapMessage]);

  React.useEffect(() => {
    if (!mapReady) return;
    if (mapOverlayMode === 'off' || !selectedDirectoryItem || !placeConditions) {
      sendMapMessage({ type: 'set-analysis-overlay', mode: 'off' });
      return;
    }

    const rainfall = placeConditions.weather.rainProbability || 0;
    const score = placeConditions.score || 0;
    const color = mapOverlayMode === 'rainfall'
      ? '#2684FF'
      : score >= 85 ? '#16845B' : score >= 70 ? '#70A83B' : score >= 55 ? '#D99A24' : '#D64545';
    sendMapMessage({
      type: 'set-analysis-overlay',
      mode: mapOverlayMode,
      latitude: selectedDirectoryItem.latitude,
      longitude: selectedDirectoryItem.longitude,
      radius: 1000,
      color,
      opacity: mapOverlayMode === 'rainfall'
        ? 0.08 + Math.min(0.2, rainfall / 500)
        : 0.18,
    });
  }, [mapOverlayMode, mapReady, placeConditions, selectedDirectoryItem, sendMapMessage]);

  React.useEffect(() => {
    if (!selectedDirectoryItem || !weatherSheetHeight) return;
    const collapsedOffset = weatherSheetGeometry.collapsedOffset;
    weatherSheetY.stopAnimation();
    weatherSheetY.setValue(collapsedOffset);
    lastWeatherSheetY.current = collapsedOffset;
    setWeatherSheetExpanded(false);
  }, [selectedDirectoryItem, weatherSheetHeight, weatherSheetGeometry, weatherSheetY]);

  React.useEffect(() => {
    if (!liveLocation) return;

    liveLocationRef.current = liveLocation;
    setLocationStatus('Live location on');

    sendMapMessage({
      type: 'user-location',
      latitude: liveLocation.latitude,
      longitude: liveLocation.longitude,
      recenter: !hasCenteredOnUser.current,
    });

    hasCenteredOnUser.current = true;
  }, [liveLocation, sendMapMessage]);

  const searchPlaces = React.useCallback(async (text) => {
    const requestId = ++searchRequestId.current;
    const trimmed = text.trim();

    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchError('');
      setSearching(false);
      return;
    }

    setSearching(true);
    setSearchError('');

    try {
      if (!MAPBOX_ACCESS_TOKEN) {
        throw new Error('Map search needs EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN configured in mobile/.env.');
      }
      const currentLocation = liveLocationRef.current;
      const proximity = currentLocation
        ? `&proximity=${currentLocation.longitude},${currentLocation.latitude}`
        : '';

      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json?access_token=${MAPBOX_ACCESS_TOKEN}&autocomplete=true&limit=5&country=PH&language=en${proximity}`;
      const response = await fetchWithTimeout(url);
      if (!response.ok) throw new Error('Search service is unavailable');

      const data = await response.json();
      if (requestId !== searchRequestId.current) return;

      setSuggestions(data.features || []);
      if (!data.features?.length) setSearchError('No matching places found');
    } catch (error) {
      if (requestId !== searchRequestId.current) return;
      setSearchError(error.message?.includes('EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN')
        ? error.message
        : 'Could not search places. Check your connection and try again.');
      setSuggestions([]);
    } finally {
      if (requestId === searchRequestId.current) setSearching(false);
    }
  }, []);

  React.useEffect(() => {
    if (skipSearchForValue.current === query) {
      skipSearchForValue.current = null;
      return undefined;
    }

    searchTimer.current = setTimeout(() => searchPlaces(query), 350);
    return () => clearTimeout(searchTimer.current);
  }, [query, searchPlaces]);

  const calculateRoute = async (destinationLongitude, destinationLatitude, destinationName) => {
    const origin = liveLocationRef.current;
    if (!origin) {
      Alert.alert('Location unavailable', 'Allow location access before requesting directions.');
      return;
    }

    routeDestinationRef.current = {
      longitude: destinationLongitude,
      latitude: destinationLatitude,
      name: destinationName,
    };
    const requestId = ++routeRequestId.current;
    setRouting(true);
    setRouteError('');

    try {
      if (!MAPBOX_ACCESS_TOKEN) {
        throw new Error('Directions need EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN configured in mobile/.env.');
      }
      const coordinates = `${origin.longitude},${origin.latitude};${destinationLongitude},${destinationLatitude}`;
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}?access_token=${MAPBOX_ACCESS_TOKEN}&geometries=geojson&overview=full&steps=true&language=en`;
      const response = await fetchWithTimeout(url);
      if (!response.ok) throw new Error('Directions service is unavailable');

      const data = await response.json();
      if (requestId !== routeRequestId.current) return;

      const route = data.routes?.[0];
      if (!route) throw new Error('No driving route found for this destination');

      sendMapMessage({ type: 'show-route', geometry: route.geometry });
      setRouteSummary({
        destination: destinationName,
        distance: route.distance,
        duration: route.duration,
        geometry: route.geometry,
        steps: (route.legs || []).flatMap((leg) => (leg.steps || []).map((step) => ({
          instruction: step.maneuver?.instruction || step.name || 'Continue on the route',
          roadName: step.name || '',
          distance: step.distance || 0,
          duration: step.duration || 0,
          maneuverType: step.maneuver?.type || '',
          maneuverModifier: step.maneuver?.modifier || '',
          geometry: step.geometry || null,
        }))),
      });
      setActiveRouteStepIndex(null);
    } catch (error) {
      if (requestId === routeRequestId.current) {
        setRouteError(error.message || 'Could not calculate route. Check your connection and retry.');
      }
    } finally {
      if (requestId === routeRequestId.current) setRouting(false);
    }
  };

  React.useEffect(() => {
    const destination = routeDestinationRef.current;
    if (!mapReady || !destination || routeSummary || routing) return;
    calculateRoute(destination.longitude, destination.latitude, destination.name);
  }, [mapReady, mapInstanceKey]);

  const selectPlace = (feature) => {
    mapSelectionRequestId.current += 1;
    const [longitude, latitude] = feature.center;
    const name = feature.place_name || feature.text || 'Selected place';
    const displayQuery = feature.text || name;

    skipSearchForValue.current = displayQuery;
    setQuery(displayQuery);
    setSuggestions([]);
    setSearchError('');
    setMapTapHint('');
    Keyboard.dismiss();

    sendMapMessage({ type: 'search-location', longitude, latitude, name });
    selectDirectoryItem(createSearchedPlace(feature.id, name, longitude, latitude));
    calculateRoute(longitude, latitude, name);
  };

  const selectTappedLocation = async (latitude, longitude) => {
    const requestId = ++mapSelectionRequestId.current;
    let name = 'Selected map location';
    let address = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      const place = results[0];
      if (place) {
        const locality = place.city || place.subregion || place.district;
        const area = [locality, place.region || place.country].filter(Boolean).join(', ');
        name = area || place.name || name;
        address = [
          place.name,
          place.street,
          place.district,
          place.city,
          place.subregion,
          place.region,
          place.country,
        ].filter((part, index, parts) => part && parts.indexOf(part) === index).join(', ') || address;
      }
    } catch (error) {
      console.warn('Could not reverse-geocode tapped map location:', error);
    }
    if (requestId !== mapSelectionRequestId.current) return;

    const item = {
      ...createSearchedPlace(null, name, longitude, latitude),
      address,
    };
    setQuery('');
    setSuggestions([]);
    setSearchError('');
    setMapTapHint('');
    sendMapMessage({
      type: 'set-selected-location-marker',
      latitude,
      longitude,
      name,
    });
    selectDirectoryItem(item);
  };

  const createSearchedPlace = (id, name, longitude, latitude) => ({
    id: id || `search-${longitude.toFixed(5)}-${latitude.toFixed(5)}`,
    type: 'Places',
    name,
    location: name,
    address: name,
    specialty: 'Weather and black-pepper suitability for this place',
    latitude,
    longitude,
  });

  const clearRoute = () => {
    routeRequestId.current += 1;
    routeDestinationRef.current = null;
    setRouting(false);
    setRouteSummary(null);
    setRouteDetailsExpanded(false);
    setActiveRouteStepIndex(null);
    setRouteError('');
    sendMapMessage({ type: 'clear-route' });
  };

  const showRouteOnMap = () => {
    if (!routeSummary?.geometry) return;
    const firstMappableStep = routeSummary.steps?.findIndex((step) => (
      step.geometry?.coordinates?.length > 1
    ));
    if (firstMappableStep >= 0) {
      focusRouteStep(firstMappableStep);
      return;
    }

    setRouteDisplayError('Step-by-step geometry is unavailable for this route. Showing the full route instead.');
    setActiveRouteStepIndex(null);
    const showFullRoute = () => sendMapMessage({
      type: 'show-route',
      geometry: routeSummary.geometry,
      paddingBottom: weatherSheetCollapsedHeight + 24,
    });
    if (!weatherSheetExpanded) {
      showFullRoute();
      return;
    }

    const target = weatherSheetGeometry.collapsedOffset;
    Animated.spring(weatherSheetY, {
      toValue: target,
      useNativeDriver: false,
      bounciness: 3,
    }).start(({ finished }) => {
      if (!finished) return;
      lastWeatherSheetY.current = target;
      setWeatherSheetExpanded(false);
      showFullRoute();
    });
  };

  const focusRouteStep = (index) => {
    const step = routeSummary?.steps?.[index];
    if (!step) return;
    if (!step.geometry?.coordinates || step.geometry.coordinates.length < 2) {
      setRouteDisplayError('Map segment is unavailable for this step.');
      return;
    }

    setRouteDisplayError('');
    const showStep = () => {
      setActiveRouteStepIndex(index);
      sendMapMessage({
        type: 'show-route-step',
        routeGeometry: routeSummary.geometry,
        stepGeometry: step.geometry,
        paddingBottom: weatherSheetCollapsedHeight + 24,
      });
    };

    if (!weatherSheetExpanded) {
      showStep();
      return;
    }

    const target = weatherSheetGeometry.collapsedOffset;
    Animated.spring(weatherSheetY, {
      toValue: target,
      useNativeDriver: false,
      bounciness: 3,
    }).start(({ finished }) => {
      if (!finished) return;
      lastWeatherSheetY.current = target;
      setWeatherSheetExpanded(false);
      showStep();
    });
  };

  const moveRouteStep = (direction) => {
    if (!routeSummary?.steps?.length) return;
    const startIndex = activeRouteStepIndex ?? 0;
    const nextIndex = Math.max(0, Math.min(routeSummary.steps.length - 1, startIndex + direction));
    focusRouteStep(nextIndex);
  };

  const recenterOnUser = () => {
    if (!liveLocation) {
      Alert.alert('Location unavailable', 'Allow location access and wait for your position to be found.');
      return;
    }

    sendMapMessage({
      type: 'user-location',
      latitude: liveLocation.latitude,
      longitude: liveLocation.longitude,
      recenter: true,
    });
    selectDirectoryItem({
      id: 'current-location',
      type: 'Current',
      name: 'Your current location',
      location: 'Live GPS position',
      address: 'Live GPS position',
      specialty: 'Current weather and growing conditions at your location',
      latitude: liveLocation.latitude,
      longitude: liveLocation.longitude,
    });
  };

  const selectDirectoryItem = async (item, { refresh = false } = {}) => {
    mapSelectionRequestId.current += 1;
    const requestId = ++placeWeatherRequestId.current;
    setMapTapHint('');
    setSelectedDirectoryItem(item);
    if (!refresh) setPlaceConditions(null);
    sendMapMessage({
      type: 'focus-directory',
      latitude: item.latitude,
      longitude: item.longitude,
    });
    setLoadingPlaceConditions(!refresh);
    setRefreshingWeather(refresh);

    try {
      const [weather, elevationResults] = await Promise.all([
        getWeatherData(item.latitude, item.longitude, { forceRefresh: refresh }),
        getElevation([{ latitude: item.latitude, longitude: item.longitude }]),
      ]);
      if (requestId !== placeWeatherRequestId.current) return;

      const elevation = elevationResults?.[0]?.elevation ?? 100;
      const score = calculateSuitabilityScore(
        weather,
        elevation,
        weather.rainProbability,
        { ...item, kind: item.type === 'Farms' ? 'farm' : item.type === 'Retailers' ? 'retailer' : 'place' },
      );
      setPlaceConditions({
        weather,
        elevation,
        ...score,
        ...getSuitabilityRating(score.score),
        recommendations: getDetailedRecommendations(weather, elevation, weather.rainProbability)
          .concat(getFarmingRecommendations(weather))
          .filter((recommendation, index, list) => (
            list.findIndex((entry) => entry.title === recommendation.title) === index
          )),
      });
    } catch (error) {
      if (requestId === placeWeatherRequestId.current) {
        if (!refresh) setPlaceConditions(null);
        else setPlaceConditions((current) => (current
          ? {
            ...current,
            weather: {
              ...current.weather,
              isFallback: true,
              errorMessage: 'Could not refresh weather. Showing the previously loaded forecast.',
            },
          }
          : null));
      }
    } finally {
      if (requestId === placeWeatherRequestId.current) {
        setLoadingPlaceConditions(false);
        setRefreshingWeather(false);
      }
    }
  };

  const refreshSelectedWeather = () => {
    if (selectedDirectoryItem) selectDirectoryItem(selectedDirectoryItem, { refresh: true });
  };

  const snapWeatherSheet = (expand) => {
    const target = expand ? 0 : weatherSheetGeometry.collapsedOffset;
    Animated.spring(weatherSheetY, {
      toValue: target,
      useNativeDriver: false,
      bounciness: 3,
    }).start(() => {
      lastWeatherSheetY.current = target;
      setWeatherSheetExpanded(expand);
    });
  };

  const closeSelectedPlace = () => {
    placeWeatherRequestId.current += 1;
    setSelectedDirectoryItem(null);
    setPlaceConditions(null);
    setLoadingPlaceConditions(false);
    setRefreshingWeather(false);
    setMapOverlayMode('off');
  };

  const clearMapSelection = () => {
    closeSelectedPlace();
    clearRoute();
    setMapTapHint('');
    setQuery('');
    setSuggestions([]);
    setSearchError('');
    sendMapMessage({ type: 'clear-search-marker' });
  };

  const focusSelectedPlace = () => {
    if (!selectedDirectoryItem) return;
    sendMapMessage({
      type: 'focus-directory',
      latitude: selectedDirectoryItem.latitude,
      longitude: selectedDirectoryItem.longitude,
    });
  };

  const scrollToRouteSection = () => {
    weatherDetailsScrollRef.current?.scrollTo({
      y: Math.max(0, routeSectionY - 8),
      animated: true,
    });
  };

  const openCurrentLocationDetails = () => {
    if (!liveLocation) {
      Alert.alert('Location unavailable', 'Allow location access and wait for your position to be found.');
      return;
    }
    recenterOnUser();
  };

  const toggleFavorite = async () => {
    if (!selectedDirectoryItem || savingPlace) return;
    setSavingPlace(true);
    try {
      const isDatabasePlace = ['Farms', 'Retailers'].includes(selectedDirectoryItem.type);
      if (!isDatabasePlace) {
        const nextPlaces = await toggleSavedMapPlace(selectedDirectoryItem, localSavedPlaces);
        setLocalSavedPlaces(nextPlaces);
        return;
      }

      const token = await getToken();
      if (!token) {
        Alert.alert('Login required', 'Please log in to save places to your account.');
        return;
      }

      if (isSelectedPlaceSaved) {
        const savedLocation = databaseSavedPlaces.find(
          (place) => `${place.type}:${place.id}` === `${selectedDirectoryItem.type}:${selectedDirectoryItem.id}`,
        );
        if (!savedLocation?._id) {
          throw new Error('Could not find the saved location to remove.');
        }
        await axios.delete(
          `${BACKEND_URL}/api/v1/macromapping/saved/${savedLocation._id}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        setDatabaseSavedPlaces((places) => places.filter((place) => place._id !== savedLocation._id));
      } else {
        const response = await axios.post(
          `${BACKEND_URL}/api/v1/macromapping/save`,
          {
            farmId: selectedDirectoryItem.id,
            farmName: selectedDirectoryItem.name,
            latitude: selectedDirectoryItem.latitude,
            longitude: selectedDirectoryItem.longitude,
            address: selectedDirectoryItem.address,
            location: selectedDirectoryItem.location,
            specialty: selectedDirectoryItem.specialty,
          },
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (response.data.savedLocation) {
          setDatabaseSavedPlaces((places) => [
            ...places,
            mapSavedLocation(response.data.savedLocation),
          ]);
        }
      }
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Please try again.';
      Alert.alert('Could not update saved place', message);
      console.error('Could not update saved map location:', error);
    } finally {
      setSavingPlace(false);
    }
  };

  const isSelectedPlaceSaved = selectedDirectoryItem
    ? savedPlaces.some((place) => `${place.type}:${place.id}` === `${selectedDirectoryItem.type}:${selectedDirectoryItem.id}`)
    : false;
  const activeRouteStep = activeRouteStepIndex === null
    ? null
    : routeSummary?.steps?.[activeRouteStepIndex] || null;

  return (
    <AppSafeAreaView style={styles.container}>
      <AppStatusBar barStyle="dark-content" />

      <AppView style={styles.header}>
        <AppTouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Feather name="arrow-left" size={22} color="#0E3B2E" />
        </AppTouchableOpacity>

        <AppView style={styles.headerTitleGroup}>
          <AppText style={styles.title}>Pepper Map</AppText>
          <AppText style={styles.subtitle}>Farms, retailers, and growing conditions</AppText>
        </AppView>
        <AppTouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="How to use the map"
          onPress={() => setShowMapGuide(true)}
          style={styles.headerGuideButton}
        >
          <Feather name="help-circle" size={17} color="#0E3B2E" />
          <AppText style={styles.headerGuideButtonText}>Guide</AppText>
        </AppTouchableOpacity>
      </AppView>

      <Modal
        visible={showMapGuide}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMapGuide(false)}
        statusBarTranslucent
      >
        <AppView style={styles.mapGuideOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close map guide"
            onPress={() => setShowMapGuide(false)}
            style={styles.mapGuideBackdrop}
          />
          <AppView style={styles.mapGuideCard}>
            <AppView style={styles.mapGuideHeader}>
              <AppView style={styles.mapGuideHeaderIcon}>
                <Feather name="compass" size={19} color="#0E3B2E" />
              </AppView>
              <AppView style={styles.mapGuideHeaderCopy}>
                <AppText style={styles.mapGuideTitle}>Map guide</AppText>
                <AppText style={styles.mapGuideSubtitle}>Where to find features · collapse details to return to map controls</AppText>
              </AppView>
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close map guide"
                onPress={() => setShowMapGuide(false)}
                style={styles.mapGuideClose}
              >
                <Feather name="x" size={19} color="#617169" />
              </AppTouchableOpacity>
            </AppView>

            <ScrollView style={styles.mapGuideList} showsVerticalScrollIndicator={false}>
              {[
                { icon: 'search', title: 'Find a place', detail: 'Use the search bar at the top of the map, or tap a farm or retailer pin.' },
                { icon: 'crosshair', title: 'Inspect any map location', detail: `Zoom in to level ${MIN_LOCATION_PICK_ZOOM} or higher, then tap an open spot on the map. The location details panel will show its address, weather, pepper suitability, and recommendations.` },
                { icon: 'bookmark', title: 'View saved places', detail: 'Tap My saved places below the map filters. Select any saved entry to open its details.' },
                { icon: 'layers', title: 'Filter pins and change the map', detail: 'With details collapsed, use the Farms, Retailers, and Saved filters below search. Open the map-style button beneath them for styles and selected-site overlays.' },
                { icon: 'cloud', title: 'Location and weather', detail: 'Tap a place pin or the crosshair button. Swipe up on the details sheet to see its address, current weather, forecasts, suitability, and recommendations.' },
                { icon: 'bookmark', title: 'Save a place', detail: 'Select a farm, retailer, or searched place, then tap Save place in its details. Find it again with the Saved filter.' },
                { icon: 'navigation', title: 'Directions and route steps', detail: 'Scroll below the weather information to Route and choose Get directions. Expand Route details; tap a step or Start step-by-step view to focus its map segment, then use Previous/Next.' },
              ].map((item) => (
                <AppView key={item.title} style={styles.mapGuideRow}>
                  <AppView style={styles.mapGuideRowIcon}>
                    <Feather name={item.icon} size={16} color="#1769D2" />
                  </AppView>
                  <AppView style={styles.mapGuideRowCopy}>
                    <AppText style={styles.mapGuideRowTitle}>{item.title}</AppText>
                    <AppText style={styles.mapGuideRowDetail}>{item.detail}</AppText>
                  </AppView>
                </AppView>
              ))}
            </ScrollView>

            <AppTouchableOpacity
              accessibilityRole="button"
              onPress={() => setShowMapGuide(false)}
              style={styles.mapGuideDoneButton}
            >
              <AppText style={styles.mapGuideDoneButtonText}>Got it</AppText>
            </AppTouchableOpacity>
          </AppView>
        </AppView>
      </Modal>

      <Modal
        visible={showSavedPlaces}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSavedPlaces(false)}
        statusBarTranslucent
      >
        <AppView style={styles.savedPlacesOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close saved places"
            onPress={() => setShowSavedPlaces(false)}
            style={styles.savedPlacesBackdrop}
          />
          <AppView style={styles.savedPlacesSheet}>
            <AppView style={styles.savedPlacesHeader}>
              <AppView style={styles.savedPlacesHeaderIcon}>
                <Feather name="bookmark" size={18} color="#0E3B2E" />
              </AppView>
              <AppView style={styles.savedPlacesHeaderCopy}>
                <AppText style={styles.savedPlacesTitle}>My saved places</AppText>
                <AppText style={styles.savedPlacesSubtitle}>
                  {savedPlaces.length} {savedPlaces.length === 1 ? 'place' : 'places'} saved
                </AppText>
              </AppView>
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close saved places"
                onPress={() => setShowSavedPlaces(false)}
                style={styles.savedPlacesClose}
              >
                <Feather name="x" size={19} color="#617169" />
              </AppTouchableOpacity>
            </AppView>

            {savedPlaces.length ? (
              <FlatList
                data={savedPlaces}
                keyExtractor={(item) => `${item.type}:${item.id}`}
                contentContainerStyle={styles.savedPlacesList}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => {
                  const isAccountSave = ['Farms', 'Retailers'].includes(item.type);
                  return (
                    <AppTouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`View ${item.name}`}
                      onPress={() => {
                        setShowSavedPlaces(false);
                        setDirectoryFilter('Saved');
                        selectDirectoryItem(item);
                      }}
                      style={styles.savedPlaceRow}
                    >
                      <AppView style={[
                        styles.savedPlaceIcon,
                        item.type === 'Retailers' && styles.savedPlaceRetailerIcon,
                        item.type === 'Places' && styles.savedPlaceSearchIcon,
                      ]}>
                        <Feather
                          name={item.type === 'Retailers' ? 'shopping-bag' : item.type === 'Places' ? 'map-pin' : 'home'}
                          size={17}
                          color={item.type === 'Retailers' ? '#B76A00' : '#0E3B2E'}
                        />
                      </AppView>
                      <AppView style={styles.savedPlaceCopy}>
                        <AppText numberOfLines={1} style={styles.savedPlaceName}>{item.name}</AppText>
                        <AppText numberOfLines={1} style={styles.savedPlaceAddress}>
                          {item.location || item.address || 'Location details unavailable'}
                        </AppText>
                        <AppText style={styles.savedPlaceStorage}>
                          {isAccountSave ? 'Saved to your account' : 'Saved on this device'}
                        </AppText>
                      </AppView>
                      <Feather name="chevron-right" size={18} color="#718078" />
                    </AppTouchableOpacity>
                  );
                }}
              />
            ) : (
              <AppView style={styles.savedPlacesEmpty}>
                <AppView style={styles.savedPlacesEmptyIcon}>
                  <Feather name="bookmark" size={22} color="#718078" />
                </AppView>
                <AppText style={styles.savedPlacesEmptyTitle}>No saved places yet</AppText>
                <AppText style={styles.savedPlacesEmptyText}>
                  Save a farm, retailer, or searched location from its details to find it here.
                </AppText>
              </AppView>
            )}
          </AppView>
        </AppView>
      </Modal>

      <AppView
        style={styles.map}
        onLayout={(event) => setMapHeight(event.nativeEvent.layout.height)}
      >
        <WebView
          key={mapInstanceKey}
          ref={webViewRef}
          source={{ html: MAP_HTML }}
          style={styles.webView}
          originWhitelist={['*']}
          androidLayerType="hardware"
          javaScriptEnabled
          domStorageEnabled
          onMessage={(event) => {
            try {
              const message = JSON.parse(event.nativeEvent.data);
              if (message.type === 'map-ready') {
                setMapReady(true);
                setMapLoading(false);
                setMapRenderer(message.renderer || 'mapbox-gl');
                setMapError('');
              } else if (message.type === 'map-tile-error') {
                setMapError('Some map tiles could not load. Check your connection and retry the map.');
              } else if (message.type === 'route-rendered') {
                setRouteDisplayError('');
              } else if (message.type === 'route-render-error') {
                setRouteDisplayError(message.message || 'Could not display the route. Tap to retry.');
              } else if (message.type === 'current-location-selected') {
                openCurrentLocationDetails();
              } else if (message.type === 'search-marker-selected') {
                selectDirectoryItem(createSearchedPlace(
                  null,
                  message.name || 'Selected place',
                  message.longitude,
                  message.latitude,
                ));
              } else if (message.type === 'directory-selected') {
                const item = DIRECTORY_ITEMS.concat(savedPlaces).find((entry) => (
                  entry.id === message.id && entry.type === message.itemType
                ));
                if (item) selectDirectoryItem(item);
              } else if (message.type === 'map-location-needs-zoom') {
                setMapTapHint(`Zoom in to level ${MIN_LOCATION_PICK_ZOOM} or higher before selecting a map location.`);
              } else if (message.type === 'map-location-selected') {
                selectTappedLocation(message.latitude, message.longitude);
              } else if (message.type === 'map-error') {
                setMapError(message.message || 'Map failed to initialize');
                setMapLoading(false);
              }
            } catch (error) {
              // ignore non JSON map events
            }
          }}
          onError={() => {
            setMapLoading(false);
            setMapError('The map WebView could not load. Check your internet connection.');
          }}
        />

        {mapReady && !selectedDirectoryItem && !weatherSheetExpanded && (
          <AppView pointerEvents="none" style={styles.mapTapInstruction}>
            <Feather name="crosshair" size={16} color="#0E3B2E" />
            <AppText style={styles.mapTapInstructionText}>
              {mapTapHint || `Zoom in to level ${MIN_LOCATION_PICK_ZOOM}+, then tap the map to inspect a location.`}
            </AppText>
          </AppView>
        )}

        {mapLoading && (
          <AppView style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#0E3B2E" />
          </AppView>
        )}

        {mapError && !mapReady && !mapLoading && (
          <AppView style={styles.mapError}>
            <Feather name="alert-circle" size={24} color="#B42318" />
            <AppText style={styles.mapErrorText}>{mapError}</AppText>
            <AppTouchableOpacity style={styles.retryButton} onPress={retryMap}>
              <Feather name="refresh-cw" size={15} color="#FFFFFF" />
              <AppText style={styles.retryButtonText}>Retry map</AppText>
            </AppTouchableOpacity>
          </AppView>
        )}

        {mapError && mapReady && (
          <AppView style={styles.mapStatusBanner}>
            <AppText numberOfLines={2} style={styles.mapStatusText}>{mapError}</AppText>
            <AppTouchableOpacity accessibilityLabel="Retry map tiles" onPress={retryMap}>
              <Feather name="refresh-cw" size={17} color="#0E3B2E" />
            </AppTouchableOpacity>
          </AppView>
        )}

        <AppView style={styles.searchContainer}>
          <AppView style={styles.searchBox}>
            <Feather name="search" size={19} color="#617169" />
            <AppTextInput
              accessibilityLabel="Search places"
              value={query}
              onChangeText={(text) => {
                setQuery(text);
              }}
              onSubmitEditing={() => {
                clearTimeout(searchTimer.current);
                searchPlaces(query);
              }}
              placeholder="Search a place in the Philippines"
              placeholderTextColor="#89968F"
              returnKeyType="search"
              style={styles.searchInput}
            />

            {searching ? (
              <ActivityIndicator size="small" color="#0E3B2E" />
            ) : query.length > 0 ? (
              <AppTouchableOpacity
                accessibilityLabel="Clear search"
                onPress={() => {
                  clearMapSelection();
                }}
              >
                <Feather name="x-circle" size={18} color="#89968F" />
              </AppTouchableOpacity>
            ) : null}
          </AppView>

          {(suggestions.length > 0 || searchError) && (
            <AppView style={styles.suggestions}>
              {searchError ? (
                <AppView style={styles.searchErrorRow}>
                  <AppText style={styles.searchError}>{searchError}</AppText>
                  {searchError.startsWith('Could not search') && (
                    <AppTouchableOpacity accessibilityRole="button" onPress={() => searchPlaces(query)} style={styles.searchRetryButton}>
                      <AppText style={styles.searchRetryText}>Retry</AppText>
                    </AppTouchableOpacity>
                  )}
                </AppView>
              ) : null}
              <FlatList
                keyboardShouldPersistTaps="handled"
                data={suggestions}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Pressable style={styles.suggestion} onPress={() => selectPlace(item)}>
                    <Feather name="map-pin" size={17} color="#0E3B2E" />
                    <AppText numberOfLines={2} style={styles.suggestionText}>
                      {item.place_name}
                    </AppText>
                  </Pressable>
                )}
              />
            </AppView>
          )}
        </AppView>

        <AppView style={styles.directoryFilters}>
          {['All', 'Farms', 'Retailers', 'Saved'].map((filter) => (
            <AppTouchableOpacity
              key={filter}
              accessibilityRole="button"
              accessibilityState={{ selected: directoryFilter === filter }}
              onPress={() => setDirectoryFilter(filter)}
              style={[styles.filterChip, directoryFilter === filter && styles.filterChipActive]}
            >
              <AppText style={[styles.filterChipText, directoryFilter === filter && styles.filterChipTextActive]}>
                {filter}{filter === 'Saved' ? ` ${savedPlaces.length}` : ''}
              </AppText>
            </AppTouchableOpacity>
          ))}
        </AppView>

        {!weatherSheetExpanded && (
          <AppTouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`My saved places, ${savedPlaces.length} saved`}
            onPress={() => setShowSavedPlaces(true)}
            style={styles.savedPlacesButton}
          >
            <Feather name="bookmark" size={15} color="#0E3B2E" />
            <AppText style={styles.savedPlacesButtonText}>My saved places</AppText>
            <AppView style={styles.savedPlacesCount}>
              <AppText style={styles.savedPlacesCountText}>{savedPlaces.length}</AppText>
            </AppView>
          </AppTouchableOpacity>
        )}

        {!weatherSheetExpanded && <AppView style={styles.mapStyleControls}>
          <AppTouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Map style: ${selectedMapStyle.label}`}
            accessibilityState={{ expanded: showMapStylePicker }}
            onPress={() => setShowMapStylePicker((visible) => !visible)}
            style={styles.mapStyleButton}
          >
            <Feather name={selectedMapStyle.icon} size={16} color="#0E3B2E" />
            <AppText style={styles.mapStyleButtonText}>{selectedMapStyle.label}</AppText>
            <Feather name={showMapStylePicker ? 'chevron-up' : 'chevron-down'} size={15} color="#617169" />
          </AppTouchableOpacity>

          {showMapStylePicker && (
            <AppView style={styles.mapStyleMenu}>
              {MAP_STYLES.map((style) => (
                <AppTouchableOpacity
                  key={style.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedMapStyle.id === style.id }}
                  onPress={() => selectMapStyle(style)}
                  style={[
                    styles.mapStyleOption,
                    selectedMapStyle.id === style.id && styles.mapStyleOptionSelected,
                  ]}
                >
                  <AppView style={styles.mapStyleOptionIcon}>
                    <Feather name={style.icon} size={16} color={selectedMapStyle.id === style.id ? '#0E3B2E' : '#617169'} />
                  </AppView>
                  <AppView style={styles.mapStyleOptionCopy}>
                    <AppText style={styles.mapStyleOptionTitle}>{style.label}</AppText>
                    <AppText style={styles.mapStyleOptionSubtitle}>{style.subtitle}</AppText>
                  </AppView>
                  {selectedMapStyle.id === style.id && <Feather name="check" size={17} color="#16845B" />}
                </AppTouchableOpacity>
              ))}
              <AppView style={styles.overlayMenuSection}>
                <AppText style={styles.overlayMenuTitle}>Selected-site overlay</AppText>
                <AppView style={styles.overlayOptions}>
                  {MAP_OVERLAYS.map((overlay) => (
                    <AppTouchableOpacity
                      key={overlay.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: mapOverlayMode === overlay.id }}
                      onPress={() => chooseMapOverlay(overlay.id)}
                      style={[
                        styles.overlayOption,
                        mapOverlayMode === overlay.id && styles.overlayOptionSelected,
                      ]}
                    >
                      <AppText style={[
                        styles.overlayOptionText,
                        mapOverlayMode === overlay.id && styles.overlayOptionTextSelected,
                      ]}>{overlay.label}</AppText>
                    </AppTouchableOpacity>
                  ))}
                </AppView>
                <AppText style={styles.mapStyleFootnote}>Approximate 1 km site indicator, not a parcel boundary.</AppText>
              </AppView>
              <AppView style={styles.markerLegend}>
                <AppText style={styles.markerLegendTitle}>Map pins</AppText>
                <AppView style={styles.markerLegendItems}>
                  <AppText style={styles.markerLegendItem}><AppText style={styles.farmLegendDot}>●</AppText> Farms</AppText>
                  <AppText style={styles.markerLegendItem}><AppText style={styles.retailerLegendDot}>●</AppText> Retailers</AppText>
                  <AppText style={styles.markerLegendItem}><AppText style={styles.placeLegendDot}>●</AppText> Saved places</AppText>
                  <AppText style={styles.markerLegendItem}><AppText style={styles.currentLegendDot}>●</AppText> You</AppText>
                </AppView>
              </AppView>
              {mapRenderer === 'mapbox-raster' && (
                <AppText style={styles.mapStyleFootnote}>Terrain is shown as a map style; 3D terrain needs Mapbox GL support.</AppText>
              )}
            </AppView>
          )}
          {mapOverlayMode !== 'off' && selectedDirectoryItem && placeConditions && !showMapStylePicker && (
            <AppView style={styles.mapOverlayBadge}>
              <AppView style={[styles.mapOverlayDot, { backgroundColor: mapOverlayMode === 'rainfall' ? '#2684FF' : placeConditions.color }]} />
              <AppText style={styles.mapOverlayBadgeText}>
                {mapOverlayMode === 'rainfall'
                  ? `Rain chance · ${placeConditions.weather.rainProbability}%`
                  : `Pepper suitability · ${placeConditions.rating} (${placeConditions.score}/100)`}
              </AppText>
            </AppView>
          )}
        </AppView>}

        {activeRouteStep && routeSummary && !weatherSheetExpanded && (
          <AppView style={[styles.routeStepNavigator, { bottom: weatherSheetCollapsedHeight + 12 }]}>
            <AppView style={styles.routeStepNavigatorTop}>
              <AppView style={styles.routeStepNavigatorIcon}>
                <Feather
                  name={getManeuverIcon(activeRouteStep.maneuverModifier, activeRouteStep.maneuverType)}
                  size={16}
                  color="#1769D2"
                />
              </AppView>
              <AppView style={styles.routeStepNavigatorCopy}>
                <AppText style={styles.routeStepNavigatorCount}>
                  Step {activeRouteStepIndex + 1} of {routeSummary.steps.length}
                </AppText>
                <AppText style={styles.routeStepNavigatorHint}>Orange segment highlighted</AppText>
                <AppText numberOfLines={2} style={styles.routeStepNavigatorInstruction}>
                  {activeRouteStep.instruction}
                </AppText>
                {!!activeRouteStep.roadName && activeRouteStep.roadName !== activeRouteStep.instruction && (
                  <AppText numberOfLines={1} style={styles.routeStepNavigatorRoad}>{activeRouteStep.roadName}</AppText>
                )}
              </AppView>
              <AppView style={styles.routeStepNavigatorMetrics}>
                <AppText style={styles.routeStepNavigatorDistance}>{formatDistance(activeRouteStep.distance)}</AppText>
                <AppText style={styles.routeStepNavigatorDuration}>{formatDuration(activeRouteStep.duration)}</AppText>
              </AppView>
            </AppView>
            <AppView style={styles.routeStepNavigatorActions}>
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Previous route step"
                disabled={activeRouteStepIndex === 0}
                onPress={() => moveRouteStep(-1)}
                style={[styles.routeStepNavButton, activeRouteStepIndex === 0 && styles.routeStepNavButtonDisabled]}
              >
                <Feather name="arrow-left" size={15} color="#0E3B2E" />
                <AppText style={styles.routeStepNavButtonText}>Previous</AppText>
              </AppTouchableOpacity>
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Next route step"
                disabled={activeRouteStepIndex >= routeSummary.steps.length - 1}
                onPress={() => moveRouteStep(1)}
                style={[styles.routeStepNavButton, styles.routeStepNavButtonNext, activeRouteStepIndex >= routeSummary.steps.length - 1 && styles.routeStepNavButtonDisabled]}
              >
                <AppText style={styles.routeStepNavButtonNextText}>Next step</AppText>
                <Feather name="arrow-right" size={15} color="#FFFFFF" />
              </AppTouchableOpacity>
            </AppView>
          </AppView>
        )}

        {!weatherSheetExpanded && !activeRouteStep && selectedDirectoryItem && selectedDirectoryItem.type !== 'Current' && (
          <AppTouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Center map on selected place"
            style={[styles.locationButton, { bottom: weatherSheetCollapsedHeight + 66 }]}
            onPress={focusSelectedPlace}
          >
            <Feather name="target" size={20} color="#0E3B2E" />
          </AppTouchableOpacity>
        )}

        {!weatherSheetExpanded && !activeRouteStep && <AppTouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Show weather at my current location"
          style={[
            styles.locationButton,
            routeSummary && !selectedDirectoryItem && styles.locationButtonWithRoute,
            selectedDirectoryItem && { bottom: weatherSheetCollapsedHeight + 12 },
          ]}
          onPress={openCurrentLocationDetails}
        >
          <Feather name="crosshair" size={21} color="#0E3B2E" />
        </AppTouchableOpacity>}

        {(routing || routeSummary) && !selectedDirectoryItem && (
          <AppView style={styles.routeCard}>
            {routing ? (
              <>
                <ActivityIndicator size="small" color="#1769D2" />
                <AppText style={styles.routeLoadingText}>Finding the best driving route…</AppText>
              </>
            ) : (
              <>
                <AppView style={styles.routeIcon}>
                  <Feather name="navigation" size={18} color="#1769D2" />
                </AppView>

                <AppView style={styles.routeDetails}>
                  <AppText numberOfLines={1} style={styles.routeDestination}>{routeSummary.destination}</AppText>
                  <AppText style={styles.routeMetrics}>
                    {formatDistance(routeSummary.distance)} · {formatDuration(routeSummary.duration)} by car
                  </AppText>
                </AppView>

                <AppTouchableOpacity
                  accessibilityLabel="Clear route"
                  onPress={clearRoute}
                  style={styles.clearRouteButton}
                >
                  <Feather name="x" size={19} color="#617169" />
                </AppTouchableOpacity>
              </>
            )}
          </AppView>
        )}

        {selectedDirectoryItem && weatherSheetHeight > 0 && (
          <Animated.View
            style={[
              styles.weatherSheet,
              {
                height: weatherSheetHeight,
                transform: [{ translateY: weatherSheetY }],
              },
            ]}
          >
            <AppView style={styles.sheetDragRegion} {...weatherSheetPanResponder.panHandlers}>
              <AppView style={styles.sheetDragHandle} />
              <AppText style={styles.sheetDragHint}>
                {weatherSheetExpanded ? 'Drag down to collapse' : 'Swipe up for 24-hour and 7-day forecasts'}
              </AppText>
            </AppView>

            <AppView style={styles.sheetPlaceHeader}>
              <AppView style={[
                styles.placeTypeIcon,
                selectedDirectoryItem.type === 'Farms'
                  ? styles.farmIcon
                  : selectedDirectoryItem.type === 'Retailers'
                    ? styles.retailerIcon
                    : selectedDirectoryItem.type === 'Current'
                      ? styles.currentLocationIcon
                      : styles.searchPlaceIcon,
              ]}>
                <Feather
                  name={selectedDirectoryItem.type === 'Farms'
                    ? 'sun'
                    : selectedDirectoryItem.type === 'Retailers'
                      ? 'shopping-bag'
                      : selectedDirectoryItem.type === 'Current'
                        ? 'crosshair'
                        : 'map-pin'}
                  size={16}
                  color="#FFFFFF"
                />
              </AppView>
              <AppView style={styles.placeHeadingText}>
                <AppText numberOfLines={1} style={styles.placeName}>{selectedDirectoryItem.name}</AppText>
                <AppText numberOfLines={1} style={styles.placeType}>
                  {selectedDirectoryItem.type === 'Farms'
                    ? 'Farm'
                    : selectedDirectoryItem.type === 'Retailers'
                      ? 'Retailer'
                      : selectedDirectoryItem.type === 'Current'
                        ? 'Current location'
                        : 'Searched place'} · {selectedDirectoryItem.location}
                </AppText>
              </AppView>
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Refresh weather forecast"
                onPress={refreshSelectedWeather}
                disabled={refreshingWeather || loadingPlaceConditions}
                style={styles.sheetToggleButton}
              >
                {refreshingWeather
                  ? <ActivityIndicator size="small" color="#0E3B2E" />
                  : <Feather name="refresh-cw" size={16} color="#0E3B2E" />}
              </AppTouchableOpacity>
                    {selectedDirectoryItem.type !== 'Current' && (
                      <AppTouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Show current location weather"
                        onPress={openCurrentLocationDetails}
                        style={styles.sheetToggleButton}
                      >
                        <Feather name="crosshair" size={17} color="#0E3B2E" />
                      </AppTouchableOpacity>
                    )}
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={weatherSheetExpanded ? 'Collapse weather details' : 'Expand weather details'}
                onPress={() => snapWeatherSheet(!weatherSheetExpanded)}
                style={styles.sheetToggleButton}
              >
                <Feather name={weatherSheetExpanded ? 'chevron-down' : 'chevron-up'} size={22} color="#0E3B2E" />
              </AppTouchableOpacity>
              <AppTouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close place details"
                onPress={clearMapSelection}
                style={styles.placeCloseButton}
              >
                <Feather name="x" size={18} color="#617169" />
              </AppTouchableOpacity>
            </AppView>

            <AppView style={styles.sheetCompactWeather}>
              <MaterialCommunityIcons
                name={getForecastIcon(placeConditions?.weather.weatherCode)}
                size={30}
                color="#1769D2"
              />
              {loadingPlaceConditions ? (
                <ActivityIndicator size="small" color="#0E3B2E" />
              ) : placeConditions ? (
                <>
                  <AppText style={styles.sheetCompactTemp}>{placeConditions.weather.temp}°C</AppText>
                  <AppView style={styles.sheetCompactMeta}>
                    <AppText style={styles.sheetCompactCondition}>{placeConditions.weather.condition}</AppText>
                    <AppText style={styles.sheetCompactSubtext}>
                      {placeConditions.weather.humidity}% humidity · {placeConditions.rating} suitability
                      {liveLocation && selectedDirectoryItem.type !== 'Current'
                        ? ` · ${formatDistanceKm(getDistanceKm(
                          liveLocation.latitude,
                          liveLocation.longitude,
                          selectedDirectoryItem.latitude,
                          selectedDirectoryItem.longitude,
                        ))} away`
                        : ''}
                    </AppText>
                  </AppView>
                </>
              ) : (
                <AppText style={styles.sheetCompactCondition}>Loading local forecast…</AppText>
              )}
            </AppView>

            <AppView style={styles.sheetActions}>
              {selectedDirectoryItem.type === 'Current' ? (
                <AppTouchableOpacity style={styles.placeActionPrimary} onPress={openCurrentLocationDetails}>
                  <Feather name="crosshair" size={15} color="#FFFFFF" />
                  <AppText style={styles.placeActionPrimaryText}>Refresh current location</AppText>
                </AppTouchableOpacity>
              ) : (
                <AppTouchableOpacity style={styles.placeActionSecondary} onPress={toggleFavorite} disabled={savingPlace}>
                  <Feather name={isSelectedPlaceSaved ? 'check' : 'bookmark'} size={15} color="#0E3B2E" />
                  <AppText style={styles.placeActionSecondaryText}>
                    {isSelectedPlaceSaved
                      ? ['Farms', 'Retailers'].includes(selectedDirectoryItem.type)
                        ? 'Saved to account'
                        : 'Saved on device'
                      : 'Save place'}
                  </AppText>
                </AppTouchableOpacity>
              )}
            </AppView>

            {weatherSheetExpanded && (
              <ScrollView
                ref={weatherDetailsScrollRef}
                style={styles.sheetDetails}
                contentContainerStyle={styles.sheetDetailsContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {loadingPlaceConditions ? (
                  <AppView style={styles.sheetLoading}>
                    <ActivityIndicator size="large" color="#0E3B2E" />
                    <AppText style={styles.sheetLoadingText}>Loading local weather and forecasts…</AppText>
                  </AppView>
                ) : placeConditions ? (
                  <>
                    <AppView style={styles.locationSummaryCard}>
                      <AppView style={styles.locationSummaryIcon}>
                        <Feather name="map-pin" size={16} color="#0E3B2E" />
                      </AppView>
                      <AppView style={styles.locationSummaryCopy}>
                        <AppText style={styles.locationSummaryLabel}>Location</AppText>
                        <AppText numberOfLines={2} style={styles.locationSummaryAddress}>
                          {selectedDirectoryItem.address || selectedDirectoryItem.location}
                        </AppText>
                        <AppText style={styles.locationSummaryCoordinates}>
                          {selectedDirectoryItem.latitude.toFixed(4)}, {selectedDirectoryItem.longitude.toFixed(4)}
                        </AppText>
                      </AppView>
                      {liveLocation && selectedDirectoryItem.type !== 'Current' && (
                        <AppText style={styles.locationSummaryDistance}>
                          {formatDistanceKm(getDistanceKm(
                            liveLocation.latitude,
                            liveLocation.longitude,
                            selectedDirectoryItem.latitude,
                            selectedDirectoryItem.longitude,
                          ))}
                        </AppText>
                      )}
                    </AppView>

                    <AppTouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Jump to route details below the weather forecast"
                      onPress={scrollToRouteSection}
                      style={styles.routeBelowHint}
                    >
                      <AppView style={styles.routeBelowHintIcon}>
                        <Feather name="navigation" size={14} color="#1769D2" />
                      </AppView>
                      <AppView style={styles.routeBelowHintCopy}>
                        <AppText style={styles.routeBelowHintTitle}>Route details are below</AppText>
                        <AppText style={styles.routeBelowHintText}>Weather and forecasts come first. Tap to jump to directions.</AppText>
                      </AppView>
                      <Feather name="arrow-down" size={16} color="#1769D2" />
                    </AppTouchableOpacity>

                    <LinearGradient
                      colors={['#123A2D', '#1B4D3E', '#2E6B57']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.weatherHero}
                    >
                      <AppView style={styles.weatherHeroTop}>
                        <MaterialCommunityIcons
                          name={getForecastIcon(placeConditions.weather.weatherCode)}
                          size={48}
                          color="#FFFFFF"
                        />
                        <AppView style={styles.weatherHeroMain}>
                          <AppText style={styles.weatherHeroLabel}>Weather now · forecast</AppText>
                          <AppText style={styles.weatherHeroTemp}>{placeConditions.weather.temp}°C</AppText>
                          <AppText style={styles.weatherHeroCondition}>{placeConditions.weather.condition}</AppText>
                        </AppView>
                        <AppView style={styles.weatherHeroRange}>
                          <AppText style={styles.weatherHeroRangeText}>H: {placeConditions.weather.maxTemp}°</AppText>
                          <AppText style={styles.weatherHeroRangeText}>L: {placeConditions.weather.minTemp}°</AppText>
                        </AppView>
                      </AppView>
                      <AppText style={styles.weatherHeroCaption}>{selectedDirectoryItem.specialty}</AppText>
                      <AppText style={styles.weatherFreshness}>
                        {placeConditions.weather.source || 'Weather forecast'} · {formatWeatherUpdate(placeConditions.weather.updatedAt)}
                      </AppText>
                      {placeConditions.weather.isFallback && (
                        <AppText style={styles.weatherFallbackNotice}>
                          {placeConditions.weather.errorMessage || 'Offline or estimated data; not live conditions.'}
                        </AppText>
                      )}
                    </LinearGradient>

                    <AppView style={styles.weatherMetricGrid}>
                      {[
                        { icon: 'water-percent', label: 'Humidity', value: `${placeConditions.weather.humidity}%` },
                        { icon: 'weather-windy', label: 'Wind', value: `${placeConditions.weather.windSpeed} km/h` },
                        { icon: 'weather-rainy', label: 'Rain chance', value: `${placeConditions.weather.rainProbability}%` },
                        { icon: 'water-opacity', label: 'Soil moisture', value: `${Number(placeConditions.weather.soilMoisture).toFixed(1)}%` },
                      ].map((metric) => (
                        <AppView key={metric.label} style={styles.weatherMetricCard}>
                          <MaterialCommunityIcons name={metric.icon} size={19} color="#1B4D3E" />
                          <AppText style={styles.weatherMetricValue}>{metric.value}</AppText>
                          <AppText style={styles.weatherMetricLabel}>{metric.label}</AppText>
                        </AppView>
                      ))}
                    </AppView>

                    <AppView style={styles.forecastSection}>
                      <AppView style={styles.forecastHeading}>
                        <AppText style={styles.forecastTitle}>Next 24 hours</AppText>
                        <AppText style={styles.forecastSubtitle}>Hourly temperature and rain chance</AppText>
                      </AppView>
                      {placeConditions.weather.hourly?.length ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          {placeConditions.weather.hourly.map((hour, index) => (
                            <AppView key={`${hour.time}-${index}`} style={styles.hourForecastCard}>
                              <AppText style={styles.hourForecastTime}>{hour.time}</AppText>
                              <MaterialCommunityIcons name={getForecastIcon(hour.weatherCode)} size={21} color="#1B4D3E" />
                              <AppText style={styles.hourForecastTemp}>{hour.temp}°</AppText>
                              <AppText style={styles.hourForecastRain}>{hour.rainProbability}% rain</AppText>
                            </AppView>
                          ))}
                        </ScrollView>
                      ) : (
                        <AppText style={styles.forecastEmpty}>Hourly forecast is currently unavailable.</AppText>
                      )}
                    </AppView>

                    <AppView style={styles.forecastSection}>
                      <AppView style={styles.forecastHeading}>
                        <AppText style={styles.forecastTitle}>7-day forecast</AppText>
                        <AppText style={styles.forecastSubtitle}>Daily outlook for farm planning</AppText>
                      </AppView>
                      {placeConditions.weather.daily?.length ? placeConditions.weather.daily.map((day, index) => (
                        <AppView key={`${day.date}-${index}`} style={styles.dayForecastRow}>
                          <AppText style={styles.dayForecastDate}>{day.date}</AppText>
                          <MaterialCommunityIcons name={getForecastIcon(day.weatherCode)} size={20} color="#1B4D3E" />
                          <AppText style={styles.dayForecastTemps}>{day.maxTemp}° / {day.minTemp}°</AppText>
                          <AppText style={styles.dayForecastRain}>{day.rainProbability}% rain</AppText>
                        </AppView>
                      )) : (
                        <AppText style={styles.forecastEmpty}>Daily forecast is currently unavailable.</AppText>
                      )}
                    </AppView>

                    <AppView style={styles.suitabilityPanel}>
                      <AppView style={styles.suitabilityPanelHeader}>
                        <AppView>
                          <AppText style={styles.suitabilityPanelTitle}>Black pepper suitability</AppText>
                          <AppText style={styles.suitabilityPanelSubtitle}>Based on weather and elevation</AppText>
                        </AppView>
                        <AppView style={[styles.suitabilityPanelBadge, { backgroundColor: placeConditions.color }]}>
                          <AppText style={styles.suitabilityPanelBadgeText}>{placeConditions.rating}</AppText>
                        </AppView>
                      </AppView>
                      <AppText style={[styles.suitabilityPanelScore, { color: placeConditions.color }]}>
                        {placeConditions.score}<AppText style={styles.suitabilityPanelOutOf}> / 100</AppText>
                      </AppText>
                      <AppText style={styles.suitabilityPanelDescription}>{placeConditions.description}</AppText>
                      <AppText style={styles.suitabilityPanelElevation}>Elevation: {Math.round(placeConditions.elevation)} m</AppText>
                    </AppView>

                    {!!placeConditions.recommendations?.length && (
                      <AppView style={styles.recommendationSection}>
                        <AppText style={styles.forecastTitle}>Farming recommendations</AppText>
                        {placeConditions.recommendations.map((recommendation, index) => (
                          <AppView key={`${recommendation.title}-${index}`} style={styles.recommendationRow}>
                            <AppView style={styles.recommendationBullet} />
                            <AppView style={styles.recommendationCopy}>
                              <AppText style={styles.recommendationTitle}>{recommendation.title}</AppText>
                              <AppText style={styles.recommendationMessage}>{recommendation.message}</AppText>
                            </AppView>
                          </AppView>
                        ))}
                      </AppView>
                    )}
                  </>
                ) : (
                  <AppView style={styles.sheetLoading}>
                    <Feather name="cloud-off" size={24} color="#617169" />
                    <AppText style={styles.sheetLoadingText}>Pepper growing conditions are unavailable right now.</AppText>
                  </AppView>
                )}

                <AppView
                  style={styles.routeSectionDivider}
                  onLayout={(event) => {
                    const nextY = event.nativeEvent.layout.y;
                    setRouteSectionY((currentY) => Math.abs(currentY - nextY) > 1 ? nextY : currentY);
                  }}
                >
                  <AppView style={styles.routeSectionDividerLine} />
                  <AppView style={styles.routeSectionHeading}>
                    <Feather name="navigation" size={16} color="#1769D2" />
                    <AppText style={styles.routeSectionHeadingText}>Route</AppText>
                  </AppView>
                  <AppText style={styles.routeSectionSubtitle}>Directions are secondary to this location’s weather and growing conditions.</AppText>
                </AppView>

                {routeSummary ? (
                  <AppView style={styles.routeDetailsSection}>
                    <AppView style={styles.routeDetailsTopRow}>
                      <AppView style={styles.routeDetailsTitleGroup}>
                        <AppView style={styles.routeDetailsIcon}>
                          <Feather name="navigation" size={16} color="#1769D2" />
                        </AppView>
                        <AppView style={styles.routeDetailsTitleCopy}>
                          <AppText style={styles.routeDetailsTitle}>Driving route</AppText>
                          <AppText style={styles.routeDetailsSubtitle}>
                            {formatDistance(routeSummary.distance)} · {formatDuration(routeSummary.duration)} · {routeSummary.steps?.length || 0} steps
                          </AppText>
                        </AppView>
                      </AppView>
                      <AppTouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={routeDetailsExpanded ? 'Hide detailed route' : 'Show detailed route'}
                        accessibilityState={{ expanded: routeDetailsExpanded }}
                        onPress={() => setRouteDetailsExpanded((expanded) => !expanded)}
                        style={styles.routeDetailsButton}
                      >
                        <AppText style={styles.routeDetailsButtonText}>{routeDetailsExpanded ? 'Hide' : 'Route details'}</AppText>
                        <Feather name={routeDetailsExpanded ? 'chevron-up' : 'chevron-down'} size={16} color="#FFFFFF" />
                      </AppTouchableOpacity>
                    </AppView>

                    {routeDetailsExpanded && (
                      <AppView style={styles.routeStepsList}>
                        <AppView style={styles.routeEndpointRow}>
                          <AppView style={styles.routeOriginDot} />
                          <AppText style={styles.routeEndpointText}>Your current location</AppText>
                          <AppText style={styles.routeEndpointCaption}>Start</AppText>
                        </AppView>
                        {routeSummary.steps?.length ? routeSummary.steps.map((step, index) => (
                          <AppTouchableOpacity
                            key={`${index}-${step.instruction}`}
                            accessibilityRole="button"
                            accessibilityLabel={`Show route step ${index + 1}: ${step.instruction}`}
                            accessibilityState={{ selected: activeRouteStepIndex === index }}
                            onPress={() => focusRouteStep(index)}
                            style={[
                              styles.routeStepRow,
                              activeRouteStepIndex === index && styles.routeStepRowActive,
                            ]}
                          >
                            <AppView style={styles.routeStepIconWrap}>
                              <Feather
                                name={getManeuverIcon(step.maneuverModifier, step.maneuverType)}
                                size={15}
                                color="#1769D2"
                              />
                            </AppView>
                            <AppView style={styles.routeStepCopy}>
                              <AppText style={styles.routeStepInstruction}>{step.instruction}</AppText>
                              {!!step.roadName && step.roadName !== step.instruction && (
                                <AppText numberOfLines={1} style={styles.routeStepRoad}>{step.roadName}</AppText>
                              )}
                            </AppView>
                            <AppView style={styles.routeStepMetrics}>
                              <AppText style={styles.routeStepDistance}>{formatDistance(step.distance)}</AppText>
                              <AppText style={styles.routeStepDuration}>{formatDuration(step.duration)}</AppText>
                            </AppView>
                          </AppTouchableOpacity>
                        )) : (
                          <AppText style={styles.routeStepsEmpty}>Turn-by-turn steps are not available for this route.</AppText>
                        )}
                        <AppView style={styles.routeEndpointRow}>
                          <AppView style={styles.routeDestinationDot} />
                          <AppText numberOfLines={1} style={styles.routeEndpointText}>{routeSummary.destination}</AppText>
                          <AppText style={styles.routeEndpointCaption}>Destination</AppText>
                        </AppView>
                        <AppTouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel="Start step-by-step route view"
                          onPress={showRouteOnMap}
                          style={styles.showRouteOnMapButton}
                        >
                          <Feather name="map" size={16} color="#FFFFFF" />
                          <AppText style={styles.showRouteOnMapButtonText}>Start step-by-step view</AppText>
                        </AppTouchableOpacity>
                        {!!routeDisplayError && (
                          <AppText style={styles.routeDisplayError}>{routeDisplayError}</AppText>
                        )}
                      </AppView>
                    )}
                  </AppView>
                ) : routing ? (
                  <AppView style={styles.routeLoadingPanel}>
                    <ActivityIndicator size="small" color="#1769D2" />
                    <AppText style={styles.routeLoadingPanelText}>Preparing directions…</AppText>
                  </AppView>
                ) : (
                  <AppTouchableOpacity
                    accessibilityRole="button"
                    disabled={selectedDirectoryItem.type === 'Current'}
                    onPress={() => calculateRoute(selectedDirectoryItem.longitude, selectedDirectoryItem.latitude, selectedDirectoryItem.name)}
                    style={[
                      styles.routeStartButton,
                      selectedDirectoryItem.type === 'Current' && styles.routeStartButtonDisabled,
                    ]}
                  >
                    <Feather name="navigation" size={16} color="#FFFFFF" />
                    <AppText style={styles.routeStartButtonText}>
                      {selectedDirectoryItem.type === 'Current' ? 'Select a destination to get directions' : 'Get directions to this place'}
                    </AppText>
                  </AppTouchableOpacity>
                )}

                {!!routeError && (
                  <AppView style={styles.routeErrorNotice}>
                    <AppText style={styles.routeErrorText}>{routeError}</AppText>
                    <AppTouchableOpacity
                      accessibilityRole="button"
                      onPress={() => {
                        const destination = routeDestinationRef.current;
                        if (destination) calculateRoute(destination.longitude, destination.latitude, destination.name);
                      }}
                      style={styles.searchRetryButton}
                    >
                      <AppText style={styles.searchRetryText}>Retry</AppText>
                    </AppTouchableOpacity>
                  </AppView>
                )}
              </ScrollView>
            )}
          </Animated.View>
        )}
      </AppView>

      <AppView style={styles.footer}>
        <Feather name="info" size={16} color="#5A6B63" />
        <AppText style={styles.footerText}>
          {locationStatus} · {selectedMapStyle.label} · {mapRenderer === 'mapbox-raster' ? 'raster map' : 'Mapbox GL'}
        </AppText>
      </AppView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F7F4',
  },
  header: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#DDE7E1',
  },
  headerTitleGroup: {
    flex: 1,
  },
  headerGuideButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#EAF4EF',
  },
  headerGuideButtonText: {
    color: '#0E3B2E',
    fontSize: 11,
    fontWeight: '800',
  },
  mapGuideOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  mapGuideBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8, 24, 18, 0.52)',
  },
  mapGuideCard: {
    width: '100%',
    maxHeight: '88%',
    alignSelf: 'center',
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    elevation: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 7 },
  },
  mapGuideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E1EAE5',
  },
  mapGuideHeaderIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#EAF4EF',
  },
  mapGuideHeaderCopy: {
    flex: 1,
  },
  mapGuideTitle: {
    color: '#0E3B2E',
    fontSize: 17,
    fontWeight: '800',
  },
  mapGuideSubtitle: {
    marginTop: 2,
    color: '#718078',
    fontSize: 11,
  },
  mapGuideClose: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#F2F6F3',
  },
  mapGuideList: {
    flexShrink: 1,
    marginTop: 5,
  },
  mapGuideRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E9EFEB',
  },
  mapGuideRowIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#EDF4FC',
  },
  mapGuideRowCopy: {
    flex: 1,
  },
  mapGuideRowTitle: {
    color: '#18392E',
    fontSize: 12,
    fontWeight: '800',
  },
  mapGuideRowDetail: {
    marginTop: 3,
    color: '#617169',
    fontSize: 10,
    lineHeight: 15,
  },
  mapGuideDoneButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 13,
    borderRadius: 11,
    backgroundColor: '#0E3B2E',
  },
  mapGuideDoneButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  savedPlacesOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingBottom: 18,
  },
  savedPlacesBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8, 24, 18, 0.5)',
  },
  savedPlacesSheet: {
    maxHeight: '75%',
    minHeight: 230,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    elevation: 16,
  },
  savedPlacesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingBottom: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E1EAE5',
  },
  savedPlacesHeaderIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#EAF4EF',
  },
  savedPlacesHeaderCopy: {
    flex: 1,
  },
  savedPlacesTitle: {
    color: '#0E3B2E',
    fontSize: 17,
    fontWeight: '800',
  },
  savedPlacesSubtitle: {
    marginTop: 3,
    color: '#718078',
    fontSize: 11,
  },
  savedPlacesClose: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#F2F6F3',
  },
  savedPlacesList: {
    paddingTop: 5,
    paddingBottom: 10,
  },
  savedPlaceRow: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E9EFEB',
  },
  savedPlaceIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#EAF4EF',
  },
  savedPlaceRetailerIcon: {
    backgroundColor: '#FFF2DD',
  },
  savedPlaceSearchIcon: {
    backgroundColor: '#EDF4FC',
  },
  savedPlaceCopy: {
    flex: 1,
  },
  savedPlaceName: {
    color: '#18392E',
    fontSize: 13,
    fontWeight: '800',
  },
  savedPlaceAddress: {
    marginTop: 3,
    color: '#617169',
    fontSize: 11,
  },
  savedPlaceStorage: {
    marginTop: 4,
    color: '#829087',
    fontSize: 10,
  },
  savedPlacesEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 24,
  },
  savedPlacesEmptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#F2F6F3',
  },
  savedPlacesEmptyTitle: {
    marginTop: 12,
    color: '#18392E',
    fontSize: 14,
    fontWeight: '800',
  },
  savedPlacesEmptyText: {
    marginTop: 6,
    color: '#718078',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF4EF',
  },
  title: {
    color: '#0E3B2E',
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: '#5A6B63',
    fontSize: 12,
    marginTop: 2,
  },
  map: {
    flex: 1,
    overflow: 'hidden',
  },
  webView: {
    flex: 1,
    backgroundColor: '#F3F7F4',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F7F4',
  },
  mapError: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
    backgroundColor: '#F3F7F4',
  },
  mapErrorText: {
    color: '#7A271A',
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#0E3B2E',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  mapStatusBanner: {
    position: 'absolute',
    top: 158,
    left: 12,
    right: 12,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FFF7E8',
    elevation: 4,
    zIndex: 4,
  },
  mapStatusText: {
    flex: 1,
    color: '#72520E',
    fontSize: 11,
  },
  mapTapInstruction: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#10281F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  mapTapInstructionText: {
    flex: 1,
    color: '#18392E',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15,
  },
  savedPlacesButton: {
    position: 'absolute',
    top: 164,
    left: 12,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    zIndex: 2,
  },
  savedPlacesButtonText: {
    color: '#18392E',
    fontSize: 11,
    fontWeight: '800',
  },
  savedPlacesCount: {
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: '#EAF4EF',
  },
  savedPlacesCountText: {
    color: '#0E3B2E',
    fontSize: 10,
    fontWeight: '800',
  },
  searchContainer: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 62,
    zIndex: 2,
  },
  directoryFilters: {
    position: 'absolute',
    top: 72,
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 7,
    zIndex: 1,
  },
  filterChip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    elevation: 3,
  },
  filterChipActive: {
    backgroundColor: '#0E3B2E',
  },
  filterChipText: {
    color: '#3E554A',
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  mapStyleControls: {
    position: 'absolute',
    top: 116,
    left: 12,
    zIndex: 30,
  },
  mapStyleButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#12352A',
    shadowOpacity: 0.15,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
  },
  mapStyleButtonText: {
    color: '#18392E',
    fontSize: 12,
    fontWeight: '700',
  },
  mapStyleMenu: {
    width: 220,
    marginTop: 6,
    padding: 6,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    elevation: 8,
    shadowColor: '#12352A',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  overlayMenuSection: {
    marginTop: 5,
    paddingHorizontal: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2ECE6',
  },
  overlayMenuTitle: {
    marginBottom: 7,
    color: '#18392E',
    fontSize: 11,
    fontWeight: '800',
  },
  overlayOptions: {
    flexDirection: 'row',
    gap: 4,
  },
  overlayOption: {
    flex: 1,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#F2F6F3',
  },
  overlayOptionSelected: {
    backgroundColor: '#DDEFE5',
  },
  overlayOptionText: {
    color: '#52665B',
    fontSize: 9,
    fontWeight: '700',
  },
  overlayOptionTextSelected: {
    color: '#0E3B2E',
  },
  mapOverlayBadge: {
    position: 'absolute',
    top: 47,
    left: 0,
    maxWidth: 270,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#12352A',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  mapOverlayDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  mapOverlayBadgeText: {
    flexShrink: 1,
    color: '#18392E',
    fontSize: 10,
    fontWeight: '700',
  },
  markerLegend: {
    marginTop: 8,
    paddingHorizontal: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2ECE6',
  },
  markerLegendTitle: {
    marginBottom: 5,
    color: '#18392E',
    fontSize: 10,
    fontWeight: '800',
  },
  markerLegendItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 10,
    rowGap: 5,
  },
  markerLegendItem: {
    color: '#52665B',
    fontSize: 9,
    fontWeight: '600',
  },
  farmLegendDot: { color: '#16845B' },
  retailerLegendDot: { color: '#D97706' },
  placeLegendDot: { color: '#6856C9' },
  currentLegendDot: { color: '#1687F8' },
  mapStyleOption: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  mapStyleOptionSelected: {
    backgroundColor: '#EAF4EF',
  },
  mapStyleOptionIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#F2F6F3',
  },
  mapStyleOptionCopy: {
    flex: 1,
  },
  mapStyleOptionTitle: {
    color: '#18392E',
    fontSize: 12,
    fontWeight: '700',
  },
  mapStyleOptionSubtitle: {
    marginTop: 2,
    color: '#718078',
    fontSize: 10,
  },
  mapStyleFootnote: {
    paddingHorizontal: 8,
    paddingVertical: 7,
    color: '#718078',
    fontSize: 9,
    lineHeight: 13,
  },
  searchBox: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#12352A',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  searchInput: {
    flex: 1,
    minHeight: 48,
    color: '#18392E',
    fontSize: 14,
  },
  suggestions: {
    maxHeight: 250,
    marginTop: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    elevation: 5,
  },
  suggestion: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#DDE7E1',
  },
  suggestionText: {
    flex: 1,
    paddingVertical: 10,
    color: '#18392E',
    fontSize: 13,
  },
  searchError: {
    flex: 1,
    paddingVertical: 12,
    color: '#7A5147',
    fontSize: 13,
  },
  searchErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchRetryButton: {
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#EAF4EF',
  },
  searchRetryText: {
    color: '#0E3B2E',
    fontSize: 11,
    fontWeight: '800',
  },
  locationButton: {
    position: 'absolute',
    right: 12,
    bottom: 66,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    elevation: 4,
    shadowColor: '#12352A',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  locationButtonWithRoute: {
    bottom: 104,
  },
  routeCard: {
    position: 'absolute',
    left: 12,
    right: 68,
    bottom: 16,
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    elevation: 5,
    shadowColor: '#12352A',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  placeCard: {
    position: 'absolute',
    left: 12,
    right: 68,
    bottom: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    elevation: 5,
    shadowColor: '#12352A',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  placeCardAboveRoute: {
    bottom: 92,
  },
  weatherSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    elevation: 20,
    shadowColor: '#10281F',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  sheetDragRegion: {
    minHeight: 29,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 5,
  },
  sheetDragHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD6D0',
  },
  sheetDragHint: {
    marginTop: 3,
    color: '#829087',
    fontSize: 9,
    fontWeight: '600',
  },
  sheetPlaceHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  sheetToggleButton: {
    width: 32,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#EAF4EF',
  },
  sheetCompactWeather: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  sheetCompactTemp: {
    color: '#18392E',
    fontSize: 22,
    fontWeight: '800',
  },
  sheetCompactMeta: {
    flex: 1,
  },
  sheetCompactCondition: {
    color: '#18392E',
    fontSize: 12,
    fontWeight: '700',
  },
  sheetCompactSubtext: {
    marginTop: 2,
    color: '#617169',
    fontSize: 10,
  },
  weatherFreshness: {
    marginTop: 5,
    color: '#D6F5E0',
    fontSize: 10,
  },
  weatherFallbackNotice: {
    marginTop: 6,
    color: '#FFE0A8',
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
  },
  routeErrorNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#FFF2E8',
  },
  routeErrorText: {
    flex: 1,
    paddingVertical: 9,
    color: '#7A3D22',
    fontSize: 10,
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 5,
    paddingBottom: 11,
  },
  sheetDetails: {
    flex: 1,
  },
  sheetDetailsContent: {
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 32,
  },
  sheetRouteSummary: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#EAF2FF',
  },
  routeDetailsSection: {
    marginBottom: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: '#DDE8F2',
    borderRadius: 14,
    backgroundColor: '#F7FAFD',
  },
  routeDetailsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeDetailsTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeDetailsIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#E5F0FF',
  },
  routeDetailsTitleCopy: {
    flex: 1,
  },
  routeDetailsTitle: {
    color: '#18392E',
    fontSize: 12,
    fontWeight: '800',
  },
  routeDetailsSubtitle: {
    marginTop: 3,
    color: '#617169',
    fontSize: 10,
  },
  routeDetailsButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: 9,
    backgroundColor: '#1769D2',
  },
  routeDetailsButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  routeStepsList: {
    marginTop: 10,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#DDE8F2',
  },
  routeEndpointRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  routeOriginDot: {
    width: 12,
    height: 12,
    marginHorizontal: 3,
    borderWidth: 3,
    borderColor: '#16845B',
    borderRadius: 6,
  },
  routeDestinationDot: {
    width: 12,
    height: 12,
    marginHorizontal: 3,
    borderRadius: 3,
    backgroundColor: '#D64545',
  },
  routeEndpointText: {
    flex: 1,
    color: '#314A3F',
    fontSize: 11,
    fontWeight: '800',
  },
  routeEndpointCaption: {
    color: '#718078',
    fontSize: 9,
  },
  routeStepRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5EDF4',
  },
  routeStepRowActive: {
    marginHorizontal: -5,
    paddingHorizontal: 5,
    borderRadius: 9,
    backgroundColor: '#EAF2FF',
  },
  routeStepIconWrap: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#E5F0FF',
  },
  routeStepCopy: {
    flex: 1,
  },
  routeStepInstruction: {
    color: '#314A3F',
    fontSize: 11,
    fontWeight: '700',
  },
  routeStepRoad: {
    marginTop: 2,
    color: '#718078',
    fontSize: 9,
  },
  routeStepMetrics: {
    alignItems: 'flex-end',
  },
  routeStepDistance: {
    color: '#314A3F',
    fontSize: 10,
    fontWeight: '800',
  },
  routeStepDuration: {
    marginTop: 2,
    color: '#718078',
    fontSize: 9,
  },
  routeStepsEmpty: {
    paddingVertical: 12,
    color: '#718078',
    fontSize: 11,
  },
  routeDisplayError: {
    marginTop: 7,
    color: '#9B2C2C',
    fontSize: 10,
    textAlign: 'center',
  },
  sheetRouteText: {
    flex: 1,
    color: '#285078',
    fontSize: 11,
    fontWeight: '700',
  },
  sheetLoading: {
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  sheetLoadingText: {
    color: '#617169',
    fontSize: 12,
    textAlign: 'center',
  },
  weatherHero: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 16,
  },
  locationSummaryCard: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 11,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDE8E2',
    backgroundColor: '#F7FAF8',
  },
  locationSummaryIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#EAF4EF',
  },
  locationSummaryCopy: {
    flex: 1,
  },
  locationSummaryLabel: {
    color: '#718078',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  locationSummaryAddress: {
    marginTop: 2,
    color: '#18392E',
    fontSize: 11,
    fontWeight: '700',
  },
  locationSummaryCoordinates: {
    marginTop: 2,
    color: '#718078',
    fontSize: 9,
  },
  locationSummaryDistance: {
    color: '#1769D2',
    fontSize: 10,
    fontWeight: '800',
  },
  routeBelowHint: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#D8E7F5',
    backgroundColor: '#F3F8FD',
  },
  routeBelowHintIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#E3F0FF',
  },
  routeBelowHintCopy: {
    flex: 1,
  },
  routeBelowHintTitle: {
    color: '#234B70',
    fontSize: 10,
    fontWeight: '800',
  },
  routeBelowHintText: {
    marginTop: 2,
    color: '#61788A',
    fontSize: 9,
    lineHeight: 13,
  },
  weatherHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  weatherHeroMain: {
    flex: 1,
  },
  weatherHeroLabel: {
    color: '#D6F5E0',
    fontSize: 11,
    fontWeight: '600',
  },
  weatherHeroTemp: {
    color: '#FFFFFF',
    fontSize: 29,
    fontWeight: '800',
  },
  weatherHeroCondition: {
    color: '#E7F4EC',
    fontSize: 12,
  },
  weatherHeroRange: {
    gap: 5,
  },
  weatherHeroRangeText: {
    color: '#E7F4EC',
    fontSize: 11,
    fontWeight: '700',
  },
  weatherHeroCaption: {
    marginTop: 12,
    paddingTop: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.25)',
    color: '#D6F5E0',
    fontSize: 11,
  },
  weatherMetricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  weatherMetricCard: {
    flexGrow: 1,
    flexBasis: '47%',
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#F2F7F4',
  },
  weatherMetricValue: {
    marginTop: 2,
    color: '#18392E',
    fontSize: 14,
    fontWeight: '800',
  },
  weatherMetricLabel: {
    marginTop: 1,
    color: '#617169',
    fontSize: 10,
  },
  forecastSection: {
    marginBottom: 18,
  },
  forecastHeading: {
    marginBottom: 10,
  },
  forecastTitle: {
    color: '#18392E',
    fontSize: 15,
    fontWeight: '800',
  },
  forecastSubtitle: {
    marginTop: 2,
    color: '#718078',
    fontSize: 10,
  },
  hourForecastCard: {
    width: 76,
    minHeight: 107,
    alignItems: 'center',
    justifyContent: 'space-around',
    marginRight: 8,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2ECE6',
    backgroundColor: '#F8FBF9',
  },
  hourForecastTime: {
    color: '#617169',
    fontSize: 10,
    fontWeight: '600',
  },
  hourForecastTemp: {
    color: '#18392E',
    fontSize: 15,
    fontWeight: '800',
  },
  hourForecastRain: {
    color: '#1769D2',
    fontSize: 9,
  },
  dayForecastRow: {
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E4ECE7',
  },
  dayForecastDate: {
    flex: 1,
    color: '#314A3F',
    fontSize: 11,
    fontWeight: '700',
  },
  dayForecastTemps: {
    width: 68,
    color: '#314A3F',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'right',
  },
  dayForecastRain: {
    width: 62,
    color: '#1769D2',
    fontSize: 10,
    textAlign: 'right',
  },
  forecastEmpty: {
    paddingVertical: 12,
    color: '#718078',
    fontSize: 11,
  },
  suitabilityPanel: {
    marginBottom: 18,
    padding: 14,
    borderRadius: 14,
    borderLeftWidth: 4,
    borderLeftColor: '#1F8A70',
    backgroundColor: '#F2F7F4',
  },
  suitabilityPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  suitabilityPanelTitle: {
    color: '#18392E',
    fontSize: 13,
    fontWeight: '800',
  },
  suitabilityPanelSubtitle: {
    marginTop: 2,
    color: '#718078',
    fontSize: 10,
  },
  suitabilityPanelBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  suitabilityPanelBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  suitabilityPanelScore: {
    marginTop: 8,
    fontSize: 26,
    fontWeight: '800',
  },
  suitabilityPanelOutOf: {
    color: '#718078',
    fontSize: 13,
    fontWeight: '600',
  },
  suitabilityPanelDescription: {
    color: '#50645A',
    fontSize: 11,
  },
  suitabilityPanelElevation: {
    marginTop: 6,
    color: '#718078',
    fontSize: 10,
  },
  recommendationSection: {
    marginBottom: 8,
  },
  recommendationRow: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 10,
    padding: 11,
    borderRadius: 11,
    backgroundColor: '#F8FBF9',
  },
  recommendationBullet: {
    width: 8,
    height: 8,
    marginTop: 4,
    borderRadius: 4,
    backgroundColor: '#16845B',
  },
  recommendationCopy: {
    flex: 1,
  },
  recommendationTitle: {
    color: '#18392E',
    fontSize: 11,
    fontWeight: '800',
  },
  recommendationMessage: {
    marginTop: 3,
    color: '#617169',
    fontSize: 10,
    lineHeight: 15,
  },
  routeSectionDivider: {
    marginTop: 8,
    marginBottom: 12,
    paddingTop: 12,
    borderTopWidth: 2,
    borderTopColor: '#E3EBF2',
  },
  routeSectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  routeSectionHeadingText: {
    color: '#18392E',
    fontSize: 15,
    fontWeight: '800',
  },
  routeSectionSubtitle: {
    marginTop: 3,
    color: '#718078',
    fontSize: 10,
  },
  routeLoadingPanel: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F4F8FC',
  },
  routeLoadingPanelText: {
    color: '#52665B',
    fontSize: 11,
    fontWeight: '600',
  },
  routeStartButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: '#1769D2',
  },
  routeStartButtonDisabled: {
    backgroundColor: '#AAB8C5',
  },
  routeStartButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  placeHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  placeTypeIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  farmIcon: { backgroundColor: '#16845B' },
  retailerIcon: { backgroundColor: '#D97706' },
  searchPlaceIcon: { backgroundColor: '#6856C9' },
  currentLocationIcon: { backgroundColor: '#1687F8' },
  placeHeadingText: { flex: 1 },
  placeName: {
    color: '#18392E',
    fontSize: 13,
    fontWeight: '700',
  },
  placeType: {
    marginTop: 2,
    color: '#617169',
    fontSize: 10,
  },
  placeCloseButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeSpecialty: {
    marginTop: 7,
    color: '#50645A',
    fontSize: 11,
  },
  placeConditionRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  placeConditionText: {
    color: '#496056',
    fontSize: 10,
    fontWeight: '600',
  },
  placeActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  placeActionSecondary: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    backgroundColor: '#EAF4EF',
  },
  placeActionSecondaryText: {
    color: '#0E3B2E',
    fontSize: 11,
    fontWeight: '700',
  },
  placeActionPrimary: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
    backgroundColor: '#1769D2',
  },
  disabledAction: {
    opacity: 0.7,
  },
  placeActionPrimaryText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  showRouteOnMapButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    borderRadius: 10,
    backgroundColor: '#1769D2',
  },
  showRouteOnMapButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  routeStepNavigator: {
    position: 'absolute',
    left: 12,
    right: 12,
    padding: 11,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    elevation: 10,
    shadowColor: '#10281F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    zIndex: 12,
  },
  routeStepNavigatorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  routeStepNavigatorIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: '#E5F0FF',
  },
  routeStepNavigatorCopy: {
    flex: 1,
  },
  routeStepNavigatorCount: {
    color: '#1769D2',
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  routeStepNavigatorHint: {
    marginTop: 2,
    color: '#718078',
    fontSize: 9,
  },
  routeStepNavigatorInstruction: {
    marginTop: 2,
    color: '#18392E',
    fontSize: 12,
    fontWeight: '800',
  },
  routeStepNavigatorRoad: {
    marginTop: 2,
    color: '#718078',
    fontSize: 9,
  },
  routeStepNavigatorMetrics: {
    alignItems: 'flex-end',
  },
  routeStepNavigatorDistance: {
    color: '#314A3F',
    fontSize: 11,
    fontWeight: '800',
  },
  routeStepNavigatorDuration: {
    marginTop: 2,
    color: '#718078',
    fontSize: 9,
  },
  routeStepNavigatorActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 9,
  },
  routeStepNavButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: '#EAF4EF',
  },
  routeStepNavButtonNext: {
    backgroundColor: '#1769D2',
  },
  routeStepNavButtonDisabled: {
    opacity: 0.45,
  },
  routeStepNavButtonText: {
    color: '#0E3B2E',
    fontSize: 10,
    fontWeight: '800',
  },
  routeStepNavButtonNextText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  routeIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#EAF2FF',
  },
  routeDetails: {
    flex: 1,
  },
  routeDestination: {
    color: '#18392E',
    fontSize: 14,
    fontWeight: '700',
  },
  routeMetrics: {
    marginTop: 4,
    color: '#617169',
    fontSize: 12,
  },
  routeLoadingText: {
    flex: 1,
    color: '#18392E',
    fontSize: 13,
  },
  clearRouteButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  footerText: {
    color: '#5A6B63',
    fontSize: 11,
  },
});
