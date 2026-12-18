import AppTouchableOpacity from '../../shared/AppTouchableOpacity';
import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import AppSafeAreaView from '../../shared/AppSafeAreaView';
import React from 'react';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

export default function BuyerAnalysisRestrictedScreen({ navigation }) {
  return (
    <AppSafeAreaView style={styles.container}>
      <AppView style={styles.content}>
        <AppView style={styles.icon}>
          <Feather name="lock" size={30} color="#0E3B2E" />
        </AppView>
        <AppText style={styles.title}>Farmer feature</AppText>
        <AppText style={styles.message}>
          Pepper leaf and bunga analysis is available to farmer accounts.
        </AppText>
        <AppTouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate('UserHome')}
          activeOpacity={0.85}
        >
          <AppText style={styles.buttonText}>Back to dashboard</AppText>
        </AppTouchableOpacity>
      </AppView>
    </AppSafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F7F4',
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 26,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#EAF4EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    color: '#0E3B2E',
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 9,
  },
  message: {
    color: '#63756C',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 22,
  },
  button: {
    backgroundColor: '#0E3B2E',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
