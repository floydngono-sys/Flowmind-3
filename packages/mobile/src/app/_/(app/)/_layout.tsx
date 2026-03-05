import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="timer" />
      <Stack.Screen name="tasks" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
