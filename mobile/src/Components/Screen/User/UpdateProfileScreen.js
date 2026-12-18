import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppTextInput from '../../shared/AppTextInput';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  Image,
  ActivityIndicator,
  StyleSheet,
  Animated,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { getToken, updateUser, notifyAuthChange } from '../../utils/helpers';
import { BACKEND_URL } from 'react-native-dotenv';
import MobileHeader from '../../shared/MobileHeader';
import {
  getAddressByBarangayCode,
  getAllMunicipalities,
  getAllProvinces,
  getAllRegions,
  getBarangaysByMunicipality,
  getMunicipalitiesByProvince,
  getMunicipalityByCode,
  getProvinceByCode,
  getProvincesByRegion,
} from '@aivangogh/ph-address';

const NCR_REGION_CODE = '1300000000';
const regions = getAllRegions();
const provinces = getAllProvinces();
const municipalities = getAllMunicipalities();

const normalizeLocationName = (value) => (
  typeof value === 'string'
    ? value.toLowerCase().replace(/\b(city|municipality|of)\b/g, '').replace(/[^a-z0-9]/g, '')
    : ''
);

const formatLocationName = (value) => {
  if (!value || value !== value.toUpperCase()) return value || '';

  return value
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
    .replace(/\b(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII|XIII|XIV|XV|XVI|XVII)\b/gi, (number) => number.toUpperCase());
};

const getSelectableMunicipality = (municipality) => {
  if (!municipality) return undefined;

  const parentCity = municipality.psgcCode.startsWith('13')
    ? getMunicipalityByCode(municipality.provinceCode)
    : undefined;
  return parentCity?.provinceCode === NCR_REGION_CODE ? parentCity : municipality;
};

const getMunicipalityBarangays = (municipalityCode) => {
  const directBarangays = getBarangaysByMunicipality(municipalityCode);
  if (directBarangays.length) return directBarangays;

  return municipalities
    .filter((item) => item.provinceCode === municipalityCode)
    .flatMap((item) => getBarangaysByMunicipality(item.psgcCode));
};

const findSavedMunicipality = (address) => {
  const savedCodeMunicipality = address.cityCode
    ? getMunicipalityByCode(address.cityCode)
    : undefined;
  if (savedCodeMunicipality) return getSelectableMunicipality(savedCodeMunicipality);
  if (!address.city) return undefined;

  const matchingMunicipalities = municipalities.filter(
    (item) => normalizeLocationName(item.name) === normalizeLocationName(address.city),
  );
  const candidates = Array.from(new Map(
    matchingMunicipalities.map((item) => {
      const municipality = getSelectableMunicipality(item);
      return [municipality.psgcCode, municipality];
    }),
  ).values());
  if (candidates.length <= 1) return candidates[0];

  const matchingContext = candidates.filter((item) => {
    const province = getProvinceByCode(item.provinceCode);
    const region = province
      ? regions.find((candidate) => candidate.psgcCode === province.regionCode)
      : regions.find((candidate) => item.psgcCode.startsWith(candidate.psgcCode.slice(0, 2)));
    if (address.regionCode && region?.psgcCode !== address.regionCode) return false;
    if (address.region && !address.regionCode
      && normalizeLocationName(region?.name) !== normalizeLocationName(address.region)
      && normalizeLocationName(region?.designation) !== normalizeLocationName(address.region)) return false;
    if (address.provinceCode && province?.psgcCode !== address.provinceCode) return false;
    if (address.province && !address.provinceCode
      && normalizeLocationName(province?.name) !== normalizeLocationName(address.province)) return false;
    return true;
  });
  const matchingBarangay = address.barangay
    ? matchingContext.filter((item) => getMunicipalityBarangays(item.psgcCode)
      .some((barangay) => normalizeLocationName(barangay.name) === normalizeLocationName(address.barangay)))
    : [];

  if (matchingBarangay.length === 1) return matchingBarangay[0];
  if (matchingContext.length === 1) return matchingContext[0];
  return undefined;
};

