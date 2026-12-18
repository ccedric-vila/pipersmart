import AppText from '../../shared/AppText';
import AppView from '../../shared/AppView';
import React, { useEffect, useState } from 'react';
import { View, Text, Button } from 'react-native';
import { getUser, logout } from '../../utils/helpers';

export default function DashboardScreen({ navigation }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const storedUser = await getUser();
      if (!storedUser) {
        // If no user, AppNavigator will handle redirect
        return;
      }
      setUser(storedUser);
    };
    fetchUser();
  }, []);

  const handleLogout = async () => {
    // ⚡ Fast logout - immediate response (backend call happens in background)
    logout(navigation);
  };

  return (
    <AppView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <AppText style={{ fontSize: 20, marginBottom: 10 }}>Admin Dashboard</AppText>
      <AppText style={{ marginBottom: 20 }}>Welcome, {user?.name}</AppText>
      <Button title="Profile" onPress={() => navigation.navigate('AdminProfile')} />
      <AppView style={{ height: 10 }} />
      <Button title="Logout" onPress={handleLogout} color="red" />
    </AppView>
  );
}
