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
    this.merchantId = process.env.PAYFAST_MERCHANT_ID!;
    this.merchantKey = process.env.PAYFAST_MERCHANT_KEY!;
    this.passphrase = process.env.PAYFAST_PASSPHRASE || '';
    this.testMode = false; // Using production credentials
    
    console.log('PayFast Service initialized:', {
      merchantId: this.merchantId ? `${this.merchantId.substring(0, 4)}...` : 'MISSING',
      merchantKey: this.merchantKey ? `${this.merchantKey.substring(0, 4)}...` : 'MISSING',
      passphrase: this.passphrase ? 'SET' : 'EMPTY',
      testMode: this.testMode
    });
  }

  getPaymentUrl(): string {
    return this.testMode 
      ? 'https://sandbox.payfast.co.za/eng/process'
      : 'https://www.payfast.co.za/eng/process';
  }

  generateSignature(data: Partial<PayfastPaymentData>): string {
    // Remove signature and empty values, including passphrase from data object
    const filteredData = Object.entries(data)
      .filter(([key, value]) => 
        key !== 'signature' && 
        key !== 'passphrase' && 
        value !== '' && 
        value !== null && 
        value !== undefined
      )
      .sort(([a], [b]) => a.localeCompare(b));

    // Create parameter string without URL encoding (PayFast requirement)
    let paramString = filteredData
      .map(([key, value]) => `${key}=${String(value)}`)
      .join('&');

    // Add passphrase if provided
    if (this.passphrase) {
      paramString += `&passphrase=${this.passphrase}`;
    }

    console.log('PayFast signature string:', paramString);

    // Generate MD5 hash
    const signature = crypto.createHash('md5').update(paramString).digest('hex');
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
    const signature = this.generateSignature(itnData);
    return signature === itnData.signature;
  }

  async validatePayment(itnData: PayfastITNData): Promise<boolean> {
    try {
      // Verify signature first
      if (!this.verifyPayment(itnData)) {
        console.error('Payfast signature verification failed');
        return false;
      }

      // Validate with Payfast servers
      const validateUrl = this.testMode
        ? 'https://sandbox.payfast.co.za/eng/query/validate'
        : 'https://www.payfast.co.za/eng/query/validate';

      const response = await fetch(validateUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(itnData as any).toString(),
      });

      const result = await response.text();
      return result === 'VALID';
    } catch (error) {
      console.error('Payfast validation error:', error);
      return false;
    }
  }
}

export const payfastService = new PayfastService();