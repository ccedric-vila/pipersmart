import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppStatusBar from '../../shared/AppStatusBar';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppPreferences } from '../../../context/AppPreferencesContext';

export default function SettingsScreen({ navigation }) {
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    fontSize,
    setFontSize,
    textScale,
    colors,
    t,
    loaded,
  } = useAppPreferences();
  const [saveError, setSaveError] = useState('');

  const scaled = (size) => Math.round(size * textScale);
  const updatePreference = async (update) => {
    setSaveError('');
    try {
      await update();
    } catch (error) {
      console.error('Could not save app preference:', error);
      setSaveError('Could not save this setting. Please try again.');
    }
  };

  const Segment = ({ options, value, onChange }) => (
    <AppView style={[styles.segment, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <AppTouchableOpacity
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => updatePreference(() => onChange(option.value))}
            disabled={!loaded}
            style={[
              styles.segmentButton,
              selected && { backgroundColor: colors.accent },
            ]}
          >
            {option.icon ? (
              <Feather
                name={option.icon}
                size={scaled(17)}
                color={selected ? colors.accentText : colors.muted}
              />
            ) : null}
            <AppText
              style={[
                styles.segmentText,
                {
                  color: selected ? colors.accentText : colors.muted,
                  fontSize: 15,
                },
              ]}
            >
              {option.label}
            </AppText>
          </AppTouchableOpacity>
        );
      })}
    </AppView>
  );

  return (
    <AppSafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <AppStatusBar
        barStyle={colors.background === '#09251C' ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />
      <AppView style={[styles.header, { borderBottomColor: colors.border }]}>
        <AppTouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={22} color={colors.text} />
        </AppTouchableOpacity>
        <AppText style={[styles.title, { color: colors.text, fontSize: 21 }]}>
          {t('settings')}
        </AppText>
        <AppView style={styles.headerSpacer} />
      </AppView>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <AppView style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppView style={styles.settingHeader}>
            <AppView style={[styles.settingIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Feather name="globe" size={scaled(20)} color={colors.accent} />
            </AppView>
            <AppView style={styles.settingText}>
              <AppText style={[styles.settingTitle, { color: colors.text, fontSize: 17 }]}>
                {t('language')}
              </AppText>
              <AppText style={[styles.settingDescription, { color: colors.muted, fontSize: 13 }]}>
                {t('languageDescription')}
              </AppText>
            </AppView>
          </AppView>
          <Segment
            value={language}
            onChange={setLanguage}
            options={[
              { value: 'en', label: t('english') },
              { value: 'tagalog', label: t('tagalog') },
            ]}
          />
        </AppView>

        <AppView style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppView style={styles.settingHeader}>
            <AppView style={[styles.settingIcon, { backgroundColor: colors.surfaceAlt }]}>
              <MaterialCommunityIcons
                name={theme === 'dark' ? 'weather-night' : 'white-balance-sunny'}
                size={scaled(20)}
                color={colors.accent}
              />
            </AppView>
            <AppView style={styles.settingText}>
              <AppText style={[styles.settingTitle, { color: colors.text, fontSize: 17 }]}>
                {t('appearance')}
              </AppText>
              <AppText style={[styles.settingDescription, { color: colors.muted, fontSize: 13 }]}>
                {t('appearanceDescription')}
              </AppText>
            </AppView>
          </AppView>
          <Segment
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: t('light'), icon: 'sun' },
              { value: 'dark', label: t('dark'), icon: 'moon' },
            ]}
          />
        </AppView>

        <AppView style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppView style={styles.settingHeader}>
            <AppView style={[styles.settingIcon, { backgroundColor: colors.surfaceAlt }]}>
              <Feather name="type" size={scaled(20)} color={colors.accent} />
            </AppView>
            <AppView style={styles.settingText}>
              <AppText style={[styles.settingTitle, { color: colors.text, fontSize: 17 }]}>
                {t('fontSize')}
              </AppText>
              <AppText style={[styles.settingDescription, { color: colors.muted, fontSize: 13 }]}>
                {t('fontDescription')}
              </AppText>
            </AppView>
          </AppView>
          <Segment
            value={fontSize}
            onChange={setFontSize}
            options={[
              { value: 'small', label: t('small') },
              { value: 'medium', label: t('medium') },
              { value: 'large', label: t('large') },
            ]}
          />
          <AppView style={[styles.preview, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <AppText style={[styles.previewTitle, { color: colors.muted, fontSize: 12 }]}>
              {t('preview')}
            </AppText>
            <AppText style={[styles.previewText, { color: colors.text, fontSize: 15 }]}>
              {t('previewText')}
            </AppText>
          </AppView>
        </AppView>
        {!!saveError && (
          <AppText style={[styles.saveError, { color: colors.accent, fontSize: 13 }]}>
            {saveError}
          </AppText>
        )}
      </ScrollView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    minHeight: 58,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    padding: 12,
    gap: 12,
  },
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  settingHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontWeight: '800',
  },
  settingDescription: {
    lineHeight: 19,
    marginTop: 3,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  segmentButton: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 9,
  },
  segmentText: {
    fontWeight: '700',
  },
  preview: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  previewTitle: {
    fontWeight: '700',
    marginBottom: 5,
  },
  previewText: {
    lineHeight: 22,
  },
  saveError: {
    fontWeight: '700',
    textAlign: 'center',
  },
});
