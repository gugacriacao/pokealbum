import { analyzePokemonCard, getApiKey, saveApiKey, isSimulatorMode, isStandaloneMode } from './gemini-service.js';
import { MOCK_CARDS } from './pokemon-db.js';
import { searchCardsFromWeb, findExactCardOnWeb } from './tcg-api-service.js';

// Mapeamento de coleções conhecidas e total de cartas (para barras de progresso e checklists)
const SET_TOTAL_CARDS = {
  '151': 165,
  'Base Set': 102,
  'Jungle': 64,
  'Fossil': 62,
  'Base Set 2': 130,
  'Team Rocket': 82,
  'Gym Heroes': 132,
  'Gym Challenge': 132,
  'Neo Genesis': 111,
  'Neo Discovery': 75,
  'Neo Revelation': 64,
  'Neo Destiny': 105,
  'Ruby & Sapphire': 109,
  'Sandstorm': 100,
  'Dragon': 97,
  'Astral Radiance': 189,
  'Crown Zenith': 159,
  'Lost Origin': 196,
  'Silver Tempest': 195,
  'Scarlet & Violet': 198,
  'Paldea Evolved': 193,
  'Obsidian Flames': 197,
  'Paradox Rift': 182,
  'Temporal Forces': 162,
  'Twilight Masquerade': 167,
  'Shrouded Fable': 99,
  'Stellar Crown': 142,
  'Surging Sparks': 191,
  'Prismatic Evolutions': 175,
  'Genetic Apex': 226,  // Pocket Set
  'Promo-A': 36         // Pocket Set
};

// Taxa de câmbio USD -> BRL
let usdToBrlRate = 5.50; 
const LOCAL_STORAGE_DB_KEY = 'pokealbum_multiuser_db_v2';
const OLD_LOCAL_STORAGE_KEY = 'pokealbum_joaquim_collection';

// Estado global da aplicação
let db = {
  users: [],
  proposals: [],
  currentUserId: ''
};

let state = {
  activeFilter: 'todos',
  searchQuery: '',
  activeTab: 'tab-album',
  tradeTargetCard: null, // Carta que o usuário quer obter numa troca
  viewMode: 'grid',      // 'grid' ou 'collections'
  checklistMode: false   // ver apenas as obtidas ou ver checklist completo (incluindo cinzas)
};

// Câmera (fluxo de mídia)
let mediaStream = null;
let autoCaptureTimer = null;

// Elementos do DOM
const dom = {
  // Cabeçalho
  headerAvatar: document.getElementById('header-avatar'),
  headerProfileName: document.getElementById('header-profile-name'),

  // Abas e Painéis
  tabPanes: document.querySelectorAll('.tab-pane'),
  navItems: document.querySelectorAll('.top-nav-buttons .nav-btn'),
  navTradeBadge: document.getElementById('nav-trade-badge'),
  
  // Elementos do Álbum (Aba 1)
  totalValue: document.getElementById('total-value'),
  cardCount: document.getElementById('card-count'),
  searchInput: document.getElementById('search-input'),
  filtersContainer: document.getElementById('filters-container'),
  albumCount: document.getElementById('album-count'),
  emptyState: document.getElementById('empty-state'),
  albumGrid: document.getElementById('album-grid'),
  viewModeGrid: document.getElementById('view-mode-grid'),
  viewModeCollections: document.getElementById('view-mode-collections'),
  checklistToggleContainer: document.getElementById('checklist-toggle-container'),
  checklistModeToggle: document.getElementById('checklist-mode-toggle'),
  checklistLabelText: document.getElementById('checklist-label-text'),
  collectionsGrid: document.getElementById('collections-grid'),
  
  // Elementos das Repetidas (Aba 2)
  dupValue: document.getElementById('dup-value'),
  dupCount: document.getElementById('dup-count'),
  dupBadge: document.getElementById('dup-badge'),
  dupEmptyState: document.getElementById('dup-empty-state'),
  dupGrid: document.getElementById('dup-grid'),
  btnExportDupPdf: document.getElementById('btn-export-dup-pdf'),
  btnShareDupWa: document.getElementById('btn-share-dup-wa'),

  // Elementos da Central de Trocas (Aba 3)
  tradesEmptyState: document.getElementById('trades-empty-state'),
  tradesGrid: document.getElementById('trades-grid'),
  proposalsReceivedList: document.getElementById('proposals-received-list'),
  proposalsSentList: document.getElementById('proposals-sent-list'),
  tradeProposalOverlay: document.getElementById('trade-proposal-overlay'),
  tradeProposalInstructions: document.getElementById('trade-proposal-instructions'),
  tradeProposalMessage: document.getElementById('trade-proposal-message'),
  closeTradeProposal: document.getElementById('close-trade-proposal'),
  proposalSelectorEmpty: document.getElementById('proposal-selector-empty'),
  proposalSelectorGrid: document.getElementById('proposal-selector-grid'),

  // Elementos do Ajustes (Aba 4)
  profileSelect: document.getElementById('profile-select'),
  btnDeleteProfile: document.getElementById('btn-delete-profile'),
  newProfileName: document.getElementById('new-profile-name'),
  btnCreateProfile: document.getElementById('btn-create-profile'),
  configApiKey: document.getElementById('config-api-key'),
  btnSaveApiKey: document.getElementById('btn-save-api-key'),
  btnTestApiKey: document.getElementById('btn-test-api-key'),
  configApiStatus: document.getElementById('config-api-status'),
  
  // Elementos do Perfil de Contato [NEW]
  contactProfileName: document.getElementById('contact-profile-name'),
  profilePhone: document.getElementById('profile-phone'),
  profileAllowWa: document.getElementById('profile-allow-wa'),
  btnSaveContact: document.getElementById('btn-save-contact'),
  btnExportBackup: document.getElementById('btn-export-backup'),
  btnImportBackup: document.getElementById('btn-import-backup'),
  backupFileInput: document.getElementById('backup-file-input'),
  btnLoadMockData: document.getElementById('btn-load-mock-data'),
  btnResetApp: document.getElementById('btn-reset-app'),
  
  // FAB de Câmera
  openScannerBtn: document.getElementById('open-scanner'),

  // OVERLAY: Scanner
  scannerOverlay: document.getElementById('scanner-overlay'),
  closeScannerBtn: document.getElementById('close-scanner'),
  webcam: document.getElementById('webcam'),
  cameraPlaceholder: document.getElementById('camera-placeholder'),
  scannerLaser: document.getElementById('scanner-laser'),
  scannerInfo: document.getElementById('scanner-info'),
  btnToggleCamera: document.getElementById('btn-toggle-camera'),
  btnUploadFile: document.getElementById('btn-upload-file'),
  btnCapture: document.getElementById('btn-capture'),
  fileInput: document.getElementById('file-input'),
  scanLoading: document.getElementById('scan-loading'),
  loadingText: document.getElementById('loading-text'),
  scannerToWebSearchBtn: document.getElementById('scanner-to-web-search'),

  // OVERLAY: Detalhes da Carta
  detailsOverlay: document.getElementById('details-overlay'),
  closeDetailsBtn: document.getElementById('close-details'),
  detailCard3D: document.getElementById('detail-card-3d'),
  detailCardShine: document.getElementById('detail-card-shine'),
  detailCardImg: document.getElementById('detail-card-img'),
  detailName: document.getElementById('detail-name'),
  detailCollection: document.getElementById('detail-collection'),
  detailType: document.getElementById('detail-type'),
  detailNumber: document.getElementById('detail-number'),
  detailHp: document.getElementById('detail-hp'),
  detailYear: document.getElementById('detail-year'),
  detailRarity: document.getElementById('detail-rarity'),
  detailHolo: document.getElementById('detail-holo'),
  btnToggleHolo: document.getElementById('btn-toggle-holo'),
  detailPriceBrl: document.getElementById('detail-price-brl'),
  detailPriceUsd: document.getElementById('detail-price-usd'),
  detailDescription: document.getElementById('detail-description'),
  btnDeleteCard: document.getElementById('btn-delete-card'),
  
  // Controle de Quantidade e Troca na Carta
  btnQtyDec: document.getElementById('btn-qty-dec'),
  btnQtyInc: document.getElementById('btn-qty-inc'),
  detailQty: document.getElementById('detail-qty'),
  detailForTrade: document.getElementById('detail-for-trade'),
  btnModePhysical: document.getElementById('btn-mode-physical'),
  btnModePocket: document.getElementById('btn-mode-pocket'),

  // OVERLAY: Busca na Web
  webSearchOverlay: document.getElementById('web-search-overlay'),
  openWebSearchBtn: document.getElementById('open-web-search'),
  closeWebSearchBtn: document.getElementById('close-web-search'),
  webSearchInput: document.getElementById('web-search-input'),
  btnTriggerWebSearch: document.getElementById('btn-trigger-web-search'),
  webSearchLoading: document.getElementById('web-search-loading'),
  webSearchEmpty: document.getElementById('web-search-empty'),
  webSearchGrid: document.getElementById('web-search-grid')
};

// Inicialização da Aplicação
async function init() {
  await fetchUsdRate();
  await loadDatabase();
  
  // Se for um aparelho novo (ex: celular do Bruno ou Pedro), solicita o nome do colecionador na primeira inicialização
  if (!db.users || db.users.length === 0) {
    let name = prompt("Bem-vindo ao PokéAlbum! Qual é o seu nome para criar o seu álbum?");
    if (!name || name.trim() === '') {
      name = "Colecionador";
    }
    db.users = [{ id: 'user-' + Date.now(), name: name.trim(), collection: [] }];
    db.currentUserId = db.users[0].id;
    saveDatabase();
  }
  
  // Verifica se o usuário abriu um link de compartilhamento de repetidas de um amigo
  checkAndImportSharedData();
  
  dom.configApiKey.value = getApiKey();
  setupEventListeners();
  updateViewModeButtons();
  updateProfileUI();
  switchTab('tab-album');
}

// Buscar cotação atual do Dólar
async function fetchUsdRate() {
  try {
    const url = isStandaloneMode() ? 'https://open.er-api.com/v6/latest/USD' : '/api/usd-rate';
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.rates && data.rates.BRL) {
        usdToBrlRate = data.rates.BRL;
        console.log(`Cotação atual do Dólar obtida com sucesso: R$ ${usdToBrlRate.toFixed(2)}`);
      }
    }
  } catch (err) {
    console.warn("Não foi possível buscar a cotação do dólar online. Usando taxa fixa de R$ 5.50.", err);
  }
}

// Banco de Dados IndexedDB para suportar armazenamento ilimitado de fotos no celular
const IDB_NAME = 'PokeAlbumDB';
const IDB_STORE = 'stateStore';

function initIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = (e) => {
      const dbInstance = e.target.result;
      if (!dbInstance.objectStoreNames.contains(IDB_STORE)) {
        dbInstance.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

function saveToIndexedDB(key, data) {
  return initIndexedDB().then(dbInstance => {
    return new Promise((resolve, reject) => {
      const tx = dbInstance.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const request = store.put(data, key);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }).catch(err => {
    console.error("Erro ao salvar no IndexedDB:", err);
  });
}

function loadFromIndexedDB(key) {
  return initIndexedDB().then(dbInstance => {
    return new Promise((resolve, reject) => {
      const tx = dbInstance.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const request = store.get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }).catch(err => {
    console.error("Erro ao carregar do IndexedDB:", err);
    return null;
  });
}

// Carrega banco de dados com migração de dados antigos
async function loadDatabase() {
  // Primeiro tenta carregar do IndexedDB (que suporta dados grandes de fotos)
  let storedData = await loadFromIndexedDB('pokealbum_db');
  
  if (storedData) {
    db = storedData;
    // Garante integridade
    if (!db.users || db.users.length === 0) {
      db.users = [{ id: 'user-joaquim', name: 'Joaquim', collection: [] }];
    }
    if (!db.proposals) db.proposals = [];
    if (!db.currentUserId) db.currentUserId = db.users[0].id;
    console.log("Banco de dados carregado com sucesso do IndexedDB!");
  } else {
    // Fallback para localStorage
    const stored = localStorage.getItem(LOCAL_STORAGE_DB_KEY);
    if (stored) {
      try {
        db = JSON.parse(stored);
        if (!db.users || db.users.length === 0) {
          db.users = [{ id: 'user-joaquim', name: 'Joaquim', collection: [] }];
        }
        if (!db.proposals) db.proposals = [];
        if (!db.currentUserId) db.currentUserId = db.users[0].id;
        
        // Copia os dados do localStorage para o IndexedDB para migrar
        await saveToIndexedDB('pokealbum_db', db);
        console.log("Banco de dados migrado do localStorage para o IndexedDB!");
      } catch (e) {
        console.error("Erro ao ler banco de dados do localStorage:", e);
      }
    } else {
      // Tenta migrar se houver dados da v1 antiga
      const oldStored = localStorage.getItem(OLD_LOCAL_STORAGE_KEY);
      if (oldStored) {
        try {
          const oldCollection = JSON.parse(oldStored);
          db.users[0].collection = oldCollection.map(c => ({
            ...c,
            quantity: c.quantity || 1,
            forTrade: c.forTrade || false
          }));
          await saveToIndexedDB('pokealbum_db', db);
          console.log("Migração de coleção legada concluída com sucesso!");
        } catch (e) {
          console.error("Falha ao migrar dados legados:", e);
        }
      }
    }
  }
}

function saveDatabase() {
  // Salva no IndexedDB de forma assíncrona
  saveToIndexedDB('pokealbum_db', db);
  // Mantém cópia leve no localStorage (apenas estrutura leve sem as fotos base64 pesadas para não dar erro)
  try {
    const lightDb = {
      ...db,
      users: db.users.map(u => ({
        ...u,
        collection: u.collection.map(c => ({
          ...c,
          imageUrl: c.imageUrl.startsWith('data:') ? 'https://images.pokemontcg.io/base1/103_hier.png' : c.imageUrl // Remove base64 pesada do localStorage!
        }))
      }))
    };
    localStorage.setItem(LOCAL_STORAGE_DB_KEY, JSON.stringify(lightDb));
  } catch (e) {
    // Se ainda assim estourar o localStorage, ignora
  }
}

// Retorna o usuário logado
function getCurrentUser() {
  return db.users.find(u => u.id === db.currentUserId) || db.users[0];
}

// Atualiza o contador de notificações de propostas recebidas
function updateNotificationBadge() {
  const currentUser = getCurrentUser();
  const incomingCount = db.proposals.filter(p => p.toUserId === currentUser.id).length;
  
  if (incomingCount > 0) {
    dom.navTradeBadge.textContent = incomingCount;
    dom.navTradeBadge.style.display = 'flex';
  } else {
    dom.navTradeBadge.style.display = 'none';
  }
}

// Atualiza interface dependente do perfil ativo
function updateProfileUI() {
  const user = getCurrentUser();
  dom.headerProfileName.textContent = user.name;
  dom.headerAvatar.textContent = user.name.charAt(0).toUpperCase();
  
  // Preencher dropdown de seleção de perfil
  dom.profileSelect.innerHTML = '';
  db.users.forEach(u => {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = u.name;
    opt.selected = u.id === db.currentUserId;
    dom.profileSelect.appendChild(opt);
  });

  // Preencher dados de contato na aba Ajustes
  dom.contactProfileName.textContent = user.name;
  dom.profilePhone.value = user.phone || '';
  dom.profileAllowWa.checked = user.allowWhatsapp || false;

  renderAlbum();
  renderDuplicates();
  renderTradesTab();
  updateNotificationBadge();
}

// Renderiza a aba principal (Álbum)
// Alterna a interface de botões de Modo de Exibição
function updateViewModeButtons() {
  if (state.viewMode === 'grid') {
    dom.viewModeGrid.style.background = 'var(--text-primary)';
    dom.viewModeGrid.style.color = 'var(--bg-color)';
    dom.viewModeCollections.style.background = 'transparent';
    dom.viewModeCollections.style.color = 'var(--text-secondary)';
    
    dom.albumGrid.style.display = 'grid';
    dom.collectionsGrid.style.display = 'none';
  } else {
    dom.viewModeCollections.style.background = 'var(--text-primary)';
    dom.viewModeCollections.style.color = 'var(--bg-color)';
    dom.viewModeGrid.style.background = 'transparent';
    dom.viewModeGrid.style.color = 'var(--text-secondary)';
    
    dom.albumGrid.style.display = 'none';
    dom.collectionsGrid.style.display = 'flex';
  }
}

// Renderiza visualização por Coleções / Expansões
function renderCollectionsView() {
  const user = getCurrentUser();
  const cards = user.collection || [];
  
  dom.collectionsGrid.innerHTML = '';
  
  // Agrupar cartas por coleção
  const collectionsMap = {};
  cards.forEach(card => {
    const colName = card.collection || 'Outros';
    if (!collectionsMap[colName]) {
      collectionsMap[colName] = [];
    }
    collectionsMap[colName].push(card);
  });
  
  const colNames = Object.keys(collectionsMap).sort();
  
  if (colNames.length === 0) {
    dom.collectionsGrid.style.display = 'none';
    dom.emptyState.style.display = 'flex';
    return;
  }
  
  dom.emptyState.style.display = 'none';
  dom.collectionsGrid.style.display = 'flex';
  
  colNames.forEach(colName => {
    const colCards = collectionsMap[colName];
    // Pegar quantidade de cartas únicas do set
    const uniqueCollected = colCards.length;
    // Encontrar total oficial mapeado ou pegar o maior número da coleção
    const totalSet = SET_TOTAL_CARDS[colName] || Math.max(...colCards.map(c => parseInt(c.number) || 0), 100);
    const percent = Math.min(Math.round((uniqueCollected / totalSet) * 100), 100);
    
    const setCard = document.createElement('div');
    setCard.className = 'collection-set-card';
    setCard.innerHTML = `
      <div class="set-card-header">
        <div class="set-card-name">${colName}</div>
        <div class="set-card-stats">${uniqueCollected} / ${totalSet} (${percent}%)</div>
      </div>
      <div class="set-progress-container">
        <div class="set-progress-bar" style="width: ${percent}%;"></div>
      </div>
    `;
    
    setCard.addEventListener('click', () => {
      state.activeFilter = colName;
      state.viewMode = 'grid';
      updateViewModeButtons();
      renderAlbum();
    });
    
    dom.collectionsGrid.appendChild(setCard);
  });
}

// Renderiza a aba principal (Álbum)
function renderAlbum() {
  const user = getCurrentUser();
  const cards = user.collection || [];
  
  // 1. Estatísticas
  const totalBrl = cards.reduce((sum, card) => sum + (card.priceUSD * (card.quantity || 1) * usdToBrlRate), 0);
  dom.totalValue.textContent = `R$ ${totalBrl.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  
  const totalQty = cards.reduce((sum, card) => sum + (card.quantity || 1), 0);
  dom.cardCount.textContent = totalQty;
  dom.albumCount.textContent = cards.length;
  
  // Filtros
  const uniqueTypes = [...new Set(cards.map(c => c.type))];
  const uniqueCollections = [...new Set(cards.map(c => c.collection))];
  
  // Criação dos filtros estruturados por categorias
  const filterItems = [{ value: 'todos', label: 'Todos', category: 'all' }];
  
  // Plataformas (Pocket vs Físico)
  if (cards.some(c => c.gameMode === 'pocket')) {
    filterItems.push({ value: 'TCG Pocket', label: 'TCG Pocket 📱', category: 'platform-pocket' });
  }
  if (cards.some(c => c.gameMode === 'fisico' || !c.gameMode)) {
    filterItems.push({ value: 'Físico', label: 'Físico 🃏', category: 'platform-physical' });
  }
  
  // Coleções/Sets
  uniqueCollections.sort().forEach(col => {
    filterItems.push({ value: col, label: col, category: 'collection' });
  });
  
  // Elementos/Tipos
  uniqueTypes.sort().forEach(t => {
    filterItems.push({ value: t, label: t, category: 'type' });
  });
  
  renderFilterBadges(filterItems);
  
  // Verifica se o filtro ativo é uma Coleção/Set para habilitar o modo Checklist
  const isCollectionFilter = uniqueCollections.includes(state.activeFilter);
  if (isCollectionFilter) {
    dom.checklistToggleContainer.style.display = 'flex';
    dom.checklistToggleContainer.style.opacity = '1';
    dom.checklistModeToggle.disabled = false;
    dom.checklistModeToggle.checked = state.checklistMode;
    dom.checklistLabelText.textContent = `Checklist: Faltando de "${state.activeFilter}"`;
  } else {
    dom.checklistToggleContainer.style.display = 'none';
    state.checklistMode = false;
    dom.checklistModeToggle.checked = false;
  }
  
  // Executar renderização de coleções ou do grid
  if (state.viewMode === 'collections') {
    renderCollectionsView();
    return;
  }
  
  // Filtragem e Geração do grid
  let filtered = [];
  
  if (isCollectionFilter && state.checklistMode) {
    // Modo Checklist: Gerar todos os slots numéricos oficiais
    const totalSet = SET_TOTAL_CARDS[state.activeFilter] || Math.max(...cards.filter(c => c.collection === state.activeFilter).map(c => parseInt(c.number) || 0), 100);
    const setCards = cards.filter(c => c.collection === state.activeFilter);
    
    for (let i = 1; i <= totalSet; i++) {
      const found = setCards.find(c => parseInt(c.number) === i);
      if (found) {
        filtered.push(found);
      } else {
        filtered.push({
          id: `missing-${state.activeFilter}-${i}`,
          name: `Carta #${i}`,
          number: i.toString(),
          collection: state.activeFilter,
          imageUrl: 'https://images.pokemontcg.io/base1/103_hier.png', // Card Back
          type: 'Normal',
          hp: '---',
          priceUSD: 0,
          isMissing: true,
          quantity: 0
        });
      }
    }
    
    // Ordena de modo que as cartas obtidas (isMissing falsy) fiquem no começo e as faltosas (isMissing true) abaixo delas.
    // Dentro de cada grupo, as cartas continuam ordenadas numericamente.
    filtered.sort((a, b) => {
      const aMissing = a.isMissing ? 1 : 0;
      const bMissing = b.isMissing ? 1 : 0;
      if (aMissing !== bMissing) {
        return aMissing - bMissing;
      }
      const aNum = parseInt(a.number) || 0;
      const bNum = parseInt(b.number) || 0;
      return aNum - bNum;
    });
  } else {
    // Modo Grid normal
    filtered = cards.filter(card => {
      const matchesSearch = card.name.toLowerCase().includes(state.searchQuery.toLowerCase()) || 
                            card.collection.toLowerCase().includes(state.searchQuery.toLowerCase());
      
      let matchesFilter = true;
      if (state.activeFilter !== 'todos') {
        if (state.activeFilter === 'TCG Pocket') {
          matchesFilter = card.gameMode === 'pocket';
        } else if (state.activeFilter === 'Físico') {
          matchesFilter = card.gameMode === 'fisico' || !card.gameMode;
        } else if (uniqueCollections.includes(state.activeFilter)) {
          matchesFilter = card.collection === state.activeFilter;
        } else {
          matchesFilter = card.type.toLowerCase() === state.activeFilter.toLowerCase();
        }
      }
      return matchesSearch && matchesFilter;
    });
    
    // Ordena alfabeticamente apenas no modo normal (no checklist mantemos o número)
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }
  
  if (filtered.length === 0) {
    dom.albumGrid.style.display = 'none';
    dom.emptyState.style.display = 'flex';
  } else {
    dom.emptyState.style.display = 'none';
    dom.albumGrid.style.display = 'grid';
    dom.albumGrid.innerHTML = '';
    
    filtered.forEach(card => {
      const cardEl = document.createElement('div');
      cardEl.className = `card-item ${card.isHolographic ? 'holo-card' : ''} ${card.isMissing ? 'missing-card' : ''}`;
      
      const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const typeClass = formatTypeClass(card.type);
      
      let badgeHTML = '';
      if (card.quantity > 1) {
        badgeHTML = `<div class="card-qty-badge">x${card.quantity}</div>`;
      }
      
      let tradeHTML = '';
      if (card.forTrade) {
        tradeHTML = `<div class="card-owner-tag" style="background-color: var(--accent-color); color: #111;">Para Troca</div>`;
      }
      
      let platformBadge = '';
      if (!card.isMissing) {
        const isPocket = card.gameMode === 'pocket';
        platformBadge = `<div class="card-platform-badge ${isPocket ? 'pocket' : 'physical'}">${isPocket ? 'Pocket' : 'Físico'}</div>`;
      }
      
      cardEl.innerHTML = `
        <div class="card-image-container">
          ${badgeHTML}
          ${tradeHTML}
          ${platformBadge}
          <img class="card-img" src="${card.imageUrl}" alt="${card.name}" loading="lazy">
        </div>
        <div class="card-info">
          <div class="card-name">${card.name}</div>
          <div class="card-type-row">
            <span class="type-tag ${typeClass}">${card.type}</span>
            <span class="card-hp">${card.hp} HP</span>
          </div>
          <div class="card-price">${priceBrl}</div>
        </div>
      `;
      
      if (!card.isMissing) {
        cardEl.addEventListener('click', () => openCardDetails(card.id));
      } else {
        cardEl.addEventListener('click', () => {
          alert(`Esta é a carta #${card.number} que falta para completar sua coleção "${card.collection}".\nEscaneie ou adicione ela para preencher esta vaga!`);
        });
      }
      
      dom.albumGrid.appendChild(cardEl);
    });
  }
}

// Renderiza a aba de Repetidas
function renderDuplicates() {
  const user = getCurrentUser();
  const cards = user.collection || [];
  const duplicates = cards.filter(c => c.quantity > 1);
  duplicates.sort((a, b) => a.name.localeCompare(b.name));
  
  // Estatísticas das Repetidas
  const dupTotalQty = duplicates.reduce((sum, card) => sum + (card.quantity - 1), 0);
  const dupTotalBrl = duplicates.reduce((sum, card) => sum + (card.priceUSD * (card.quantity - 1) * usdToBrlRate), 0);
  
  dom.dupCount.textContent = dupTotalQty;
  dom.dupBadge.textContent = duplicates.length;
  dom.dupValue.textContent = `R$ ${dupTotalBrl.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  
  if (duplicates.length === 0) {
    dom.dupGrid.style.display = 'none';
    dom.dupEmptyState.style.display = 'flex';
  } else {
    dom.dupEmptyState.style.display = 'none';
    dom.dupGrid.style.display = 'grid';
    dom.dupGrid.innerHTML = '';
    
    duplicates.forEach(card => {
      const cardEl = document.createElement('div');
      cardEl.className = `card-item ${card.isHolographic ? 'holo-card' : ''}`;
      
      const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const typeClass = formatTypeClass(card.type);
      
      // Nas repetidas, mostramos a quantidade extra (quantidade total - 1)
      const extraQty = card.quantity - 1;
      
      cardEl.innerHTML = `
        <div class="card-image-container">
          <div class="card-qty-badge" style="background: #3b82f6; color: #fff;">Extra: x${extraQty}</div>
          <img class="card-img" src="${card.imageUrl}" alt="${card.name}" loading="lazy">
        </div>
        <div class="card-info">
          <div class="card-name">${card.name}</div>
          <div class="card-type-row">
            <span class="type-tag ${typeClass}">${card.type}</span>
            <span class="card-hp">${card.hp} HP</span>
          </div>
          <div class="card-price">${priceBrl}</div>
        </div>
      `;
      
      cardEl.addEventListener('click', () => openCardDetails(card.id));
      dom.dupGrid.appendChild(cardEl);
    });
  }
}

// Renderiza a Central de Trocas (Aba 3)
function renderTradesTab() {
  const currentUser = getCurrentUser();
  
  // 1. Buscar cartas de OUTROS usuários marcadas como "forTrade: true"
  const tradeOffers = [];
  db.users.forEach(u => {
    if (u.id === currentUser.id) return; // ignora a si mesmo
    
    const forTradeCards = u.collection.filter(c => c.forTrade);
    forTradeCards.forEach(c => {
      tradeOffers.push({
        card: c,
        owner: u
      });
    });
  });
  
  if (tradeOffers.length === 0) {
    dom.tradesGrid.style.display = 'none';
    dom.tradesEmptyState.style.display = 'flex';
  } else {
    dom.tradesEmptyState.style.display = 'none';
    dom.tradesGrid.style.display = 'grid';
    dom.tradesGrid.innerHTML = '';
    
    tradeOffers.forEach(offer => {
      const card = offer.card;
      const owner = offer.owner;
      
      const cardEl = document.createElement('div');
      cardEl.className = `card-item ${card.isHolographic ? 'holo-card' : ''}`;
      
      const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const typeClass = formatTypeClass(card.type);
      
      let waBtnHTML = '';
      if (owner.allowWhatsapp && owner.phone) {
        waBtnHTML = `
          <button class="btn-backup" style="margin-top: 6px; font-size: 0.78rem; padding: 6px; border-color: #25d366; color: #25d366; width: 100%; display: flex; align-items: center; justify-content: center; gap: 4px;" id="btn-wa-trade-${card.id}">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
            Chamar no WhatsApp
          </button>
        `;
      }

      cardEl.innerHTML = `
        <div class="card-image-container">
          <div class="card-owner-tag">Dono: ${owner.name}</div>
          <img class="card-img" src="${card.imageUrl}" alt="${card.name}" loading="lazy">
        </div>
        <div class="card-info">
          <div class="card-name">${card.name}</div>
          <div class="card-type-row">
            <span class="type-tag ${typeClass}">${card.type}</span>
            <span class="card-hp">${card.hp} HP</span>
          </div>
          <div class="card-price">${priceBrl}</div>
          <div style="display: flex; flex-direction: column; gap: 4px;">
            <button class="btn-save-config" style="margin-top: 8px; font-size: 0.78rem; padding: 6px;" id="btn-request-trade-${card.id}">Propor Troca</button>
            ${waBtnHTML}
          </div>
        </div>
      `;
      
      dom.tradesGrid.appendChild(cardEl);
      
      // Trata proposta
      document.getElementById(`btn-request-trade-${card.id}`).addEventListener('click', (e) => {
        e.stopPropagation();
        initiateTradeProposal(offer);
      });

      if (owner.allowWhatsapp && owner.phone) {
        document.getElementById(`btn-wa-trade-${card.id}`).addEventListener('click', (e) => {
          e.stopPropagation();
          const msg = `Oi ${owner.name}! Vi sua carta *${card.name}* (${card.collection}) para troca no PokéAlbum e gostaria de propor uma negociação! Você tem interesse?`;
          const waUrl = `https://api.whatsapp.com/send?phone=55${owner.phone.replace(/\D/g, '')}&text=${encodeURIComponent(msg)}`;
          window.open(waUrl, '_blank');
        });
      }
    });
  }
  
  // 2. Renderiza minhas propostas ativas
  renderProposals();
}