const getInitialAddressSelection = (address = {}) => {
  const savedBarangayAddress = address.barangayCode
    ? getAddressByBarangayCode(address.barangayCode)
    : undefined;
  const municipality = getSelectableMunicipality(savedBarangayAddress?.municipality)
    || findSavedMunicipality(address);
  const municipalityProvince = municipality ? getProvinceByCode(municipality.provinceCode) : undefined;
  const parentRegion = savedBarangayAddress?.region
    || (municipalityProvince
      ? regions.find((item) => item.psgcCode === municipalityProvince.regionCode)
      : regions.find((item) => municipality?.psgcCode.startsWith(item.psgcCode.slice(0, 2))));
  const region = parentRegion
    || regions.find((item) => item.psgcCode === address.regionCode)
    || regions.find((item) => normalizeLocationName(item.name) === normalizeLocationName(address.region)
      || normalizeLocationName(item.designation) === normalizeLocationName(address.region));
  const province = savedBarangayAddress?.province
    || municipalityProvince
    || (address.provinceCode ? getProvinceByCode(address.provinceCode) : undefined)
    || provinces.find((item) => item.regionCode === region?.psgcCode
      && normalizeLocationName(item.name) === normalizeLocationName(address.province));
  const barangayOptions = municipality ? getMunicipalityBarangays(municipality.psgcCode) : [];
  const barangay = savedBarangayAddress?.barangay
    || barangayOptions.find((item) => item.psgcCode === address.barangayCode)
    || barangayOptions.find((item) => normalizeLocationName(item.name) === normalizeLocationName(address.barangay));
  const isNcr = region?.psgcCode === NCR_REGION_CODE;

  return {
    regionCode: region?.psgcCode || '',
    region: formatLocationName(region?.name) || address.region || '',
    provinceCode: isNcr ? '' : province?.psgcCode || '',
    province: isNcr ? '' : formatLocationName(province?.name) || address.province || '',
    cityCode: municipality?.psgcCode || '',
    city: formatLocationName(municipality?.name) || address.city || '',
    barangayCode: barangay?.psgcCode || '',
    barangay: formatLocationName(barangay?.name) || address.barangay || '',
  };
};

