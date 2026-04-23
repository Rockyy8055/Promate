// Mock for react-native-razorpay to work in Expo Go
// This provides a stub implementation that simulates payment success

export interface RazorpayOptions {
  key_id?: string;
  key?: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  image?: string;
  order_id?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
}

export interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

class RazorpayCheckoutMock {
  static open(options: RazorpayOptions): Promise<RazorpayResponse> {
    console.log('Razorpay Mock: Simulating payment...', options);
    
    // Simulate successful payment after 1 second
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          razorpay_payment_id: `pay_mock_${Date.now()}`,
          razorpay_order_id: options.order_id,
          razorpay_signature: `sig_mock_${Date.now()}`,
        });
      }, 1000);
    });
  }
}

export default RazorpayCheckoutMock;