// Renderiza todas as propostas (enviadas e recebidas)
function renderProposals() {
  const currentUser = getCurrentUser();
  
  // 1. Propostas Recebidas (Amigos propondo para mim)
  const received = db.proposals.filter(p => p.toUserId === currentUser.id);
  dom.proposalsReceivedList.innerHTML = '';
  
  if (received.length === 0) {
    dom.proposalsReceivedList.innerHTML = `<div style="font-size: 0.85rem; color: var(--text-secondary); text-align: center; padding: 10px;">Nenhuma proposta recebida.</div>`;
  } else {
    received.forEach(prop => {
      const fromUser = db.users.find(u => u.id === prop.fromUserId);
      if (!fromUser) return;
      
      const offeredCard = fromUser.collection.find(c => c.id === prop.offeredCardId);
      const wantedCard = currentUser.collection.find(c => c.id === prop.wantedCardId);
      
      if (!offeredCard || !wantedCard) return;
      
      const propEl = document.createElement('div');
      propEl.className = 'proposal-card';
      propEl.id = `received-card-${prop.id}`;
      
      propEl.innerHTML = `
        <div class="proposal-main-row">
          <div class="proposal-flow">
            <img class="proposal-card-thumb" src="${offeredCard.imageUrl}" alt="${offeredCard.name}" title="Oferecido por ${fromUser.name}: ${offeredCard.name}">
            <span class="proposal-direction">⇄</span>
            <img class="proposal-card-thumb" src="${wantedCard.imageUrl}" alt="${wantedCard.name}" title="Meu desejado: ${wantedCard.name}">
            
            <div class="proposal-info">
              <div class="proposal-title">${fromUser.name} quer seu ${wantedCard.name}</div>
              <div class="proposal-subtitle">Oferece em troca: ${offeredCard.name}</div>
            </div>
          </div>
          <div class="proposal-actions">
            <button class="btn-save-config" id="btn-accept-${prop.id}" style="padding: 6px 12px; font-size: 0.78rem; background-color: #10b981; border: none; cursor: pointer; color: #111;">Aceitar</button>
            <button class="btn-cancel-proposal" id="btn-decline-${prop.id}" style="padding: 6px 12px; font-size: 0.78rem;">Recusar</button>
          </div>
        </div>
        
        <!-- Chat section -->
        ${renderChatMarkup(prop)}
      `;
      
      dom.proposalsReceivedList.appendChild(propEl);
      
      // Bind Accept / Decline
      document.getElementById(`btn-accept-${prop.id}`).addEventListener('click', (e) => {
        e.stopPropagation();
        acceptTrade(prop);
      });
      document.getElementById(`btn-decline-${prop.id}`).addEventListener('click', (e) => {
        e.stopPropagation();
        declineTrade(prop);
      });
      
      // Bind Chat Events
      bindChatEvents(prop);
    });
  }
  
  // 2. Propostas Enviadas (Eu propondo para amigos)
  const sent = db.proposals.filter(p => p.fromUserId === currentUser.id);
  dom.proposalsSentList.innerHTML = '';
  
  if (sent.length === 0) {
    dom.proposalsSentList.innerHTML = `<div style="font-size: 0.85rem; color: var(--text-secondary); text-align: center; padding: 10px;">Nenhuma proposta enviada.</div>`;
  } else {
    sent.forEach(prop => {
      const toUser = db.users.find(u => u.id === prop.toUserId);
      if (!toUser) return;
      
      const offeredCard = currentUser.collection.find(c => c.id === prop.offeredCardId);
      const wantedCard = toUser.collection.find(c => c.id === prop.wantedCardId);
      
      if (!offeredCard || !wantedCard) return;
      
      const propEl = document.createElement('div');
      propEl.className = 'proposal-card';
      propEl.id = `sent-card-${prop.id}`;
      
      propEl.innerHTML = `
        <div class="proposal-main-row">
          <div class="proposal-flow">
            <img class="proposal-card-thumb" src="${offeredCard.imageUrl}" alt="${offeredCard.name}" title="Oferecido por mim: ${offeredCard.name}">
            <span class="proposal-direction">⇄</span>
            <img class="proposal-card-thumb" src="${wantedCard.imageUrl}" alt="${wantedCard.name}" title="Desejado de ${toUser.name}: ${wantedCard.name}">
            
            <div class="proposal-info">
              <div class="proposal-title">Oferece: ${offeredCard.name}</div>
              <div class="proposal-subtitle">Em troca de: ${wantedCard.name} (${toUser.name})</div>
            </div>
          </div>
          <button class="btn-cancel-proposal" id="btn-cancel-prop-${prop.id}">Cancelar</button>
        </div>
        
        <!-- Chat section -->
        ${renderChatMarkup(prop)}
      `;
      
      dom.proposalsSentList.appendChild(propEl);
      
      document.getElementById(`btn-cancel-prop-${prop.id}`).addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm("Deseja cancelar esta proposta de troca?")) {
          db.proposals = db.proposals.filter(p => p.id !== prop.id);
          saveDatabase();
          renderTradesTab();
          updateNotificationBadge();
        }
      });
      
      // Bind Chat Events
      bindChatEvents(prop);
    });
  }
}

