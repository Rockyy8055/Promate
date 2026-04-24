export const ENV = {
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || '',
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
  RAZORPAY_KEY_ID: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.EXPO_PUBLIC_RAZORPAY_KEY_SECRET || '',
  GOOGLE_MAPS_API_KEY: process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '',
  APP_NAME: process.env.EXPO_PUBLIC_APP_NAME || 'Promate',
  APP_VERSION: process.env.EXPO_PUBLIC_APP_VERSION || '1.0.0',
};

export const validateEnv = () => {
  const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'GOOGLE_MAPS_API_KEY'];
  const missing = required.filter(key => !ENV[key as keyof typeof ENV]);
  
  if (missing.length > 0) {
    const error = `Missing required environment variables: ${missing.join(', ')}. Please check EAS environment configuration.`;
    console.error('[ENV]', error);
    throw new Error(error);
  }
  return true;
};

// Check if Supabase is configured
export const isSupabaseConfigured = () => {
  return ENV.SUPABASE_URL && ENV.SUPABASE_ANON_KEY;
};
