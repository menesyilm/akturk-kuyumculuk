export function getWhatsAppEnquiryLink(message: string) {
  return `https://wa.me/905312831934?text=${encodeURIComponent(message)}`;
}