// Retorna a estrutura HTML do chat de uma proposta
function renderChatMarkup(prop) {
  const messages = prop.messages || [];
  
  const messagesHTML = messages.map(msg => {
    const sender = db.users.find(u => u.id === msg.senderId);
    const senderName = sender ? sender.name : 'Desconhecido';
    const isMe = msg.senderId === db.currentUserId;
    
    return `
      <div class="chat-bubble ${isMe ? 'sent' : 'received'}">
        <span class="chat-sender-name">${senderName}</span>
        <span>${msg.text}</span>
      </div>
    `;
  }).join('');
  
  return `
    <div class="chat-container collapsed" id="chat-container-${prop.id}">
      <div class="chat-title-row" id="chat-header-${prop.id}">
        <span class="chat-toggle-lbl">${messages.length} Mensagem(ns)</span>
      </div>
      <div class="chat-body" style="margin-top: 8px;">
        <div class="chat-messages" id="chat-msgs-box-${prop.id}">
          ${messagesHTML || '<div style="font-size: 0.75rem; color: var(--text-secondary); text-align: center; padding: 4px;" class="chat-empty-lbl">Nenhuma mensagem. Digite abaixo para negociar!</div>'}
        </div>
        <div class="chat-input-row">
          <input type="text" class="chat-input" id="chat-input-${prop.id}" placeholder="Escreva para o amigo...">
          <button class="chat-btn-send" id="chat-btn-send-${prop.id}">Enviar</button>
        </div>
      </div>
    </div>
  `;
}

// Vincula eventos do chat
function bindChatEvents(prop) {
  const container = document.getElementById(`chat-container-${prop.id}`);
  const header = document.getElementById(`chat-header-${prop.id}`);
  const input = document.getElementById(`chat-input-${prop.id}`);
  const sendBtn = document.getElementById(`chat-btn-send-${prop.id}`);
  const msgsBox = document.getElementById(`chat-msgs-box-${prop.id}`);
  
  // Alternar colapsado
  header.addEventListener('click', (e) => {
    e.stopPropagation();
    container.classList.toggle('collapsed');
    msgsBox.scrollTop = msgsBox.scrollHeight;
  });
  
  const sendMessage = () => {
    const text = input.value.trim();
    if (!text) return;
    
    const newMsg = {
      senderId: db.currentUserId,
      text: text,
      time: new Date().toISOString()
    };
    
    if (!prop.messages) prop.messages = [];
    prop.messages.push(newMsg);
    saveDatabase();
    
    // Limpa input
    input.value = '';
    
    // Atualiza a renderização
    renderTradesTab();
    
    // Mantém o chat aberto e rola para baixo
    const updatedContainer = document.getElementById(`chat-container-${prop.id}`);
    if (updatedContainer) {
      updatedContainer.classList.remove('collapsed');
      const updatedMsgsBox = document.getElementById(`chat-msgs-box-${prop.id}`);
      updatedMsgsBox.scrollTop = updatedMsgsBox.scrollHeight;
    }
  };
  
  sendBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMessage();
  });
  
  input.addEventListener('keypress', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      sendMessage();
    }
  });
  
  input.addEventListener('click', (e) => e.stopPropagation());
}

// Aceita proposta e permuta as cartas no banco de dados local
function acceptTrade(prop) {
  const senderUser = db.users.find(u => u.id === prop.fromUserId); // ex: Pedro
  const receiverUser = db.users.find(u => u.id === prop.toUserId); // ex: Joaquim
  
  if (!senderUser || !receiverUser) {
    alert("Falha na troca: Usuários não encontrados.");
    return;
  }
  
  const offeredCardIndex = senderUser.collection.findIndex(c => c.id === prop.offeredCardId);
  const wantedCardIndex = receiverUser.collection.findIndex(c => c.id === prop.wantedCardId);
  
  if (offeredCardIndex === -1 || wantedCardIndex === -1) {
    alert("Falha na troca: Uma das cartas não está mais disponível.");
    return;
  }
  
  const offeredCard = senderUser.collection[offeredCardIndex];
  const wantedCard = receiverUser.collection[wantedCardIndex];
  
  if (confirm(`Confirmar troca com ${senderUser.name}?\nVocê receberá "${offeredCard.name}" e entregará seu "${wantedCard.name}".`)) {
    
    // 1. Pedro entrega Offered Card
    if (offeredCard.quantity > 1) {
      offeredCard.quantity--;
    } else {
      senderUser.collection.splice(offeredCardIndex, 1);
    }
    
    // E recebe Wanted Card
    const existingInSender = senderUser.collection.find(c => c.name === wantedCard.name && c.number === wantedCard.number && c.collection === wantedCard.collection);
    if (existingInSender) {
      existingInSender.quantity = (existingInSender.quantity || 1) + 1;
    } else {
      senderUser.collection.unshift({
        ...wantedCard,
        id: 'traded-' + Date.now() + '-1',
        quantity: 1,
        forTrade: false
      });
    }
    
    // 2. Joaquim entrega Wanted Card
    if (wantedCard.quantity > 1) {
      wantedCard.quantity--;
    } else {
      receiverUser.collection.splice(wantedCardIndex, 1);
    }
    
    // E recebe Offered Card
    const existingInReceiver = receiverUser.collection.find(c => c.name === offeredCard.name && c.number === offeredCard.number && c.collection === offeredCard.collection);
    if (existingInReceiver) {
      existingInReceiver.quantity = (existingInReceiver.quantity || 1) + 1;
    } else {
      receiverUser.collection.unshift({
        ...offeredCard,
        id: 'traded-' + Date.now() + '-2',
        quantity: 1,
        forTrade: false
      });
    }
    
    // Deleta proposta
    db.proposals = db.proposals.filter(p => p.id !== prop.id);
    
    saveDatabase();
    updateProfileUI();
    
    alert("Troca realizada com sucesso! As cartas foram permutadas!");
  }
}

// Recusa proposta de troca
function declineTrade(prop) {
  if (confirm("Deseja recusar esta proposta de troca?")) {
    db.proposals = db.proposals.filter(p => p.id !== prop.id);
    saveDatabase();
    updateProfileUI();
  }
}

