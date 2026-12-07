const paymentMethods = [
  { name: 'Apple Pay', file: 'apple-pay' },
  { name: 'Google Pay', file: 'google-pay' },
  { name: 'Mastercard', file: 'mastercard' },
  { name: 'Visa', file: 'visa' },
];

export default function PaymentMethods() {
  return (
    <div className="payment-methods" role="group" aria-label="Payment methods">
      {paymentMethods.map(({ name, file }) => (
        <img key={file} src={`/payment/card_${file}.svg`} alt={name} width={48} height={32} />
      ))}
    </div>
  );
}
