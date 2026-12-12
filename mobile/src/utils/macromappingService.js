import AsyncStorage from '@react-native-async-storage/async-storage';

const SAVED_PLACES_KEY = 'pipersmart.map.savedPlaces.v1';
const MAP_PREFERENCES_KEY = 'pipersmart.map.preferences.v1';

export const FARMS_DATA = [
  { id: 1, name: 'Buro Buro Springs Vermi Farm', location: 'Talisay, Negros Occidental', address: 'Barrio Concepcion, Talisay, Philippines, 6115 Philippines', specialty: 'Organic fertilizer and vermicompost production', latitude: 10.7333, longitude: 122.9667 },
  { id: 2, name: 'Spring Bloom Agri Farm Site 2', location: 'Sibunag, Guimaras', address: 'GHP8+FRH, Sibunag, Guimaras', specialty: 'Integrated Agri-eco tourism destination', latitude: 10.48, longitude: 122.58 },
  { id: 3, name: 'Valucrops Inc.', location: 'Amadeo, Cavite', address: 'Purok 2 Brgy, Bucal, Amadeo, Cavite', specialty: 'High value crops and fruit trees', latitude: 14.1686, longitude: 120.9328 },
  { id: 4, name: 'Mindanao Baptist Rural Life Center', location: 'Bansalan, Davao del Sur', address: 'Kinuskusan Elementary School, Davao - Cotabato Rd, Bansalan, Davao del Sur', specialty: 'Sustainable upland farming technologies', latitude: 6.8535, longitude: 125.1687 },
  { id: 5, name: 'Tavera Farms', location: 'Manolo Fortich, Bukidnon', address: 'Manolo Fortich, Bukidnon', specialty: 'High-altitude farming', latitude: 8.3667, longitude: 124.8667 },
  { id: 6, name: 'La Pimienta De Lipa', location: 'Lipa City, Batangas', address: 'Purok 6 Sampaguita, Lipa City, Batangas', specialty: 'Local pepper variety cultivation', latitude: 13.9142, longitude: 121.144 },
  { id: 7, name: 'Villa Fuscagna Farms', location: 'Lipa City, Batangas', address: 'X676+RC5, Lipa City, Batangas', specialty: 'Integrated farm production', latitude: 13.8764, longitude: 121.1387 },
  { id: 8, name: "Vilela's Farm", location: 'Ibaan, Batangas', address: '104 Pangao, Ibaan, 4230 Batangas', specialty: 'Long-established "pamintahan" and vanilla-pepper intercropping', latitude: 13.7894, longitude: 121.0134 },
  { id: 9, name: 'Gourmet Farms', location: 'Silang, Cavite', address: 'Km. 52 Aguinaldo Hwy, Silang, 4118 Cavite', specialty: 'Organic farming and farm-to-table dining', latitude: 14.216, longitude: 120.96 },
  { id: 10, name: 'Shambala Silang', location: 'Silang, Cavite', address: 'Shambala Road, Purok 5 Pulong Bunga Road, Silang, 4118 Cavite', specialty: 'Living art, culture & heritage in harmony with nature', latitude: 14.17, longitude: 120.9803 },
  { id: 11, name: 'Sanctuario Nature Farms', location: 'Indang, Cavite', address: 'Sitio Italaro, Brgy. Kayquit, 3 Indang - Mendez Rd, Indang, 4122 Cavite', specialty: 'Organic farming training center', latitude: 14.1494, longitude: 120.9042 },
  { id: 12, name: 'South Maya Farm', location: 'Amadeo, Cavite', address: '46 Purok 2, Brgy. Bucal, Amadeo, Cavite', specialty: 'Sustainable agricultural practices', latitude: 14.169, longitude: 120.933 },
  { id: 13, name: 'Pedro Farms', location: 'Silang, Cavite', address: 'Hukay Rd, Silang, Cavite', specialty: 'Local crop production', latitude: 14.2, longitude: 120.98 },
  { id: 14, name: 'Bailen Black Pepper', location: 'Gen. Emilio Aguinaldo, Cavite', address: 'Brgy. Narvaez, Gen. Emilio Aguinaldo (Bailen), Cavite', specialty: 'Traditional black pepper farming', latitude: 14.1512, longitude: 120.8103 },
  { id: 15, name: 'Nurture Farmacy', location: 'Tagaytay, Cavite', address: 'Pulong Saging, Brgy. Maitim 2nd West, Tagaytay (Silang boundary)', specialty: 'Wellness and organic farming', latitude: 14.1267, longitude: 120.9414 },
  { id: 16, name: 'Ole Farm Well', location: 'Padre Garcia, Batangas', address: '776 Purok 7, Brgy. San Miguel, Padre Garcia, Batangas', specialty: 'Diversified farming', latitude: 13.873, longitude: 121.1967 },
  { id: 17, name: 'Pinagkawitan Agri-Lot', location: 'Lipa City, Batangas', address: 'Brgy. Pinagkawitan, Lipa City, Batangas', specialty: 'Agricultural lot development', latitude: 13.8989, longitude: 121.1962 },
  { id: 18, name: 'Malitlit Pepper Site', location: 'Lipa City, Batangas', address: 'Brgy. Malitlit, Lipa City, Batangas', specialty: 'Pepper cultivation site', latitude: 13.9334, longitude: 121.2299 },
];