// Inicia o fluxo de propor uma troca
function initiateTradeProposal(offer) {
  state.tradeTargetCard = offer;
  const user = getCurrentUser();
  const duplicates = user.collection.filter(c => c.quantity > 0);
  
  dom.tradeProposalInstructions.innerHTML = `Escolha uma carta de seu álbum para oferecer para <strong>${offer.owner.name}</strong> em troca de <strong>${offer.card.name}</strong>:`;
  dom.tradeProposalMessage.value = ''; // reseta input
  
  if (duplicates.length === 0) {
    dom.proposalSelectorGrid.style.display = 'none';
    dom.proposalSelectorEmpty.style.display = 'flex';
  } else {
    dom.proposalSelectorEmpty.style.display = 'none';
    dom.proposalSelectorGrid.style.display = 'grid';
    dom.proposalSelectorGrid.innerHTML = '';
    
    duplicates.forEach(card => {
      const cardEl = document.createElement('div');
      cardEl.className = `card-item ${card.isHolographic ? 'holo-card' : ''}`;
      
      const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const typeClass = formatTypeClass(card.type);
      
      cardEl.innerHTML = `
        <div class="card-image-container">
          <img class="card-img" src="${card.imageUrl}" alt="${card.name}">
        </div>
        <div class="card-info">
          <div class="card-name">${card.name}</div>
          <div class="card-type-row">
            <span class="type-tag ${typeClass}">${card.type}</span>
          </div>
          <div class="card-price">${priceBrl}</div>
        </div>
      `;
      
      cardEl.addEventListener('click', () => {
        const msgText = dom.tradeProposalMessage.value.trim();
        const initialMsgs = [];
        if (msgText) {
          initialMsgs.push({
            senderId: user.id,
            text: msgText,
            time: new Date().toISOString()
          });
        }
        
        // Envia proposta
        const prop = {
          id: 'prop-' + Date.now(),
          fromUserId: user.id,
          toUserId: offer.owner.id,
          offeredCardId: card.id,
          wantedCardId: offer.card.id,
          messages: initialMsgs
        };
        
        db.proposals.push(prop);
        saveDatabase();
        closeOverlay(dom.tradeProposalOverlay);
        renderTradesTab();
        updateNotificationBadge();
        alert("Proposta de troca enviada para " + offer.owner.name + "!");
      });
      
      dom.proposalSelectorGrid.appendChild(cardEl);
    });
  }
  
  openOverlay(dom.tradeProposalOverlay);
}

// Navegação entre abas
function switchTab(tabId) {
  state.activeTab = tabId;
  
  // Atualiza botões
  dom.navItems.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.pane === tabId);
  });
  
  // Atualiza painéis
  dom.tabPanes.forEach(pane => {
    pane.classList.toggle('active', pane.id === tabId);
  });
  
  // Mostra/oculta FAB de escaneamento de acordo com a aba
  if (tabId === 'tab-album' || tabId === 'tab-duplicates') {
    dom.openScannerBtn.style.display = 'flex';
  } else {
    dom.openScannerBtn.style.display = 'none';
  }
  
  // Renderizações específicas
  if (tabId === 'tab-album') renderAlbum();
  if (tabId === 'tab-duplicates') renderDuplicates();
  if (tabId === 'tab-trades') renderTradesTab();
}

// Renderizar badges de filtros estruturadas por categoria
function renderFilterBadges(filterItems) {
  dom.filtersContainer.innerHTML = '';
  
  filterItems.forEach(item => {
    const badge = document.createElement('div');
    const categoryClass = item.category ? `badge-${item.category}` : '';
    badge.className = `filter-badge ${categoryClass} ${state.activeFilter === item.value ? 'active' : ''}`;
    badge.textContent = item.label;
    
    badge.addEventListener('click', () => {
      state.activeFilter = item.value;
      renderAlbum();
    });
    
    dom.filtersContainer.appendChild(badge);
  });
}

function formatTypeClass(type) {
  return type
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, '-');
}

// Abre ficha da carta
function openCardDetails(cardId) {
  const user = getCurrentUser();
  const card = user.collection.find(c => c.id === cardId);
  if (!card) return;
  
  // Preencher Modal
  dom.detailCardImg.src = card.imageUrl;
  dom.detailName.textContent = card.name;
  dom.detailCollection.textContent = card.collection;
  
  const typeClass = formatTypeClass(card.type);
  dom.detailType.className = `type-tag detail-type-badge ${typeClass}`;
  dom.detailType.textContent = card.type;
  
  dom.detailNumber.textContent = card.number || '---';
  dom.detailHp.textContent = card.hp ? `${card.hp} HP` : '---';
  dom.detailYear.textContent = card.year || '---';
  dom.detailRarity.textContent = card.rarity || '---';
  dom.detailHolo.textContent = card.isHolographic ? 'Sim' : 'Não';
  
  // Quantidade e troca
  dom.detailQty.textContent = card.quantity || 1;
  dom.detailForTrade.checked = card.forTrade || false;
  
  const priceBrl = card.priceUSD * usdToBrlRate;
  dom.detailPriceBrl.textContent = priceBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  dom.detailPriceUsd.textContent = `US$ ${card.priceUSD.toFixed(2)}`;
  dom.detailDescription.textContent = card.description || 'Nenhuma descrição disponível.';

  // Configurar Tipo de Coleção (Físico vs TCG Pocket)
  const isPocket = card.gameMode === 'pocket';
  if (isPocket) {
    dom.btnModePocket.classList.add('active');
    dom.btnModePhysical.classList.remove('active');
  } else {
    dom.btnModePhysical.classList.add('active');
    dom.btnModePocket.classList.remove('active');
  }
  
  dom.btnModePhysical.onclick = () => {
    card.gameMode = 'fisico';
    dom.btnModePhysical.classList.add('active');
    dom.btnModePocket.classList.remove('active');
    saveDatabase();
    renderAlbum();
    renderDuplicates();
  };
  
  dom.btnModePocket.onclick = () => {
    card.gameMode = 'pocket';
    dom.btnModePocket.classList.add('active');
    dom.btnModePhysical.classList.remove('active');
    saveDatabase();
    renderAlbum();
    renderDuplicates();
  };

  // Excluir card callback
  dom.btnDeleteCard.onclick = () => {
    if (confirm(`Tem certeza que deseja apagar a carta "${card.name}" do álbum?`)) {
      user.collection = user.collection.filter(c => c.id !== cardId);
      // Apaga propostas associadas a essa carta
      db.proposals = db.proposals.filter(p => p.offeredCardId !== cardId && p.wantedCardId !== cardId);
      saveDatabase();
      closeOverlay(dom.detailsOverlay);
      renderAlbum();
      renderDuplicates();
    }
  };
  
  // Alternar holografia
  dom.btnToggleHolo.onclick = () => {
    card.isHolographic = !card.isHolographic;
    saveDatabase();
    
    dom.detailHolo.textContent = card.isHolographic ? 'Sim' : 'Não';
    
    if (card.isHolographic) {
      dom.detailCard3D.classList.add('holo-active');
    } else {
      dom.detailCard3D.classList.remove('holo-active');
    }
    
    renderAlbum();
    renderDuplicates();
  };

  // Controles de quantidade
  dom.btnQtyDec.onclick = () => {
    if (card.quantity > 1) {
      card.quantity--;
      dom.detailQty.textContent = card.quantity;
      saveDatabase();
      renderAlbum();
      renderDuplicates();
    }
  };

  dom.btnQtyInc.onclick = () => {
    card.quantity = (card.quantity || 1) + 1;
    dom.detailQty.textContent = card.quantity;
    saveDatabase();
    renderAlbum();
    renderDuplicates();
  };

  // Switch de troca
  dom.detailForTrade.onchange = (e) => {
    card.forTrade = e.target.checked;
    saveDatabase();
    renderAlbum();
    renderTradesTab();
  };
  
  if (card.isHolographic) {
    dom.detailCard3D.classList.add('holo-active');
  } else {
    dom.detailCard3D.classList.remove('holo-active');
  }
  
  openOverlay(dom.detailsOverlay);
}

// Overlays helper
function openOverlay(overlayElement) {
  overlayElement.classList.add('active');
}

function closeOverlay(overlayElement) {
  overlayElement.classList.remove('active');
  if (overlayElement === dom.scannerOverlay) {
    stopCamera();
  }
}

// Câmera
async function startCamera() {
  try {
    stopCamera();
    mediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    
    dom.webcam.srcObject = mediaStream;
    dom.webcam.style.display = 'block';
    dom.cameraPlaceholder.style.display = 'none';
    dom.btnToggleCamera.textContent = 'Desligar Câmera';
    dom.btnCapture.style.display = 'flex';
    dom.scannerLaser.style.display = 'block';
    
    // Inicia a captura automática após ligar a câmera
    startAutoCaptureTimer();
  } catch (err) {
    console.error("Erro câmera:", err);
    alert("Não foi possível acessar a câmera do dispositivo. Use a busca manual ou envie um arquivo de foto.");
    dom.webcam.style.display = 'none';
    dom.cameraPlaceholder.style.display = 'flex';
    dom.btnToggleCamera.textContent = 'Ativar Câmera';
    dom.btnCapture.style.display = 'none';
    dom.scannerLaser.style.display = 'none';
  }
}

function stopCamera() {
  stopAutoCaptureTimer();
  if (mediaStream) {
    mediaStream.getTracks().forEach(track => track.stop());
    mediaStream = null;
  }
  dom.webcam.srcObject = null;
  dom.webcam.style.display = 'none';
  dom.cameraPlaceholder.style.display = 'flex';
  dom.btnToggleCamera.textContent = 'Ativar Câmera';
  dom.btnCapture.style.display = 'none';
  dom.scannerLaser.style.display = 'none';
}

// Inicia o timer de captura automática baseado em estabilidade da câmera (sem movimento)
function startAutoCaptureTimer() {
  stopAutoCaptureTimer();
  let prevFrame = null;
  let stableMs = 0;
  dom.scannerInfo.innerHTML = `<span style="color:#fbbf24; font-weight:700;">Enquadre a carta e segure firme... 📷</span>`;
  
  autoCaptureTimer = setInterval(() => {
    if (!mediaStream || !dom.webcam.videoWidth) return;
    
    // Cria um canvas minúsculo na memória para checar mudança de pixels
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    
    try {
      ctx.drawImage(dom.webcam, 0, 0, 16, 16);
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let isMoving = false;
      
      if (prevFrame) {
        let diff = 0;
        for (let i = 0; i < data.length; i += 4) {
          diff += Math.abs(data[i] - prevFrame[i]) + 
                  Math.abs(data[i+1] - prevFrame[i+1]) + 
                  Math.abs(data[i+2] - prevFrame[i+2]);
        }
        const avgDiff = diff / (16 * 16 * 3);
        if (avgDiff > 12) { // Limiar de movimento (mão tremendo ou mexendo o celular)
          isMoving = true;
        }
      }
      prevFrame = data;
      
      if (isMoving) {
        stableMs = 0;
        dom.scannerInfo.innerHTML = `<span style="color:#fbbf24; font-weight:700;">Segure firme sobre a carta... 📷</span>`;
      } else {
        stableMs += 250;
        const progress = Math.min(stableMs / 1750, 1); // Exige 1.75s de estabilidade total
        
        if (progress < 0.3) {
          dom.scannerInfo.innerHTML = `<span style="color:#fbbf24; font-weight:700;">Foco detectado. Segure firme...</span>`;
        } else if (progress < 0.75) {
          dom.scannerInfo.innerHTML = `Estável! Capturando em <span style="color:var(--accent-color); font-weight:800;">1s</span>...`;
        } else if (progress < 1) {
          dom.scannerInfo.innerHTML = `<span style="color:#10b981; font-weight:800;">Capturando... Não mexa! ⚡</span>`;
        } else {
          stopAutoCaptureTimer();
          dom.scannerInfo.textContent = "Capturando foto e analisando...";
          captureAndAnalyze();
        }
      }
    } catch (e) {
      // Ignora erros
    }
  }, 250);
}

