const orderPhone = '904623210668';
const orderMessage = 'Merhaba, sipariş vermek istiyorum.';

export const whatsappOrderUrl = `https://wa.me/${orderPhone}?text=${encodeURIComponent(orderMessage)}`;
