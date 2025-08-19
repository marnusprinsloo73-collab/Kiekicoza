import crypto from 'crypto';

export interface PayfastPaymentData {
  merchant_id: string;
  merchant_key: string;
  return_url: string;
  cancel_url: string;
  notify_url: string;
  name_first: string;
  name_last: string;
  email_address: string;
  m_payment_id: string;
  amount: string;
  item_name: string;
  item_description: string;
  custom_str1?: string;
  custom_str2?: string;
  custom_str3?: string;
  custom_str4?: string;
  custom_str5?: string;
  passphrase?: string;
}

export interface PayfastITNData {
  m_payment_id: string;
  pf_payment_id: string;
  payment_status: 'COMPLETE' | 'FAILED' | 'CANCELLED';
  item_name: string;
  item_description: string;
  amount_gross: string;
  amount_fee: string;
  amount_net: string;
  custom_str1?: string;
  custom_str2?: string;
  custom_str3?: string;
  custom_str4?: string;
  custom_str5?: string;
  name_first: string;
  name_last: string;
  email_address: string;
  merchant_id: string;
  signature: string;
}

export class PayfastService {
  private merchantId: string;
  private merchantKey: string;
  private passphrase: string;
  private testMode: boolean;

  constructor() {
    this.merchantId = process.env.PAYFAST_MERCHANT_ID || '';
    this.merchantKey = process.env.PAYFAST_MERCHANT_KEY || '';
    this.passphrase = process.env.PAYFAST_PASSPHRASE || '';
    this.testMode = false; // Using production credentials
    
    // Validate required credentials
    if (!this.merchantId || !this.merchantKey) {
      console.error('PayFast Service: Missing required credentials. Please set PAYFAST_MERCHANT_ID and PAYFAST_MERCHANT_KEY environment variables.');
    }
    
    console.log('PayFast Service initialized:', {
      merchantId: this.merchantId ? `${this.merchantId.substring(0, 4)}...` : 'MISSING',
      merchantKey: this.merchantKey ? `${this.merchantKey.substring(0, 4)}...` : 'MISSING',
      passphrase: this.passphrase ? 'SET' : 'EMPTY',
      testMode: this.testMode,
      configured: !!(this.merchantId && this.merchantKey)
    });
  }

  getPaymentUrl(): string {
    return this.testMode 
      ? 'https://sandbox.payfast.co.za/eng/process'
      : 'https://www.payfast.co.za/eng/process';
  }

  generateSignature(data: any): string {
    // PayFast signature generation - exact implementation per documentation
    const orderedKeys = [
      'merchant_id', 'merchant_key', 'return_url', 'cancel_url', 'notify_url',
      'name_first', 'name_last', 'email_address', 'm_payment_id', 'amount',
      'item_name', 'item_description', 'custom_str1', 'custom_str2', 'custom_str3',
      'custom_str4', 'custom_str5'
    ];
    
    let pfOutput = '';
    
    // Build parameter string in exact order
    for (const key of orderedKeys) {
      if (data[key] !== undefined && data[key] !== '') {
        const value = String(data[key]).trim();
        pfOutput += `${key}=${encodeURIComponent(value).replace(/%20/g, '+')}&`;
      }
    }
    
    // Remove trailing &
    let getString = pfOutput.slice(0, -1);
    
    // Add passphrase if present
    if (this.passphrase && this.passphrase.trim() !== '') {
      getString += `&passphrase=${encodeURIComponent(this.passphrase.trim()).replace(/%20/g, '+')}`;
    }
    
    console.log('PayFast signature string:', getString);
    
    // Generate MD5 hash
    const signature = crypto.createHash('md5').update(getString).digest('hex');
    console.log('Generated signature:', signature);
    
    return signature;
  }