// Cancela o timer de captura automática
function stopAutoCaptureTimer() {
  if (autoCaptureTimer) {
    clearInterval(autoCaptureTimer);
    autoCaptureTimer = null;
  }
}

// Capturar e Analisar
async function captureAndAnalyze() {
  if (!mediaStream) return;
  
  stopAutoCaptureTimer(); // Garante que nenhum timer concorrente dispare uma segunda captura
  dom.scanLoading.style.display = 'flex';
  dom.loadingText.textContent = isSimulatorMode() ? "Simulando Leitura de IA..." : "IA Analisando Carta Pokémon...";
  
  try {
    const canvas = document.createElement('canvas');
    // Redimensiona a foto para largura máxima de 600px. Reduz o tamanho do arquivo de 2MB para ~80KB,
    // tornando o upload e processamento da IA até 3 vezes mais rápidos no celular!
    const maxDim = 600;
    const videoWidth = dom.webcam.videoWidth || 640;
    const videoHeight = dom.webcam.videoHeight || 480;
    if (videoWidth > videoHeight) {
      canvas.width = maxDim;
      canvas.height = Math.round((videoHeight / videoWidth) * maxDim);
    } else {
      canvas.height = maxDim;
      canvas.width = Math.round((videoWidth / videoHeight) * maxDim);
    }
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(dom.webcam, 0, 0, canvas.width, canvas.height);
    
    const base64DataWithHeader = canvas.toDataURL('image/jpeg', 0.85);
    const base64Data = base64DataWithHeader.split(',')[1];
    
    const scannedCard = await analyzePokemonCard(base64Data, 'image/jpeg');
    
    dom.loadingText.textContent = "Enriquecendo com banco de dados oficial...";
    let finalCard = { ...scannedCard, quantity: 1, forTrade: false, gameMode: 'fisico' };
    
    if (scannedCard.name) {
      try {
        const enriched = await findExactCardOnWeb(scannedCard.name, scannedCard.number);
        if (enriched) {
          finalCard = {
            ...enriched,
            id: scannedCard.id,
            scannedAt: scannedCard.scannedAt,
            quantity: 1,
            forTrade: false,
            gameMode: 'fisico'
          };
        }
      } catch (apiErr) {
        console.warn("Falha no enriquecimento da API Web.", apiErr);
      }
    }
    
    // Adiciona à coleção do usuário ativo
    const user = getCurrentUser();
    
    // Se o usuário já tiver essa mesma carta (checa pelo nome + número + coleção), apenas incrementa a quantidade!
    const existing = user.collection.find(c => c.name === finalCard.name && c.number === finalCard.number && c.collection === finalCard.collection);
    
    if (existing) {
      existing.quantity = (existing.quantity || 1) + 1;
      alert(`Você já tinha essa carta! A quantidade foi aumentada para x${existing.quantity}.`);
      finalCard = existing;
    } else {
      user.collection.unshift(finalCard);
    }
    
    saveDatabase();
    dom.scanLoading.style.display = 'none';
    closeOverlay(dom.scannerOverlay);
    
    renderAlbum();
    renderDuplicates();
    openCardDetails(finalCard.id);
    
  } catch (err) {
    dom.scanLoading.style.display = 'none';
    let msg = `Não conseguimos ler a carta: ${err.message}`;
    const isQuotaError = err.message.toLowerCase().includes('quota') || err.message.toLowerCase().includes('limit');
    
    if (isQuotaError) {
      if (confirm(`A chave gratuita do Gemini atingiu o limite temporário ou está sem saldo. 🕒\n\nDeseja desativar a chave de IA temporariamente para testar no Modo Simulação? (Você poderá reativá-la nos Ajustes ⚙️ a qualquer momento)`)) {
        saveApiKey('');
        dom.configApiKey.value = '';
        updateProfileUI();
        alert("Modo Simulação ativado com sucesso! O escaneamento agora simulará a leitura instantaneamente.");
        closeOverlay(dom.scannerOverlay);
        return;
      }
    }
    
    if (confirm(`${msg}\n\nDeseja tentar capturar automaticamente novamente?`)) {
      startAutoCaptureTimer();
    } else if (confirm("Deseja abrir a busca manual na internet para encontrar a carta do Joaquim?")) {
      closeOverlay(dom.scannerOverlay);
      openWebSearch();
    } else {
      closeOverlay(dom.scannerOverlay);
    }
  }
}

// Analisar arquivo
function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  dom.scanLoading.style.display = 'flex';
  dom.loadingText.textContent = isSimulatorMode() ? "Simulando Leitura de IA..." : "IA Analisando Imagem do Arquivo...";
  
  reader.onload = async (event) => {
    try {
      const dataUrl = event.target.result;
      const base64Data = dataUrl.split(',')[1];
      const mimeType = file.type;
      
      const scannedCard = await analyzePokemonCard(base64Data, mimeType);
      
      dom.loadingText.textContent = "Enriquecendo com banco de dados oficial...";
      let finalCard = { ...scannedCard, quantity: 1, forTrade: false, gameMode: 'fisico' };
      
      if (scannedCard.name) {
        try {
          const enriched = await findExactCardOnWeb(scannedCard.name, scannedCard.number);
          if (enriched) {
            finalCard = {
              ...enriched,
              id: scannedCard.id,
              scannedAt: scannedCard.scannedAt,
              quantity: 1,
              forTrade: false,
              gameMode: 'fisico'
            };
          }
        } catch (apiErr) {
          console.warn("Falha no enriquecimento da API Web.", apiErr);
        }
      }
      
      const user = getCurrentUser();
      const existing = user.collection.find(c => c.name === finalCard.name && c.number === finalCard.number && c.collection === finalCard.collection);
      
      if (existing) {
        existing.quantity = (existing.quantity || 1) + 1;
        alert(`Você já tinha essa carta! A quantidade foi aumentada para x${existing.quantity}.`);
        finalCard = existing;
      } else {
        user.collection.unshift(finalCard);
      }
      
      saveDatabase();
      dom.scanLoading.style.display = 'none';
      closeOverlay(dom.scannerOverlay);
      
      renderAlbum();
      renderDuplicates();
      openCardDetails(finalCard.id);
      
    } catch (err) {
      dom.scanLoading.style.display = 'none';
      let msg = `Não conseguimos ler a carta: ${err.message}`;
      const isQuotaError = err.message.toLowerCase().includes('quota') || err.message.toLowerCase().includes('limit');
      
      if (isQuotaError) {
        if (confirm(`A chave gratuita do Gemini atingiu o limite temporário ou está sem saldo. 🕒\n\nDeseja desativar a chave de IA temporariamente para testar no Modo Simulação? (Você poderá reativá-la nos Ajustes ⚙️ a qualquer momento)`)) {
          saveApiKey('');
          dom.configApiKey.value = '';
          updateProfileUI();
          alert("Modo Simulação ativado com sucesso! O escaneamento agora simulará a leitura instantaneamente.");
          closeOverlay(dom.scannerOverlay);
          return;
        }
      }
      
      if (confirm(`${msg}\n\nDeseja abrir a busca manual na internet para encontrar a carta do Joaquim?`)) {
        closeOverlay(dom.scannerOverlay);
        openWebSearch();
      }
    }
  };
  
  reader.onerror = () => {
    dom.scanLoading.style.display = 'none';
    alert("Falha ao ler o arquivo de imagem.");
  };
  
  reader.readAsDataURL(file);
}

