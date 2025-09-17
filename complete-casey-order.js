// Temporary script to manually complete Casey's order
import { PaymentFlowService } from './server/payment-flow.js';

const paymentFlowService = new PaymentFlowService();
const orderId = 'KK-1758033722509-C1AI9F7YC';

console.log('Starting manual completion for Casey\'s order:', orderId);

try {
  const result = await paymentFlowService.manualCompleteOrder(orderId);
  if (result) {
    console.log('✅ Order completed successfully!');
    console.log('Casey should receive an email with download links.');
  } else {
    console.log('❌ Failed to complete order');
  }
} catch (error) {
  console.error('Error completing order:', error);
}