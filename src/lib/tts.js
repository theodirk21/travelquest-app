export function falarTexto(texto, codigoVoz = 'fr-CA') {
    if (!('speechSynthesis' in window)) {
      alert("Seu navegador não suporta síntese de voz.");
      return;
    }
  
    window.speechSynthesis.cancel(); // Para qualquer áudio anterior
    const utterance = new SpeechSynthesisUtterance(texto);
    utterance.lang = codigoVoz; // Ex: 'fr-CA' para Quebec/Montreal ou 'en-CA' para Toronto
    utterance.rate = 0.9; // Um pouco mais devagar para facilitar o entendimento
    window.speechSynthesis.speak(utterance);
  }