// Configurar eventos
function setupEventListeners() {
  // Tabs Navigation
  dom.navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.pane);
    });
  });

  // Atalho de perfil/catraca para ir para Ajustes
  document.getElementById('header-profile-trigger').addEventListener('click', () => {
    switchTab('tab-settings');
  });

  // Habilitador secreto do menu de Desenvolvedor (Chave API) ao clicar 5 vezes no título
  let devClicks = 0;
  const trigger = document.getElementById('settings-title-trigger');
  if (trigger) {
    trigger.addEventListener('click', () => {
      devClicks++;
      if (devClicks >= 5) {
        const group = document.getElementById('gemini-config-group');
        const divider = document.getElementById('gemini-divider');
        if (group && divider) {
          group.style.display = 'block';
          divider.style.display = 'block';
          alert("Modo Desenvolvedor Ativado! Ajustes da Chave API do Gemini liberados.");
        }
        devClicks = 0;
      }
    });
  }

  // Alternador de Visualização (Grade vs Coleções)
  dom.viewModeGrid.addEventListener('click', () => {
    state.viewMode = 'grid';
    updateViewModeButtons();
    renderAlbum();
  });

  dom.viewModeCollections.addEventListener('click', () => {
    state.viewMode = 'collections';
    updateViewModeButtons();
    renderAlbum();
  });

  // Toggle de Checklist (Cartas Faltantes)
  dom.checklistModeToggle.addEventListener('change', (e) => {
    state.checklistMode = e.target.checked;
    renderAlbum();
  });

  // Triggers Scanner
  dom.openScannerBtn.addEventListener('click', () => {
    openOverlay(dom.scannerOverlay);
    startCamera();
  });
  
  dom.closeScannerBtn.addEventListener('click', () => closeOverlay(dom.scannerOverlay));
  dom.closeDetailsBtn.addEventListener('click', () => closeOverlay(dom.detailsOverlay));
  dom.closeTradeProposal.addEventListener('click', () => closeOverlay(dom.tradeProposalOverlay));
  
  // Câmera
  dom.btnToggleCamera.addEventListener('click', () => {
    if (mediaStream) {
      stopCamera();
    } else {
      startCamera();
    }
  });
  
  dom.btnUploadFile.addEventListener('click', () => dom.fileInput.click());
  dom.fileInput.addEventListener('change', handleFileUpload);
  dom.btnCapture.addEventListener('click', captureAndAnalyze);
  
  // Pesquisa local
  dom.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderAlbum();
  });

  // Exportar / Compartilhar Repetidas
  dom.btnExportDupPdf.addEventListener('click', exportDuplicatesPDF);
  dom.btnShareDupWa.addEventListener('click', shareDuplicatesWhatsApp);
  
  // API Key do Gemini
  dom.btnSaveApiKey.addEventListener('click', () => {
    const key = dom.configApiKey.value;
    saveApiKey(key);
    alert("Configurações de chave de API atualizadas com sucesso!");
    dom.configApiStatus.textContent = '';
  });
  
  dom.btnTestApiKey.addEventListener('click', () => {
    const key = dom.configApiKey.value;
    testApiKey(key);
  });

  // Criar Colecionador/Perfil
  dom.btnCreateProfile.addEventListener('click', () => {
    const name = dom.newProfileName.value.trim();
    if (!name) {
      alert("Por favor, digite o nome do novo colecionador.");
      return;
    }
    
    const id = 'user-' + name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '-');
    
    // Evita duplicados
    if (db.users.find(u => u.id === id)) {
      alert("Já existe um colecionador com esse nome!");
      return;
    }
    
    const newUser = {
      id: id,
      name: name,
      collection: []
    };
    
    db.users.push(newUser);
    db.currentUserId = id; // Faz o switch automático
    saveDatabase();
    
    dom.newProfileName.value = '';
    updateProfileUI();
    alert(`Perfil de "${name}" criado e ativado!`);
  });

  // Alterne Perfil
  dom.profileSelect.addEventListener('change', (e) => {
    db.currentUserId = e.target.value;
    saveDatabase();
    updateProfileUI();
  });

  // Salvar dados de contato do perfil
  dom.btnSaveContact.addEventListener('click', () => {
    const user = getCurrentUser();
    user.phone = dom.profilePhone.value.trim().replace(/\D/g, ''); // apenas números
    user.allowWhatsapp = dom.profileAllowWa.checked;
    saveDatabase();
    updateProfileUI();
    alert(`Configurações de contato de "${user.name}" salvas com sucesso!`);
  });

  // Deletar Perfil
  dom.btnDeleteProfile.addEventListener('click', () => {
    const currentUser = getCurrentUser();
    if (db.users.length <= 1) {
      alert("Não é possível excluir o último perfil ativo!");
      return;
    }
    
    if (confirm(`Tem certeza que deseja apagar o perfil de "${currentUser.name}"? Isso apagará todas as cartas dele.`)) {
      db.users = db.users.filter(u => u.id !== currentUser.id);
      db.currentUserId = db.users[0].id;
      // Remove propostas relacionadas a esse usuário
      db.proposals = db.proposals.filter(p => p.fromUserId !== currentUser.id && p.toUserId !== currentUser.id);
      saveDatabase();
      updateProfileUI();
    }
  });
  
  // Carregar Dados de Exemplo
  dom.btnLoadMockData.addEventListener('click', () => {
    if (confirm("Carregar cartas lendárias de demonstração no perfil ativo?")) {
      const user = getCurrentUser();
      const copiedMocks = MOCK_CARDS.map((c, i) => ({
        ...c,
        id: `mock-loaded-${i}-${Date.now()}`,
        scannedAt: new Date().toISOString(),
        quantity: c.quantity || 1,
        forTrade: i % 2 === 0, // Marca metade para troca
        gameMode: i % 4 === 0 ? 'pocket' : 'fisico' // Injeta algumas TCG Pocket
      }));
      
      user.collection = [...copiedMocks, ...user.collection];
      saveDatabase();
      updateProfileUI();
      alert("Cartas de teste carregadas no perfil de " + user.name + "!");
    }
  });
  
  // Apagar app
  dom.btnResetApp.addEventListener('click', () => {
    if (confirm("ATENÇÃO: Deseja apagar todo o banco de dados? Isso excluirá todos os colecionadores e cartas.")) {
      localStorage.removeItem(LOCAL_STORAGE_DB_KEY);
      localStorage.removeItem(OLD_LOCAL_STORAGE_KEY);
      
      // Reseta estado padrão
      db = {
        users: [{ id: 'user-joaquim', name: 'Joaquim', collection: [] }],
        proposals: [],
        currentUserId: 'user-joaquim'
      };
      
      saveDatabase();
      updateProfileUI();
      alert("Aplicativo reiniciado com sucesso!");
    }
  });
  
  // Backup: Exportar
  dom.btnExportBackup.addEventListener('click', () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(db, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `pokealbum-backup-completo-${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  });
  
  // Backup: Importar
  dom.btnImportBackup.addEventListener('click', () => dom.backupFileInput.click());
  dom.backupFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (imported.users && Array.isArray(imported.users)) {
          db = imported;
          saveDatabase();
          updateProfileUI();
          alert("Banco de dados completo importado com sucesso!");
        } else {
          alert("Erro: O arquivo de backup parece inválido.");
        }
      } catch (err) {
        alert("Erro ao decodificar o arquivo de backup.");
      }
    };
    reader.readAsText(file);
  });
  
  // Busca na Web
  dom.openWebSearchBtn.addEventListener('click', openWebSearch);
  dom.scannerToWebSearchBtn.addEventListener('click', () => {
    closeOverlay(dom.scannerOverlay);
    openWebSearch();
  });
  dom.closeWebSearchBtn.addEventListener('click', () => closeOverlay(dom.webSearchOverlay));
  dom.btnTriggerWebSearch.addEventListener('click', triggerWebSearch);
  dom.webSearchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') triggerWebSearch();
  });
  
  // 3D Card Tilt effects
  const cardStage = document.querySelector('.card-stage');
  const cardInteract = dom.detailCard3D;
  const cardShine = dom.detailCardShine;
  
  const handleTiltMove = (x, y, rect) => {
    const xc = rect.width / 2;
    const yc = rect.height / 2;
    const angleX = -((y - yc) / yc) * 18;
    const angleY = ((x - xc) / xc) * 18;
    cardInteract.style.transform = `rotateX(${angleX}deg) rotateY(${angleY}deg)`;
    
    const pctX = (x / rect.width) * 100;
    const pctY = (y / rect.height) * 100;
    cardShine.style.background = `radial-gradient(circle at ${pctX}% ${pctY}%, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 70%)`;
  };
  
  const resetTilt = () => {
    cardInteract.style.transform = 'rotateX(0deg) rotateY(0deg)';
    cardShine.style.background = 'none';
  };
  
  cardStage.addEventListener('mousemove', (e) => {
    const rect = cardStage.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    handleTiltMove(x, y, rect);
  });
  
  cardStage.addEventListener('mouseleave', resetTilt);
  
  cardStage.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    const rect = cardStage.getBoundingClientRect();
    const x = t.clientX - rect.left;
    const y = t.clientY - rect.top;
    
    if (x >= 0 && x <= rect.width && y >= 0 && y <= rect.height) {
      handleTiltMove(x, y, rect);
    }
  }, { passive: true });
  
  cardStage.addEventListener('touchend', resetTilt);
}

// Diagnóstico de Chave de API
async function testApiKey(key) {
  if (!key || key.trim() === '') {
    showTestStatus("Por favor, insira uma chave antes de testar.", "error");
    return;
  }
  
  showTestStatus("Conectando aos servidores do Google...", "loading");
  
  try {
    const url = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${key.trim()}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Diga apenas a palavra 'OK' em texto puro se esta chave estiver ativa."
              }
            ]
          }
        ]
      })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      showTestStatus("Chave ativa e funcionando! ✨", "success");
    } else {
      const errorMsg = data.error?.message || `Erro HTTP ${response.status}`;
      const errorCode = data.error?.status || 'ERRO_DESCONHECIDO';
      
      let listDetails = "";
      if (errorCode === 'NOT_FOUND' || errorMsg.includes('not found')) {
        try {
          const listRes = await fetch(`https://generativelanguage.googleapis.com/v1/models?key=${key.trim()}`);
          if (listRes.ok) {
            const listData = await listRes.json();
            if (listData.models && listData.models.length > 0) {
              const modelNames = listData.models.slice(0, 3).map(m => m.name.split('/').pop()).join(', ');
              listDetails = ` (Disponíveis: ${modelNames})`;
            }
          }
        } catch (e) {
          console.warn("Erro ao buscar lista de modelos:", e);
        }
      }
      
      if (errorCode === 'PERMISSION_DENIED') {
        showTestStatus(`Negado: A chave é inválida ou não tem permissão para o Gemini.`, "error");
      } else if (errorMsg.includes('API key not valid')) {
        showTestStatus("Chave inválida. Verifique se copiou corretamente.", "error");
      } else {
        showTestStatus(`Erro: ${errorMsg}${listDetails} (${errorCode})`, "error");
      }
    }
  } catch (err) {
    showTestStatus(`Erro de rede: ${err.message}`, "error");
  }
}

function showTestStatus(msg, type) {
  const statusEl = dom.configApiStatus;
  statusEl.textContent = msg;
  if (type === 'success') {
    statusEl.style.color = '#10b981';
  } else if (type === 'error') {
    statusEl.style.color = '#ef4444';
  } else {
    statusEl.style.color = '#fbbf24';
  }
}

// Auxiliares Busca na Web
function openWebSearch() {
  dom.webSearchInput.value = '';
  dom.webSearchGrid.style.display = 'none';
  dom.webSearchEmpty.style.display = 'flex';
  dom.webSearchEmpty.querySelector('p').textContent = "Escreva o nome do Pokémon acima para carregar as cartas.";
  dom.webSearchLoading.style.display = 'none';
  openOverlay(dom.webSearchOverlay);
}

async function triggerWebSearch() {
  const query = dom.webSearchInput.value.trim();
  if (!query || query.length < 2) {
    alert("Por favor, digite pelo menos 2 letras para pesquisar.");
    return;
  }
  
  dom.webSearchLoading.style.display = 'flex';
  dom.webSearchEmpty.style.display = 'none';
  dom.webSearchGrid.style.display = 'none';
  
  try {
    const cards = await searchCardsFromWeb(query);
    dom.webSearchLoading.style.display = 'none';
    
    if (cards.length === 0) {
      dom.webSearchEmpty.style.display = 'flex';
      dom.webSearchEmpty.querySelector('p').textContent = `Nenhuma carta encontrada na web para "${query}".`;
      return;
    }
    
    renderWebSearchResults(cards);
  } catch (err) {
    dom.webSearchLoading.style.display = 'none';
    dom.webSearchEmpty.style.display = 'flex';
    dom.webSearchEmpty.querySelector('p').textContent = err.message;
  }
}

function renderWebSearchResults(cards) {
  dom.webSearchGrid.innerHTML = '';
  dom.webSearchGrid.style.display = 'grid';
  
  cards.forEach(card => {
    const cardEl = document.createElement('div');
    cardEl.className = `card-item ${card.isHolographic ? 'holo-card' : ''}`;
    
    const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const typeClass = formatTypeClass(card.type);
    
    cardEl.innerHTML = `
      <div class="card-image-container">
        <img class="card-img" src="${card.imageUrl}" alt="${card.name}" loading="lazy">
      </div>
      <div class="card-info">
        <div class="card-name">${card.name}</div>
        <div class="card-type-row">
          <span class="type-tag ${typeClass}">${card.type}</span>
          <span class="card-hp">${card.hp} HP</span>
        </div>
        <div class="card-price">${priceBrl}</div>
      </div>
    `;
    
    cardEl.addEventListener('click', () => {
      const user = getCurrentUser();
      
      // Checa duplicado ao adicionar da web
      const existing = user.collection.find(c => c.name === card.name && c.number === card.number && c.collection === card.collection);
      let finalCard;
      
      if (existing) {
        existing.quantity = (existing.quantity || 1) + 1;
        alert(`Você já tinha essa carta! A quantidade foi aumentada para x${existing.quantity}.`);
        finalCard = existing;
      } else {
        finalCard = {
          ...card,
          id: 'web-' + Date.now(),
          scannedAt: new Date().toISOString(),
          quantity: 1,
          forTrade: false,
          gameMode: 'fisico'
        };
        user.collection.unshift(finalCard);
      }
      
      saveDatabase();
      closeOverlay(dom.webSearchOverlay);
      
      renderAlbum();
      renderDuplicates();
      openCardDetails(finalCard.id);
      
      alert(`"${card.name}" foi adicionada com sucesso ao seu álbum!`);
    });
    
    dom.webSearchGrid.appendChild(cardEl);
  });
}

