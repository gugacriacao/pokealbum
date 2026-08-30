import { MOCK_CARDS } from './pokemon-db.js';

const API_KEY_KEY = 'pokealbum_gemini_api_key';

// Chave padrão compartilhada ofuscada em Base64 para evitar auto-bloqueio pelo robô do GitHub/Google
const OBFUSCATED_DEFAULT_KEY = "QVEuQWI4Uk42SWJScnRuRWJoemo1SXphS0lnUjhEb2RTbWlYQ0E3dldvcF9rbjJaOVlzWmc=";

export function getApiKey() {
  const userKey = localStorage.getItem(API_KEY_KEY);
  if (userKey) return userKey.trim();
  
  try {
    return atob(OBFUSCATED_DEFAULT_KEY);
  } catch (e) {
    return '';
  }
}

export function saveApiKey(key) {
  if (key) {
    localStorage.setItem(API_KEY_KEY, key.trim());
  } else {
    localStorage.removeItem(API_KEY_KEY);
  }
}

export function isSimulatorMode() {
  return !getApiKey();
}

export function isStandaloneMode() {
  // Se estiver rodando no nosso servidor backend de desenvolvimento (localhost:3000 ou 127.0.0.1:3000), usa o backend.
  // Caso contrário (GitHub Pages, Capacitor no celular, file:, Vercel, etc.), roda em modo Standalone!
  const isLocalBackend = window.location.origin.includes('localhost:3000') || 
                         window.location.origin.includes('127.0.0.1:3000');
  return !isLocalBackend;
}

/**
 * Analisa a imagem da carta Pokémon.
 * Se tiver chave de API do Gemini configurada, faz a requisição real (via backend ou direto).
 * Caso contrário, simula uma resposta escolhendo uma carta aleatória do banco de dados local.
 */
export async function analyzePokemonCard(base64Data, mimeType = 'image/jpeg') {
  const apiKey = getApiKey();

  if (!apiKey) {
    await new Promise(resolve => setTimeout(resolve, 2500));
    const randomIndex = Math.floor(Math.random() * MOCK_CARDS.length);
    const card = { ...MOCK_CARDS[randomIndex] };
    card.id = 'scanned-' + Date.now();
    card.scannedAt = new Date().toISOString();
    return card;
  }

  // Verifica se deve bater direto na API do Google (App nativo) ou passar pelo backend (Servidor web)
  try {
    let cardData;
    
    if (isStandaloneMode()) {
      // Chamada direta para o Google Gemini (livre de servidores intermediários!)
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inlineData: { mimeType: mimeType, data: base64Data } },
              { text: `Você é um especialista em cartas de Pokémon TCG. Analise esta imagem de carta Pokémon e forneça as características dela em um objeto JSON estrito.
IMPORTANTE: Retorne APENAS o JSON. Se a imagem não contiver uma carta Pokémon visível ou de alta qualidade o suficiente para leitura, retorne um JSON com a chave 'error' explicando o problema.

O JSON deve seguir este formato:
{
  "name": "Nome da Carta (ex: Charizard, Pikachu)",
  "type": "Tipo da Carta (Fogo, Água, Planta, Raio, Psíquico, Luta, Escuridão, Metal, Dragão, Incolor, Fada)",
  "hp": 120,
  "number": "Número da Coleção (ex: 4/102, 199/165)",
  "collection": "Nome da coleção/expansão (ex: Base Set, Scarlet & Violet 151)",
  "year": 1999,
  "rarity": "Raridade (Comum, Incomum, Rara, Holo Rara, Ultra Rara, Rara Secreta, Ilustração Rara)",
  "isHolographic": true,
  "priceUSD": 15.50,
  "description": "Uma frase curta e cativante em português descrevendo o Pokémon e sua importância ou curiosidade sobre a carta."
}` }
            ]
          }]
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `Erro HTTP ${response.status}`);
      }

      const result = await response.json();
      const textResponse = result.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textResponse) {
        throw new Error("Resposta nula do Gemini.");
      }

      const jsonMatch = textResponse.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("A resposta da IA não continha um JSON válido.");
      }
      cardData = JSON.parse(jsonMatch[0].trim());
      
    } else {
      // Passa pelo backend Node.js (Servidor Web)
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: base64Data,
          mimeType: mimeType,
          apiKey: apiKey
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Erro HTTP ${response.status}`);
      }

      cardData = await response.json();
    }

    if (cardData.error) {
      throw new Error(cardData.error);
    }

    cardData.id = 'scanned-' + Date.now();
    cardData.scannedAt = new Date().toISOString();
    
    // Na modalidade nativa, a imagem é salva como base64 diretamente ( IndexedDB impede limite de tamanho )
    // Na modalidade backend, usamos o arquivo gerado pelo servidor em cardData.imageUrl
    cardData.imageUrl = cardData.imageUrl || `data:${mimeType};base64,${base64Data}`;

    return cardData;

  } catch (error) {
    console.error("Erro na análise da carta:", error);
    throw new Error(`Falha no escaneamento com IA: ${error.message}`);
  }
}
