import AsyncStorage from '@react-native-async-storage/async-storage';

const memory = new Map<string, string>();
let memoryOnly = false;

async function storageReady(): Promise<void> {
  if (memoryOnly) return;
  try {
    await AsyncStorage.getItem('@allcrew/probe');
  } catch {
    memoryOnly = true;
  }
}

export async function kvGet(key: string): Promise<string | null> {
  await storageReady();
  if (memoryOnly) return memory.get(key) ?? null;
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    memoryOnly = true;
    return memory.get(key) ?? null;
  }
}

export async function kvSet(key: string, value: string): Promise<void> {
  await storageReady();
  if (memoryOnly) {
    memory.set(key, value);
    return;
  }
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    memoryOnly = true;
    memory.set(key, value);
  }
}

export async function kvRemove(key: string): Promise<void> {
  await storageReady();
  memory.delete(key);
  if (memoryOnly) return;
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    memoryOnly = true;
  }
}
