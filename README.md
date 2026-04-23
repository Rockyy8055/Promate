# Promate - On-Demand Delivery App

A React Native Expo app for on-demand delivery services with user, runner, and admin roles.

## Features

- **User Features**
  - Phone OTP authentication
  - Create delivery tasks with map-based location selection
  - Real-time task tracking with live map updates
  - Multiple pricing tiers (Budget, Recommended, Priority)
  - Wallet system with Razorpay integration
  - Task history and profile management

- **Runner Features**
  - Online/offline status toggle
  - View nearby available tasks
  - Accept and complete tasks
  - OTP verification for task completion
  - Proof of delivery with photo capture
  - Earnings tracking

- **Admin Features**
  - Dashboard with revenue and task statistics
  - User management (activate/deactivate users)
  - Task management and cancellation

## Tech Stack

- **Frontend**: React Native with Expo
- **Navigation**: React Navigation (Native Stack + Bottom Tabs)
- **State Management**: Zustand
- **Backend**: Supabase (PostgreSQL, Auth, Real-time)
- **Payments**: Razorpay
- **Maps**: react-native-maps with Expo Location

## Prerequisites

- Node.js 18+ installed
- Expo CLI: `npm install -g expo-cli`
- Supabase account and project
- Razorpay account (for payments)
- Google Maps API key (for maps)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd promate
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Create a `.env` file in the root directory:
   ```env
   # Supabase
   EXPO_PUBLIC_SUPABASE_URL=your_supabase_url
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   
   # Razorpay
   EXPO_PUBLIC_RAZORPAY_KEY_ID=your_razorpay_key_id
   
   # Google Maps (optional, for enhanced map features)
   EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
   ```

4. **Update environment config**
   
   Edit `src/config/env.ts` with your actual credentials:
   ```typescript
   export const ENV = {
     SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL || 'your_supabase_url',
     SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'your_anon_key',
     RAZORPAY_KEY_ID: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || 'your_razorpay_key',
   };
   ```

## Database Setup

Run the following SQL in your Supabase SQL editor to create the required tables:

```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(100),
  email VARCHAR(255),
  avatar_url TEXT,
  role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'runner', 'admin')),
  is_active BOOLEAN DEFAULT true,
  is_online BOOLEAN DEFAULT false,
  rating DECIMAL(3,2) DEFAULT 5.00,
  wallet_balance DECIMAL(10,2) DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tasks table
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) NOT NULL,
  runner_id UUID REFERENCES users(id),
  pickup_location TEXT NOT NULL,
  pickup_lat DECIMAL(10,8) NOT NULL,
  pickup_lng DECIMAL(11,8) NOT NULL,
  drop_location TEXT NOT NULL,
  drop_lat DECIMAL(10,8) NOT NULL,
  drop_lng DECIMAL(11,8) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  distance DECIMAL(10,2),
  pricing_tier VARCHAR(20) DEFAULT 'recommended',
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled')),
  otp VARCHAR(6),
  proof_image TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Transactions table
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('credit', 'debit', 'withdrawal')),
  amount DECIMAL(10,2) NOT NULL,
  description TEXT,
  razorpay_payment_id VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

-- Create policies (adjust based on your security requirements)
CREATE POLICY "Users can view own data" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own data" ON users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Anyone can insert users" ON users FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can view own tasks" ON tasks FOR SELECT USING (auth.uid() = user_id OR auth.uid() = runner_id);
CREATE POLICY "Users can create tasks" ON tasks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Runners can update assigned tasks" ON tasks FOR UPDATE USING (auth.uid() = runner_id OR auth.uid() = user_id);

CREATE POLICY "Users can view own transactions" ON transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create transactions" ON transactions FOR INSERT WITH CHECK (auth.uid() = user_id);
```

## Running the App

### Development

```bash
# Start the development server
npm start

# Run on Android
npm run android

# Run on iOS
npm run ios

# Run on web
npm run web
```

### Production Build

```bash
# Build for Android
npm run build:android

# Build for iOS
npm run build:ios

# Preview builds
npm run build:android:preview
npm run build:ios:preview
```

## Project Structure

```
promate/
├── App.tsx                  # Main app entry point
├── src/
│   ├── components/          # Reusable UI components
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Input.tsx
│   │   ├── Badge.tsx
│   │   ├── Avatar.tsx
│   │   ├── PriceDisplay.tsx
│   │   ├── Loading.tsx
│   │   ├── EmptyState.tsx
│   │   └── index.ts
│   ├── config/
│   │   ├── env.ts           # Environment configuration
│   │   ├── supabase.ts      # Supabase client
│   │   └── theme.ts         # Theme colors and styles
│   ├── navigation/
│   │   ├── RootNavigator.tsx
│   │   ├── AuthNavigator.tsx
│   │   ├── UserTabNavigator.tsx
│   │   ├── RunnerTabNavigator.tsx
│   │   ├── AdminTabNavigator.tsx
│   │   └── types.ts         # Navigation type definitions
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── PhoneEntryScreen.tsx
│   │   │   ├── OtpVerificationScreen.tsx
│   │   │   └── ProfileSetupScreen.tsx
│   │   ├── user/
│   │   │   ├── HomeScreen.tsx
│   │   │   ├── CreateTaskScreen.tsx
│   │   │   ├── PaymentScreen.tsx
│   │   │   ├── TrackTaskScreen.tsx
│   │   │   ├── TaskHistoryScreen.tsx
│   │   │   ├── WalletScreen.tsx
│   │   │   └── ProfileScreen.tsx
│   │   ├── runner/
│   │   │   ├── RunnerHomeScreen.tsx
│   │   │   ├── TaskListScreen.tsx
│   │   │   └── TaskExecutionScreen.tsx
│   │   └── admin/
│   │       ├── DashboardScreen.tsx
│   │       ├── UserManagementScreen.tsx
│   │       └── TaskManagementScreen.tsx
│   └── stores/
│       ├── authStore.ts     # Authentication state
│       ├── taskStore.ts     # Task management state
│       ├── walletStore.ts   # Wallet state
│       ├── runnerStore.ts   # Runner state
│       └── adminStore.ts    # Admin state
├── app.json                 # Expo configuration
├── package.json
└── tsconfig.json
```

## Key Components

### Authentication Flow
1. Phone number entry
2. OTP verification (simulated in development)
3. Profile setup with role selection

### Task Creation Flow
1. Select pickup location on map
2. Select drop location on map
3. Add task description
4. Choose pricing tier
5. Review and proceed to payment
6. Pay via Razorpay or wallet

### Runner Task Flow
1. Go online to receive tasks
2. View nearby available tasks
3. Accept a task
4. Navigate to pickup location
5. Start task (mark as in progress)
6. Navigate to drop location
7. Capture proof photo
8. Enter OTP from customer
9. Complete task

## Environment Variables

| Variable | Description |
|----------|-------------|
| `EXPO_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous key |
| `EXPO_PUBLIC_RAZORPAY_KEY_ID` | Razorpay Key ID |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Maps API key (optional) |

## Troubleshooting

### Common Issues

1. **"Cannot find module" errors**
   ```bash
   npm install
   ```

2. **TypeScript errors**
   ```bash
   npm install --save-dev @types/react @types/react-native @types/node
   ```

3. **Map not loading**
   - Ensure you have a valid Google Maps API key
   - Enable Maps SDK in Google Cloud Console

4. **Razorpay not working**
   - Verify your Razorpay Key ID
   - Test in Razorpay test mode first

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License - see LICENSE file for details
