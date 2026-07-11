import { isStandaloneMode } from './gemini-service.js';

// Tradutor de Tipos do Pokémon TCG
const TYPE_TRANSLATIONS = {
  'fire': 'Fogo',
  'water': 'Água',
  'grass': 'Planta',
  'lightning': 'Raio',
  'psychic': 'Psíquico',
  'fighting': 'Luta',
  'darkness': 'Escuridão',
  'metal': 'Metal',
  'dragon': 'Dragão',
  'colorless': 'Incolor',
  'fairy': 'Fada'
};

// Tradutor de Raridades do Pokémon TCG
const RARITY_TRANSLATIONS = {
  'common': 'Comum',
  'uncommon': 'Incomum',
  'rare': 'Rara',
  'rare holo': 'Holo Rara',
  'rare ultra': 'Ultra Rara',
  'rare secret': 'Rara Secreta',
  'double rare': 'Dupla Rara',
  'ultra rare': 'Ultra Rara',
  'illustration rare': 'Ilustração Rara',
  'special illustration rare': 'Ilustração Especial Rara',
  'promo': 'Promocional',
  'rare holo vmax': 'Holo VMAX Rara',
  'rare holo vstar': 'Holo VSTAR Rara'
};

/**
 * Converte o objeto da Pokémon TCG API no nosso formato simplificado.
 */
export function formatTcgApiCard(apiCard) {
  const types = apiCard.types || [];
  const primaryTypeEnglish = types[0] ? types[0].toLowerCase() : 'colorless';
  const typeTranslated = TYPE_TRANSLATIONS[primaryTypeEnglish] || 'Incolor';
  
  const rarityEnglish = apiCard.rarity ? apiCard.rarity.toLowerCase() : 'common';
  const rarityTranslated = RARITY_TRANSLATIONS[rarityEnglish] || apiCard.rarity || 'Comum';
  
  const isHolo = apiCard.rarity ? (
    apiCard.rarity.toLowerCase().includes('holo') || 
    apiCard.rarity.toLowerCase().includes('secret') || 
    apiCard.rarity.toLowerCase().includes('illustration') || 
    apiCard.rarity.toLowerCase().includes('ultra')
  ) : false;

  const priceUSD = extractPrice(apiCard);
  const numberLabel = apiCard.set ? `${apiCard.number}/${apiCard.set.printedTotal || apiCard.set.total}` : apiCard.number;
  
  const collectionName = apiCard.set ? `${apiCard.set.name} (${apiCard.set.series || ''})` : 'Coleção Desconhecida';
  const year = apiCard.set && apiCard.set.releaseDate ? parseInt(apiCard.set.releaseDate.split('/')[0]) : new Date().getFullYear();

  return {
    id: apiCard.id || 'tcg-' + Date.now(),
    name: apiCard.name,
    type: typeTranslated,
    hp: parseInt(apiCard.hp) || 0,
    number: numberLabel,
    collection: collectionName,
    year: year,
    rarity: rarityTranslated,
    isHolographic: isHolo,
    priceUSD: priceUSD,
    description: `Carta oficial da coleção ${collectionName}, desenhada pelo artista ${apiCard.artist || 'desconhecido'}.`,
    imageUrl: apiCard.images?.large || apiCard.images?.small || 'https://images.pokemontcg.io/base1/58_hires.png'
  };
}

/**
 * Extrai o preço mais adequado em USD do objeto da API
 */
function extractPrice(apiCard) {
  if (apiCard.tcgplayer && apiCard.tcgplayer.prices) {
    const prices = apiCard.tcgplayer.prices;
    // Tenta obter preços na ordem de preferência
    const priceTypes = ['holofoil', 'normal', 'reverseHolofoil', '1stEditionHolofoil'];
    for (const type of priceTypes) {
      if (prices[type] && prices[type].market) {
        return prices[type].market;
      }
      if (prices[type] && prices[type].mid) {
        return prices[type].mid;
      }
    }
  }
  
  if (apiCard.cardmarket && apiCard.cardmarket.prices) {
    const marketPrices = apiCard.cardmarket.prices;
    if (marketPrices.averageSellPrice) {
      return marketPrices.averageSellPrice;
    }
    if (marketPrices.trendPrice) {
      return marketPrices.trendPrice;
    }
  }

  // Fallback padrão se não houver cotação
  return 1.50; 
}

/**
 * Busca cartas Pokémon na API oficial por nome.
 * 
 * @param {string} name Nome do Pokémon a ser pesquisado (ex: "Charizard")
 * @returns {Promise<Array>} Lista de cartas formatadas no nosso padrão
 */
export async function searchCardsFromWeb(name) {
  try {
    if (!name || name.trim().length < 2) return [];
    
    let url;
    if (isStandaloneMode()) {
      const query = `name:"*${name.replace(/["'*]/g, '').trim()}*"`;
      url = `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(query)}&pageSize=30&orderBy=-set.releaseDate`;
    } else {
      url = `/api/search?name=${encodeURIComponent(name)}`;
    }
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Erro na API: ${response.status}`);
    }
    
    const json = await response.json();
    if (!json.data || !Array.isArray(json.data)) return [];
    
    return json.data.map(formatTcgApiCard);
  } catch (err) {
    console.error("Falha ao buscar cartas:", err);
    throw new Error(`Não foi possível buscar na internet: ${err.message}`);
  }
}

/**
 * Tenta encontrar a correspondência exata de uma carta baseando-se no nome e número da coleção.
 * Útil para o escaneamento por câmera.
 * 
 * @param {string} name Nome da carta
 * @param {string} number Número da carta (ex: "4" ou "4/102")
 * @returns {Promise<Object|null>} A carta formatada correspondente ou null
 */
export async function findExactCardOnWeb(name, number) {
  try {
    if (!name) return null;
    
    let url;
    if (isStandaloneMode()) {
      let query = `name:"${name.trim()}"`;
      if (number) {
        const cleanNumber = number.split('/')[0].trim();
        query += ` number:"${cleanNumber}"`;
      }
      url = `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(query)}&pageSize=3`;
    } else {
      url = `/api/exact?name=${encodeURIComponent(name)}&number=${encodeURIComponent(number || '')}`;
    }
    
    const response = await fetch(url);
    if (!response.ok) return null;
    
    const json = await response.json();
    if (json.data && json.data.length > 0) {
      return formatTcgApiCard(json.data[0]);
    }
    
    // Fallback standalone sem número
    if (isStandaloneMode()) {
      const fallbackUrl = `https://api.pokemontcg.io/v2/cards?q=name:"${name.trim()}"&pageSize=1`;
      const fallbackResponse = await fetch(fallbackUrl);
      if (!fallbackResponse.ok) return null;
      
      const fallbackJson = await fallbackResponse.json();
      if (fallbackJson.data && fallbackJson.data.length > 0) {
        return formatTcgApiCard(fallbackJson.data[0]);
      }
    }
    
    return null;
  } catch (err) {
    console.warn("Erro ao buscar carta exata:", err);
    return null;
  }
}