export const RETAILERS_DATA = [
  { id: 101, name: 'Joypaul Trading', location: 'Lipa City, Batangas', address: '295 Brgy. Antipolo del Sur, Lipa City, Philippines, 4217', specialty: 'Agricultural trading', latitude: 13.914, longitude: 121.1885 },
  { id: 102, name: 'Pepperworks Trading', location: 'Lipa City, Batangas', address: '309 Zone 06 Brgy. Adya, Lipa City, Philippines, 4217', specialty: 'Spices and pepper trading', latitude: 13.8764, longitude: 121.1387 },
  { id: 103, name: "Nanay's Best Herbs and Spices", location: 'Lipa City, Batangas', address: '#229 Purok 4 Barangay Sampaguita, Lipa City, 4217 Batangas', specialty: 'Herbs and spices retail', latitude: 13.9142, longitude: 121.144 },
  { id: 104, name: 'Amparo’s Trading', location: 'Lipa City, Batangas', address: '044, Lipa City, 4217 Batangas', specialty: 'General merchandise and trading', latitude: 13.9419, longitude: 121.1644 },
  { id: 105, name: 'Garsion Merchandising Corp.', location: 'Lipa City, Batangas', address: '192 Brgy. Sampaguita, Lipa City, 4217 Batangas', specialty: 'Merchandising and supplies', latitude: 13.915, longitude: 121.145 },
  { id: 106, name: 'Gyllmarc Spices Plant', location: 'Lipa City, Batangas', address: 'Purok 1, Brgy. Calamias, Lipa City, Batangas', specialty: 'Spice processing and retail', latitude: 13.8726, longitude: 121.151 },
  { id: 107, name: 'LRG Pepper & Spices', location: 'Lipa City, Batangas', address: 'Brgy. Inosluban, Lipa City, Batangas', specialty: 'Pepper and spices specialty store', latitude: 13.9888, longitude: 121.171 },
  { id: 108, name: 'Lipa City Public Market', location: 'Lipa City, Batangas', address: 'Lipa City Public Market, Lipa City, Batangas', specialty: 'General public market', latitude: 13.94, longitude: 121.16 },
];

export const getMacromappingDirectory = () => [
  ...FARMS_DATA.map((item) => ({ ...item, type: 'Farms' })),
  ...RETAILERS_DATA.map((item) => ({ ...item, type: 'Retailers' })),
];

export const getSavedMapPlaces = async () => {
  try {
    const stored = await AsyncStorage.getItem(SAVED_PLACES_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.warn('Could not load locally saved map places:', error);
    return [];
  }
};

export const getMapPreferences = async () => {
  try {
    const stored = await AsyncStorage.getItem(MAP_PREFERENCES_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch (error) {
    console.warn('Could not load local map preferences:', error);
    return {};
  }
};

export const saveMapPreferences = async (preferences) => {
  try {
    const current = await getMapPreferences();
    const next = { ...current, ...preferences };
    await AsyncStorage.setItem(MAP_PREFERENCES_KEY, JSON.stringify(next));
    return next;
  } catch (error) {
    console.warn('Could not save local map preferences:', error);
    throw error;
  }
};

export const toggleSavedMapPlace = async (place, savedPlaces) => {
  const placeKey = `${place.type}:${place.id}`;
  const isSaved = savedPlaces.some((item) => `${item.type}:${item.id}` === placeKey);
  const nextPlaces = isSaved
    ? savedPlaces.filter((item) => `${item.type}:${item.id}` !== placeKey)
    : [...savedPlaces, place];

  await AsyncStorage.setItem(SAVED_PLACES_KEY, JSON.stringify(nextPlaces));
  return nextPlaces;
};
