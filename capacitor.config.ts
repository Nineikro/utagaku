import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vocafy.app',
  appName: 'Vocafy',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