  createPaymentData(orderData: {
    orderId: string;
    amount: number;
    itemName: string;
    itemDescription: string;
    customerName: string;
    customerEmail: string;
    returnUrl: string;
    cancelUrl: string;
    notifyUrl: string;
    customData?: Record<string, string>;
  }): PayfastPaymentData & { signature: string } {
    if (!this.merchantId || !this.merchantKey) {
      throw new Error('PayFast credentials not configured. Please set PAYFAST_MERCHANT_ID and PAYFAST_MERCHANT_KEY environment variables.');
    }
    console.log('Creating PayFast payment with merchant credentials:', {
      merchantId: this.merchantId,
      merchantIdLength: this.merchantId.length,
      merchantKey: this.merchantKey.substring(0, 4) + '...',
      orderId: orderData.orderId,
      amount: orderData.amount
    });
    
    const [firstName, ...lastNameParts] = orderData.customerName.split(' ');
    const lastName = lastNameParts.join(' ') || '';

    const paymentData: PayfastPaymentData = {
      merchant_id: this.merchantId,
      merchant_key: this.merchantKey,
      return_url: orderData.returnUrl,
      cancel_url: orderData.cancelUrl,
      notify_url: orderData.notifyUrl,
      name_first: firstName,
      name_last: lastName,
      email_address: orderData.customerEmail,
      m_payment_id: orderData.orderId,
      amount: orderData.amount.toFixed(2),
      item_name: orderData.itemName,
      item_description: orderData.itemDescription,
      custom_str1: orderData.customData?.str1,
      custom_str2: orderData.customData?.str2,
      custom_str3: orderData.customData?.str3,
      custom_str4: orderData.customData?.str4,
      custom_str5: orderData.customData?.str5,
    };

    const signature = this.generateSignature(paymentData);

    console.log('Final PayFast payment data being sent:', {
      merchant_id: paymentData.merchant_id,
      merchant_key: paymentData.merchant_key.substring(0, 4) + '...',
      amount: paymentData.amount,
      item_name: paymentData.item_name,
      signature: signature.substring(0, 8) + '...',
      return_url: paymentData.return_url,
      cancel_url: paymentData.cancel_url,
      notify_url: paymentData.notify_url
    });

    return {
      ...paymentData,
      signature,
    };
  }

  verifyPayment(itnData: PayfastITNData): boolean {
    try {
      console.log("=== PayFast Signature Verification ===");
      console.log("ITN Data received:", itnData);
      
      // Create a copy without the signature for verification
      const dataForSignature = { ...itnData };
      delete dataForSignature.signature;
      
      console.log("Data for signature generation:", dataForSignature);
      
      const expectedSignature = this.generateSignature(dataForSignature);
      const receivedSignature = itnData.signature;
      
      console.log("Expected signature:", expectedSignature);
      console.log("Received signature:", receivedSignature);
      
      const isValid = expectedSignature === receivedSignature;
      console.log("Signature verification result:", isValid);
      
      return isValid;
    } catch (error) {
      console.error('Signature verification error:', error);
      return false;
    }
  }

  async validatePayment(itnData: PayfastITNData): Promise<boolean> {
    try {
      console.log("=== PayFast Payment Validation ===");
      
      // Step 1: Verify signature
      console.log("Step 1: Verifying signature...");
      if (!this.verifyPayment(itnData)) {
        console.error('❌ PayFast signature verification failed');
        return false;
      }
      console.log("✅ Signature verification passed");

      // Step 2: Validate with PayFast servers
      console.log("Step 2: Validating with PayFast servers...");
      const validateUrl = this.testMode
        ? 'https://sandbox.payfast.co.za/eng/query/validate'
        : 'https://www.payfast.co.za/eng/query/validate';

      console.log("Validation URL:", validateUrl);
      
      // Prepare validation data (exclude signature)
      const validationData = { ...itnData };
      delete validationData.signature;
      
      console.log("Validation data being sent:", validationData);

      const response = await fetch(validateUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Kieki Payment System'
        },
        body: new URLSearchParams(validationData as any).toString(),
        // timeout: 10000 // 10 second timeout
      });

      console.log("PayFast validation response status:", response.status);
      
      const result = await response.text();
      console.log("PayFast validation response body:", result);
      
      const isValid = result.trim() === 'VALID';
      console.log("Validation result:", isValid ? "✅ VALID" : "❌ INVALID");
      
      return isValid;
    } catch (error) {
      console.error('❌ PayFast validation error:', error);
      // In production, return false. In development, log warning but continue
      if (process.env.NODE_ENV === 'development') {
        console.warn('⚠️ Continuing despite validation error in development mode');
        return true;
      }
      return false;
    }
  }
}

export const payfastService = new PayfastService();