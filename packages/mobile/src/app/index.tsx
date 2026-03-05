import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

export default function RootScreen() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) {
        router.replace('/(app)/timer');
      } else {
        router.replace('/auth/login');
      }
    }
  }, [loading, user, router]);

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>FlowMind</Text>
      <ActivityIndicator size="large" color="#000" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  logo: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 20,
  },
});