// Exportar Cartas Repetidas como PDF (Catálogo visual em Grade/Colunas)
function exportDuplicatesPDF() {
  const user = getCurrentUser();
  const cards = user.collection || [];
  const duplicates = cards.filter(c => c.quantity > 1);
  duplicates.sort((a, b) => a.name.localeCompare(b.name));
  
  if (duplicates.length === 0) {
    alert("Você não tem cartas repetidas para exportar.");
    return;
  }
  
  const totalBrl = duplicates.reduce((sum, card) => sum + (card.priceUSD * (card.quantity - 1) * usdToBrlRate), 0);
  
  const printWindow = window.open('', '_blank');
  const cardsHTML = duplicates.map(card => {
    const extraQty = card.quantity - 1;
    const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const holoText = card.isHolographic ? 'Holo ✨' : 'Normal';
    const hpText = card.hp ? `${card.hp} HP` : '';
    const yearText = card.year ? `${card.year}` : '';
    const detailString = [card.type, hpText, yearText].filter(Boolean).join(' • ');
    
    return `
      <div class="print-card">
        <div class="card-image-wrapper">
          <img src="${card.imageUrl}" class="print-card-img" alt="${card.name}">
          <div class="print-qty-badge">x${extraQty} Extra(s)</div>
        </div>
        <div class="print-card-info">
          <h3 class="print-card-title">
            <span>${card.name}</span>
            <span class="print-card-number">#${card.number || ''}</span>
          </h3>
          <div class="print-card-set">${card.collection}</div>
          <div class="print-card-details">${detailString}</div>
          <div class="print-card-meta">
            <span class="print-card-rarity">${card.rarity || 'Normal'}</span>
            <span class="print-card-holo">${holoText}</span>
          </div>
          <div class="print-card-price">${priceBrl}</div>
        </div>
      </div>
    `;
  }).join('');
  
  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8">
      <title>PokéAlbum - Catálogo de Repetidas: ${user.name}</title>
      <style>
        body { font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111827; padding: 20px; background-color: #fff; margin: 0; }
        .header-area { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 20px; }
        h1 { color: #1e3a8a; margin: 0; font-size: 1.6rem; font-weight: 800; letter-spacing: -0.5px; }
        p { color: #4b5563; margin: 2px 0 0; font-size: 0.85rem; }
        
        /* Grid de Colunas (4 colunas para otimização de espaço na página) */
        .catalog-grid { 
          display: grid; 
          grid-template-columns: repeat(4, 1fr); 
          gap: 12px; 
        }
        
        .print-card { 
          background: #f9fafb; 
          border: 1px solid #e5e7eb; 
          border-radius: 10px; 
          padding: 8px; 
          display: flex; 
          flex-direction: column; 
          gap: 6px; 
          box-shadow: 0 1px 2px rgba(0,0,0,0.04);
          page-break-inside: avoid; /* Evita que a carta seja dividida no meio de uma página */
        }
        
        .card-image-wrapper { 
          position: relative; 
          width: 100%; 
          aspect-ratio: 2.5 / 3.5; 
          border-radius: 6px; 
          overflow: hidden; 
          background: #f3f4f6; 
          border: 1px solid #e5e7eb; 
        }
        
        .print-card-img { 
          width: 100%; 
          height: 100%; 
          object-fit: cover; 
        }
        
        .print-qty-badge { 
          position: absolute; 
          top: 6px; 
          left: 6px; 
          background: #2563eb; 
          color: #fff; 
          font-size: 0.65rem; 
          font-weight: 800; 
          padding: 2px 6px; 
          border-radius: 4px; 
          box-shadow: 0 1px 3px rgba(0,0,0,0.15); 
        }
        
        .print-card-info { 
          display: flex; 
          flex-direction: column; 
          gap: 2px; 
          flex-grow: 1;
        }
        
        .print-card-title { 
          font-size: 0.82rem; 
          font-weight: 800; 
          color: #1e3a8a; 
          margin: 0; 
          display: flex; 
          justify-content: space-between; 
          align-items: center; 
        }
        
        .print-card-number { 
          font-size: 0.68rem; 
          color: #6b7280; 
          font-weight: normal; 
        }
        
        .print-card-set { 
          font-size: 0.7rem; 
          color: #4b5563; 
          font-weight: 700; 
          text-overflow: ellipsis;
          white-space: nowrap;
          overflow: hidden;
        }
        
        .print-card-details { 
          font-size: 0.65rem; 
          color: #6b7280; 
          font-weight: 500;
        }
        
        .print-card-meta { 
          display: flex; 
          justify-content: space-between; 
          font-size: 0.6rem; 
          font-weight: 800; 
          text-transform: uppercase; 
          color: #4b5563; 
          border-top: 1px solid #e5e7eb; 
          padding-top: 4px; 
          margin-top: 2px; 
        }
        
        .print-card-holo {
          color: #d97706;
        }
        
        .print-card-price { 
          font-size: 0.82rem; 
          font-weight: 800; 
          color: #4b5563; 
          text-align: right; 
          margin-top: auto; 
          padding-top: 3px;
        }
        
        @media print {
          body { padding: 10px; }
          .catalog-grid { gap: 10px; }
        }
      </style>
    </head>
    <body>
      <div class="header-area">
        <div>
          <h1>PokéAlbum - Catálogo de Repetidas</h1>
          <p>Colecionador: <strong>${user.name}</strong></p>
        </div>
        <div style="text-align: right;">
          <p>Gerado em: <strong>${new Date().toLocaleDateString('pt-BR')}</strong></p>
          <p>Total de extras: <strong>${duplicates.reduce((sum, card) => sum + (card.quantity - 1), 0)} cartas</strong></p>
          <p style="font-size: 0.8rem; color: #4b5563; margin-top: 2px;">Valor total est.: <strong>${totalBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></p>
        </div>
      </div>
      
      <div class="catalog-grid">
        ${cardsHTML}
      </div>
      
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 500);
        }
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

// Compartilhar Cartas Repetidas diretamente no WhatsApp com link de importação automática
function shareDuplicatesWhatsApp() {
  const user = getCurrentUser();
  const cards = user.collection || [];
  const duplicates = cards.filter(c => c.quantity > 1);
  duplicates.sort((a, b) => a.name.localeCompare(b.name));
  
  if (duplicates.length === 0) {
    alert("Você não tem cartas repetidas para compartilhar.");
    return;
  }
  
  let text = `*PokeAlbum - Cartas Repetidas de ${user.name}* 🃏\n`;
  text += `Gerado em: ${new Date().toLocaleDateString('pt-BR')}\n\n`;
  
  duplicates.forEach((card, index) => {
    const extraQty = card.quantity - 1;
    const priceBrl = (card.priceUSD * usdToBrlRate).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const holoText = card.isHolographic ? 'Holo ✨' : 'Normal';
    const hpText = card.hp ? `${card.hp} HP` : '';
    const yearText = card.year ? `${card.year}` : '';
    const rarityText = card.rarity ? `[${card.rarity}]` : '';
    const detailString = [card.type, hpText, yearText, holoText].filter(Boolean).join(' | ');
    
    text += `*${index + 1}. ${card.name}* (#${card.number || 'N/A'}) ${rarityText}\n`;
    text += `   • Coleção: ${card.collection}\n`;
    text += `   • Detalhes: ${detailString}\n`;
    text += `   • Extras: *x${extraQty}* | Valor Est: ${priceBrl}\n\n`;
  });
  
  const totalBrl = duplicates.reduce((sum, card) => sum + (card.priceUSD * (card.quantity - 1) * usdToBrlRate), 0);
  text += `*Valor Estimado Total:* ${totalBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}\n\n`;
  
  // Cria o link de importação dinâmica para abrir no celular do amigo
  const shareData = duplicates.map(c => [
    c.name, c.number, c.collection, c.type, c.priceUSD, c.rarity, c.imageUrl
  ].join('|')).join('~');
  
  const origin = window.location.origin.includes('localhost') ? window.location.origin : 'https://gugacriacao.github.io/pokealbum';
  const shareUrl = `${origin}${window.location.pathname}?importName=${encodeURIComponent(user.name)}&importData=${encodeURIComponent(shareData)}`;
  
  text += `👉 Abra minhas repetidas no seu PokéAlbum clicando neste link:\n${shareUrl}\n\n`;
  text += `Interessados, falem comigo para trocas! ⚡`;
  
  const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
  window.open(waUrl, '_blank');
}

// Importa lista de repetidas compartilhadas por um amigo via Link de WhatsApp
function checkAndImportSharedData() {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const importName = urlParams.get('importName');
    const importData = urlParams.get('importData');
    
    if (importName && importData) {
      const cardsRaw = importData.split('~');
      const importedCards = cardsRaw.map(raw => {
        const parts = raw.split('|');
        return {
          id: 'imported-' + Date.now() + '-' + Math.random(),
          name: parts[0],
          number: parts[1],
          collection: parts[2],
          type: parts[3],
          priceUSD: parseFloat(parts[4]) || 0,
          rarity: parts[5],
          quantity: 2, // Marca como repetida
          forTrade: true,
          gameMode: 'fisico',
          imageUrl: parts[6] || 'https://images.pokemontcg.io/base1/58_hires.png'
        };
      });
      
      // Procura se o amigo já está cadastrado localmente para atualizar a lista dele
      const existingUserIndex = db.users.findIndex(u => u.name.toLowerCase() === importName.toLowerCase());
      
      if (existingUserIndex !== -1) {
        db.users[existingUserIndex].collection = importedCards;
      } else {
        db.users.push({
          id: 'user-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
          name: importName,
          collection: importedCards
        });
      }
      
      saveDatabase();
      
      // Limpa os parâmetros da URL para evitar re-importação ao recarregar a página
      window.history.replaceState({}, document.title, window.location.pathname);
      
      // Avisa o usuário sobre a importação bem-sucedida!
      setTimeout(() => {
        alert(`Lista de cartas repetidas de ${importName} importada com sucesso para a sua aba de Trocas! 🤝`);
        // Redireciona para a aba de trocas para ele ver as opções
        switchTab('tab-trade');
      }, 500);
    }
  } catch (err) {
    console.error("Falha ao importar dados do amigo:", err);
  }
}

// Inicia o app
document.addEventListener('DOMContentLoaded', init);