export default function UpdateProfileScreen({ route, navigation }) {
  const { user } = route.params;

  const [name, setName] = useState(user?.name || '');
  const [contact, setContact] = useState(user?.contact || '');
  const [initialAddress] = useState(() => getInitialAddressSelection(user?.address));
  const [regionCode, setRegionCode] = useState(initialAddress.regionCode);
  const [region, setRegion] = useState(initialAddress.region);
  const [provinceCode, setProvinceCode] = useState(initialAddress.provinceCode);
  const [province, setProvince] = useState(initialAddress.province);
  const [cityCode, setCityCode] = useState(initialAddress.cityCode);
  const [city, setCity] = useState(initialAddress.city);
  const [barangayCode, setBarangayCode] = useState(initialAddress.barangayCode);
  const [barangay, setBarangay] = useState(initialAddress.barangay);
  const [street, setStreet] = useState(user?.address?.street || '');
  const [zipcode, setZipcode] = useState(user?.address?.zipcode || '');
  const [avatar, setAvatar] = useState(user?.avatar?.url || null);
  const [loading, setLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSlideAnim] = useState(new Animated.Value(-280));
  const [pickerType, setPickerType] = useState('');
  const [pickerSearch, setPickerSearch] = useState('');

  const provinceOptions = useMemo(
    () => (regionCode ? getProvincesByRegion(regionCode) : []),
    [regionCode],
  );
  const cityOptions = useMemo(() => {
    if (!regionCode) return [];
    if (regionCode === NCR_REGION_CODE) {
      return municipalities.filter((item) => item.provinceCode === NCR_REGION_CODE);
    }
    return provinceCode ? getMunicipalitiesByProvince(provinceCode) : [];
  }, [provinceCode, regionCode]);
  const barangayOptions = useMemo(
    () => (cityCode ? getMunicipalityBarangays(cityCode) : []),
    [cityCode],
  );
  const pickerOptions = pickerType === 'region'
    ? regions
    : pickerType === 'province'
      ? provinceOptions
      : pickerType === 'city'
        ? cityOptions
        : pickerType === 'barangay'
          ? barangayOptions
          : [];
  const filteredPickerOptions = useMemo(() => {
    const search = pickerSearch.trim().toLowerCase();
    return search
      ? pickerOptions.filter((option) => option.name.toLowerCase().includes(search))
      : pickerOptions;
  }, [pickerOptions, pickerSearch]);

  const openLocationPicker = (type) => {
    setPickerSearch('');
    setPickerType(type);
  };

  const selectLocation = (option) => {
    if (pickerType === 'region') {
      if (option.psgcCode !== regionCode) {
        setProvinceCode('');
        setProvince('');
        setCityCode('');
        setCity('');
        setBarangayCode('');
        setBarangay('');
      }
      setRegionCode(option.psgcCode);
      setRegion(formatLocationName(option.name));
    } else if (pickerType === 'province') {
      if (option.psgcCode !== provinceCode) {
        setCityCode('');
        setCity('');
        setBarangayCode('');
        setBarangay('');
      }
      setProvinceCode(option.psgcCode);
      setProvince(formatLocationName(option.name));
    } else if (pickerType === 'city') {
      const selectedProvince = getProvinceByCode(option.provinceCode);
      setProvinceCode(regionCode === NCR_REGION_CODE ? '' : selectedProvince?.psgcCode || '');
      setProvince(regionCode === NCR_REGION_CODE ? '' : formatLocationName(selectedProvince?.name));
      setCityCode(option.psgcCode);
      setCity(formatLocationName(option.name));
      setBarangayCode('');
      setBarangay('');
    } else if (pickerType === 'barangay') {
      setBarangayCode(option.psgcCode);
      setBarangay(formatLocationName(option.name));
    }
    setPickerType('');
  };

  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Photo access needed', 'Allow photo access to choose a profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (!result.canceled) {
      setAvatar(result.assets[0].uri);
    }
  };

  const openDrawer = () => {
    setDrawerOpen(true);
    drawerSlideAnim.setValue(-280);
    Animated.timing(drawerSlideAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  };

  const closeDrawer = () => {
    Animated.timing(drawerSlideAnim, {
      toValue: -280,
      duration: 250,
      useNativeDriver: true,
    }).start(() => setDrawerOpen(false));
  };

  const handleUpdate = async () => {
    if (!name.trim()) {
      Alert.alert('Add your name', 'Please enter your name before saving.');
      return;
    }

    setLoading(true);
    try {
      const token = await getToken();
      const formData = new FormData();

      formData.append('name', name.trim());
      formData.append('contact', contact.trim());
      formData.append('region', region.trim());
      formData.append('regionCode', regionCode);
      formData.append('province', province.trim());
      formData.append('provinceCode', provinceCode);
      formData.append('city', city.trim());
      formData.append('cityCode', cityCode);
      formData.append('barangay', barangay.trim());
      formData.append('barangayCode', barangayCode);
      formData.append('street', street.trim());
      formData.append('zipcode', zipcode.trim());

      // Append avatar if changed
      if (avatar && avatar !== user?.avatar?.url) {
        const filename = avatar.split('/').pop();
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image';
        formData.append('avatar', { uri: avatar, name: filename, type });
      }

      console.log('📤 Updating profile to:', `${BACKEND_URL}/api/v1/users/me/update`);
      const res = await axios.put(`${BACKEND_URL}/api/v1/users/me/update`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data',
        },
      });

      Alert.alert('Success', res.data.message || 'Profile updated successfully');

      // Update AsyncStorage with latest user data (including avatar)
      await updateUser(res.data.user);
      console.log('✅ User data updated in AsyncStorage');

      // Explicitly notify header about the change (triggers header refresh)
      console.log('📡 Notifying header about profile update with avatar:', res.data.user.avatar?.url?.substring(0, 50) + '...');
      notifyAuthChange(res.data.user);

      // Pass updated user back to Profile screen
      navigation.navigate('Profile', { updatedUser: res.data.user });
    } catch (error) {
      console.error('Update error:', error.response?.data || error.message);
      Alert.alert('Error', error.response?.data?.message || 'Update failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppSafeAreaView style={{ flex: 1, backgroundColor: '#F8FAF7' }}>
      <AppStatusBar barStyle="dark-content" backgroundColor="#1B4D3E" />
      <MobileHeader navigation={navigation} drawerOpen={drawerOpen} openDrawer={openDrawer} closeDrawer={closeDrawer} drawerSlideAnim={drawerSlideAnim} user={user} />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AppView style={styles.avatarSection}>
          <AppText style={styles.screenTitle}>Edit your profile</AppText>
          <AppText style={styles.screenSubtitle}>Add a photo and update your account details.</AppText>
          <AppTouchableOpacity
            onPress={pickAvatar}
            style={styles.avatarWrapper}
            accessibilityRole="button"
            accessibilityLabel={avatar ? 'Change profile photo' : 'Add profile photo'}
          >
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatar} />
            ) : (
              <AppView style={styles.avatarPlaceholder}>
                <Feather name="camera" size={25} color="#FFFFFF" />
                <AppText style={styles.placeholderText}>Add photo</AppText>
              </AppView>
            )}
          </AppTouchableOpacity>
          <AppText style={styles.changePhotoText}>Tap the photo to add or change it.</AppText>
        </AppView>

        <AppView style={styles.formSection}>
          <AppView style={styles.formCard}>
            <AppText style={styles.sectionLabel}>Personal details</AppText>
            <AppText style={styles.sectionHint}>Your name is required. Other details are optional.</AppText>

            <AppView style={styles.formGroup}>
              <AppText style={styles.label}>Email</AppText>
              <AppText style={styles.readOnlyField}>{user?.email || 'Not available'}</AppText>
              <AppText style={styles.fieldHint}>Email cannot be changed here.</AppText>
            </AppView>

            <AppView style={styles.formGroup}>
              <AppText style={styles.label}>Your name (required)</AppText>
              <AppTextInput
                placeholder="Enter your name"
                value={name}
                onChangeText={setName}
                style={styles.input}
                placeholderTextColor="#819187"
                autoCapitalize="words"
                returnKeyType="next"
              />
            </AppView>

            <AppView style={styles.formGroupLast}>
              <AppText style={styles.label}>Contact number (optional)</AppText>
              <AppTextInput
                placeholder="Enter a phone number"
                value={contact}
                onChangeText={setContact}
                keyboardType="phone-pad"
                style={styles.input}
                placeholderTextColor="#819187"
              />
            </AppView>
          </AppView>

          <AppView style={styles.formCard}>
            <AppText style={styles.sectionLabel}>Address (optional)</AppText>
            <AppText style={styles.sectionHint}>
              Choose your location in order. The next list will show places inside your selection.
            </AppText>

            <AppView style={styles.formGroup}>
              <AppText style={styles.label}>Region</AppText>
              <AppTouchableOpacity
                style={styles.locationPicker}
                onPress={() => openLocationPicker('region')}
                accessibilityRole="button"
                accessibilityLabel={`Choose region. ${region || 'No region selected'}`}
              >
                <AppText style={[styles.locationPickerText, !region && styles.locationPlaceholder]}>
                  {regionCode === NCR_REGION_CODE ? 'Metro Manila (NCR)' : region || 'Choose your region'}
                </AppText>
                <Feather name="chevron-down" size={18} color="#1B4D3E" />
              </AppTouchableOpacity>
            </AppView>

            {regionCode !== NCR_REGION_CODE && (
              <AppView style={styles.formGroup}>
                <AppText style={styles.label}>Province</AppText>
                <AppTouchableOpacity
                  style={[styles.locationPicker, !regionCode && styles.locationPickerDisabled]}
                  onPress={() => openLocationPicker('province')}
                  disabled={!regionCode}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose province. ${province || 'Select a region first'}`}
                >
                  <AppText style={[styles.locationPickerText, !province && styles.locationPlaceholder]}>
                    {province || (regionCode ? 'Choose your province' : 'Choose a region first')}
                  </AppText>
                  <Feather name="chevron-down" size={18} color="#1B4D3E" />
                </AppTouchableOpacity>
              </AppView>
            )}

            <AppView style={styles.formGroup}>
              <AppText style={styles.label}>City / Municipality</AppText>
              <AppTouchableOpacity
                style={[styles.locationPicker, !cityOptions.length && styles.locationPickerDisabled]}
                onPress={() => openLocationPicker('city')}
                disabled={!cityOptions.length}
                accessibilityRole="button"
                accessibilityLabel={`Choose city or municipality. ${city || 'Select the region and province first'}`}
              >
                <AppText style={[styles.locationPickerText, !city && styles.locationPlaceholder]}>
                  {city || (regionCode === NCR_REGION_CODE
                    ? 'Choose your city or municipality'
                    : provinceCode
                      ? 'Choose your city or municipality'
                      : 'Choose the region and province first')}
                </AppText>
                <Feather name="chevron-down" size={18} color="#1B4D3E" />
              </AppTouchableOpacity>
            </AppView>

            <AppView style={styles.formGroup}>
              <AppText style={styles.label}>Barangay</AppText>
              <AppTouchableOpacity
                style={[styles.locationPicker, !barangayOptions.length && styles.locationPickerDisabled]}
                onPress={() => openLocationPicker('barangay')}
                disabled={!barangayOptions.length}
                accessibilityRole="button"
                accessibilityLabel={`Choose barangay. ${barangay || 'Select a city or municipality first'}`}
              >
                <AppText style={[styles.locationPickerText, !barangay && styles.locationPlaceholder]}>
                  {barangay || (cityCode ? 'Choose your barangay' : 'Choose a city or municipality first')}
                </AppText>
                <Feather name="chevron-down" size={18} color="#1B4D3E" />
              </AppTouchableOpacity>
            </AppView>

            <AppText style={styles.locationAttribution}>
              Location names follow the Philippine Standard Geographic Code (PSGC).
            </AppText>

            <AppView style={styles.formGroup}>
              <AppText style={styles.label}>Street</AppText>
              <AppTextInput
                placeholder="Enter your street"
                value={street}
                onChangeText={setStreet}
                style={styles.input}
                placeholderTextColor="#819187"
                autoCapitalize="words"
                returnKeyType="next"
              />
            </AppView>

            <AppView style={styles.formGroupLast}>
              <AppText style={styles.label}>Zip code</AppText>
              <AppTextInput
                placeholder="Enter your 4-digit zip code"
                value={zipcode}
                onChangeText={setZipcode}
                keyboardType="numeric"
                maxLength={4}
                style={styles.input}
                placeholderTextColor="#819187"
                returnKeyType="done"
              />
            </AppView>
          </AppView>
        </AppView>

        <AppView style={styles.buttonContainer}>
          <AppTouchableOpacity
            style={[styles.button, styles.saveButton, loading && styles.buttonDisabled]}
            onPress={handleUpdate}
            disabled={loading}
            accessibilityRole="button"
          >
            {loading ? (
              <>
                <ActivityIndicator color="#FFFFFF" />
                <AppText style={styles.buttonText}>Saving...</AppText>
              </>
            ) : (
              <>
                <Feather name="check" size={18} color="#FFFFFF" />
                <AppText style={styles.buttonText}>Save profile</AppText>
              </>
            )}
          </AppTouchableOpacity>

          <AppTouchableOpacity
            style={[styles.button, styles.cancelButton]}
            onPress={() => navigation.goBack()}
            disabled={loading}
            accessibilityRole="button"
          >
            <AppText style={styles.cancelButtonText}>Cancel</AppText>
          </AppTouchableOpacity>
        </AppView>
      </ScrollView>

      <Modal
        visible={Boolean(pickerType)}
        animationType="slide"
        onRequestClose={() => setPickerType('')}
      >
        <AppSafeAreaView style={styles.pickerScreen}>
          <AppView style={styles.pickerHeader}>
            <AppText style={styles.pickerTitle}>
              Choose {pickerType === 'city' ? 'city or municipality' : pickerType}
            </AppText>
            <AppTouchableOpacity
              onPress={() => setPickerType('')}
              style={styles.pickerClose}
              accessibilityRole="button"
              accessibilityLabel="Close location list"
            >
              <Feather name="x" size={22} color="#1B4D3E" />
            </AppTouchableOpacity>
          </AppView>
          <AppTextInput
            placeholder={`Search ${pickerType === 'city' ? 'city or municipality' : pickerType}`}
            value={pickerSearch}
            onChangeText={setPickerSearch}
            style={styles.pickerSearch}
            autoCapitalize="none"
            returnKeyType="search"
          />
          <FlatList
            data={filteredPickerOptions}
            keyExtractor={(option) => option.psgcCode}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            renderItem={({ item }) => (
              <AppTouchableOpacity
                style={styles.pickerOption}
                onPress={() => selectLocation(item)}
                accessibilityRole="button"
              >
                <AppText style={styles.pickerOptionText}>
                  {pickerType === 'region' && item.psgcCode === NCR_REGION_CODE
                    ? 'Metro Manila (NCR)'
                    : formatLocationName(item.name)}
                </AppText>
              </AppTouchableOpacity>
            )}
            ListEmptyComponent={(
              <AppText style={styles.pickerEmpty}>No matches. Try a different spelling.</AppText>
            )}
          />
        </AppSafeAreaView>
      </Modal>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#F8FAF7',
    paddingBottom: 24,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 20,
    backgroundColor: '#1B4D3E',
    marginBottom: 16,
  },
  screenTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  screenSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 4,
    textAlign: 'center',
  },
  avatarWrapper: {
    marginTop: 16,
    marginBottom: 4,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarPlaceholder: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderStyle: 'dashed',
  },
  placeholderText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 5,
  },
  changePhotoText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 13,
    marginTop: 6,
  },
  formSection: {
    paddingHorizontal: 16,
  },
  formCard: {
    padding: 16,
    marginBottom: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D4E5DD',
    backgroundColor: '#FFFFFF',
  },
  formGroup: {
    marginBottom: 14,
  },
  formGroupLast: {
    marginBottom: 0,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1B4D3E',
    marginBottom: 7,
  },
  sectionLabel: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1B4D3E',
  },
  sectionHint: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5A7A73',
    marginTop: 4,
    marginBottom: 16,
  },
  readOnlyField: {
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: '#F1F6F3',
    color: '#52685E',
    fontSize: 14,
  },
  fieldHint: {
    fontSize: 12,
    color: '#5A7A73',
    marginTop: 6,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D4E5DD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    backgroundColor: '#FFFFFF',
    color: '#1B4D3E',
  },
  locationPicker: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#D4E5DD',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationPickerDisabled: {
    backgroundColor: '#F1F6F3',
  },
  locationPickerText: {
    flex: 1,
    fontSize: 14,
    color: '#1B4D3E',
    marginRight: 8,
  },
  locationPlaceholder: {
    color: '#819187',
  },
  locationAttribution: {
    color: '#5A7A73',
    fontSize: 11,
    lineHeight: 16,
    marginTop: -4,
    marginBottom: 14,
  },
  pickerScreen: {
    flex: 1,
    backgroundColor: '#F8FAF7',
    paddingHorizontal: 16,
  },
  pickerHeader: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1B4D3E',
    textTransform: 'capitalize',
  },
  pickerClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSearch: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D4E5DD',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    color: '#1B4D3E',
    fontSize: 14,
  },
  pickerOption: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EFEB',
  },
  pickerOptionText: {
    color: '#1B4D3E',
    fontSize: 15,
  },
  pickerEmpty: {
    textAlign: 'center',
    color: '#5A7A73',
    paddingVertical: 28,
    fontSize: 14,
  },
  buttonContainer: {
    marginHorizontal: 16,
    gap: 10,
    marginTop: 2,
  },
  button: {
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButton: {
    backgroundColor: '#1B4D3E',
  },
  cancelButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4E5DD',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1B4D3E',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
