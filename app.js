const CHART_COLORS = [
  '#b05f2e', '#3d8a5e', '#2e6db0', '#b08a2e', '#8e2eb0',
  '#2eb08a', '#b02e6d', '#2e4eb0', '#6db02e', '#b04a2e',
];

const SUPABASE_URL = 'https://qykywggmsnbavpdpwxvs.supabase.co';
const SUPABASE_KEY = 'sb_publishable_v6madC5lhwPQUK6gZ_hE4g_FSPoOqjQ';
let supabaseClient;

function productToDb(p) {
  let recipe = p.recipe ? { ...p.recipe } : null;
  if (p.usarComoInsumo) {
    recipe = recipe || {};
    recipe.usarComoInsumo = true;
  } else if (recipe) {
    delete recipe.usarComoInsumo;
  }
  if (p.recheioProduzido) {
    recipe = recipe || {};
    recipe.recheioProduzido = true;
  } else if (recipe) {
    delete recipe.recheioProduzido;
  }
  if (p.massaBase) {
    recipe = recipe || {};
    recipe.massaBase = true;
  } else if (recipe) {
    delete recipe.massaBase;
  }
  if (p.weeklyGoal) {
    recipe = recipe || {};
    recipe.weeklyGoal = p.weeklyGoal;
  } else if (recipe) {
    delete recipe.weeklyGoal;
  }
  return {
    id: p.id,
    type: p.type,
    name: p.name,
    supplier: p.supplier,
    package_qty: p.packageQty,
    unit: p.unit,
    unit_price: p.unitPrice,
    recipe: recipe || null,
    barcode: p.barcode || null,
  };
}

// Item "usar como insumo" em gramas cuja ficha rende 100 ou mais: o rendimento foi informado em gramas, então é um recheio.
function fichaRendeEmGramas(unit, recipe) { return unit === 'Grama' && recipe?.yieldUnits >= 100; }

function dbToProduct(row) {
  const rawRecipe = row.recipe;
  const usarComoInsumo = rawRecipe?.usarComoInsumo === true;
  const weeklyGoal = rawRecipe?.weeklyGoal || null;
  const recipe = rawRecipe && (rawRecipe.ingredients || rawRecipe.unitCost != null || rawRecipe.yieldUnits)
    ? rawRecipe : undefined;
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    supplier: row.supplier,
    packageQty: row.package_qty,
    unit: row.unit,
    unitPrice: row.unit_price,
    recipe,
    usarComoInsumo,
    recheioProduzido: rawRecipe?.recheioProduzido === true || (row.type === 'venda' && usarComoInsumo && fichaRendeEmGramas(row.unit, rawRecipe)),
    massaBase: rawRecipe?.massaBase === true,
    weeklyGoal,
    barcode: row.barcode || undefined,
  };
}

async function loadProducts() {
  const { data, error } = await supabaseClient.from('produtos').select('*');
  if (error) { console.error('Erro ao carregar produtos:', error); return []; }
  return (data || []).map(dbToProduct);
}

async function saveProductToDb(product) {
  const { error } = await supabaseClient.from('produtos').upsert(productToDb(product));
  if (error) { console.error('Erro ao salvar produto:', error); alert('Erro ao salvar produto no banco de dados.'); return false; }
  return true;
}

async function deleteProductFromDb(id) {
  const { error } = await supabaseClient.from('produtos').delete().eq('id', id);
  if (error) { console.error('Erro ao excluir produto:', error); alert('Erro ao excluir produto.'); }
}

// ── COMPRAS ──
async function loadPurchases() {
  const { data, error } = await supabaseClient.from('compras').select('*').order('date', { ascending: false });
  if (error) { console.error('Erro compras:', error); return []; }
  return (data || []).map(r => ({ id: r.id, date: r.date, productId: r.product_id, quantity: r.quantity, unitValue: r.unit_value, location: r.location, buyer: r.comprador || '' }));
}
async function savePurchasesToDb(lista) {
  const { error } = await supabaseClient.from('compras').upsert(lista.map(p => ({ id: p.id, date: p.date, product_id: p.productId, quantity: p.quantity, unit_value: p.unitValue, location: p.location, comprador: p.buyer || null })));
  if (error) {
    console.error('Erro salvar compra:', error);
    alert('⚠️ ERRO: a compra não foi salva no banco de dados.\n\nMotivo: ' + error.message + '\n\nOs dados continuam na tela. Tente salvar de novo.');
    return false;
  }
  return true;
}
async function deletePurchaseFromDb(id) {
  const { error } = await supabaseClient.from('compras').delete().eq('id', id);
  if (error) {
    console.error('Erro excluir compra:', error);
    alert('A compra não foi excluída.\n\nMotivo: ' + error.message);
    return false;
  }
  return true;
}

// ── VENDAS ──
async function loadSales() {
  const { data, error } = await supabaseClient.from('vendas').select('*').order('date', { ascending: false });
  if (error) { console.error('Erro vendas:', error); return []; }
  return (data || []).map(r => ({ id: r.id, date: r.date, productId: r.product_id, client: r.client, quantity: r.quantity, unitPrice: r.unit_price, total: r.total }));
}
async function saveSaleToDb(s) {
  const { error } = await supabaseClient.from('vendas').upsert({ id: s.id, date: s.date, product_id: s.productId, client: s.client, quantity: s.quantity, unit_price: s.unitPrice, total: s.total });
  if (error) {
    console.error('Erro salvar venda:', error);
    alert('⚠️ ERRO: A venda não foi salva no banco de dados!\n\nMotivo: ' + error.message + '\n\nRelance a venda.');
    return false;
  }
  return true;
}
async function deleteSaleFromDb(id) {
  const { error } = await supabaseClient.from('vendas').delete().eq('id', id);
  if (error) console.error('Erro excluir venda:', error);
}

// ── CLIENTES ──
async function loadClients() {
  const { data, error } = await supabaseClient.from('clientes').select('*').order('name');
  if (error) { console.error('Erro clientes:', error); return []; }
  return (data || []).map(r => ({ id: r.id, name: r.name, location: r.location }));
}
async function saveClientToDb(c) {
  const { error } = await supabaseClient.from('clientes').upsert({ id: c.id, name: c.name, location: c.location });
  if (error) console.error('Erro salvar cliente:', error);
}
async function deleteClientFromDb(id) {
  const { error } = await supabaseClient.from('clientes').delete().eq('id', id);
  if (error) console.error('Erro excluir cliente:', error);
}

// ── CUSTOS ──
async function loadCostsFromDb() {
  const { data, error } = await supabaseClient.from('custos').select('*');
  if (error) { console.error('Erro custos:', error); return []; }
  return (data || []).map(r => ({ id: r.id, name: r.name, category: r.category, value: r.value, month: r.month, year: r.year }));
}
async function saveCostToDb(c) {
  const { error } = await supabaseClient.from('custos').upsert({ id: c.id, name: c.name, category: c.category, value: c.value, month: c.month, year: c.year });
  if (error) console.error('Erro salvar custo:', error);
}
async function deleteCostFromDb(id) {
  const { error } = await supabaseClient.from('custos').delete().eq('id', id);
  if (error) console.error('Erro excluir custo:', error);
}

// ── INVENTÁRIO HISTÓRICO ──
async function loadInventoryHistory() {
  const { data, error } = await supabaseClient.from('inventario_historico').select('*').order('date');
  if (error) { console.error('Erro inventário:', error); return []; }
  return (data || []).map(r => ({ id: r.id, date: r.date, type: r.type, itemId: r.item_id, itemName: r.item_name, quantity: r.quantity, source: r.source }));
}
async function saveInventoryEntryToDb(entry) {
  const { error } = await supabaseClient.from('inventario_historico').upsert({ id: entry.id, date: entry.date, type: entry.type, item_id: entry.itemId || null, item_name: entry.itemName || null, quantity: entry.quantity, source: entry.source });
  if (error) console.error('Erro salvar inventário:', error);
}

const storageKeys = {
  products: 'brownie_products',
  purchases: 'brownie_purchases',
  sales: 'brownie_sales',
  inventory: 'brownie_inventory',
  ingredients: 'brownie_ingredients',
  inventoryHistory: 'brownie_inventory_history',
  clients: 'brownie_clients',
  costs: 'brownie_costs',
};

const state = {
  products: [],
  purchases: [],
  sales: [],
  inventory: [],
  ingredients: [],
  inventoryHistory: [],
  clients: [],
  costs: [],
  planMode: 'real',
  planoWeekStart: null,
};

let currentProductEditId = null;
let currentSaleEditId = null;
let currentPurchaseEditId = null;

const elements = {
  recipeForm: document.getElementById('recipeForm'),
  recipeProduct: document.getElementById('recipeProduct'),
  loadBaseRecipeBtn: document.getElementById('loadBaseRecipeBtn'),
  recipeProductsTable: document.querySelector('#recipeProductsTable tbody'),
  productId: document.getElementById('productId'),
  productForm: document.getElementById('productForm'),
  productsTable: document.querySelector('#productsTable tbody'),
  purchaseForm: document.getElementById('purchaseForm'),
  purchasesTable: document.querySelector('#purchasesTable tbody'),
  salesForm: document.getElementById('salesForm'),
  salesTable: document.querySelector('#salesTable tbody'),
  inventoryCountTable: document.querySelector('#inventoryCountTable tbody'),
  inventoryTable: document.querySelector('#inventoryTable tbody'),
  inventoryHistoryTable: document.querySelector('#inventoryHistoryTable tbody'),
  inventoryDate: document.getElementById('inventoryDate'),
  inventoryTypeFilter: document.getElementById('inventoryTypeFilter'),
  saveInventoryCountBtn: document.getElementById('saveInventoryCountBtn'),
  purchaseProduct: document.getElementById('purchaseProduct'),
  saleProduct: document.getElementById('saleProduct'),
  saleQuantity: document.getElementById('saleQuantity'),
  saleUnitPrice: document.getElementById('saleUnitPrice'),
  saleTotal: document.getElementById('saleTotal'),
  dashboardSalesTotal: document.getElementById('dashboardSalesTotal'),
  dashboardSalesCount: document.getElementById('dashboardSalesCount'),
  dashboardPurchaseTotal: document.getElementById('dashboardPurchaseTotal'),
  productSalesTable: document.querySelector('#productSalesTable tbody'),
  clientSalesTable: document.querySelector('#clientSalesTable tbody'),
  chartYear: document.getElementById('chartYear'),
  monthlySalesChart: document.getElementById('monthlySalesChart'),
  chartLegend: document.getElementById('chartLegend'),
  navButtons: document.querySelectorAll('.side-nav button'),
  clientForm: document.getElementById('clientForm'),
  clientsTable: document.querySelector('#clientsTable tbody'),
  saleClient: document.getElementById('saleClient'),
  costForm: document.getElementById('costForm'),
  costId: document.getElementById('costId'),
  costName: document.getElementById('costName'),
  costCategory: document.getElementById('costCategory'),
  costValue: document.getElementById('costValue'),
  costMonth: document.getElementById('costMonth'),
  costYear: document.getElementById('costYear'),
  costsTable: document.querySelector('#costsTable tbody'),
  dreMonth: document.getElementById('dreMonth'),
  dreYear: document.getElementById('dreYear'),
  drePanel: document.getElementById('drePanel'),
  costsFilterMonth: document.getElementById('costsFilterMonth'),
  costsFilterYear: document.getElementById('costsFilterYear'),
};

function loadData(key) {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : [];
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function formatMoney(value) {
  return Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function updateProductOptions() {
  // Compras: apenas insumos
  const currentPurchase = elements.purchaseProduct.value;
  elements.purchaseProduct.innerHTML = '<option value="">Selecione um produto</option>';
  state.products.filter(p => p.type === 'insumo').sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).forEach(product => {
    const option = document.createElement('option');
    option.value = product.id;
    option.textContent = product.name;
    elements.purchaseProduct.appendChild(option);
  });
  elements.purchaseProduct.value = currentPurchase;

  // Vendas: apenas itens de venda (recheio produzido não é vendido)
  const currentSale = elements.saleProduct.value;
  elements.saleProduct.innerHTML = '<option value="">Selecione um produto</option>';
  state.products.filter(ehVendavel).forEach(product => {
    const option = document.createElement('option');
    option.value = product.id;
    option.textContent = product.name;
    elements.saleProduct.appendChild(option);
  });
  elements.saleProduct.value = currentSale;

  // Ficha tecnica: apenas itens de venda
  const currentRecipe = elements.recipeProduct.value;
  elements.recipeProduct.innerHTML = '<option value="">Selecione um produto</option>';
  state.products.filter(p => p.type === 'venda').forEach(product => {
    const option = document.createElement('option');
    option.value = product.id;
    option.textContent = product.name;
    elements.recipeProduct.appendChild(option);
  });
  elements.recipeProduct.value = currentRecipe;

  updateIngredientSelects();
}

function renderProducts() {
  elements.productsTable.innerHTML = '';
  state.products.forEach(product => {
    const row = document.createElement('tr');
    const typeLabel = tipoLabel(product);
    const custoFicha = custoUnitario(product);
    const insumoBtn = product.type === 'venda' && !product.recheioProduzido
      ? `<button type="button" class="btn-secondary toggle-insumo-btn${product.usarComoInsumo ? ' btn-insumo-active' : ''}" data-id="${product.id}" title="Marcar como ingrediente disponível em fichas técnicas">${product.usarComoInsumo ? 'Insumo ✓' : 'Usar como Insumo'}</button>`
      : '';
    row.innerHTML = `
      <td>${typeLabel}${product.usarComoInsumo && !product.recheioProduzido ? ' <span class="badge-insumo">+Insumo</span>' : ''}</td>
      <td>${product.name}</td>
      <td>${product.supplier || '-'}</td>
      <td>${product.packageQty ?? '-'}</td>
      <td>${product.unit || '-'}</td>
      <td>${product.recheioProduzido ? '—' : formatMoney(product.unitPrice)}</td>
      <td>${custoFicha != null ? `<span class="custo-ficha">${product.recheioProduzido ? precoPorMedida(custoFicha, product.unit) : `${formatMoney(custoFicha)}<small>/un</small>`}</span>` : '<span style="color:var(--muted);font-size:0.8rem">—</span>'}</td>
      <td>
        ${insumoBtn}
        <button type="button" class="btn-secondary edit-product-btn" data-id="${product.id}">Editar</button>
        <button type="button" class="btn-secondary delete-product-btn" data-id="${product.id}">Excluir</button>
      </td>
    `;
    if (insumoBtn) {
      row.querySelector('.toggle-insumo-btn').addEventListener('click', () => toggleProductAsInsumo(product.id));
    }
    row.querySelector('.edit-product-btn').addEventListener('click', () => startProductEdit(product.id));
    row.querySelector('.delete-product-btn').addEventListener('click', () => deleteProduct(product.id));
    elements.productsTable.appendChild(row);
  });
}

async function toggleProductAsInsumo(id) {
  const product = state.products.find(p => p.id === id);
  if (!product) return;
  product.usarComoInsumo = !product.usarComoInsumo;
  if (product.usarComoInsumo && fichaRendeEmGramas(product.unit, product.recipe)) product.recheioProduzido = true;
  await saveProductToDb(product);
  renderAll();
}

async function deleteProduct(id) {
  if (!confirm('Excluir este produto?')) return;
  await deleteProductFromDb(id);
  state.products = state.products.filter(p => p.id !== id);
  renderAll();
}

function renderSales() {
  elements.salesTable.innerHTML = '';
  state.sales.forEach(sale => {
    const product = state.products.find(p => p.id === sale.productId);
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${sale.date}</td>
      <td>${sale.client}</td>
      <td>${product ? product.name : 'Produto removido'}</td>
      <td>${sale.quantity}</td>
      <td>${formatMoney(sale.unitPrice)}</td>
      <td>${formatMoney(sale.total)}</td>
      <td style="display:flex;gap:6px">
        <button type="button" class="btn-secondary edit-sale-btn">Editar</button>
        <button type="button" class="btn-secondary delete-sale-btn">Excluir</button>
      </td>
    `;
    row.querySelector('.edit-sale-btn').addEventListener('click', () => startSaleEdit(sale.id));
    row.querySelector('.delete-sale-btn').addEventListener('click', () => deleteSale(sale.id));
    elements.salesTable.appendChild(row);
  });
}

// ── LISTA COM BUSCA ──
// Transforma um <select> em campo onde se digita e a lista vai filtrando (sem acento, em qualquer parte do nome).
// O <select> continua no formulário (escondido) guardando o valor, então o resto do sistema não muda.
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Campo de busca em cima de uma tabela: esconde as linhas cujo nome não tem todas as palavras digitadas.
function buscaNaTabela(inputId, tbody, colunaNome) {
  const input = document.getElementById(inputId), aviso = document.getElementById(inputId + 'Info');
  const filtrar = () => {
    const palavras = semAcento(input.value).split(/\s+/).filter(Boolean);
    const linhas = [...tbody.rows];
    let achados = 0;
    linhas.forEach(tr => {
      const nome = semAcento(tr.cells[colunaNome]?.textContent);
      const mostra = palavras.every(p => nome.includes(p));
      tr.style.display = mostra ? '' : 'none';
      if (mostra) achados++;
    });
    aviso.textContent = !palavras.length ? '' : achados ? `${achados} de ${linhas.length}` : 'Nenhum produto encontrado';
  };
  input.addEventListener('input', filtrar);
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; filtrar(); } });
  // a tabela é refeita ao salvar ou atualizar: a busca continua valendo
  new MutationObserver(filtrar).observe(tbody, { childList: true });
}
function tornarPesquisavel(select, placeholder) {
  if (!select || select.dataset.pesquisavel) return;
  select.dataset.pesquisavel = '1';
  const caixa = document.createElement('div'); caixa.className = 'busca-sel';
  select.parentNode.insertBefore(caixa, select); caixa.appendChild(select);
  const input = document.createElement('input');
  input.type = 'text'; input.autocomplete = 'off'; input.placeholder = placeholder || 'Digite para buscar';
  const lista = document.createElement('div'); lista.className = 'busca-sel-lista';
  caixa.insertBefore(input, select); caixa.appendChild(lista);
  select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
  let ativo = -1, visiveis = [];

  const opcoes = () => [...select.options].filter(o => o.value !== '');
  const textoAtual = () => { const o = select.options[select.selectedIndex]; return o && o.value !== '' ? o.text : ''; };
  const sincronizar = () => { input.value = textoAtual(); };
  const fechar = () => { lista.classList.remove('aberta'); ativo = -1; };
  const desenhar = () => {
    const q = semAcento(input.value.trim());
    // ao abrir com um item já escolhido, mostra a lista toda
    const todos = input.value === textoAtual();
    visiveis = opcoes().filter(o => todos || !q || semAcento(o.text).includes(q));
    lista.innerHTML = visiveis.length
      ? visiveis.map((o, i) => `<div class="busca-sel-item${i === ativo ? ' ativo' : ''}${o.value === select.value ? ' escolhido' : ''}" data-i="${i}">${o.text.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</div>`).join('')
      : '<div class="busca-sel-vazio">Nada encontrado</div>';
    lista.classList.add('aberta');
    const el = lista.querySelector('.ativo'); if (el) el.scrollIntoView({ block: 'nearest' });
  };
  const escolher = (o) => {
    select.value = o ? o.value : '';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    sincronizar(); fechar();
  };

  input.addEventListener('focus', () => { input.select(); ativo = -1; desenhar(); });
  input.addEventListener('input', () => { ativo = 0; desenhar(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); ativo = Math.min(ativo + 1, visiveis.length - 1); desenhar(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ativo = Math.max(ativo - 1, 0); desenhar(); }
    else if (e.key === 'Enter') { if (lista.classList.contains('aberta')) { e.preventDefault(); if (visiveis[ativo]) escolher(visiveis[ativo]); else if (visiveis.length === 1) escolher(visiveis[0]); } }
    else if (e.key === 'Escape') { sincronizar(); fechar(); }
  });
  lista.addEventListener('mousedown', (e) => {
    e.preventDefault();   // não deixa o campo perder o foco antes do clique
    const it = e.target.closest('.busca-sel-item'); if (it) escolher(visiveis[+it.dataset.i]);
  });
  input.addEventListener('blur', () => {
    // digitou o nome exato e saiu do campo: escolhe; senão volta para o que estava escolhido
    const q = semAcento(input.value.trim()), exato = q && opcoes().find(o => semAcento(o.text) === q);
    if (exato && exato.value !== select.value) escolher(exato); else if (!q) escolher(null); else { sincronizar(); fechar(); }
  });

  // o sistema muda o valor por código (editar venda, limpar formulário, recarregar a lista): o campo acompanha
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(select, 'value', { get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); sincronizar(); } });
  new MutationObserver(sincronizar).observe(select, { childList: true });
  select.form?.addEventListener('reset', () => setTimeout(sincronizar, 0));
  sincronizar();
}

function startSaleEdit(saleId) {
  const sale = state.sales.find(s => s.id === saleId);
  if (!sale) return;
  currentSaleEditId = saleId;
  document.getElementById('saleDate').value = sale.date;
  elements.saleClient.value = sale.client;
  elements.saleProduct.value = sale.productId;
  elements.saleQuantity.value = sale.quantity;
  elements.saleUnitPrice.value = sale.unitPrice;
  elements.saleTotal.value = sale.total;
  document.querySelector('#salesForm .btn-primary').textContent = 'Atualizar venda';
  document.getElementById('vendas').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetSaleForm() {
  currentSaleEditId = null;
  elements.salesForm.reset();
  elements.saleTotal.value = '';
  document.querySelector('#salesForm .btn-primary').textContent = 'Registrar venda';
}

async function deleteSale(saleId) {
  state.sales = state.sales.filter(sale => sale.id !== saleId);
  await deleteSaleFromDb(saleId);
  renderAll();
}

function renderInventoryHistory() {
  elements.inventoryHistoryTable.innerHTML = '';

  const countEntries = state.inventoryHistory.filter(entry => entry.source !== 'sale-deduction' && entry.source !== 'purchase');

  // Group by normalized date (YYYY-MM-DD), ignoring time
  const groups = {};
  countEntries.forEach(entry => {
    const dateKey = (entry.date || '').substring(0, 10);
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(entry);
  });

  // Deduplicate each group: keep last entry per item (most recent save wins)
  Object.keys(groups).forEach(dateKey => {
    const seen = new Map();
    groups[dateKey].forEach(entry => {
      const key = entry.itemId || entry.itemName;
      seen.set(key, entry); // overwrite keeps the last occurrence
    });
    groups[dateKey] = Array.from(seen.values());
  });

  const chronoDates = Object.keys(groups).sort((a, b) => new Date(a) - new Date(b));
  const countNumbers = {};
  chronoDates.forEach((date, idx) => {
    countNumbers[date] = idx + 1;
  });

  const displayDates = [...chronoDates].sort((a, b) => new Date(b) - new Date(a));

  displayDates.forEach(date => {
    const entries = groups[date];

    const summaryRow = document.createElement('tr');
    summaryRow.className = 'history-summary-row';
    summaryRow.innerHTML = `
      <td>${date}</td>
      <td>Contagem nº ${countNumbers[date]}</td>
      <td>${entries.length} ${entries.length === 1 ? 'item' : 'itens'}</td>
      <td class="history-actions">
        <button type="button" class="btn-secondary toggle-history-btn">Ver itens</button>
        <button type="button" class="btn-secondary delete-history-btn">Excluir</button>
      </td>
    `;

    const detailRow = document.createElement('tr');
    detailRow.className = 'history-detail-row';
    detailRow.style.display = 'none';
    const detailCell = document.createElement('td');
    detailCell.colSpan = 4;

    const detailTable = document.createElement('table');
    detailTable.className = 'history-detail-table';
    const detailRows = entries.map(entry => {
      const isProduct = entry.type === 'product';
      const product = isProduct
        ? state.products.find(p => p.id === entry.itemId)
        : state.products.find(p => p.type === 'insumo' && p.name === entry.itemName);
      const name = isProduct ? (product?.name || 'Produto removido') : entry.itemName;
      const typeLabel = isProduct ? 'Item de Venda' : 'Insumos';
      return `
        <tr>
          <td>${name}</td>
          <td>${typeLabel}</td>
          <td>${product?.unit || '-'}</td>
          <td>${entry.quantity}</td>
        </tr>
      `;
    }).join('');
    detailTable.innerHTML = `
      <thead>
        <tr>
          <th>Item</th>
          <th>Tipo</th>
          <th>Unidade</th>
          <th>Quantidade</th>
        </tr>
      </thead>
      <tbody>${detailRows}</tbody>
    `;
    detailCell.appendChild(detailTable);
    detailRow.appendChild(detailCell);

    const toggleBtn = summaryRow.querySelector('.toggle-history-btn');
    toggleBtn.addEventListener('click', () => {
      const isHidden = detailRow.style.display === 'none';
      detailRow.style.display = isHidden ? 'table-row' : 'none';
      toggleBtn.textContent = isHidden ? 'Ocultar itens' : 'Ver itens';
    });

    summaryRow.querySelector('.delete-history-btn').addEventListener('click', () => {
      deleteInventoryCount(date);
    });

    elements.inventoryHistoryTable.appendChild(summaryRow);
    elements.inventoryHistoryTable.appendChild(detailRow);
  });
}

async function deleteInventoryCount(date) {
  if (!confirm(`Excluir a contagem de ${date}?\n\nEsta ação não pode ser desfeita.`)) return;

  const dateStr = (date || '').substring(0, 10);

  // Coletar IDs válidos das entradas de contagem (não sale-deduction/purchase)
  const toDelete = state.inventoryHistory.filter(entry => {
    const d = (entry.date || '').substring(0, 10);
    return d === dateStr && entry.source !== 'sale-deduction' && entry.source !== 'purchase';
  });

  const ids = toDelete.map(e => e.id).filter(Boolean);

  let deleteError = null;
  if (ids.length > 0) {
    // Deletar pelo array de IDs
    const { error } = await supabaseClient
      .from('inventario_historico')
      .delete()
      .in('id', ids);
    deleteError = error;
  }

  if (!deleteError && ids.length === 0) {
    // Fallback: deletar por data diretamente
    const nextDay = new Date(dateStr);
    nextDay.setDate(nextDay.getDate() + 1);
    const nextDayStr = nextDay.toISOString().substring(0, 10);
    const { error } = await supabaseClient
      .from('inventario_historico')
      .delete()
      .gte('date', dateStr)
      .lt('date', nextDayStr)
      .neq('source', 'sale-deduction')
      .neq('source', 'purchase');
    deleteError = error;
  }

  if (deleteError) {
    console.error('Erro ao excluir contagem:', deleteError);
    alert('Erro ao excluir: ' + deleteError.message);
    return;
  }

  // Atualizar estado local
  state.inventoryHistory = state.inventoryHistory.filter(entry => {
    const d = (entry.date || '').substring(0, 10);
    return !(d === dateStr && entry.source !== 'sale-deduction' && entry.source !== 'purchase');
  });
  renderAll();
}

function populateChartYears() {
  const sel = elements.chartYear;
  if (!sel) return;
  const prev = sel.value ? parseInt(sel.value) : null;
  const years = new Set([new Date().getFullYear()]);
  state.sales.forEach(s => {
    const y = parseInt(s.date?.substring(0, 4));
    if (!isNaN(y)) years.add(y);
  });
  const sorted = [...years].sort((a, b) => b - a);
  sel.innerHTML = '';
  sorted.forEach(y => {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y;
    sel.appendChild(opt);
  });
  sel.value = (prev && sorted.includes(prev)) ? prev : sorted[0];
}

const MONTHS_SHORT = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const chartInstances = {};

function destroyChart(id) {
  if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
}

function getDashYear() {
  return parseInt(document.getElementById('chartYear')?.value) || new Date().getFullYear();
}
function getDashMonth() {
  return parseInt(document.getElementById('dashMonth')?.value) || 0;
}
function filterSalesByPeriod(year, month) {
  return state.sales.filter(s => {
    if (!s.date) return false;
    const y = parseInt(s.date.substring(0,4));
    const m = parseInt(s.date.substring(5,7));
    return y === year && (month === 0 || m === month);
  });
}

function getDashProduct() {
  return document.getElementById('dashProduct')?.value || '';
}

function getDashClient() {
  return document.getElementById('dashClient')?.value || '';
}

function getFilteredSalesDash() {
  const year = getDashYear();
  const month = getDashMonth();
  const productId = getDashProduct();
  const client = getDashClient();
  return state.sales.filter(s => {
    if (!s.date) return false;
    const y = parseInt(s.date.substring(0,4));
    const m = parseInt(s.date.substring(5,7));
    if (y !== year) return false;
    if (month !== 0 && m !== month) return false;
    if (productId && s.productId !== productId) return false;
    if (client && s.client !== client) return false;
    return true;
  });
}

function populateDashProductOptions() {
  const sel = document.getElementById('dashProduct');
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="">Todos os produtos</option>';
  state.products.filter(p => p.type === 'venda').forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

function populateDashClientOptions() {
  const sel = document.getElementById('dashClient');
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="">Todos os clientes</option>';
  state.clients.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = c.name;
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

function getWeekOfYear(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const jan1 = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
}

function drawSalesByMonthChart() {
  const year = getDashYear();
  const productId = getDashProduct();
  const revenue = new Array(12).fill(0);
  const qty = new Array(12).fill(0);
  state.sales.forEach(s => {
    if (!s.date || parseInt(s.date.substring(0,4)) !== year) return;
    if (productId && s.productId !== productId) return;
    const m = parseInt(s.date.substring(5,7)) - 1;
    if (m >= 0 && m < 12) { revenue[m] += s.total || 0; qty[m] += s.quantity || 0; }
  });
  destroyChart('salesByMonth');
  const ctx = document.getElementById('salesByMonthChart');
  if (!ctx) return;

  // resumo do ano acima do gráfico
  const totRev = revenue.reduce((a,b)=>a+b,0), totQty = qty.reduce((a,b)=>a+b,0);
  const mesesComVenda = revenue.filter(v=>v>0).length;
  const melhor = revenue.indexOf(Math.max(...revenue));
  const resumo = document.getElementById('salesByMonthSummary');
  if (resumo) resumo.innerHTML = totRev ? `
    <div class="chart-chip"><span>Receita no ano</span><b>${formatMoney(totRev)}</b></div>
    <div class="chart-chip"><span>Unidades</span><b>${totQty.toLocaleString('pt-BR')} un.</b></div>
    <div class="chart-chip"><span>Ticket médio por unidade</span><b>${formatMoney(totQty ? totRev/totQty : 0)}</b></div>
    <div class="chart-chip"><span>Média por mês com venda</span><b>${formatMoney(mesesComVenda ? totRev/mesesComVenda : 0)}</b></div>
    <div class="chart-chip destaque"><span>Melhor mês</span><b>${MONTHS_SHORT[melhor]} · ${formatMoney(revenue[melhor])}</b></div>` : '';

  const c2d = ctx.getContext('2d');
  const gradBar = c2d.createLinearGradient(0, 0, 0, 420);
  gradBar.addColorStop(0, '#FFD900'); gradBar.addColorStop(1, '#F2A900');
  const maxRev = Math.max(...revenue, 1), maxQty = Math.max(...qty, 1);
  const curto = (v) => v >= 1000 ? 'R$ ' + (v/1000).toLocaleString('pt-BR', { maximumFractionDigits:1 }) + 'k' : 'R$ ' + Math.round(v).toLocaleString('pt-BR');

  // escreve os valores no gráfico: receita em cima de cada barra e quantidade em cima de cada ponto
  const rotulos = {
    id: 'rotulosVendasMes',
    afterDatasetsDraw(chart) {
      const g = chart.ctx; g.save(); g.textAlign = 'center';
      chart.getDatasetMeta(0).data.forEach((bar, k) => {
        if (!revenue[k]) return;
        const alta = bar.base - bar.y > 30;   // barra alta: valor dentro do topo; baixa: logo acima
        g.font = '800 12px Inter, system-ui, sans-serif'; g.fillStyle = alta ? '#1a1208' : '#7a5a00';
        g.fillText(curto(revenue[k]), bar.x, alta ? bar.y + 19 : bar.y - 7);
      });
      chart.getDatasetMeta(1).data.forEach((pt, k) => {
        if (!qty[k]) return;
        const txt = qty[k].toLocaleString('pt-BR') + ' un.';
        g.font = '700 11px Inter, system-ui, sans-serif';
        const w = g.measureText(txt).width + 12, x = pt.x, y = pt.y - 22;
        g.fillStyle = '#1a1208'; g.beginPath();
        if (g.roundRect) g.roundRect(x - w/2, y - 9, w, 18, 9); else g.rect(x - w/2, y - 9, w, 18);
        g.fill(); g.fillStyle = '#FFD900'; g.textBaseline = 'middle'; g.fillText(txt, x, y); g.textBaseline = 'alphabetic';
      });
      g.restore();
    }
  };

  chartInstances['salesByMonth'] = new Chart(ctx, {
    data: {
      labels: MONTHS_SHORT,
      datasets: [
        { type:'bar', label:'Receita (R$)', data:revenue, backgroundColor:gradBar, hoverBackgroundColor:'#F2A900', borderRadius:10, borderSkipped:false, maxBarThickness:46, yAxisID:'yR', order:2 },
        { type:'line', label:'Quantidade (un.)', data:qty.map(v=>v||null), borderColor:'#1a1208', backgroundColor:'#1a1208', fill:false, borderWidth:3,
          pointBackgroundColor:'#FFD900', pointBorderColor:'#1a1208', pointBorderWidth:2.5, pointRadius:6, pointHoverRadius:8, tension:0.4, spanGaps:true, yAxisID:'yQ', order:1 }
      ]
    },
    plugins: [rotulos],
    options: {
      responsive:true, maintainAspectRatio:false, interaction:{mode:'index',intersect:false},
      layout:{ padding:{ top:34, right:6, left:2 } },
      plugins:{
        legend:{ position:'top', align:'end', labels:{ usePointStyle:true, pointStyle:'circle', boxWidth:8, boxHeight:8, padding:16, font:{ size:12, weight:'600' } } },
        tooltip:{ backgroundColor:'#1a1208', titleColor:'#FFD900', bodyColor:'#fff', padding:12, cornerRadius:10, displayColors:false,
          callbacks:{ label:(c)=> c.datasetIndex===0 ? 'Receita: '+formatMoney(c.raw||0) : 'Quantidade: '+(c.raw||0)+' un.' } }
      },
      scales:{
        x:{ grid:{ display:false }, border:{ display:false }, ticks:{ font:{ size:12, weight:'600' }, color:'#6b5d45' } },
        // barras na metade de baixo e linha na metade de cima, para os valores não se encostarem
        yR:{ type:'linear', position:'left', beginAtZero:true, suggestedMax:maxRev*1.9, border:{ display:false }, grid:{ color:'rgba(26,18,8,0.07)', drawTicks:false },
          ticks:{ padding:8, color:'#8a7a5c', callback:v=>curto(v) } },
        yQ:{ type:'linear', position:'right', display:false, min:-maxQty*1.25, max:maxQty*1.2, border:{ display:false }, grid:{ drawOnChartArea:false, drawTicks:false },
          ticks:{ padding:8, color:'#8a7a5c', precision:0, callback:v=> v<0 ? '' : v+' un.' } }
      }
    }
  });
}

function drawSalesByProductChart() {
  const filtered = getFilteredSalesDash();
  const summary = {};
  filtered.forEach(s => {
    const p = state.products.find(p => p.id === s.productId);
    const name = p ? p.name : 'Removido';
    if (!summary[name]) summary[name] = { qty:0, total:0 };
    summary[name].qty += s.quantity; summary[name].total += s.total;
  });
  const sorted = Object.keys(summary).sort((a,b) => summary[b].total - summary[a].total);
  const totalRev = sorted.reduce((s,n) => s + summary[n].total, 0);
  const colors = ['#FFD900','#e07b39','#2e6db0','#2e7d52','#8b3d1c','#cc1515','#8e2eb0','#2eb08a'];
  destroyChart('salesByProduct');
  const ctx = document.getElementById('salesByProductChart');
  if (ctx) {
    chartInstances['salesByProduct'] = new Chart(ctx, {
      type: 'bar',
      data: { labels: sorted, datasets:[{ label:'Receita (R$)', data:sorted.map(n=>summary[n].total), backgroundColor:sorted.map((_,i)=>colors[i%colors.length]), borderRadius:6 }] },
      options: { indexAxis:'y', responsive:true, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:c=>` ${formatMoney(c.raw)}`}} },
        scales:{ x:{ ticks:{callback:v=>'R$ '+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0))}, grid:{color:'#e8dfc8'} } } }
    });
  }
  const tbody = document.querySelector('#productSalesTable tbody');
  if (tbody) tbody.innerHTML = sorted.length===0 ? '<tr><td colspan="4" style="text-align:center;color:var(--muted)">Sem dados</td></tr>'
    : sorted.map(n => { const pct = totalRev>0?(summary[n].total/totalRev*100).toFixed(1):'0.0'; return `<tr><td>${n}</td><td>${summary[n].qty}</td><td>${formatMoney(summary[n].total)}</td><td>${pct}%</td></tr>`; }).join('');
}

function drawSalesByClientChart() {
  const filtered = getFilteredSalesDash();
  const summary = {};
  filtered.forEach(s => {
    if (!summary[s.client]) summary[s.client] = { qty:0, total:0 };
    summary[s.client].qty += s.quantity; summary[s.client].total += s.total;
  });
  const sorted = Object.keys(summary).sort((a,b) => summary[b].total - summary[a].total);
  const totalRev = sorted.reduce((s,c) => s + summary[c].total, 0);
  const colors = ['#2e6db0','#8b3d1c','#2e7d52','#cc1515','#8e2eb0','#FFD900','#e07b39'];
  destroyChart('salesByClient');
  const ctx = document.getElementById('salesByClientChart');
  if (ctx) {
    chartInstances['salesByClient'] = new Chart(ctx, {
      type:'bar',
      data:{ labels:sorted, datasets:[{ label:'Receita (R$)', data:sorted.map(c=>summary[c].total), backgroundColor:sorted.map((_,i)=>colors[i%colors.length]), borderRadius:6 }] },
      options:{ indexAxis:'y', responsive:true, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:c=>` ${formatMoney(c.raw)}`}} },
        scales:{ x:{ ticks:{callback:v=>'R$ '+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0))}, grid:{color:'#e8dfc8'} } } }
    });
  }
  const tbody = document.querySelector('#clientSalesTable tbody');
  if (tbody) tbody.innerHTML = sorted.length===0 ? '<tr><td colspan="4" style="text-align:center;color:var(--muted)">Sem dados</td></tr>'
    : sorted.map(c => { const pct = totalRev>0?(summary[c].total/totalRev*100).toFixed(1):'0.0'; return `<tr><td>${c}</td><td>${summary[c].qty}</td><td>${formatMoney(summary[c].total)}</td><td>${pct}%</td></tr>`; }).join('');
}

function drawSalesByWeekChart() {
  const year = getDashYear();
  const productId = getDashProduct();
  const client = getDashClient();
  const weekData = {};
  state.sales.forEach(s => {
    if (!s.date || parseInt(s.date.substring(0,4)) !== year) return;
    if (productId && s.productId !== productId) return;
    if (client && s.client !== client) return;
    const week = getWeekOfYear(s.date);
    if (!weekData[week]) weekData[week] = { total: 0, qty: 0 };
    weekData[week].total += s.total || 0;
    weekData[week].qty += s.quantity || 0;
  });
  const weeks = Object.keys(weekData).map(Number).sort((a, b) => a - b);
  destroyChart('salesByWeek');
  const ctx = document.getElementById('salesByWeekChart');
  if (!ctx) return;
  chartInstances['salesByWeek'] = new Chart(ctx, {
    data: {
      labels: weeks.map(w => 'Sem. ' + w),
      datasets: [
        { type: 'bar',  label: 'Receita (R$)', data: weeks.map(w => weekData[w].total), backgroundColor: '#FFD900', borderColor: '#e6c200', borderWidth: 1, yAxisID: 'yR', order: 2 },
        { type: 'line', label: 'Quantidade',   data: weeks.map(w => weekData[w].qty),   borderColor: '#1a1208', backgroundColor: '#1a1208', pointRadius: 4, tension: 0.3, yAxisID: 'yQ', order: 1 }
      ]
    },
    options: {
      responsive: true,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top' },
        tooltip: { callbacks: { label: c => c.datasetIndex === 0 ? ' Receita: ' + formatMoney(c.raw) : ' Qtd: ' + c.raw } }
      },
      scales: {
        yR: { type: 'linear', position: 'left',  beginAtZero: true, grid: { color: '#e8dfc8' }, ticks: { callback: v => 'R$ ' + (v >= 1000 ? (v/1000).toFixed(1)+'k' : v.toFixed(0)) } },
        yQ: { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false } }
      }
    }
  });
}

function drawDreByMonthChart() {
  const year = getDashYear();
  const receita=new Array(12).fill(0), cmvArr=new Array(12).fill(0), fixoArr=new Array(12).fill(0), varArr=new Array(12).fill(0), tribArr=new Array(12).fill(0), prolArr=new Array(12).fill(0);
  state.sales.forEach(s => {
    if (!s.date || parseInt(s.date.substring(0,4)) !== year) return;
    const m = parseInt(s.date.substring(5,7))-1;
    receita[m] += s.total||0;
    cmvArr[m] += custoDaVenda(s);
  });
  state.costs.forEach(c => {
    if (c.year !== year) return;
    const m = (c.month||1)-1;
    if (m<0||m>11) return;
    if (c.category==='cmv') cmvArr[m]+=c.value||0;
    else if (c.category==='fixo') fixoArr[m]+=c.value||0;
    else if (c.category==='variavel') varArr[m]+=c.value||0;
    else if (c.category==='tributos') tribArr[m]+=c.value||0;
    else if (c.category==='prolabore') prolArr[m]+=c.value||0;
  });
  const resultado = receita.map((r,i) => r - cmvArr[i] - fixoArr[i] - varArr[i] - tribArr[i] - prolArr[i]);
  destroyChart('dreByMonth');
  const ctx = document.getElementById('dreByMonthChart');
  if (!ctx) return;
  chartInstances['dreByMonth'] = new Chart(ctx, {
    data:{
      labels: MONTHS_SHORT,
      datasets:[
        { type:'bar', label:'Receita', data:receita, backgroundColor:'rgba(255,217,0,0.85)', borderRadius:4, order:3 },
        { type:'bar', label:'CMV', data:cmvArr, backgroundColor:'rgba(204,21,21,0.8)', borderRadius:4, order:3 },
        { type:'bar', label:'Custos Fixos', data:fixoArr, backgroundColor:'rgba(224,123,57,0.8)', borderRadius:4, order:3 },
        { type:'bar', label:'Custos Variáveis', data:varArr, backgroundColor:'rgba(224,178,57,0.8)', borderRadius:4, order:3 },
        { type:'line', label:'Resultado Líquido', data:resultado, borderColor:'#2e7d52', backgroundColor:'rgba(46,125,82,0.1)', pointBackgroundColor:resultado.map(v=>v>=0?'#2e7d52':'#cc1515'), pointRadius:5, tension:0.3, fill:true, order:1 }
      ]
    },
    options:{
      responsive:true, interaction:{mode:'index',intersect:false},
      plugins:{ legend:{position:'top'}, tooltip:{callbacks:{label:c=>` ${c.dataset.label}: ${formatMoney(c.raw)}`}} },
      scales:{ y:{ ticks:{callback:v=>'R$ '+(Math.abs(v)>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0))}, grid:{color:'#e8dfc8'} } }
    }
  });
}

function drawMonthlySalesChart() { drawSalesByMonthChart(); }

function drawPurchasesByMonthChart() {
  const year = getDashYear();
  const values = new Array(12).fill(0);
  state.purchases.forEach(p => {
    if (!p.date || parseInt(p.date.substring(0,4)) !== year) return;
    const m = parseInt(p.date.substring(5,7)) - 1;
    if (m >= 0 && m < 12) values[m] += p.quantity * p.unitValue;
  });
  destroyChart('purchasesByMonth');
  const ctx = document.getElementById('purchasesByMonthChart');
  if (!ctx) return;
  chartInstances['purchasesByMonth'] = new Chart(ctx, {
    type: 'bar',
    data: { labels: MONTHS_SHORT, datasets:[{ label:'Compras (R$)', data:values, backgroundColor:'#8b3d1c', borderRadius:6 }] },
    options: { responsive:true, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:c=>` ${formatMoney(c.raw)}`}} },
      scales:{ y:{ ticks:{callback:v=>'R$ '+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0))}, grid:{color:'#e8dfc8'} } } }
  });
}

function drawPurchasesByBuyerChart() {
  const year = getDashYear();
  const month = getDashMonth();
  const byBuyer = {};
  state.purchases.forEach(p => {
    if (parseInt(p.date.substring(0,4)) !== year) return;
    if (month && parseInt(p.date.substring(5,7)) !== month) return;
    const buyer = p.buyer?.trim() || 'Sem comprador';
    byBuyer[buyer] = (byBuyer[buyer] || 0) + p.quantity * p.unitValue;
  });
  const buyers = Object.keys(byBuyer).sort((a,b) => byBuyer[b] - byBuyer[a]);
  const colors = ['#8b3d1c','#e07b39','#FFD900','#2e6db0','#3d8a5e','#b02e6d','#6db02e'];
  destroyChart('purchasesByBuyer');
  const ctx = document.getElementById('purchasesByBuyerChart');
  if (!ctx) return;
  chartInstances['purchasesByBuyer'] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: buyers,
      datasets: [{ label: 'Total (R$)', data: buyers.map(b => byBuyer[b]),
        backgroundColor: buyers.map((_,i) => colors[i % colors.length]), borderRadius: 6 }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${formatMoney(c.raw)}` } } },
      scales: { y: { ticks: { callback: v => formatMoney(v) } } }
    }
  });
}

function drawPurchasesByWeekChart() {
  const year = getDashYear();
  const weekData = {};
  state.purchases.forEach(p => {
    if (!p.date || parseInt(p.date.substring(0,4)) !== year) return;
    const week = getWeekOfYear(p.date);
    if (!weekData[week]) weekData[week] = 0;
    weekData[week] += p.quantity * p.unitValue;
  });
  const weeks = Object.keys(weekData).map(Number).sort((a,b) => a-b);
  destroyChart('purchasesByWeek');
  const ctx = document.getElementById('purchasesByWeekChart');
  if (!ctx) return;
  chartInstances['purchasesByWeek'] = new Chart(ctx, {
    type: 'bar',
    data: { labels: weeks.map(w=>`Sem. ${w}`), datasets:[{ label:'Compras (R$)', data:weeks.map(w=>weekData[w]), backgroundColor:'#e07b39', borderRadius:4 }] },
    options: { responsive:true, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:c=>` ${formatMoney(c.raw)}`}} },
      scales:{ y:{ ticks:{callback:v=>'R$ '+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0))}, grid:{color:'#e8dfc8'} } } }
  });
}

function drawInventoryByMonthChart() {
  const year = getDashYear();
  const values = new Array(12).fill(null);
  for (let m = 0; m < 12; m++) {
    const monthFirst = `${year}-${String(m+1).padStart(2,'0')}-01`;
    const latestPerIng = {};
    state.inventoryHistory.forEach(entry => {
      if (entry.source === 'sale-deduction' || entry.source === 'purchase') return;
      if (entry.type !== 'ingredient') return;
      const d = (entry.date||'').substring(0,10);
      if (d > monthFirst) return;
      const n = entry.itemName;
      if (!latestPerIng[n] || d >= latestPerIng[n].date) latestPerIng[n] = { quantity: entry.quantity, date: d };
    });
    let totalValue = 0; let hasData = false;
    Object.entries(latestPerIng).forEach(([name, data]) => {
      const product = state.products.find(p => p.name === name && p.type === 'insumo');
      if (!product) return;
      const unitCost = product.packageQty ? product.unitPrice / product.packageQty : 0;
      totalValue += data.quantity * unitCost;
      hasData = true;
    });
    values[m] = hasData ? totalValue : null;
  }
  destroyChart('inventoryByMonth');
  const ctx = document.getElementById('inventoryByMonthChart');
  if (!ctx) return;
  chartInstances['inventoryByMonth'] = new Chart(ctx, {
    type: 'line',
    data: { labels: MONTHS_SHORT, datasets:[{ label:'Valor do Estoque (R$)', data:values, borderColor:'#2e6db0', backgroundColor:'rgba(46,109,176,0.08)', pointBackgroundColor:'#2e6db0', pointRadius:5, tension:0.3, fill:true, spanGaps:true }] },
    options: { responsive:true, plugins:{ legend:{position:'top'}, tooltip:{callbacks:{label:c=>c.raw!=null?' '+formatMoney(c.raw):' Sem dados'}} },
      scales:{ y:{ min:0, ticks:{stepSize:50, callback:v=>'R$ '+(v>=1000?(v/1000).toFixed(1)+'k':v.toFixed(0))}, grid:{color:'#e8dfc8'} } } }
  });
}

// -- LEGADO: mantido para não quebrar chamadas existentes --
function _oldDrawMonthlySalesChart() {
  const canvas = elements.monthlySalesChart;
  if (!canvas) return;
  const width = canvas.offsetWidth;
  if (!width) return;

  const year = parseInt(elements.chartYear?.value) || new Date().getFullYear();
  const monthLabels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

  const clientOrder = [];
  const clientSet = new Set();
  state.sales.forEach(s => {
    if (parseInt(s.date?.substring(0, 4)) === year && !clientSet.has(s.client)) {
      clientSet.add(s.client);
      clientOrder.push(s.client);
    }
  });

  const data = clientOrder.map(() => new Array(12).fill(0));
  state.sales.forEach(s => {
    if (parseInt(s.date?.substring(0, 4)) !== year) return;
    const m = parseInt(s.date?.substring(5, 7)) - 1;
    const ci = clientOrder.indexOf(s.client);
    if (ci !== -1 && m >= 0 && m < 12) data[ci][m] += s.total;
  });

  const height = 300;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.height = height + 'px';

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const pad = { top: 20, right: 20, bottom: 48, left: 75 };
  const cw = width - pad.left - pad.right;
  const ch = height - pad.top - pad.bottom;

  ctx.clearRect(0, 0, width, height);

  let maxVal = 0;
  data.forEach(d => d.forEach(v => { if (v > maxVal) maxVal = v; }));
  if (maxVal === 0) maxVal = 100;
  const mag = Math.pow(10, Math.floor(Math.log10(maxVal)));
  maxVal = Math.ceil(maxVal / mag) * mag;

  ctx.font = '11px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#7a6a5b';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 5; i++) {
    const val = (maxVal / 5) * i;
    const y = pad.top + ch - (ch * i / 5);
    ctx.strokeStyle = i === 0 ? '#d3c4b5' : '#ede3d9';
    ctx.lineWidth = i === 0 ? 1.5 : 0.7;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + cw, y);
    ctx.stroke();
    const label = val >= 1000 ? 'R$ ' + (val / 1000).toFixed(1) + 'k' : 'R$ ' + val.toFixed(0);
    ctx.fillText(label, pad.left - 8, y + 4);
  }

  if (clientOrder.length === 0) {
    ctx.fillStyle = '#7a6a5b';
    ctx.textAlign = 'center';
    ctx.font = '13px Inter, system-ui, sans-serif';
    ctx.fillText('Nenhuma venda registrada para ' + year, width / 2, height / 2);
  } else {
    const groupW = cw / 12;
    const barPad = groupW * 0.1;
    const barW = Math.max((groupW - barPad * 2) / clientOrder.length, 2);
    clientOrder.forEach((_, ci) => {
      ctx.fillStyle = CHART_COLORS[ci % CHART_COLORS.length];
      for (let m = 0; m < 12; m++) {
        const val = data[ci][m];
        if (!val) continue;
        const bh = (val / maxVal) * ch;
        const x = pad.left + m * groupW + barPad + ci * barW;
        const y = pad.top + ch - bh;
        ctx.fillRect(x, y, Math.max(barW - 1, 1), bh);
      }
    });
  }

  ctx.fillStyle = '#7a6a5b';
  ctx.textAlign = 'center';
  ctx.font = '11px Inter, system-ui, sans-serif';
  monthLabels.forEach((lbl, i) => {
    ctx.fillText(lbl, pad.left + (i + 0.5) * (cw / 12), pad.top + ch + 20);
  });

  if (elements.chartLegend) {
    elements.chartLegend.innerHTML = '';
    clientOrder.forEach((client, ci) => {
      const item = document.createElement('div');
      item.className = 'legend-item';
      item.innerHTML = `<span class="legend-color" style="background:${CHART_COLORS[ci % CHART_COLORS.length]}"></span><span>${client}</span>`;
      elements.chartLegend.appendChild(item);
    });
  }
}

function updatePontoEquilibrio(year, month, totalSales, cmvTotal, costsF) {
  const sumCat = cat => costsF.filter(c => c.category === cat).reduce((s, c) => s + c.value, 0);
  const fixedCosts = sumCat('fixo') + sumCat('prolabore') + sumCat('tributos');

  // Margem bruta: usa período atual; se sem vendas, tenta o ano todo
  let marginPct = 0;
  if (totalSales > 0) {
    marginPct = Math.max(0, (totalSales - cmvTotal) / totalSales);
  } else {
    const allSales = state.sales.filter(s => s.date && parseInt(s.date.substring(0,4)) === year);
    const allRev = allSales.reduce((s, v) => s + (v.total||0), 0);
    let allCmv = 0;
    allSales.forEach(s => { allCmv += custoDaVenda(s); });
    marginPct = allRev > 0 ? Math.max(0, (allRev - allCmv) / allRev) : 0;
  }

  const peValue = fixedCosts > 0 && marginPct > 0 ? fixedCosts / marginPct : 0;

  // PE em unidades: usa ticket médio por unidade do período ou do ano
  const filtered = getFilteredSalesDash();
  const totalQty = filtered.reduce((s, v) => s + (v.quantity||0), 0);
  const avgUnit  = totalQty > 0 ? totalSales / totalQty : (() => {
    const allS = state.sales.filter(s => s.date && parseInt(s.date.substring(0,4)) === year);
    const ar = allS.reduce((s,v)=>s+(v.total||0),0), aq = allS.reduce((s,v)=>s+(v.quantity||0),0);
    return aq > 0 ? ar / aq : 0;
  })();
  const peQty = peValue > 0 && avgUnit > 0 ? Math.ceil(peValue / avgUnit) : 0;

  const falta = peValue - totalSales;
  const progressPct = peValue > 0 ? Math.min(totalSales / peValue * 100, 100) : 0;
  const progressClass = progressPct >= 100 ? 'pe-ok' : progressPct >= 70 ? 'pe-warn' : 'pe-danger';

  const el = id => document.getElementById(id);
  if (el('pePeValue')) el('pePeValue').textContent = peValue > 0 ? formatMoney(peValue) : '—';
  if (el('pePeQty'))   el('pePeQty').textContent   = peQty > 0 ? peQty + ' unid.' : '—';

  const faltaEl = el('peFalta');
  if (faltaEl) {
    if (peValue === 0) { faltaEl.textContent = '—'; faltaEl.style.color = ''; }
    else if (falta > 0) { faltaEl.textContent = '−' + formatMoney(falta); faltaEl.style.color = 'var(--accent-red)'; }
    else { faltaEl.textContent = '+' + formatMoney(-falta); faltaEl.style.color = 'var(--success,#2d8653)'; }
  }

  const fillEl = el('peProgressFill');
  if (fillEl) { fillEl.style.width = progressPct.toFixed(1) + '%'; fillEl.className = 'pe-progress-fill ' + progressClass; }

  const labelEl = el('peProgressLabel');
  if (labelEl) labelEl.textContent = peValue > 0
    ? `Receita atual: ${formatMoney(totalSales)} de ${formatMoney(peValue)} necessários`
    : 'Lance custos fixos em Custos & DRE para calcular.';

  const pctEl = el('peProgressPct');
  if (pctEl) {
    pctEl.textContent = peValue > 0 ? progressPct.toFixed(1) + '%' : '';
    pctEl.style.color = progressPct >= 100 ? 'var(--success,#2d8653)' : progressPct >= 70 ? '#d4900a' : 'var(--accent-red)';
  }

  const subEl = el('peSubtitle');
  if (subEl) {
    if (fixedCosts === 0) subEl.textContent = 'Lance custos fixos em Custos & DRE para calcular.';
    else subEl.textContent = `Custos fixos: ${formatMoney(fixedCosts)} | Margem bruta: ${(marginPct*100).toFixed(1)}%`;
  }
}

function renderDashboard() {
  const year = getDashYear();
  const month = getDashMonth();
  const filtered = getFilteredSalesDash();

  const totalSales    = filtered.reduce((sum, s) => sum + (s.total||0), 0);
  const numSales      = filtered.length;
  const totalQty      = filtered.reduce((sum, s) => sum + (s.quantity||0), 0);
  const totalPurchases = state.purchases
    .filter(p => { if (!p.date) return false; const y=parseInt(p.date.substring(0,4)), m2=parseInt(p.date.substring(5,7)); return y===year && (month===0||m2===month); })
    .reduce((sum, p) => sum + (p.quantity*p.unitValue), 0);

  const costsF = state.costs.filter(c => c.year===year && (month===0||c.month===month));
  let cmvAuto = 0;
  filtered.forEach(s => { cmvAuto += custoDaVenda(s); });
  const sumCat    = cat => costsF.filter(c=>c.category===cat).reduce((s,c)=>s+c.value,0);
  const cmvTotal  = cmvAuto + sumCat('cmv');
  const resultado = totalSales - cmvTotal - sumCat('fixo') - sumCat('variavel') - sumCat('tributos') - sumCat('prolabore');
  const margemBruta   = totalSales > 0 ? ((totalSales - cmvTotal) / totalSales * 100) : 0;
  const cmvPct        = totalSales > 0 ? (cmvTotal / totalSales * 100) : 0;
  const resultadoPct  = totalSales > 0 ? (resultado / totalSales * 100) : 0;
  const ticketMedio   = numSales > 0 ? totalSales / numSales : 0;

  elements.dashboardSalesTotal.textContent    = formatMoney(totalSales);
  elements.dashboardSalesCount.textContent    = numSales + (numSales !== 1 ? ' vendas' : ' venda');
  elements.dashboardPurchaseTotal.textContent = formatMoney(totalPurchases);

  const el = id => document.getElementById(id);
  const resultEl = el('dashboardResultado'); const resultCard = el('dashResultCard');
  if (resultEl)  { resultEl.textContent = formatMoney(resultado); resultEl.style.color = resultado >= 0 ? 'var(--success,#2d8653)' : 'var(--accent-red)'; }
  if (resultCard) resultCard.style.borderTopColor = resultado >= 0 ? 'var(--success,#2d8653)' : 'var(--accent-red)';

  const ticketEl = el('dashboardTicketMedio');
  if (ticketEl) ticketEl.textContent = formatMoney(ticketMedio);

  const cmvEl = el('dashboardCMV');
  if (cmvEl) cmvEl.textContent = formatMoney(cmvTotal);

  const cmvPctEl = el('dashKpiCMVPct');
  if (cmvPctEl) cmvPctEl.textContent = cmvPct.toFixed(1) + '% da receita';

  const margemEl = el('dashboardMargemBruta');
  if (margemEl) { margemEl.textContent = margemBruta.toFixed(1) + '%'; margemEl.style.color = margemBruta >= 30 ? 'var(--success,#2d8653)' : margemBruta >= 0 ? 'var(--text)' : 'var(--accent-red)'; }

  const resPctEl = el('dashKpiResultPct');
  if (resPctEl) resPctEl.textContent = resultadoPct.toFixed(1) + '% da receita';

  const qtyEl = el('dashboardTotalQty');
  if (qtyEl) qtyEl.textContent = totalQty.toLocaleString('pt-BR');
  const qtySubEl = el('dashboardTotalQtySub');
  if (qtySubEl) qtySubEl.textContent = totalQty === 1 ? 'unidade no período' : 'unidades no período';

  updatePontoEquilibrio(year, month, totalSales, cmvTotal, costsF);

  populateChartYears();
  populateDashProductOptions();
  populateDashClientOptions();
  requestAnimationFrame(() => {
    drawSalesByMonthChart();
    drawSalesByWeekChart();
    drawSalesByProductChart();
    drawSalesByClientChart();
    drawDreByMonthChart();
    drawPurchasesByMonthChart();
    drawPurchasesByWeekChart();
    drawPurchasesByBuyerChart();
    drawInventoryByMonthChart();
  });
}

function renderClients() {
  if (!elements.clientsTable) return;
  elements.clientsTable.innerHTML = '';
  state.clients.forEach(client => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${client.name}</td>
      <td>${client.location}</td>
      <td><button type="button" class="btn-secondary">Excluir</button></td>
    `;
    row.querySelector('button').addEventListener('click', () => deleteClient(client.id));
    elements.clientsTable.appendChild(row);
  });
}

function updateClientOptions() {
  if (!elements.saleClient) return;
  const current = elements.saleClient.value;
  elements.saleClient.innerHTML = '<option value="">Selecione o cliente</option>';
  state.clients.forEach(client => {
    const option = document.createElement('option');
    option.value = client.name;
    option.textContent = client.name;
    elements.saleClient.appendChild(option);
  });
  elements.saleClient.value = current;
}

async function addClient(event) {
  event.preventDefault();
  const id = document.getElementById('clientId').value;
  const name = document.getElementById('clientName').value.trim();
  const location = document.getElementById('clientLocation').value.trim();
  if (!name || !location) return;

  if (id) {
    const existing = state.clients.find(c => c.id === id);
    if (existing) { existing.name = name; existing.location = location; await saveClientToDb(existing); }
  } else {
    const client = { id: crypto.randomUUID(), name, location };
    state.clients.push(client);
    await saveClientToDb(client);
  }
  event.target.reset();
  document.getElementById('clientId').value = '';
  renderAll();
}

async function deleteClient(id) {
  state.clients = state.clients.filter(c => c.id !== id);
  await deleteClientFromDb(id);
  renderAll();
}

function renderAll() {
  cacheCusto = new Map();
  renderProducts();
  renderRecipeProducts();
  renderPurchases();
  renderSales();
  renderClients();
  renderInventoryCountTable();
  renderInventoryHistory();
  renderDashboard();
  renderPlanoVenda();
  updateProductOptions();
  updateRecipeTotals();
  renderCortes();
  updateClientOptions();
  renderCosts();
  renderDRE();
  renderPlanejamento();
  renderRelatorioVendas();
}

const MESES_NOME = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function renderRelatorioVendas() {
  const anoSel = document.getElementById('relVendasAno');
  const mesSel = document.getElementById('relVendasMes');
  const cliSel = document.getElementById('relVendasCliente');
  const tbody = document.querySelector('#relVendasTable tbody');
  if (!anoSel || !tbody) return;

  // Anos com vendas (mais recente primeiro)
  const anos = [...new Set(state.sales.filter(s => s.date).map(s => s.date.substring(0, 4)))].sort().reverse();
  if (!anos.length) anos.push(String(new Date().getFullYear()));
  const anoAtual = anoSel.value;
  anoSel.innerHTML = anos.map(a => `<option value="${a}">${a}</option>`).join('');
  anoSel.value = anos.includes(anoAtual) ? anoAtual : anos[0];

  // Clientes com vendas
  const clientes = [...new Set(state.sales.map(s => s.client).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const cliAtual = cliSel.value;
  cliSel.innerHTML = '<option value="">Todos os clientes</option>' + clientes.map(c => `<option value="${c}">${c}</option>`).join('');
  cliSel.value = clientes.includes(cliAtual) ? cliAtual : '';

  const ano = anoSel.value;
  const mes = mesSel.value;
  const cliente = cliSel.value;

  const vendas = state.sales.filter(s => {
    if (!s.date || s.date.substring(0, 4) !== ano) return false;
    if (mes && parseInt(s.date.substring(5, 7), 10) !== parseInt(mes, 10)) return false;
    if (cliente && s.client !== cliente) return false;
    return true;
  });

  // Agrupa por cliente e mês
  const grupos = {};
  vendas.forEach(s => {
    const nome = s.client || '(sem cliente)';
    const m = parseInt(s.date.substring(5, 7), 10);
    grupos[nome] = grupos[nome] || {};
    grupos[nome][m] = grupos[nome][m] || { qtd: 0, total: 0 };
    grupos[nome][m].qtd += Number(s.quantity) || 0;
    grupos[nome][m].total += Number(s.total) || 0;
  });

  const filtroTxt = [
    `Ano: ${ano}`,
    `Mês: ${mes ? MESES_NOME[parseInt(mes, 10) - 1] : 'Todos'}`,
    `Cliente: ${cliente || 'Todos'}`,
  ].join('  |  ');
  document.getElementById('relVendasFiltro').textContent = filtroTxt;

  tbody.innerHTML = '';
  const nomes = Object.keys(grupos).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!nomes.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center">Nenhuma venda encontrada para o filtro selecionado.</td></tr>';
    return;
  }

  let totalQtd = 0, totalValor = 0;
  nomes.forEach(nome => {
    const meses = Object.keys(grupos[nome]).map(Number).sort((a, b) => a - b);
    let subQtd = 0, subValor = 0;
    meses.forEach((m, i) => {
      const g = grupos[nome][m];
      subQtd += g.qtd;
      subValor += g.total;
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${i === 0 ? nome : ''}</td>
        <td>${MESES_NOME[m - 1]}</td>
        <td>${g.qtd}</td>
        <td>${formatMoney(g.total)}</td>
      `;
      tbody.appendChild(row);
    });
    const sub = document.createElement('tr');
    sub.className = 'rel-vendas-subtotal';
    sub.innerHTML = `<td colspan="2">Subtotal ${nome}</td><td>${subQtd}</td><td>${formatMoney(subValor)}</td>`;
    tbody.appendChild(sub);
    totalQtd += subQtd;
    totalValor += subValor;
  });

  const tot = document.createElement('tr');
  tot.className = 'rel-vendas-total';
  tot.innerHTML = `<td colspan="2">TOTAL GERAL</td><td>${totalQtd}</td><td>${formatMoney(totalValor)}</td>`;
  tbody.appendChild(tot);
}

['relVendasAno', 'relVendasMes', 'relVendasCliente'].forEach(id => {
  document.getElementById(id)?.addEventListener('change', renderRelatorioVendas);
});

async function addProduct(event) {
  event.preventDefault();
  const productId = elements.productId.value || currentProductEditId;
  const tipoEscolhido = document.getElementById('productType').value;
  const fornada = tipoEscolhido === 'fornada';
  const recheio = tipoEscolhido === 'recheio' || fornada;
  const productType = recheio ? 'venda' : tipoEscolhido;
  const productName = document.getElementById('productName').value.trim();
  const supplier = document.getElementById('productSupplier').value.trim();
  const packageQty = Number(document.getElementById('productPackageQty').value);
  const unit = document.getElementById('productUnit').value;
  const unitPrice = Number(document.getElementById('productUnitPrice').value);
  const barcode = (document.getElementById('productBarcode')?.value || '').trim() || undefined;

  if (!productType || !productName || !unit) return;
  if (!recheio && (!supplier || !packageQty || !unitPrice)) return;

  if (productId) {
    const product = state.products.find(p => p.id === productId);
    if (product && fornada && !product.massaBase && state.sales.some(v => v.productId === product.id)) {
      alert('Este produto já tem vendas lançadas. Cadastre a fornada como um produto novo, para não mudar o custo das vendas antigas.');
      return;
    }
    if (product && recheio) {
      marcarRecheio(product);
      if (fornada && !product.massaBase && product.recipe?.yieldUnits) product.recipe.yieldUnits = 1;
      product.massaBase = fornada;
      product.name = productName;
      product.unit = unit;
      await saveProductToDb(product);
    } else if (product) {
      product.type = productType;
      product.recheioProduzido = false;
      product.massaBase = false;
      product.name = productName;
      product.supplier = supplier;
      product.packageQty = packageQty;
      product.unit = unit;
      product.unitPrice = unitPrice;
      product.barcode = barcode;
      await saveProductToDb(product);
    }
  } else {
    const newProduct = {
      id: crypto.randomUUID(),
      type: productType,
      name: productName,
      supplier: recheio ? 'Produção própria' : supplier,
      packageQty: recheio ? 1 : packageQty,
      unit,
      unitPrice: recheio ? 0 : unitPrice,
      barcode,
      ...(recheio ? { recheioProduzido: true, usarComoInsumo: true, massaBase: fornada } : {}),
    };
    state.products.push(newProduct);
    await saveProductToDb(newProduct);
  }
  resetProductForm();
  renderAll();
}

function startProductEdit(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;
  currentProductEditId = product.id;
  elements.productId.value = product.id;
  document.getElementById('productType').value = product.massaBase ? 'fornada' : product.recheioProduzido ? 'recheio' : product.type || '';
  ajustarFormProduto();
  document.getElementById('productName').value = product.name;
  document.getElementById('productSupplier').value = product.supplier;
  document.getElementById('productPackageQty').value = product.packageQty || '';
  document.getElementById('productUnit').value = product.unit || '';
  document.getElementById('productUnitPrice').value = product.unitPrice || '';
  const barcodeField = document.getElementById('productBarcode');
  if (barcodeField) barcodeField.value = product.barcode || '';
  document.querySelector('#productForm .btn-primary').textContent = 'Atualizar produto';
}

function resetProductForm() {
  currentProductEditId = null;
  elements.productId.value = '';
  elements.productForm.reset();
  ajustarFormProduto();
  document.querySelector('#productForm .btn-primary').textContent = 'Salvar produto';
}

// ── FICHA TÉCNICA: PREÇO MÉDIO E CUSTO ────────────────────
// O custo é sempre recalculado a partir das compras; o valor gravado na ficha é só uma referência.
const DIAS_PRECO_MEDIO = 90;
const LIMITE_DIFERENCA = 3; // preço 3x maior ou menor que a referência é tratado como erro de lançamento
const RECHEIOS_PRODUZIDOS = ['Creme Branco', 'Creme de Chocolate', 'Creme de Ovomaltine', 'Brigadeiro Preto', 'Brigadeiro Branco', 'Ninho', 'Oreo'];
const RECHEIOS_COMPRADOS = ['Doce de Leite', 'Kitkat', 'Nutella', 'Galak'];
const INSUMOS_PADRAO = [
  { nome: 'Açúcar', re: /\bacucar\b/ },
  { nome: 'Ovos', re: /\bovos?\b/ },
  { nome: 'Achocolatado', re: /\bachocolatado\b/ },
  { nome: 'Manteiga', re: /\bmanteiga\b/ },
  { nome: 'Chocolate 50% cacau', re: /\bcacau\b|chocolate.*50/ },
  { nome: 'Trigo', re: /\btrigo\b/ },
];
const GRUPOS_FICHA = ['massa', 'recheio', 'embalagem'];
let cacheCusto = new Map();

function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function dataLocal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function hojeLocal() { return dataLocal(new Date()); }
function dataBR(s) { return (s || '').substring(0, 10).split('-').reverse().join('/'); }
function muitoDiferente(a, b) {
  return a > 0 && b > 0 && (a / b > LIMITE_DIFERENCA || b / a > LIMITE_DIFERENCA);
}
function ehProduzido(p) { return p.type === 'venda' && (p.recheioProduzido || p.usarComoInsumo); }
function ehIngrediente(p) { return p.type === 'insumo' || ehProduzido(p); }
function ehVendavel(p) { return p.type === 'venda' && (!p.recheioProduzido || state.sales.some(s => s.productId === p.id)); }
function tipoLabel(p) {
  return p.massaBase ? 'Massa base (fornada)' : p.recheioProduzido ? 'Recheio produzido' : p.type === 'venda' ? 'Item de Venda' : p.type === 'insumo' ? 'Insumos' : '-';
}
function produtoDoItem(ing) {
  return (ing.productId && state.products.find(p => p.id === ing.productId))
    || state.products.find(p => p.name === ing.name && ehIngrediente(p))
    || state.products.find(p => p.name === ing.name);
}

// Preço de 1 unidade de medida (1 g, 1 un...) do produto na data de referência.
function precoBase(product, ref = hojeLocal(), caminho = []) {
  const cadastro = product.packageQty > 0 ? (product.unitPrice || 0) / product.packageQty : 0;
  if (ehProduzido(product)) {
    const custo = caminho.includes(product.id) ? null : custoUnitario(product, ref, caminho);
    if (custo == null) return { valor: cadastro, fonte: 'semficha' };
    // Recheio: o rendimento já é na unidade de medida. Item de venda: cada unidade da ficha é uma embalagem.
    return { valor: product.recheioProduzido ? custo : custo / (product.packageQty || 1), fonte: 'ficha' };
  }
  const todas = state.purchases.filter(c => c.productId === product.id && c.date && c.date.substring(0, 10) <= ref && c.quantity > 0 && c.unitValue > 0);
  const boas = todas.filter(c => !muitoDiferente(c.unitValue, cadastro));
  const ignoradas = lista => lista.filter(c => muitoDiferente(c.unitValue, cadastro)).length;
  const ini = new Date(ref + 'T12:00:00');
  ini.setDate(ini.getDate() - DIAS_PRECO_MEDIO);
  const desde = dataLocal(ini);
  const periodo = boas.filter(c => c.date.substring(0, 10) >= desde);
  const ruins = ignoradas(todas.filter(c => c.date.substring(0, 10) >= desde));
  if (periodo.length) {
    const qtd = periodo.reduce((s, c) => s + c.quantity, 0);
    return { valor: periodo.reduce((s, c) => s + c.quantity * c.unitValue, 0) / qtd, fonte: 'media', n: periodo.length, ruins };
  }
  if (boas.length) {
    const ultima = boas.reduce((a, b) => (b.date > a.date ? b : a));
    return { valor: ultima.unitValue, fonte: 'ultima', data: ultima.date, ruins };
  }
  return { valor: cadastro, fonte: 'cadastro', ruins };
}

// Preço de um item da ficha. Se a unidade da ficha não combina com a do cadastro, mantém o preço da ficha e avisa.
function precoItem(ing, ref, caminho) {
  const gravado = ing.packageQty > 0 ? (ing.packagePrice || 0) / ing.packageQty : 0;
  const product = produtoDoItem(ing);
  if (!product) return { valor: gravado, fonte: 'removido' };
  const preco = precoBase(product, ref, caminho);
  if (!ehProduzido(product) && (muitoDiferente(preco.valor, gravado) || (!preco.valor && gravado))) {
    return { ...preco, valor: gravado, fonte: 'divergente' };
  }
  return preco;
}

// Custo de 1 unidade do rendimento da ficha. null = produto sem ficha.
function custoUnitario(product, ref = hojeLocal(), caminho = []) {
  const r = product?.recipe;
  if (!r) return null;
  if (!r.ingredients?.length || !r.yieldUnits) return r.unitCost ?? null;
  const chave = product.id + '|' + ref;
  if (cacheCusto.has(chave)) return cacheCusto.get(chave);
  const novo = [...caminho, product.id];
  const total = r.ingredients.reduce((s, ing) => s + precoItem(ing, ref, novo).valor * (ing.recipeQty || 0), 0);
  const custo = total / r.yieldUnits;
  if (!caminho.length) cacheCusto.set(chave, custo);
  return custo;
}

// Custo das unidades vendidas com o preço médio do mês da venda, para não mexer em mês fechado.
function custoDaVenda(sale) {
  const product = state.products.find(p => p.id === sale.productId);
  if (!product?.recipe || !sale.date) return 0;
  const [ano, mes] = sale.date.split('-').map(Number);
  const fimDoMes = dataLocal(new Date(ano, mes, 0));
  const hoje = hojeLocal();
  // a ficha do recheio rende na unidade de medida, mas a venda dele é por embalagem
  const porVenda = product.recheioProduzido ? product.packageQty || 1 : 1;
  return (custoUnitario(product, fimDoMes < hoje ? fimDoMes : hoje) || 0) * porVenda * (sale.quantity || 0);
}

// Insumos gastos para fazer `qtd` unidades, abrindo os recheios produzidos nos ingredientes deles.
function consumoInsumos(product, qtd, saida = {}, caminho = []) {
  const r = product?.recipe;
  if (!r?.ingredients?.length || !r.yieldUnits || caminho.includes(product.id)) return saida;
  r.ingredients.forEach(ing => {
    const usado = (ing.recipeQty || 0) / r.yieldUnits * qtd;
    const p = produtoDoItem(ing);
    if (p && ehProduzido(p) && p.recipe?.ingredients?.length && p.recipe.yieldUnits) {
      consumoInsumos(p, p.recheioProduzido ? usado : usado / (p.packageQty || 1), saida, [...caminho, product.id]);
    } else {
      const nome = p ? p.name : ing.name;
      saida[nome] = (saida[nome] || 0) + usado;
    }
  });
  return saida;
}

function precificar(custo, margem, taxas, precoAtual) {
  const soma = (margem || 0) + (taxas || 0);
  const sugerido = custo > 0 && margem > 0 && soma < 100 ? custo / (1 - soma / 100) : null;
  const lucro = custo > 0 && precoAtual > 0 ? precoAtual * (1 - (taxas || 0) / 100) - custo : null;
  const margemReal = lucro != null ? lucro / precoAtual * 100 : null;
  // compara em centavos, para arredondamento não virar alerta
  const abaixo = sugerido != null && precoAtual > 0 && Math.round(precoAtual * 100) < Math.round(sugerido * 100);
  return { sugerido, lucro, margemReal, abaixo };
}

function precoPorMedida(valor, unidade) {
  if (unidade === 'Grama') return `${formatMoney(valor * 1000)}<small>/kg</small>`;
  return `${formatMoney(valor)}<small>/${esc((unidade || 'un').toLowerCase())}</small>`;
}
function unidadeCurta(u) { return { Grama: 'g', Kg: 'kg', Unidade: 'un', 'Porção': 'porção' }[u] || ''; }
function pct(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'; }

function origemPreco(preco) {
  const aviso = preco.ruins ? `<span class="fx-aviso" title="Compra com valor muito diferente do cadastro não entra na média. Confira a quantidade e o valor por unidade.">⚠ ${preco.ruins} compra(s) fora do padrão</span>` : '';
  const txt = {
    media: `média de ${preco.n} compra${preco.n > 1 ? 's' : ''}`,
    ultima: `última compra ${dataBR(preco.data)}`,
    cadastro: 'preço do cadastro',
    ficha: 'custo da ficha dele',
  }[preco.fonte];
  if (txt) return `<span class="fx-origem">${txt}</span>${aviso}`;
  const alerta = {
    semficha: ['⚠ sem ficha própria', 'Monte a ficha deste recheio. Até lá vale o preço do cadastro.'],
    removido: ['⚠ insumo não encontrado', 'Escolha o insumo correto na lista. Até lá vale o preço gravado na ficha.'],
    divergente: ['⚠ conferir preço', 'O preço da ficha e o das compras estão muito diferentes. Confira a unidade no cadastro. Se estiver certa, remova a linha e adicione de novo.'],
  }[preco.fonte];
  return `<span class="fx-aviso" title="${alerta[1]}">${alerta[0]}</span>${aviso}`;
}

// ── FICHA TÉCNICA: TELA ───────────────────────────────────
function grupoDoItem(ing) {
  if (GRUPOS_FICHA.includes(ing.grupo)) return ing.grupo;
  const p = produtoDoItem(ing);
  const nome = semAcento(ing.name);
  if (/\b(embalage(m|ns)|saco|sacos|saquinhos?|sacolas?|etiquetas?|adesivos?|caixas?|caixinhas?|potes?|fitas?|forminhas?|plasticos?|papel|tags?|lacos?|celofane|colher(es)?)\b/.test(nome)) return 'embalagem';
  if (p?.massaBase) return 'massa';
  if (p && ehProduzido(p)) return 'recheio';
  const recheios = [...RECHEIOS_PRODUZIDOS, ...RECHEIOS_COMPRADOS].map(semAcento);
  if (/^recheio\b/.test(nome) || /\bkit kat\b/.test(nome) || recheios.some(r => nome.includes(r))) return 'recheio';
  return 'massa';
}
function corpoGrupo(grupo) { return document.querySelector(`#recipeIngredients tbody[data-grupo="${grupo}"]`); }
function linhasFicha() { return Array.from(document.querySelectorAll('#recipeIngredients tbody[data-grupo] tr')); }
function produtoDaFicha() { return state.products.find(p => p.id === elements.recipeProduct.value); }
function rendimentoFicha() { return Number(document.getElementById('recipeYield').value) || 0; }

function preencherOpcoes(row) {
  const select = row.querySelector('.ingredient-name');
  const atual = select.value || row._item?.productId || '';
  const opcoes = state.products
    .filter(p => ehIngrediente(p) && p.id !== elements.recipeProduct.value)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  select.innerHTML = '<option value="">Selecione</option>' +
    opcoes.map(p => `<option value="${esc(p.id)}">${esc(p.name)}${p.massaBase ? ' (fornada)' : ehProduzido(p) ? ' (produzido)' : ''}</option>`).join('');
  if (opcoes.some(p => p.id === atual)) {
    select.value = atual;
  } else if (row._item?.name) {
    // insumo renomeado ou excluído: mantém a linha para não perder o custo ao salvar
    select.insertAdjacentHTML('beforeend', `<option value="__gravado">${esc(row._item.name)} (não encontrado)</option>`);
    select.value = '__gravado';
  }
}
function updateIngredientSelects() { linhasFicha().forEach(preencherOpcoes); }

function adicionarLinha(grupo, item = null) {
  const row = document.createElement('tr');
  const p = item ? produtoDoItem(item) : null;
  row._item = item ? { ...item, productId: p?.id || item.productId } : null;
  row.innerHTML = `
    <td><select class="ingredient-name" aria-label="Item"></select></td>
    <td><input class="ingredient-brand" type="text" placeholder="Marca" aria-label="Marca" /></td>
    <td class="fx-preco">—</td>
    <td><div class="fx-qtd"><input class="ingredient-recipe-qty" type="number" step="any" min="0" placeholder="0" aria-label="Quantidade" /><span class="fx-un"></span></div></td>
    <td class="fx-custo">—</td>
    <td><button type="button" class="btn-secondary remove-ingredient-row" aria-label="Remover">✕</button></td>`;
  preencherOpcoes(row);
  if (item) {
    row.querySelector('.ingredient-brand').value = item.brand || '';
    const rend = rendimentoFicha() || 1;
    const qtd = grupo === 'embalagem' ? (item.recipeQty || 0) / rend : item.recipeQty;
    row.querySelector('.ingredient-recipe-qty').value = qtd ? Number(qtd.toFixed(6)) : '';
  }
  row.querySelector('.ingredient-name').addEventListener('change', e => {
    row._item = e.target.value && e.target.value !== '__gravado' ? { productId: e.target.value } : null;
    updateRecipeTotals();
  });
  row.querySelector('.ingredient-recipe-qty').addEventListener('input', updateRecipeTotals);
  row.querySelector('.remove-ingredient-row').addEventListener('click', () => { row.remove(); updateRecipeTotals(); });
  corpoGrupo(grupo).appendChild(row);
  return row;
}

// Lê a linha da tela no formato gravado. Embalagem é digitada por unidade e gravada pela receita inteira.
function lerLinha(row) {
  const valor = row.querySelector('.ingredient-name').value;
  if (!valor) return null;
  const grupo = row.parentElement.dataset.grupo;
  const p = state.products.find(x => x.id === valor);
  const digitado = Number(row.querySelector('.ingredient-recipe-qty').value) || 0;
  const item = {
    ...(p ? { productId: p.id } : {}),
    name: p ? p.name : row._item?.name || '',
    brand: row.querySelector('.ingredient-brand').value.trim(),
    grupo,
    packagePrice: row._item?.packagePrice || 0,
    packageQty: row._item?.packageQty || 0,
    recipeQty: grupo === 'embalagem' ? digitado * (rendimentoFicha() || 1) : digitado,
  };
  const preco = precoItem(item, hojeLocal(), [elements.recipeProduct.value]);
  item.cost = preco.valor * item.recipeQty;
  return { item, preco, produto: p };
}

function updateRecipeTotals() {
  const product = produtoDaFicha();
  const recheio = !!product?.recheioProduzido;
  const rend = rendimentoFicha();
  const el = id => document.getElementById(id);
  const somas = { massa: 0, recheio: 0, embalagem: 0 };
  const naMassa = Array.from(corpoGrupo('massa').querySelectorAll('.ingredient-name')).map(s => state.products.find(p => p.id === s.value)).filter(Boolean);
  el('fxDobro').textContent = naMassa.some(p => p.massaBase) && naMassa.some(p => INSUMOS_PADRAO.some(i => p.type === 'insumo' && i.re.test(semAcento(p.name))))
    ? '⚠ A fornada já inclui os insumos da massa. Remova os que estiverem repetidos, para não contar em dobro.' : '';

  linhasFicha().forEach(row => {
    const lido = lerLinha(row);
    const grupo = row.parentElement.dataset.grupo;
    row.querySelector('.fx-un').textContent = unidadeCurta(lido?.produto?.unit);
    if (!lido) {
      row.querySelector('.fx-preco').textContent = '—';
      row.querySelector('.fx-custo').textContent = '—';
      return;
    }
    somas[grupo] += lido.item.cost;
    row.querySelector('.fx-preco').innerHTML = `<b>${precoPorMedida(lido.preco.valor, lido.produto?.unit)}</b>${origemPreco(lido.preco)}`;
    row.querySelector('.fx-custo').textContent = formatMoney(grupo === 'embalagem' ? lido.item.cost / (rend || 1) : lido.item.cost);
  });

  const total = somas.massa + somas.recheio + somas.embalagem;
  const custo = rend > 0 ? total / rend : 0;
  GRUPOS_FICHA.forEach(g => {
    el('fxSub-' + g).innerHTML = recheio
      ? `<b>${formatMoney(somas[g])}</b>`
      : `<b>${rend ? formatMoney(somas[g] / rend) : '—'}</b> por unidade${custo > 0 ? ` · ${pct(somas[g] / total * 100)} do custo` : ''}`;
  });

  el('recipeTotalCost').textContent = formatMoney(total);
  el('recipeUnitCost').innerHTML = !custo ? '—' : recheio && !product.massaBase ? precoPorMedida(custo, product.unit) : formatMoney(custo);
  if (recheio) return;

  const preco = product?.unitPrice || 0;
  const r = precificar(custo, Number(el('recipeMargemDesejada').value) || 0, Number(el('recipeTaxas').value) || 0, preco);
  el('recipePrecoSugerido').textContent = r.sugerido ? formatMoney(r.sugerido) : '—';
  el('recipePrecoSugeridoSub').textContent = r.sugerido ? 'para ter a margem desejada' : 'informe a margem desejada';
  el('recipePrecoAtual').textContent = preco > 0 ? formatMoney(preco) : '—';
  const comp = el('recipePrecoComparacao');
  comp.textContent = !r.sugerido || !preco ? 'preço do cadastro' : r.abaixo ? `⚠ faltam ${formatMoney(r.sugerido - preco)}` : '✓ dentro da margem';
  comp.className = !r.sugerido || !preco ? '' : r.abaixo ? 'fx-ruim' : 'fx-bom';
  el('recipeLucro').textContent = r.lucro != null ? formatMoney(r.lucro) : '—';
  el('recipeLucro').className = r.lucro != null && r.lucro < 0 ? 'fx-ruim' : '';
  el('recipeMargemReal').textContent = r.margemReal != null ? `margem real de ${pct(r.margemReal)}` : '';
}

function ajustarTelaFicha(product) {
  const recheio = !!product?.recheioProduzido;
  const el = id => document.getElementById(id);
  el('recipeIngredients').classList.toggle('fx-oculto', !product);
  el('fxVazio').classList.toggle('fx-oculto', !!product);
  el('recipeIngredients').classList.toggle('fx-so-recheio', recheio);
  el('recipeIngredients').classList.toggle('fx-so-fornada', !!product?.massaBase);
  el('recipeYieldLabel').textContent = product?.massaBase ? 'Quantas fornadas a receita rende' : recheio
    ? `Rendimento da receita (${unidadeCurta(product.unit) || 'g'})`
    : 'Rendimento (unidades/fatias)';
  el('fxTitMassa').textContent = product?.massaBase ? '🍫 Ingredientes da fornada' : recheio ? '🍯 Ingredientes do recheio' : '🍫 Massa';
  el('recipeUnitCostLabel').textContent = product?.massaBase ? 'Custo da fornada' : recheio ? 'Custo do recheio' : 'Custo por unidade';
  renderCortes();
}

function adicionarPadrao() {
  const usados = new Set(linhasFicha().map(r => r.querySelector('.ingredient-name').value));
  const faltam = [];
  INSUMOS_PADRAO.forEach(padrao => {
    const achados = state.products
      .filter(p => p.type === 'insumo' && padrao.re.test(semAcento(p.name)))
      .sort((a, b) => a.name.length - b.name.length);
    if (!achados.length) { faltam.push(padrao.nome); return; }
    if (achados.some(p => usados.has(p.id))) return;
    adicionarLinha('massa', { productId: achados[0].id, name: achados[0].name });
  });
  document.getElementById('fxFaltam').textContent = faltam.length ? `Não encontrei no cadastro de insumos: ${faltam.join(', ')}.` : '';
  updateRecipeTotals();
}

function limparLinhas() {
  GRUPOS_FICHA.forEach(g => { corpoGrupo(g).innerHTML = ''; });
  document.getElementById('fxFaltam').textContent = '';
}

function carregarItens(ingredients, recheio) {
  ingredients.forEach(item => adicionarLinha(recheio ? 'massa' : grupoDoItem(item), item));
}

function populateRecipeForm(product) {
  elements.recipeForm.reset();
  limparLinhas();
  elements.recipeProduct.value = product.id;
  const r = product.recipe;
  document.getElementById('recipeTotalWeight').value = r?.totalWeight || '';
  document.getElementById('recipeYield').value = r?.yieldUnits || (product.massaBase ? 1 : '');
  document.getElementById('recipePrepTime').value = r?.prepTime || '';
  document.getElementById('recipeMargemDesejada').value = r?.margemDesejada || '';
  document.getElementById('recipeTaxas').value = r?.taxas || '';
  ajustarTelaFicha(product);
  if (r?.ingredients?.length) carregarItens(r.ingredients, product.recheioProduzido);
  else if (product.recheioProduzido && !product.massaBase) adicionarLinha('massa');
  else adicionarPadrao();
  updateRecipeTotals();
}

function resetRecipeForm() {
  elements.recipeForm.reset();
  limparLinhas();
  elements.recipeProduct.value = '';
  document.getElementById('recipeMargemDesejada').value = '';
  document.getElementById('recipeTaxas').value = '';
  ajustarTelaFicha(null);
}

function handleRecipeProductChange() {
  const product = produtoDaFicha();
  if (product) populateRecipeForm(product); else resetRecipeForm();
}

function abrirFicha(product) {
  populateRecipeForm(product);
  document.getElementById('fichaPanel').scrollIntoView({ behavior: 'smooth' });
}

function copyBaseRecipeToForm(baseProduct) {
  if (!baseProduct?.recipe?.ingredients?.length) return false;
  limparLinhas();
  document.getElementById('recipeTotalWeight').value = baseProduct.recipe.totalWeight || '';
  document.getElementById('recipeYield').value = baseProduct.recipe.yieldUnits || '';
  document.getElementById('recipePrepTime').value = baseProduct.recipe.prepTime || '';
  carregarItens(baseProduct.recipe.ingredients, false);
  updateRecipeTotals();
  return true;
}

async function addRecipeProduct(event) {
  event.preventDefault();
  const product = produtoDaFicha();
  if (!product) { alert('Por favor, selecione um produto'); return; }
  const yieldUnits = rendimentoFicha();
  if (yieldUnits <= 0) { alert('Por favor, defina o rendimento (maior que zero)'); return; }

  const lidos = linhasFicha().map(lerLinha).filter(Boolean);
  if (!lidos.length) { alert('Por favor, adicione pelo menos um ingrediente'); return; }
  const semQtd = lidos.filter(l => !l.item.recipeQty).map(l => l.item.name);
  if (semQtd.length && !confirm(`Sem quantidade: ${semQtd.join(', ')}.\nEsses itens vão entrar com custo zero. Salvar mesmo assim?`)) return;

  const ingredients = lidos.map(({ item, preco, produto }) => {
    const manter = preco.fonte === 'divergente' || !produto;
    const emb = produto?.packageQty || 1;
    return {
      ...item,
      packageQty: manter ? item.packageQty : emb,
      packagePrice: manter ? item.packagePrice : Number((preco.valor * emb).toFixed(6)),
      cost: Number(item.cost.toFixed(4)),
    };
  });
  const totalCost = lidos.reduce((s, l) => s + l.item.cost, 0);
  const margemDesejada = Number(document.getElementById('recipeMargemDesejada').value) || 0;
  const taxas = Number(document.getElementById('recipeTaxas').value) || 0;
  if (!product.recheioProduzido && margemDesejada + taxas >= 100) { alert('Margem e taxas somadas precisam ficar abaixo de 100%.'); return; }

  product.recipe = {
    totalWeight: document.getElementById('recipeTotalWeight').value.trim(),
    yieldUnits,
    prepTime: Number(document.getElementById('recipePrepTime').value) || 0,
    totalCost: Number(totalCost.toFixed(2)),
    unitCost: Number((totalCost / yieldUnits).toFixed(6)),
    ingredients,
    ...(margemDesejada > 0 ? { margemDesejada } : {}),
    ...(taxas > 0 ? { taxas } : {}),
  };
  if (product.usarComoInsumo && fichaRendeEmGramas(product.unit, product.recipe)) product.recheioProduzido = true;
  if (!await saveProductToDb(product)) return;
  alert('Ficha técnica salva com sucesso!');
  resetRecipeForm();
  renderAll();
  if (product.massaBase) abrirFicha(product); // segue para os cortes
}

function renderRecipeProducts() {
  const traco = '<span style="color:var(--muted)">—</span>';
  elements.recipeProductsTable.innerHTML = '';
  state.products.filter(p => p.recipe && !p.recheioProduzido).forEach(product => {
    const custo = custoUnitario(product) || 0;
    const margem = product.recipe.margemDesejada || 0;
    const r = precificar(custo, margem, product.recipe.taxas, product.unitPrice || 0);
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${esc(product.name)}</td>
      <td>${formatMoney(custo)}</td>
      <td>${margem ? pct(margem) : traco}</td>
      <td>${r.sugerido ? formatMoney(r.sugerido) : traco}</td>
      <td>${product.unitPrice > 0 ? formatMoney(product.unitPrice) : traco}</td>
      <td>${r.lucro != null ? formatMoney(r.lucro) : traco}</td>
      <td>${r.margemReal != null ? `<span class="${r.abaixo ? 'fx-ruim' : r.sugerido ? 'fx-bom' : ''}">${r.abaixo ? '⚠ ' : r.sugerido ? '✓ ' : ''}${pct(r.margemReal)}</span>` : traco}</td>
      <td><button type="button" class="btn-secondary edit-recipe-btn">Editar</button></td>`;
    row.querySelector('.edit-recipe-btn').addEventListener('click', () => abrirFicha(product));
    elements.recipeProductsTable.appendChild(row);
  });
  renderFornadas();
  renderRecheios();
}

// ── RECHEIOS ──────────────────────────────────────────────
function marcarRecheio(product) {
  if (product.recheioProduzido) return;
  // a ficha de item de venda rende embalagens; a do recheio rende na unidade de medida
  if (product.type === 'venda' && product.recipe?.yieldUnits && product.packageQty > 1 && !fichaRendeEmGramas(product.unit, product.recipe)) {
    product.recipe.yieldUnits *= product.packageQty;
    if (product.recipe.unitCost) product.recipe.unitCost /= product.packageQty;
  }
  product.type = 'venda';
  product.recheioProduzido = true;
  product.usarComoInsumo = true;
}

async function cadastrarRecheio(nome) {
  const product = {
    id: crypto.randomUUID(), type: 'venda', name: 'Recheio ' + nome, supplier: 'Produção própria',
    packageQty: 1, unit: 'Grama', unitPrice: 0, recheioProduzido: true, usarComoInsumo: true,
  };
  if (!await saveProductToDb(product)) return;
  state.products.push(product);
  renderAll();
  abrirFicha(product);
}

async function aproveitarRecheio(product) {
  if (!confirm(`"${product.name}" vai passar a ser um recheio produzido, com o custo vindo da ficha dele. As fichas que já usam esse item continuam com ele.\n\nContinuar?`)) return;
  const antes = { ...product, recipe: product.recipe ? { ...product.recipe } : undefined };
  marcarRecheio(product);
  if (!await saveProductToDb(product)) { Object.assign(product, antes); return; }
  renderAll();
  abrirFicha(product);
}

function renderRecheios() {
  const tbody = document.querySelector('#recheiosTable tbody');
  tbody.innerHTML = '';
  const linha = (nome, tipo, custo, situacao, botoes) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(nome)}</td><td>${tipo}</td><td>${custo}</td><td>${situacao}</td><td></td>`;
    botoes.forEach(([texto, acao]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn-secondary'; b.textContent = texto;
      b.addEventListener('click', acao);
      tr.lastElementChild.append(b, ' ');
    });
    tbody.appendChild(tr);
  };
  const chave = p => semAcento(p.name).replace(/^recheio (de )?/, '');
  const produzidos = state.products.filter(p => p.recheioProduzido && !p.massaBase);
  const linhaProduzido = p => {
    const temFicha = !!p.recipe?.ingredients?.length;
    linha(p.name, 'Produzido', temFicha ? precoPorMedida(precoBase(p).valor, p.unit) : '—',
      temFicha ? '<span class="fx-bom">✓ com ficha</span>' : '<span class="fx-ruim">falta a ficha</span>',
      [[temFicha ? 'Editar ficha' : 'Montar ficha', () => abrirFicha(p)]]);
  };
  const mostrados = new Set();
  RECHEIOS_PRODUZIDOS.forEach(nome => {
    const alvo = semAcento(nome);
    const p = produzidos.find(x => chave(x) === alvo);
    if (p) { mostrados.add(p.id); linhaProduzido(p); return; }
    // Ninho e Oreo comprados são ingredientes do recheio, não o recheio pronto
    const existente = state.products.find(x => chave(x) === alvo &&
      ((x.type === 'venda' && x.usarComoInsumo) || (x.type === 'insumo' && !['ninho', 'oreo'].includes(alvo))));
    linha(nome, 'Produzido', '—',
      existente ? `já existe como ${existente.type === 'insumo' ? 'insumo' : 'item de venda'}` : 'não cadastrado',
      existente ? [['Usar o já cadastrado', () => aproveitarRecheio(existente)]] : [['Cadastrar e montar ficha', () => cadastrarRecheio(nome)]]);
  });
  produzidos.filter(p => !mostrados.has(p.id)).forEach(linhaProduzido);
  RECHEIOS_COMPRADOS.forEach(nome => {
    const alvo = semAcento(nome).replace(/ /g, '');
    const achados = state.products.filter(p => p.type === 'insumo' && semAcento(p.name).replace(/ /g, '').includes(alvo));
    if (!achados.length) { linha(nome, 'Comprado', '—', 'não cadastrado: inclua em Produtos, tipo Insumos', []); return; }
    achados.forEach(p => {
      const preco = precoBase(p);
      linha(p.name, 'Comprado', precoPorMedida(preco.valor, p.unit), origemPreco(preco), []);
    });
  });
}

// ── FORNADAS E CORTES ─────────────────────────────────────
// Fornada (massaBase) é um item produzido medido em fornadas. Cada corte é um item de venda que usa 1 fornada e rende N pedaços.
function cortesDaFornada(base) {
  return state.products.filter(p => p.type === 'venda' && !p.recheioProduzido && p.recipe?.yieldUnits).map(p => {
    const usada = p.recipe.ingredients?.filter(i => produtoDoItem(i)?.id === base.id).reduce((s, i) => s + (i.recipeQty || 0), 0);
    return usada > 0 ? { produto: p, pedacos: p.recipe.yieldUnits / usada } : null;
  }).filter(Boolean).sort((a, b) => a.pedacos - b.pedacos || a.produto.name.localeCompare(b.produto.name, 'pt-BR'));
}

async function novaFornada() {
  const nome = (prompt('Nome da fornada:', 'Fornada Tradicional') || '').trim();
  if (!nome) return;
  if (state.products.some(p => semAcento(p.name) === semAcento(nome))) { alert(`Já existe um produto chamado "${nome}".`); return; }
  const product = {
    id: crypto.randomUUID(), type: 'venda', name: nome, supplier: 'Produção própria',
    packageQty: 1, unit: 'Unidade', unitPrice: 0, recheioProduzido: true, usarComoInsumo: true, massaBase: true,
  };
  if (!await saveProductToDb(product)) return;
  state.products.push(product);
  renderAll();
  abrirFicha(product);
}

async function gerarCortes() {
  const base = produtoDaFicha();
  if (!base?.massaBase) return;
  if (!base.recipe?.ingredients?.length) { alert('Primeiro preencha os ingredientes e salve a ficha da fornada.'); return; }
  const numeros = [...new Set((document.getElementById('cortesLista').value.match(/\d+/g) || []).map(Number))].filter(n => n > 0 && n <= 500);
  const margem = Number(document.getElementById('cortesMargem').value) || 0;
  const taxas = Number(document.getElementById('cortesTaxas').value) || 0;
  if (!numeros.length) { alert('Informe os cortes. Exemplo: 16, 25, 36, 49'); return; }
  if (margem + taxas >= 100) { alert('Margem e taxas somadas precisam ficar abaixo de 100%.'); return; }

  const sabor = base.name.replace(/^(fornada|massa base|massa)\s+(de\s+)?/i, '');
  const prefixo = /^brownie\b/i.test(sabor) ? sabor : 'Brownie ' + sabor;
  const custo = precoBase(base).valor;
  const botao = document.getElementById('gerarCortesBtn');
  const criados = [], existentes = [];
  botao.disabled = true;
  try {
    for (const n of numeros) {
      const nome = `${prefixo} - corte ${n}`;
      if (state.products.some(p => semAcento(p.name) === semAcento(nome))) { existentes.push(n); continue; }
      const product = {
        id: crypto.randomUUID(), type: 'venda', name: nome, supplier: 'Produção própria', packageQty: 1, unit: 'Unidade', unitPrice: 0,
        recipe: {
          totalWeight: '', yieldUnits: n, prepTime: 0,
          totalCost: Number(custo.toFixed(2)), unitCost: Number((custo / n).toFixed(6)),
          ingredients: [{ productId: base.id, name: base.name, brand: '', grupo: 'massa', packagePrice: Number(custo.toFixed(6)), packageQty: 1, recipeQty: 1, cost: Number(custo.toFixed(4)) }],
          ...(margem > 0 ? { margemDesejada: margem } : {}),
          ...(taxas > 0 ? { taxas } : {}),
        },
      };
      if (!await saveProductToDb(product)) break;
      state.products.push(product);
      criados.push(n);
    }
  } finally { botao.disabled = false; }
  renderAll();
  alert([
    criados.length ? `Cortes criados: ${criados.join(', ')}.` : 'Nenhum corte novo foi criado.',
    existentes.length ? `Já existiam e não foram alterados: ${existentes.join(', ')}.` : '',
  ].filter(Boolean).join('\n'));
}

function renderCortes() {
  const base = produtoDaFicha();
  if (!base?.massaBase) return;
  const tbody = document.querySelector('#cortesTable tbody');
  const linhas = cortesDaFornada(base).map(c => {
    const custo = custoUnitario(c.produto) || 0;
    return { ...c, custo, ...precificar(custo, c.produto.recipe.margemDesejada, c.produto.recipe.taxas, c.produto.unitPrice || 0) };
  });
  const comPreco = linhas.filter(l => l.lucro != null);
  const melhor = comPreco.length > 1 ? comPreco.reduce((a, b) => (b.lucro * b.pedacos > a.lucro * a.pedacos ? b : a)) : null;
  tbody.innerHTML = linhas.length ? '' : '<tr><td colspan="9" style="color:var(--muted)">Nenhum corte ainda. Salve a ficha da fornada e clique em Gerar cortes.</td></tr>';
  linhas.forEach(l => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${esc(l.produto.name)}</td>
      <td>${l.pedacos.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</td>
      <td>${formatMoney(l.custo)}</td>
      <td>${l.sugerido ? formatMoney(l.sugerido) : '—'}</td>
      <td><input type="number" min="0" step="0.01" class="fx-preco-venda" placeholder="R$" value="${l.produto.unitPrice || ''}" aria-label="Preço de venda de ${esc(l.produto.name)}" /></td>
      <td class="${l.abaixo ? 'fx-ruim' : ''}">${l.lucro != null ? `${formatMoney(l.lucro)} <small>(${pct(l.margemReal)})</small>` : '—'}</td>
      <td>${l.produto.unitPrice > 0 ? formatMoney(l.produto.unitPrice * l.pedacos) : '—'}</td>
      <td>${l.lucro != null ? `<b>${formatMoney(l.lucro * l.pedacos)}</b>${l === melhor ? ' <span class="fx-bom">★ maior</span>' : ''}` : '—'}</td>
      <td><button type="button" class="btn-secondary">Ficha</button></td>`;
    tr.querySelector('input').addEventListener('change', async e => {
      const antes = l.produto.unitPrice;
      l.produto.unitPrice = Math.max(0, Number(e.target.value) || 0);
      if (!await saveProductToDb(l.produto)) l.produto.unitPrice = antes;
      renderAll();
    });
    tr.querySelector('button').addEventListener('click', () => abrirFicha(l.produto));
    tbody.appendChild(tr);
  });
}

function renderFornadas() {
  const tbody = document.querySelector('#fornadasTable tbody');
  const fornadas = state.products.filter(p => p.massaBase);
  tbody.innerHTML = fornadas.length ? '' : '<tr><td colspan="4" style="color:var(--muted)">Nenhuma fornada cadastrada.</td></tr>';
  fornadas.forEach(p => {
    const temFicha = !!p.recipe?.ingredients?.length;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(p.name)}</td><td>${temFicha ? formatMoney(precoBase(p).valor) : '<span class="fx-ruim">falta a ficha</span>'}</td>
      <td>${cortesDaFornada(p).map(c => Math.round(c.pedacos)).filter((n, i, a) => a.indexOf(n) === i).join(', ') || '—'}</td>
      <td><button type="button" class="btn-secondary">${temFicha ? 'Abrir ficha e cortes' : 'Montar ficha'}</button></td>`;
    tr.querySelector('button').addEventListener('click', () => abrirFicha(p));
    tbody.appendChild(tr);
  });
}

// No cadastro, recheio produzido e fornada não tem fornecedor nem preço: o custo vem da ficha.
function ajustarFormProduto() {
  const tipo = document.getElementById('productType').value;
  const recheio = tipo === 'recheio' || tipo === 'fornada';
  ['productSupplier', 'productPackageQty', 'productUnitPrice', 'productBarcode'].forEach(id => {
    const campo = document.getElementById(id);
    campo.parentElement.style.display = recheio ? 'none' : '';
    if (id !== 'productBarcode') campo.required = !recheio;
    campo.disabled = recheio;
  });
  const unidade = document.getElementById('productUnit');
  unidade.parentElement.style.display = tipo === 'fornada' ? 'none' : '';
  if (tipo === 'fornada') unidade.value = 'Unidade';
  else if (recheio && !unidade.value) unidade.value = 'Grama';
}

// ── COMPRAS ───────────────────────────────────────────────
// A tela trabalha em pacotes; o banco guarda a quantidade e o valor na unidade de medida do insumo (g, un...).
let carrinhoCompra = [];
let compraPrecoManual = false;   // o usuário digitou o preço ou o total
let compraUltimoCampo = 'preco'; // qual dos dois manda na conta: preço do pacote ou total
let cabecalhoAntesDeEditar = null;
let comprasFiltroIniciado = false;

const campoCompra = {
  data: document.getElementById('purchaseDate'),
  local: document.getElementById('purchaseLocation'),
  comprador: document.getElementById('purchaseBuyer'),
  tamanho: document.getElementById('purchasePackSize'),
  pacotes: document.getElementById('purchasePacks'),
  preco: document.getElementById('purchasePackPrice'),
  total: document.getElementById('purchaseTotal'),
};

function fmtQtd(q, unidade) {
  return `${Number(q).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${unidadeCurta(unidade)}`.trim();
}
function insumoDaCompra() { return state.products.find(p => p.id === elements.purchaseProduct.value); }
function comprasDoInsumo(id) {
  return state.purchases
    .filter(c => c.productId === id && c.quantity > 0 && c.unitValue > 0)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
function precoCadastro(p) { return p.packageQty > 0 ? (p.unitPrice || 0) / p.packageQty : 0; }
function compraForaDoPadrao(p, unitValue) { return !!p && muitoDiferente(unitValue, precoCadastro(p)); }
// Número de pacotes do cadastro, só quando a divisão é exata.
function pacotesExatos(p, quantidade) {
  const n = p?.packageQty > 0 ? quantidade / p.packageQty : 0;
  return n >= 1 && Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : 0;
}

function precoSugeridoCompra(p) {
  const ultima = comprasDoInsumo(p.id).find(c => !compraForaDoPadrao(p, c.unitValue));
  return ultima ? ultima.unitValue : precoCadastro(p);
}

function lerItemCompra() {
  const p = insumoDaCompra();
  const tamanho = Number(campoCompra.tamanho.value) || 0;
  const pacotes = Number(campoCompra.pacotes.value) || 0;
  const total = compraUltimoCampo === 'total' ? Number(campoCompra.total.value) || 0 : (Number(campoCompra.preco.value) || 0) * pacotes;
  const quantity = Number((tamanho * pacotes).toFixed(3));
  return { p, tamanho, pacotes, total, quantity, unitValue: quantity > 0 ? Number((total / quantity).toFixed(8)) : 0 };
}

function escolherInsumoCompra() {
  const p = insumoDaCompra();
  compraPrecoManual = false;
  compraUltimoCampo = 'preco';
  campoCompra.tamanho.value = p?.packageQty || '';
  campoCompra.pacotes.value = p ? 1 : '';
  campoCompra.preco.value = '';
  campoCompra.total.value = '';
  calcularCompra('tamanho');
  renderHistoricoInsumo();
}

function calcularCompra(origem) {
  const p = insumoDaCompra();
  const n = c => Number(campoCompra[c].value) || 0;
  if (origem === 'preco' || origem === 'total') { compraPrecoManual = true; compraUltimoCampo = origem; }
  if (p && !compraPrecoManual) {
    const sugerido = precoSugeridoCompra(p) * n('tamanho');
    campoCompra.preco.value = sugerido ? sugerido.toFixed(2) : '';
  }
  if (compraUltimoCampo === 'total') {
    campoCompra.preco.value = n('pacotes') && n('total') ? (n('total') / n('pacotes')).toFixed(2) : '';
  } else {
    const total = n('pacotes') * n('preco');
    campoCompra.total.value = total ? total.toFixed(2) : '';
  }
  mostrarResumoCompra();
}

function mostrarResumoCompra() {
  const el = document.getElementById('compraResumo');
  const item = lerItemCompra();
  const { p } = item;
  document.getElementById('purchasePackUnit').textContent = p ? `(${unidadeCurta(p.unit) || p.unit})` : '';
  if (!p) {
    el.innerHTML = '<span class="fx-origem">Escolha o insumo: o tamanho do pacote e o último preço aparecem sozinhos.</span>';
    return;
  }
  const partes = [];
  if (item.quantity > 0) {
    const valores = item.total > 0 ? ` · <b>${precoPorMedida(item.unitValue, p.unit)}</b> · total <b>${formatMoney(item.total)}</b>` : '';
    partes.push(`<div>${fmtQtd(item.pacotes)} × ${fmtQtd(item.tamanho, p.unit)} = <b>${fmtQtd(item.quantity, p.unit)}</b>${valores}</div>`);
  }
  if (p.unit === 'Grama' && item.tamanho > 0 && item.tamanho < 10) {
    partes.push(`<div class="fx-ruim">⚠ Pacote de ${fmtQtd(item.tamanho, p.unit)}? Informe o peso do pacote em gramas e corrija também no cadastro.</div>`);
  }
  if (item.unitValue > 0) {
    if (compraForaDoPadrao(p, item.unitValue)) {
      partes.push(`<div class="fx-ruim">⚠ Muito diferente do cadastro (${formatMoney(p.unitPrice)} por ${fmtQtd(p.packageQty, p.unit)}). Confira o tamanho e o preço.</div>`);
    } else if (!compraPrecoManual) {
      partes.push('<div class="fx-origem">Preço sugerido. Corrija se você pagou diferente.</div>');
    } else if (!currentPurchaseEditId) {
      partes.push(comparacaoDePreco(p, item));
    }
  }
  el.innerHTML = partes.join('');
}

function comparacaoDePreco(p, item) {
  const base = precoBase(p, campoCompra.data.value || hojeLocal());
  if (!['media', 'ultima'].includes(base.fonte) || !base.valor) return '';
  const dif = (item.unitValue / base.valor - 1) * 100;
  const ref = base.fonte === 'media' ? 'média dos últimos 90 dias' : 'última compra';
  if (Math.abs(dif) < 1) return `<div class="fx-origem">Igual à ${ref}.</div>`;
  return `<div class="${dif > 0 ? 'fx-ruim' : 'fx-bom'}">${dif > 0 ? '▲' : '▼'} ${pct(Math.abs(dif))} mais ${dif > 0 ? 'caro' : 'barato'} que a ${ref} (${formatMoney(base.valor * item.tamanho)} o pacote).</div>`;
}

function renderHistoricoInsumo() {
  const el = document.getElementById('compraHistorico');
  const p = insumoDaCompra();
  const lista = p ? comprasDoInsumo(p.id).slice(0, 5) : [];
  el.style.display = lista.length ? '' : 'none';
  if (!lista.length) return;
  const validas = lista.filter(c => !compraForaDoPadrao(p, c.unitValue));
  const menor = Math.min(...validas.map(c => c.unitValue));
  const haDiferenca = validas.some(c => c.unitValue > menor);
  const marca = c => {
    if (compraForaDoPadrao(p, c.unitValue)) return ' <span class="fx-aviso">⚠ conferir</span>';
    return haDiferenca && c.unitValue === menor ? ' <span class="fx-bom">★ mais barato</span>' : '';
  };
  el.innerHTML = `<h4>Últimas compras de ${esc(p.name)}</h4><div class="fx-rolagem"><table>
    <thead><tr><th>Data</th><th>Local</th><th>Quantidade</th><th>Preço por ${fmtQtd(p.packageQty || 1, p.unit)}</th></tr></thead>
    <tbody>${lista.map(c => `<tr><td>${dataBR(c.date)}</td><td>${esc(c.location) || '—'}</td><td>${fmtQtd(c.quantity, p.unit)}</td><td>${formatMoney(c.unitValue * (p.packageQty || 1))}${marca(c)}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

function limparItemCompra() {
  elements.purchaseProduct.value = '';
  escolherInsumoCompra();
}

function modoEdicaoCompra(editando) {
  document.getElementById('purchaseSubmitBtn').textContent = editando ? 'Atualizar compra' : '+ Adicionar outro item';
  document.getElementById('cancelPurchaseEditBtn').style.display = editando ? '' : 'none';
  document.getElementById('salvarCompraBtn').style.display = editando ? 'none' : '';
  renderCarrinho();
}

function resetPurchaseForm() {
  currentPurchaseEditId = null;
  if (cabecalhoAntesDeEditar) {
    ['data', 'local', 'comprador'].forEach(c => { campoCompra[c].value = cabecalhoAntesDeEditar[c]; });
    cabecalhoAntesDeEditar = null;
  }
  limparItemCompra();
  modoEdicaoCompra(false);
}

// Valida o item digitado. Devolve null se faltar algo ou se o usuário quiser corrigir.
function validarItemCompra() {
  const item = lerItemCompra();
  const falta = !item.p ? 'Escolha o insumo.'
    : !(item.tamanho > 0) ? 'Informe o tamanho do pacote.'
    : !(item.pacotes > 0) ? 'Informe quantos pacotes.'
    : !(item.unitValue > 0) ? 'Informe o preço do pacote ou o total pago.' : '';
  if (falta) { alert(falta); return null; }
  if (compraForaDoPadrao(item.p, item.unitValue) &&
    !confirm(`O preço de ${item.p.name} está muito diferente do cadastro e não vai entrar no preço médio.\n\nLançar assim mesmo?`)) return null;
  return item;
}

function porNoCarrinho() {
  const item = validarItemCompra();
  if (!item) return false;
  carrinhoCompra.push({ productId: item.p.id, quantity: item.quantity, unitValue: item.unitValue, pacotes: item.pacotes, tamanho: item.tamanho });
  avisoCompra('');
  limparItemCompra();
  renderCarrinho();
  return true;
}

async function addPurchase(event) {
  event.preventDefault();
  if (!currentPurchaseEditId) {
    if (porNoCarrinho()) elements.purchaseProduct.parentNode.querySelector('input')?.focus();
    return;
  }
  const item = validarItemCompra();
  if (!item) return;
  if (!campoCompra.data.value) { alert('Informe a data da compra.'); return; }
  const id = currentPurchaseEditId;
  const atualizada = {
    id, date: campoCompra.data.value, location: campoCompra.local.value.trim(), buyer: campoCompra.comprador.value.trim(),
    productId: item.p.id, quantity: item.quantity, unitValue: item.unitValue,
  };
  if (!await savePurchasesToDb([atualizada])) return;
  state.purchases = state.purchases.map(c => (c.id === id ? atualizada : c));
  resetPurchaseForm();
  avisoCompra('✓ Compra atualizada.');
  renderAll();
}

async function salvarCarrinho() {
  if (!campoCompra.data.value) { alert('Informe a data da compra.'); return; }
  // o item digitado e ainda não adicionado entra junto
  if ((insumoDaCompra() || !carrinhoCompra.length) && !porNoCarrinho()) return;
  const novas = carrinhoCompra.map(i => ({
    id: crypto.randomUUID(), date: campoCompra.data.value, location: campoCompra.local.value.trim(), buyer: campoCompra.comprador.value.trim(),
    productId: i.productId, quantity: i.quantity, unitValue: i.unitValue,
  }));
  const botao = document.getElementById('salvarCompraBtn');
  botao.disabled = true;
  const ok = await savePurchasesToDb(novas);
  botao.disabled = false;
  if (!ok) return;
  const total = novas.reduce((s, c) => s + c.quantity * c.unitValue, 0);
  state.purchases.push(...novas);
  carrinhoCompra = [];
  campoCompra.local.value = '';
  renderCarrinho();
  renderAll();
  // mostra na lista o mês da compra que acabou de entrar
  const mesEl = document.getElementById('comprasFiltroMes');
  if (mesEl.value) { mesEl.value = novas[0].date.substring(0, 7); renderPurchases(); }
  avisoCompra(`✓ Compra salva: ${novas.length} ${novas.length > 1 ? 'itens' : 'item'}, ${formatMoney(total)}. O preço médio das fichas já foi atualizado.`);
}

function avisoCompra(texto) { document.getElementById('compraAviso').textContent = texto; }

function renderCarrinho() {
  document.getElementById('carrinhoCompra').style.display = carrinhoCompra.length && !currentPurchaseEditId ? '' : 'none';
  const tbody = document.querySelector('#carrinhoTable tbody');
  tbody.innerHTML = '';
  carrinhoCompra.forEach((i, pos) => {
    const p = state.products.find(x => x.id === i.productId);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${esc(p?.name || 'Produto removido')}</td>
      <td>${fmtQtd(i.pacotes)} × ${fmtQtd(i.tamanho, p?.unit)}</td>
      <td>${fmtQtd(i.quantity, p?.unit)}</td>
      <td>${formatMoney(i.unitValue * i.tamanho)}</td>
      <td><b>${formatMoney(i.quantity * i.unitValue)}</b></td>
      <td><button type="button" class="btn-secondary" aria-label="Remover">✕</button></td>`;
    tr.querySelector('button').addEventListener('click', () => { carrinhoCompra.splice(pos, 1); renderCarrinho(); });
    tbody.appendChild(tr);
  });
  document.getElementById('carrinhoTotal').textContent = formatMoney(carrinhoCompra.reduce((s, i) => s + i.quantity * i.unitValue, 0));
}

function startPurchaseEdit(id) {
  const compra = state.purchases.find(p => p.id === id);
  if (!compra) return;
  const p = state.products.find(x => x.id === compra.productId);
  // guarda data, local e comprador da compra que estava sendo digitada
  cabecalhoAntesDeEditar = cabecalhoAntesDeEditar
    || { data: campoCompra.data.value, local: campoCompra.local.value, comprador: campoCompra.comprador.value };
  currentPurchaseEditId = id;
  campoCompra.data.value = (compra.date || '').substring(0, 10);
  campoCompra.local.value = compra.location || '';
  campoCompra.comprador.value = compra.buyer || '';
  elements.purchaseProduct.value = compra.productId;
  // sem número exato de pacotes do cadastro, mostra um pacote só, para não mudar a quantidade
  const pacotes = pacotesExatos(p, compra.quantity);
  campoCompra.tamanho.value = pacotes ? p.packageQty : compra.quantity;
  campoCompra.pacotes.value = pacotes || 1;
  campoCompra.total.value = (compra.quantity * compra.unitValue).toFixed(2);
  calcularCompra('total');
  renderHistoricoInsumo();
  modoEdicaoCompra(true);
  avisoCompra('');
  document.getElementById('compras').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function deletePurchase(id) {
  const compra = state.purchases.find(c => c.id === id);
  if (!compra) return;
  const p = state.products.find(x => x.id === compra.productId);
  if (!confirm(`Excluir a compra de ${p?.name || 'produto removido'} do dia ${dataBR(compra.date)}, ${formatMoney(compra.quantity * compra.unitValue)}?`)) return;
  if (!await deletePurchaseFromDb(id)) return;
  state.purchases = state.purchases.filter(c => c.id !== id);
  if (currentPurchaseEditId === id) resetPurchaseForm();
  renderAll();
}

function atualizarFiltrosCompras() {
  const mesEl = document.getElementById('comprasFiltroMes');
  const insEl = document.getElementById('comprasFiltroInsumo');
  const meses = [...new Set(state.purchases.map(c => (c.date || '').substring(0, 7)).filter(Boolean))].sort().reverse();
  let mes = mesEl.value;
  if (!comprasFiltroIniciado && meses.length) { mes = meses[0]; comprasFiltroIniciado = true; }
  mesEl.innerHTML = '<option value="">Todos os meses</option>' +
    meses.map(m => `<option value="${m}">${MESES_NOME[Number(m.substring(5)) - 1]} de ${m.substring(0, 4)}</option>`).join('');
  mesEl.value = meses.includes(mes) ? mes : '';

  const insumo = insEl.value;
  const comprados = new Set(state.purchases.map(c => c.productId));
  insEl.innerHTML = '<option value="">Todos os insumos</option>' + state.products
    .filter(p => comprados.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  insEl.value = [...insEl.options].some(o => o.value === insumo) ? insumo : '';

  [['locaisCompra', 'location'], ['compradoresCompra', 'buyer']].forEach(([id, campo]) => {
    const unicos = new Map(state.purchases.filter(c => c[campo]?.trim()).map(c => [semAcento(c[campo].trim()), c[campo].trim()]));
    document.getElementById(id).innerHTML = [...unicos.values()]
      .sort((a, b) => a.localeCompare(b, 'pt-BR')).map(v => `<option value="${esc(v)}"></option>`).join('');
  });
  return { mes: mesEl.value, insumo: insEl.value };
}

function renderPurchases() {
  const filtro = atualizarFiltrosCompras();
  const lista = state.purchases
    .filter(c => (!filtro.mes || (c.date || '').startsWith(filtro.mes)) && (!filtro.insumo || c.productId === filtro.insumo))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  document.getElementById('comprasResumo').innerHTML =
    `${lista.length} ${lista.length === 1 ? 'item' : 'itens'} · total <b>${formatMoney(lista.reduce((s, c) => s + c.quantity * c.unitValue, 0))}</b>`;
  elements.purchasesTable.innerHTML = lista.length ? '' : '<tr><td colspan="8" style="color:var(--muted)">Nenhuma compra neste filtro.</td></tr>';
  lista.forEach(compra => {
    const p = state.products.find(x => x.id === compra.productId);
    const pacotes = p?.packageQty > 1 ? pacotesExatos(p, compra.quantity) : 0;
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${dataBR(compra.date)}</td>
      <td>${esc(p ? p.name : 'Produto removido')}</td>
      <td>${fmtQtd(compra.quantity, p?.unit)}${pacotes ? `<small class="fx-origem">${pacotes} × ${fmtQtd(p.packageQty, p.unit)}</small>` : ''}</td>
      <td>${precoPorMedida(compra.unitValue, p?.unit)}${compraForaDoPadrao(p, compra.unitValue) ? '<small class="cp-conferir" title="Muito diferente do preço do cadastro. Não entra no preço médio.">⚠ conferir</small>' : ''}</td>
      <td><b>${formatMoney(compra.quantity * compra.unitValue)}</b></td>
      <td>${esc(compra.location) || '—'}</td>
      <td>${esc(compra.buyer) || '—'}</td>
      <td class="no-print">
        <button type="button" class="btn-secondary edit-purchase-btn">Editar</button>
        <button type="button" class="btn-secondary delete-purchase-btn">Excluir</button>
      </td>`;
    row.querySelector('.edit-purchase-btn').addEventListener('click', () => startPurchaseEdit(compra.id));
    row.querySelector('.delete-purchase-btn').addEventListener('click', () => deletePurchase(compra.id));
    elements.purchasesTable.appendChild(row);
  });
}

function iniciarCompras() {
  campoCompra.data.value = hojeLocal();
  elements.purchaseForm.addEventListener('submit', addPurchase);
  elements.purchaseProduct.addEventListener('change', escolherInsumoCompra);
  ['tamanho', 'pacotes', 'preco', 'total'].forEach(c => campoCompra[c].addEventListener('input', () => calcularCompra(c)));
  campoCompra.data.addEventListener('change', mostrarResumoCompra);
  document.getElementById('salvarCompraBtn').addEventListener('click', salvarCarrinho);
  document.getElementById('cancelPurchaseEditBtn').addEventListener('click', resetPurchaseForm);
  document.getElementById('comprasFiltroMes').addEventListener('change', renderPurchases);
  document.getElementById('comprasFiltroInsumo').addEventListener('change', renderPurchases);
  window.addEventListener('beforeunload', e => { if (carrinhoCompra.length) e.preventDefault(); });
  resetPurchaseForm();
}

async function addSale(event) {
  event.preventDefault();
  const date = document.getElementById('saleDate').value;
  const client = document.getElementById('saleClient').value.trim();
  const productId = document.getElementById('saleProduct').value;
  const quantity = Number(elements.saleQuantity.value);
  const unitPrice = Number(elements.saleUnitPrice.value);

  if (!date || !client || !productId || !quantity || !unitPrice) return;

  const total = Number((quantity * unitPrice).toFixed(2));

  if (currentSaleEditId) {
    const idx = state.sales.findIndex(s => s.id === currentSaleEditId);
    if (idx >= 0) {
      const updated = { id: currentSaleEditId, date, client, productId, quantity, unitPrice, total };
      const ok = await saveSaleToDb(updated);
      if (ok) state.sales[idx] = updated;
      else return;
    }
  } else {
    const sale = { id: crypto.randomUUID(), date, client, productId, quantity, unitPrice, total };
    const ok = await saveSaleToDb(sale);
    if (!ok) return;
    state.sales.push(sale);
  }

  resetSaleForm();
  renderAll();
}

function renderInventoryCountTable() {
  if (!elements.inventoryCountTable) return;
  const filterType = elements.inventoryTypeFilter?.value || '';
  elements.inventoryCountTable.innerHTML = '';
  state.products
    .filter(product => !filterType || product.type === filterType)
    .forEach(product => {
      const typeLabel = tipoLabel(product);
      const unitCost = product.recheioProduzido ? precoBase(product).valor : product.packageQty ? product.unitPrice / product.packageQty : 0;
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${typeLabel}</td>
        <td>${product.name}</td>
        <td>${product.unit || '-'}</td>
        <td>${formatMoney(unitCost)}</td>
        <td><input type="number" class="inventory-count-input" step="0.01" min="0" placeholder="Qtd" data-product-id="${product.id}" data-product-type="${product.type}" data-product-name="${product.name}" data-unit-cost="${unitCost}" /></td>
        <td class="count-valor">—</td>
      `;
      const input = row.querySelector('.inventory-count-input');
      const valorCell = row.querySelector('.count-valor');
      input.addEventListener('input', () => {
        const qty = Number(input.value);
        valorCell.textContent = qty > 0 ? formatMoney(qty * unitCost) : '—';
      });
      elements.inventoryCountTable.appendChild(row);
    });
}

async function saveInventoryCount() {
  const date = elements.inventoryDate.value;
  if (!date) {
    alert('Por favor, selecione a data da contagem');
    return;
  }

  const inputs = elements.inventoryCountTable.querySelectorAll('.inventory-count-input');
  const newEntries = [];
  inputs.forEach(input => {
    if (input.value === '') return;
    const quantity = Number(input.value);
    if (quantity < 0) return;
    const type = input.dataset.productType === 'venda' ? 'product' : 'ingredient';
    newEntries.push({
      id: crypto.randomUUID(),
      date,
      type,
      itemId: type === 'product' ? input.dataset.productId : undefined,
      itemName: type === 'ingredient' ? input.dataset.productName : undefined,
      quantity,
      source: 'count',
    });
  });

  if (!newEntries.length) {
    alert('Preencha ao menos uma quantidade antes de salvar');
    return;
  }

  for (const entry of newEntries) {
    state.inventoryHistory.push(entry);
    await saveInventoryEntryToDb(entry);
  }
  renderAll();
}


function updateSaleTotal() {
  const quantity = Number(elements.saleQuantity.value);
  const unitPrice = Number(elements.saleUnitPrice.value);
  if (quantity && unitPrice) {
    elements.saleTotal.value = (quantity * unitPrice).toFixed(2);
  } else {
    elements.saleTotal.value = '';
  }
}

function initNavigation() {
  document.querySelectorAll('.side-nav button[data-target]').forEach(button => {
    button.addEventListener('click', () => {
      const targetId = button.dataset.target;
      const targetSection = document.getElementById(targetId);
      const group = button.closest('.side-nav-group');

      // Toggle submenu only for Cadastro button
      if (button.classList.contains('submenu-toggle') && group) {
        group.classList.toggle('active');
      }

      // Remove active class from all sections
      document.querySelectorAll('.card-section').forEach(section => {
        section.classList.remove('active');
      });
      
      // Add active class to target section
      if (targetSection) {
        targetSection.classList.add('active');
      }

      if (targetId === 'dashboard') {
        requestAnimationFrame(() => renderDashboard());
      }
      if (targetId === 'relatorioVendas') {
        renderRelatorioVendas();
      }
      if (targetId === 'planejamento') {
        requestAnimationFrame(() => calcularPlanejamento());
      }

      // Close Cadastro submenu when navigating away
      if (!button.classList.contains('submenu-toggle') && group) {
        group.classList.remove('active');
      }
    });
  });

  document.querySelectorAll('.side-nav button[data-anchor]').forEach(button => {
    button.addEventListener('click', () => {
      const anchorId = button.dataset.anchor;
      const targetPanel = document.getElementById(anchorId);
      document.querySelectorAll('.cadastro-panels .panel').forEach(panel => panel.classList.add('hidden'));
      if (targetPanel) {
        targetPanel.classList.remove('hidden');
      }
      if (anchorId === 'fichaPanel') {
        elements.recipeProduct.focus();
      }
      const targetSection = document.getElementById('produtos');
      if (targetSection) {
        document.querySelectorAll('.card-section').forEach(section => section.classList.remove('active'));
        targetSection.classList.add('active');
      }
    });
  });
}

// ── LEITOR DE CÓDIGO DE BARRAS ────────────────────────────
let html5QrCode = null;

function handleBarcodeDetected(barcode) {
  const code = barcode.trim().replace(/\s+/g, '');
  const product = state.products.find(p => (p.barcode || '').trim().replace(/\s+/g, '') === code);
  const resultEl = document.getElementById('scanResult');
  if (!resultEl) return;
  resultEl.style.display = 'block';

  if (product && product.type !== 'insumo') {
    resultEl.className = 'scan-result scan-error';
    resultEl.innerHTML = `<strong>${esc(product.name)}</strong> não está cadastrado como insumo.`;
  } else if (product) {
    if (currentPurchaseEditId) resetPurchaseForm();
    elements.purchaseProduct.value = product.id;
    escolherInsumoCompra();
    resultEl.className = 'scan-result scan-ok';
    resultEl.innerHTML = `✓ <strong>${esc(product.name)}</strong> encontrado. Informe quantos pacotes e confira o preço.`;
    campoCompra.pacotes.focus();
    campoCompra.pacotes.select();
  } else {
    resultEl.className = 'scan-result scan-error';
    resultEl.innerHTML = `Código lido: <strong>${code}</strong> — não encontrado nos produtos cadastrados.<br>
      <small>Verifique se o produto foi salvo com exatamente este código.</small><br>
      <a href="#" onclick="goToProductsWithBarcode('${code}');return false;">Cadastrar produto com este código →</a>`;
  }

  const barcodeInput = document.getElementById('barcodeInput');
  if (barcodeInput) barcodeInput.value = '';
}

function goToProductsWithBarcode(barcode) {
  document.querySelectorAll('.card-section').forEach(s => s.classList.remove('active'));
  document.getElementById('produtos').classList.add('active');
  document.querySelectorAll('.side-nav button').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-target="produtos"]')?.classList.add('active');
  const barcodeField = document.getElementById('productBarcode');
  if (barcodeField) { barcodeField.value = barcode; barcodeField.focus(); }
}

function startCameraScan() {
  const container = document.getElementById('scannerContainer');
  if (!container) return;
  container.style.display = 'block';

  if (html5QrCode) return;
  html5QrCode = new Html5Qrcode('barcodeReader');
  html5QrCode.start(
    { facingMode: 'environment' },
    { fps: 10, qrbox: { width: 280, height: 120 } },
    (decodedText) => {
      handleBarcodeDetected(decodedText);
      stopCameraScan();
    },
    () => {}
  ).catch(err => {
    const resultEl = document.getElementById('scanResult');
    if (resultEl) {
      resultEl.style.display = 'block';
      resultEl.className = 'scan-result scan-error';
      resultEl.textContent = 'Não foi possível acessar a câmera. Use um leitor USB ou permita o acesso à câmera.';
    }
    stopCameraScan();
    console.warn('Câmera:', err);
  });
}

function stopCameraScan() {
  const container = document.getElementById('scannerContainer');
  if (html5QrCode) {
    html5QrCode.stop().then(() => {
      html5QrCode.clear();
      html5QrCode = null;
      if (container) container.style.display = 'none';
    }).catch(() => {
      html5QrCode = null;
      if (container) container.style.display = 'none';
    });
  } else {
    if (container) container.style.display = 'none';
  }
}

function initBarcodeScanner() {
  const barcodeInput = document.getElementById('barcodeInput');
  const cameraScanBtn = document.getElementById('cameraScanBtn');
  const stopScanBtn = document.getElementById('stopScanBtn');

  if (barcodeInput) {
    barcodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const code = barcodeInput.value.trim();
        if (code) handleBarcodeDetected(code);
      }
    });
  }
  if (cameraScanBtn) {
    cameraScanBtn.addEventListener('click', startCameraScan);
  }
  if (stopScanBtn) {
    stopScanBtn.addEventListener('click', stopCameraScan);
  }
}

// ── CUSTOS & DRE ──────────────────────────────────────────
const COST_LABELS = {
  fixo: 'Custo Fixo',
  variavel: 'Custo Variável',
  cmv: 'CMV',
  tributos: 'Tributos',
  prolabore: 'Pró-labore',
};

function initCostYearSelectors() {
  const now = new Date();
  const currentYear = now.getFullYear();
  const years = [];
  for (let y = currentYear - 2; y <= currentYear + 1; y++) years.push(y);

  [elements.costYear, elements.dreYear, elements.costsFilterYear].forEach(el => {
    if (!el) return;
    if (el.tagName === 'INPUT') {
      el.value = currentYear;
    } else {
      el.innerHTML = years.map(y => `<option value="${y}"${y === currentYear ? ' selected' : ''}>${y}</option>`).join('');
    }
  });

  const currentMonth = now.getMonth() + 1;
  [elements.costMonth, elements.dreMonth, elements.costsFilterMonth].forEach(el => {
    if (el) el.value = currentMonth;
  });
}

async function addCost(e) {
  e.preventDefault();
  const id = elements.costId.value || crypto.randomUUID();
  const cost = {
    id,
    name: elements.costName.value.trim(),
    category: elements.costCategory.value,
    value: Number(elements.costValue.value),
    month: Number(elements.costMonth.value),
    year: Number(elements.costYear.value),
  };
  const idx = state.costs.findIndex(c => c.id === id);
  if (idx >= 0) state.costs[idx] = cost;
  else state.costs.push(cost);
  await saveCostToDb(cost);
  elements.costForm.reset();
  elements.costId.value = '';
  document.querySelector('#costForm .btn-primary').textContent = 'Lançar custo';
  initCostYearSelectors();
  renderCosts();
  renderDRE();
}

function editCost(id) {
  const c = state.costs.find(c => c.id === id);
  if (!c) return;
  elements.costId.value       = c.id;
  elements.costName.value     = c.name;
  elements.costCategory.value = c.category;
  elements.costValue.value    = c.value;
  elements.costMonth.value    = c.month;
  elements.costYear.value     = c.year;
  document.querySelector('#costForm .btn-primary').textContent = 'Salvar alteração';
  elements.costForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  elements.costName.focus();
}

async function deleteCost(id) {
  if (!confirm('Excluir este custo?')) return;
  state.costs = state.costs.filter(c => c.id !== id);
  await deleteCostFromDb(id);
  renderCosts();
  renderDRE();
}

async function deleteCostMonth() {
  const month = parseInt(document.getElementById('dreMonth')?.value);
  const year  = parseInt(document.getElementById('dreYear')?.value);
  if (!month || !year) return;
  const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const label = `${MONTHS[month-1]}/${year}`;
  if (!confirm(`Excluir TODOS os lançamentos de custos de ${label}?\n\nEssa ação não pode ser desfeita.`)) return;
  const toDelete = state.costs.filter(c => c.month === month && c.year === year);
  state.costs = state.costs.filter(c => !(c.month === month && c.year === year));
  await Promise.all(toDelete.map(c => deleteCostFromDb(c.id)));
  renderCosts();
  renderDRE();
}

function renderCosts() {
  if (!elements.costsTable) return;
  const filterMonth = Number(elements.costsFilterMonth.value);
  const filterYear = Number(elements.costsFilterYear.value);
  const filtered = state.costs.filter(c => c.month === filterMonth && c.year === filterYear)
    .sort((a, b) => a.category.localeCompare(b.category));

  elements.costsTable.innerHTML = filtered.length === 0
    ? '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:20px">Nenhum custo lançado neste período</td></tr>'
    : filtered.map(c => `
      <tr>
        <td>${String(c.month).padStart(2,'0')}/${c.year}</td>
        <td>${c.name}</td>
        <td><span class="cost-badge cost-badge-${c.category}">${COST_LABELS[c.category] || c.category}</span></td>
        <td>${formatMoney(c.value)}</td>
        <td>
          <button class="btn-secondary" onclick="editCost('${c.id}')">Editar</button>
          <button class="btn-secondary" onclick="deleteCost('${c.id}')">Excluir</button>
        </td>
      </tr>
    `).join('');
}

function renderDRE() {
  if (!elements.drePanel) return;
  const month = Number(elements.dreMonth.value);
  const year  = Number(elements.dreYear.value);

  // Helpers
  const salesM = state.sales.filter(s => { const d=new Date(s.date+'T00:00:00'); return d.getMonth()+1===month && d.getFullYear()===year; });
  const salesY = state.sales.filter(s => { const d=new Date(s.date+'T00:00:00'); return d.getFullYear()===year && d.getMonth()+1<=month; });
  const cmvOf  = (sales) => sales.reduce((v, s) => v + custoDaVenda(s), 0);
  const costsM = (cat) => state.costs.filter(c=>c.category===cat&&c.year===year&&c.month===month);
  const costsY = (cat) => state.costs.filter(c=>c.category===cat&&c.year===year&&c.month<=month);

  // Monthly
  const rM=salesM.reduce((s,v)=>s+(v.total||0),0);
  const cmvAutoM=cmvOf(salesM), cmvManM=costsM('cmv').reduce((s,c)=>s+c.value,0), cmvM=cmvAutoM+cmvManM;
  const fixoM=costsM('fixo').reduce((s,c)=>s+c.value,0), varM=costsM('variavel').reduce((s,c)=>s+c.value,0);
  const lbM=rM-cmvM, roM=lbM-fixoM-varM;
  const tribM=costsM('tributos').reduce((s,c)=>s+c.value,0), proM=costsM('prolabore').reduce((s,c)=>s+c.value,0);
  const rlM=roM-tribM-proM;

  // YTD
  const rY=salesY.reduce((s,v)=>s+(v.total||0),0);
  const cmvAutoY=cmvOf(salesY), cmvManY=costsY('cmv').reduce((s,c)=>s+c.value,0), cmvY=cmvAutoY+cmvManY;
  const fixoY=costsY('fixo').reduce((s,c)=>s+c.value,0), varY=costsY('variavel').reduce((s,c)=>s+c.value,0);
  const lbY=rY-cmvY, roY=lbY-fixoY-varY;
  const tribY=costsY('tributos').reduce((s,c)=>s+c.value,0), proY=costsY('prolabore').reduce((s,c)=>s+c.value,0);
  const rlY=roY-tribY-proY;

  const av  = (v,b) => b>0 ? (v/b*100).toFixed(1)+'%' : '—';
  const fm  = v => formatMoney(Math.abs(v));
  const cls = v => v<0 ? 'dre-t-neg' : v>0 ? 'dre-t-pos' : '';
  const monthLabel = new Date(year,month-1,1).toLocaleString('pt-BR',{month:'long'}).toUpperCase()+' '+year;

  // Cost items grouped by name for table rows
  const itemRows = (catM, catY, baseM, baseY) => {
    const namesM = {}, namesY = {};
    catM.forEach(c => { namesM[c.name]=(namesM[c.name]||0)+c.value; });
    catY.forEach(c => { namesY[c.name]=(namesY[c.name]||0)+c.value; });
    const names = [...new Set([...Object.keys(namesM),...Object.keys(namesY)])];
    return names.map(n => `
      <tr class="dre-tr-item">
        <td><span class="dre-arrow">›</span> ${n}</td>
        <td class="dre-td-num">${fm(namesM[n]||0)}</td>
        <td class="dre-td-pct">${av(namesM[n]||0,baseM)}</td>
        <td class="dre-td-num">${fm(namesY[n]||0)}</td>
        <td class="dre-td-pct">${av(namesY[n]||0,baseY)}</td>
      </tr>`).join('');
  };

  const secHdr = (label, bg, fg='#fff') =>
    `<tr class="dre-tr-sec" style="background:${bg};color:${fg}"><td colspan="5">${label}</td></tr>`;
  const totRow = (label, mV, yV, color) =>
    `<tr class="dre-tr-total" style="color:${color}">
       <td>${label}</td>
       <td class="dre-td-num">${formatMoney(mV)}</td>
       <td class="dre-td-pct">${av(mV,rM)}</td>
       <td class="dre-td-num">${formatMoney(yV)}</td>
       <td class="dre-td-pct">${av(yV,rY)}</td>
     </tr>`;
  const resultRow = (label, mV, yV) => {
    const c = mV>=0 ? '#2d8653' : '#cc1515';
    return `<tr class="dre-tr-result" style="border-top:3px solid ${c}">
       <td>${label}</td>
       <td class="dre-td-num" style="color:${c}">${formatMoney(mV)}</td>
       <td class="dre-td-pct" style="color:${c}">${av(mV,rM)}</td>
       <td class="dre-td-num" style="color:${mV>=0?'#2d8653':'#cc1515'}">${formatMoney(yV)}</td>
       <td class="dre-td-pct" style="color:${mV>=0?'#2d8653':'#cc1515'}">${av(yV,rY)}</td>
     </tr>`;
  };

  // KPI Panel
  const kpiColor = (v) => v>=0 ? '#2d8653' : '#cc1515';
  const kpiPanel = `
    <div class="dre-kpi-panel">
      <div class="dre-kpi-card" style="border-left-color:#2d8653">
        <div class="dre-kpi-icon" style="background:#e8f7f0;color:#2d8653">📈</div>
        <div class="dre-kpi-info">
          <div class="dre-kpi-label">Receita Bruta</div>
          <div class="dre-kpi-value" style="color:#2d8653">${formatMoney(rM)}</div>
          <div class="dre-kpi-pct">100% referência</div>
        </div>
      </div>
      <div class="dre-kpi-card" style="border-left-color:#e07b30">
        <div class="dre-kpi-icon" style="background:#fef3e8;color:#e07b30">📦</div>
        <div class="dre-kpi-info">
          <div class="dre-kpi-label">CMV</div>
          <div class="dre-kpi-value" style="color:#e07b30">${formatMoney(cmvM)}</div>
          <div class="dre-kpi-pct">${av(cmvM,rM)} da receita</div>
        </div>
      </div>
      <div class="dre-kpi-card" style="border-left-color:${kpiColor(lbM)}">
        <div class="dre-kpi-icon" style="background:#e8f7f0;color:${kpiColor(lbM)}">💰</div>
        <div class="dre-kpi-info">
          <div class="dre-kpi-label">Lucro Bruto</div>
          <div class="dre-kpi-value" style="color:${kpiColor(lbM)}">${formatMoney(lbM)}</div>
          <div class="dre-kpi-pct">${av(lbM,rM)} da receita</div>
        </div>
      </div>
      <div class="dre-kpi-card" style="border-left-color:${roM>=0?'#1a7bb0':'#cc1515'}">
        <div class="dre-kpi-icon" style="background:#e8f3fb;color:${roM>=0?'#1a7bb0':'#cc1515'}">📊</div>
        <div class="dre-kpi-info">
          <div class="dre-kpi-label">EBITDA</div>
          <div class="dre-kpi-value" style="color:${roM>=0?'#1a7bb0':'#cc1515'}">${formatMoney(roM)}</div>
          <div class="dre-kpi-pct">${av(roM,rM)} da receita</div>
        </div>
      </div>
      <div class="dre-kpi-card" style="border-left-color:${kpiColor(rlM)}">
        <div class="dre-kpi-icon" style="background:${rlM>=0?'#e8f7f0':'#fde8e8'};color:${kpiColor(rlM)}">💼</div>
        <div class="dre-kpi-info">
          <div class="dre-kpi-label">Resultado Final</div>
          <div class="dre-kpi-value" style="color:${kpiColor(rlM)}">${formatMoney(rlM)}</div>
          <div class="dre-kpi-pct">${av(rlM,rM)} da receita</div>
        </div>
      </div>
    </div>`;

  elements.drePanel.innerHTML = `
    ${kpiPanel}
    <div style="overflow-x:auto">
    <table class="dre-table">
      <thead>
        <tr class="dre-tr-head">
          <th>DESCRIÇÃO</th>
          <th class="dre-td-num">${monthLabel}</th>
          <th class="dre-td-pct">AV%</th>
          <th class="dre-td-num">ACUM. ${year}</th>
          <th class="dre-td-pct">AV%</th>
        </tr>
      </thead>
      <tbody>
        ${secHdr('RECEITA BRUTA','#1a2f1a')}
        <tr class="dre-tr-item">
          <td><span class="dre-arrow">›</span> Receita de Vendas</td>
          <td class="dre-td-num dre-t-pos">${formatMoney(rM)}</td>
          <td class="dre-td-pct">${av(rM,rM)}</td>
          <td class="dre-td-num dre-t-pos">${formatMoney(rY)}</td>
          <td class="dre-td-pct">${av(rY,rY)}</td>
        </tr>
        ${totRow('Total Receita Bruta', rM, rY, '#2d8653')}

        ${secHdr('(−) CUSTO DAS MERCADORIAS VENDIDAS — CMV','#6b3010')}
        ${cmvAutoM>0?`<tr class="dre-tr-item"><td><span class="dre-arrow">›</span> Custo via fichas técnicas</td><td class="dre-td-num">${fm(cmvAutoM)}</td><td class="dre-td-pct">${av(cmvAutoM,rM)}</td><td class="dre-td-num">${fm(cmvAutoY)}</td><td class="dre-td-pct">${av(cmvAutoY,rY)}</td></tr>`:''}
        ${itemRows(costsM('cmv'), costsY('cmv'), rM, rY)}
        ${totRow('Total CMV', cmvM, cmvY, '#e07b30')}

        <tr class="dre-tr-lb">
          <td>▶ Lucro Bruto</td>
          <td class="dre-td-num ${cls(lbM)}">${formatMoney(lbM)}</td>
          <td class="dre-td-pct ${cls(lbM)}">${av(lbM,rM)}</td>
          <td class="dre-td-num ${cls(lbY)}">${formatMoney(lbY)}</td>
          <td class="dre-td-pct ${cls(lbY)}">${av(lbY,rY)}</td>
        </tr>
        <tr class="dre-tr-margin">
          <td colspan="5">Margem Bruta: <strong>${av(lbM,rM)}</strong> no mês &nbsp;|&nbsp; <strong>${av(lbY,rY)}</strong> acumulado</td>
        </tr>

        ${secHdr('(−) DESPESAS OPERACIONAIS','#5a1010')}
        ${itemRows(costsM('fixo'), costsY('fixo'), rM, rY)}
        ${itemRows(costsM('variavel'), costsY('variavel'), rM, rY)}
        ${totRow('Total Despesas Operacionais', fixoM+varM, fixoY+varY, '#cc1515')}

        <tr class="dre-tr-lb" style="border-top:2px solid ${roM>=0?'#1a7bb0':'#cc1515'}">
          <td>▶ EBITDA / Resultado Operacional</td>
          <td class="dre-td-num ${cls(roM)}">${formatMoney(roM)}</td>
          <td class="dre-td-pct ${cls(roM)}">${av(roM,rM)}</td>
          <td class="dre-td-num ${cls(roY)}">${formatMoney(roY)}</td>
          <td class="dre-td-pct ${cls(roY)}">${av(roY,rY)}</td>
        </tr>

        ${secHdr('(−) DEDUÇÕES','#2c1a4a')}
        ${itemRows(costsM('tributos'), costsY('tributos'), rM, rY)}
        ${itemRows(costsM('prolabore'), costsY('prolabore'), rM, rY)}
        ${(tribM+proM)>0?`<tr class="dre-tr-item"><td colspan="5" style="font-size:0.75rem;color:var(--muted);padding:2px 16px">Tributos: ${formatMoney(tribM)} &nbsp;|&nbsp; Pró-labore: ${formatMoney(proM)}</td></tr>`:''}

        ${resultRow('▶ RESULTADO LÍQUIDO', rlM, rlY)}
      </tbody>
    </table>
    </div>`;
}

// ── PLANEJAMENTO DE COMPRAS ──────────────────────────────────

function getPlanWeekRange() {
  const today = new Date();
  const day = today.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(today); mon.setDate(today.getDate() + diffToMon);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  const fmt = d => d.toISOString().substring(0, 10);
  return { from: fmt(mon), to: fmt(sun) };
}

function getPlanMonthRange() {
  const today = new Date();
  const from = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().substring(0, 10);
  const to   = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().substring(0, 10);
  return { from, to };
}

function renderPlanejamento() {
  const fromEl = document.getElementById('planDateFrom');
  const toEl   = document.getElementById('planDateTo');
  if (fromEl && !fromEl.value && toEl && !toEl.value) {
    const { from, to } = getPlanWeekRange();
    fromEl.value = from;
    toEl.value   = to;
  }

  const tbody = document.querySelector('#planResultTable tbody');
  if (!tbody) return;

  const insumos = state.products.filter(p => p.type === 'insumo');
  if (insumos.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:24px">Nenhum insumo cadastrado.</td></tr>';
    return;
  }

  // Collect all manual count dates to populate the reference date picker
  const countDates = new Set();
  state.inventoryHistory.forEach(entry => {
    if (entry.source === 'sale-deduction' || entry.source === 'purchase') return;
    if (entry.type !== 'ingredient') return;
    const d = (entry.date || '').substring(0, 10);
    if (d) countDates.add(d);
  });
  const sortedDates = Array.from(countDates).sort();
  const latestDate = sortedDates[sortedDates.length - 1] || null;

  // Auto-populate reference date picker with most recent count date if not set
  const refDateEl = document.getElementById('planInvRefDate');
  if (refDateEl && !refDateEl.value && latestDate) {
    refDateEl.value = latestDate;
  }
  const refDate = refDateEl?.value || latestDate || null;

  // Show info about which inventory is being used
  const refInfoEl = document.getElementById('planInvRefInfo');
  if (refInfoEl) {
    if (refDate) {
      const countForDate = state.inventoryHistory.filter(e =>
        (e.date || '').substring(0, 10) === refDate &&
        e.source !== 'sale-deduction' && e.source !== 'purchase' && e.type === 'ingredient'
      ).length;
      const [y, m, d] = refDate.split('-');
      refInfoEl.textContent = countForDate > 0
        ? `✓ ${countForDate} insumo(s) em ${d}/${m}/${y}`
        : `⚠ Nenhum item encontrado para ${d}/${m}/${y}`;
      refInfoEl.style.color = countForDate > 0 ? 'var(--success, #2d7a46)' : 'var(--danger, #CC1515)';
    } else {
      refInfoEl.textContent = '⚠ Nenhuma contagem encontrada';
      refInfoEl.style.color = 'var(--danger, #CC1515)';
    }
  }

  // Build saldo inicial from the selected reference date
  const latestCount = {};
  state.inventoryHistory.forEach(entry => {
    if (entry.source === 'sale-deduction' || entry.source === 'purchase') return;
    if (entry.type !== 'ingredient') return;
    const n = entry.itemName;
    const entryDate = (entry.date || '').substring(0, 10);
    if (refDate) {
      // Use only entries from the specific reference date
      if (entryDate === refDate) {
        latestCount[n] = { quantity: entry.quantity, date: entryDate };
      }
    } else {
      // Fallback: latest per ingredient
      const existingDate = (latestCount[n]?.date || '').substring(0, 10);
      if (!latestCount[n] || entryDate >= existingDate) {
        latestCount[n] = { quantity: entry.quantity, date: entryDate };
      }
    }
  });

  tbody.innerHTML = '';
  insumos.forEach(product => {
    const saldo = Math.round(latestCount[product.name]?.quantity || 0);
    const countDate = latestCount[product.name]?.date || null;
    const row = document.createElement('tr');
    row.dataset.productId = product.id;
    row.dataset.saldoInicial = saldo;
    row.innerHTML = `
      <td>${product.name}</td>
      <td class="plan-saldo-readonly">${saldo}</td>
      <td class="plan-cell plan-compras">—</td>
      <td class="plan-cell plan-consumo">—</td>
      <td class="plan-cell plan-saldo-atual">—</td>
      <td class="plan-cell plan-demanda">—</td>
      <td>${product.unit || '-'}</td>
      <td class="plan-cell plan-custo">—</td>
    `;
    tbody.appendChild(row);
  });

  const summaryEl = document.getElementById('planSummaryText');
  if (summaryEl) summaryEl.style.display = 'none';
}

function calcularPlanejamento() {
  // Re-render saldo inicial rows using the currently selected reference date before calculating
  renderPlanejamento();

  const dateFrom = document.getElementById('planDateFrom')?.value;
  const dateTo   = document.getElementById('planDateTo')?.value;
  if (!dateFrom || !dateTo) { alert('Selecione o período de análise.'); return; }

  if (state.planMode === 'plan') {
    calcularPlanejamentoPorPlano(dateFrom, dateTo);
    return;
  }

  const summaryEl = document.getElementById('planSummaryText');
  let totalBuyCost = 0;
  let itemsToBuy = 0;

  document.querySelectorAll('#planResultTable tbody tr[data-product-id]').forEach(row => {
    const product = state.products.find(p => p.id === row.dataset.productId);
    if (!product) return;

    const saldoInicial = Number(row.dataset.saldoInicial) || 0;

    const compras = state.purchases
      .filter(p => p.productId === product.id && p.date >= dateFrom && p.date <= dateTo)
      .reduce((sum, p) => sum + p.quantity, 0);

    let consumo = 0;
    state.sales.forEach(sale => {
      if (sale.date < dateFrom || sale.date > dateTo) return;
      const sp = state.products.find(p => p.id === sale.productId);
      consumo += consumoInsumos(sp, 1)[product.name] * sale.quantity || 0;
    });

    const saldoAtual = saldoInicial + compras - consumo;
    const demanda    = Math.max(0, -saldoAtual);
    const unitCost   = product.packageQty ? product.unitPrice / product.packageQty : 0;
    const costEst    = demanda * unitCost;
    if (demanda > 0) { totalBuyCost += costEst; itemsToBuy++; }

    row.querySelector('.plan-compras').textContent = Math.round(compras);
    row.querySelector('.plan-consumo').textContent = Math.round(consumo);
    row.querySelector('.plan-saldo-atual').innerHTML = saldoAtual < 0
      ? `<span style="color:var(--accent-red);font-weight:700">${Math.round(saldoAtual)}</span>`
      : String(Math.round(saldoAtual));
    row.querySelector('.plan-demanda').innerHTML = demanda > 0
      ? `<span class="plan-status-buy">${Math.round(demanda)}</span>`
      : '<span class="plan-status-ok">—</span>';
    row.querySelector('.plan-custo').textContent = demanda > 0 && unitCost > 0 ? formatMoney(costEst) : '—';
  });

  if (summaryEl) {
    summaryEl.textContent = itemsToBuy === 0
      ? '✓ Estoque suficiente para o período selecionado!'
      : `${itemsToBuy} insumo(s) com demanda de compra. Custo estimado: ${formatMoney(totalBuyCost)}`;
    summaryEl.className = 'plan-summary ' + (itemsToBuy === 0 ? 'plan-summary-ok' : 'plan-summary-warn');
    summaryEl.style.display = 'block';
  }
}

function calcularPlanejamentoPorPlano(dateFrom, dateTo) {
  const from = new Date(dateFrom);
  const to   = new Date(dateTo);
  const days  = Math.max(1, Math.round((to - from) / (1000 * 60 * 60 * 24)) + 1);
  const weeks = days / 7;

  // Calculate planned ingredient consumption from weeklyGoal × weeks × recipe
  const consumoPlano = {};
  state.products
    .filter(p => p.type === 'venda' && p.weeklyGoal && p.recipe?.ingredients?.length && p.recipe?.yieldUnits)
    .forEach(sp => {
      consumoInsumos(sp, sp.weeklyGoal * weeks, consumoPlano);
    });

  let totalBuyCost = 0;
  let itemsToBuy = 0;

  document.querySelectorAll('#planResultTable tbody tr[data-product-id]').forEach(row => {
    const product = state.products.find(p => p.id === row.dataset.productId);
    if (!product) return;

    const saldoInicial = Number(row.dataset.saldoInicial) || 0;
    const consumo      = consumoPlano[product.name] || 0;
    const necessidade  = saldoInicial - consumo;
    const demanda      = Math.max(0, -necessidade);
    const unitCost     = product.packageQty ? product.unitPrice / product.packageQty : 0;
    const costEst      = demanda * unitCost;
    if (demanda > 0) { totalBuyCost += costEst; itemsToBuy++; }

    row.querySelector('.plan-compras').textContent = '—';
    row.querySelector('.plan-consumo').textContent = consumo > 0 ? Math.round(consumo) : '—';
    row.querySelector('.plan-saldo-atual').innerHTML = necessidade < 0
      ? `<span style="color:var(--accent-red);font-weight:700">${Math.round(necessidade)}</span>`
      : String(Math.round(necessidade));
    row.querySelector('.plan-demanda').innerHTML = demanda > 0
      ? `<span class="plan-status-buy">${Math.ceil(demanda)}</span>`
      : '<span class="plan-status-ok">—</span>';
    row.querySelector('.plan-custo').textContent = demanda > 0 && unitCost > 0 ? formatMoney(costEst) : '—';
  });

  const weeksLabel = Number.isInteger(weeks) ? weeks : weeks.toFixed(1);
  const summaryEl = document.getElementById('planSummaryText');
  if (summaryEl) {
    summaryEl.textContent = itemsToBuy === 0
      ? `✓ Estoque suficiente para ${weeksLabel} semana(s) conforme o plano!`
      : `${itemsToBuy} insumo(s) para comprar (${weeksLabel} sem.). Custo estimado: ${formatMoney(totalBuyCost)}`;
    summaryEl.className = 'plan-summary ' + (itemsToBuy === 0 ? 'plan-summary-ok' : 'plan-summary-warn');
    summaryEl.style.display = 'block';
  }
}

// ── PLANO DE VENDA ──────────────────────────────────────────

function getCurrentMonday() {
  const today = new Date();
  const day = today.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const mon = new Date(today);
  mon.setDate(today.getDate() + diff);
  return mon.toISOString().substring(0, 10);
}

function addWeeks(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n * 7);
  return d.toISOString().substring(0, 10);
}

function formatPlanoWeekLabel(mondayStr) {
  const mon = new Date(mondayStr + 'T00:00:00');
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`;
  return `${fmt(mon)} a ${fmt(sun)}/${sun.getFullYear()}`;
}

function renderPlanoVenda() {
  if (!state.planoWeekStart) state.planoWeekStart = getCurrentMonday();

  const labelEl = document.getElementById('planoWeekLabel');
  if (labelEl) labelEl.textContent = formatPlanoWeekLabel(state.planoWeekStart);

  const tbody = document.querySelector('#planoVendaTable tbody');
  if (!tbody) return;

  const vendaProducts = state.products.filter(ehVendavel);
  if (vendaProducts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:24px">Nenhum produto de venda cadastrado.</td></tr>';
    return;
  }
  tbody.innerHTML = '';
  vendaProducts.forEach(p => {
    const hasRecipe = !!(p.recipe?.ingredients?.length && p.recipe?.yieldUnits);
    const tr = document.createElement('tr');
    tr.dataset.productId = p.id;
    tr.innerHTML = `
      <td>${p.name}</td>
      <td><input type="number" class="plano-goal-input" value="${p.weeklyGoal || ''}" min="0" step="1" placeholder="0" /></td>
      <td>${hasRecipe
        ? '<span class="badge-ok">✓ Ficha cadastrada</span>'
        : '<span style="color:var(--muted);font-size:0.85rem">Sem ficha técnica</span>'}</td>
    `;
    tbody.appendChild(tr);
  });

  // Populate inventory reference for the plano section
  const countDates = new Set();
  state.inventoryHistory.forEach(entry => {
    if (entry.source === 'sale-deduction' || entry.source === 'purchase') return;
    if (entry.type !== 'ingredient') return;
    const d = (entry.date || '').substring(0, 10);
    if (d) countDates.add(d);
  });
  const latestDate = Array.from(countDates).sort().pop() || null;
  const refDateEl = document.getElementById('planoInvRefDate');
  if (refDateEl && !refDateEl.value && latestDate) refDateEl.value = latestDate;
  const refDate = refDateEl?.value || latestDate;
  const refInfoEl = document.getElementById('planoInvRefInfo');
  if (refInfoEl && refDate) {
    const cnt = state.inventoryHistory.filter(e =>
      (e.date||'').substring(0,10) === refDate && e.source !== 'sale-deduction' && e.source !== 'purchase' && e.type === 'ingredient'
    ).length;
    const [y,m,d] = refDate.split('-');
    refInfoEl.textContent = cnt > 0 ? `✓ ${cnt} insumo(s) em ${d}/${m}/${y}` : `⚠ Nenhum item em ${d}/${m}/${y}`;
    refInfoEl.style.color = cnt > 0 ? 'var(--success,#2d7a46)' : 'var(--accent-red,#CC1515)';
  }
}

async function savePlanoVenda() {
  const rows = document.querySelectorAll('#planoVendaTable tbody tr[data-product-id]');
  const updates = [];
  rows.forEach(row => {
    const product = state.products.find(p => p.id === row.dataset.productId);
    const goal = parseFloat(row.querySelector('.plano-goal-input')?.value) || null;
    if (product) { product.weeklyGoal = goal; updates.push(saveProductToDb(product)); }
  });
  await Promise.all(updates);
  const btn = document.getElementById('savePlanoVendaBtn');
  if (btn) { btn.textContent = '✓ Salvo!'; setTimeout(() => { btn.textContent = 'Salvar Plano'; }, 2000); }
}

function calcularNecessidadePlano() {
  const refDate = document.getElementById('planoInvRefDate')?.value || null;

  // Saldo atual do inventário
  const saldo = {};
  state.inventoryHistory.forEach(entry => {
    if (entry.source === 'sale-deduction' || entry.source === 'purchase') return;
    if (entry.type !== 'ingredient') return;
    const d = (entry.date || '').substring(0, 10);
    const n = entry.itemName;
    if (refDate) {
      if (d === refDate) saldo[n] = entry.quantity;
    } else {
      if (!saldo[n] || d >= (saldo.__dates?.[n] || '')) {
        saldo[n] = entry.quantity;
        saldo.__dates = saldo.__dates || {};
        saldo.__dates[n] = d;
      }
    }
  });

  // Consumo previsto com base no plano
  const consumo = {};
  document.querySelectorAll('#planoVendaTable tbody tr[data-product-id]').forEach(row => {
    const qty = parseFloat(row.querySelector('.plano-goal-input')?.value) || 0;
    if (!qty) return;
    const sp = state.products.find(p => p.id === row.dataset.productId);
    consumoInsumos(sp, qty, consumo);
  });

  // Renderizar resultado
  const tbody = document.querySelector('#planoResultTable tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  let totalCost = 0, itemsToBuy = 0;

  state.products.filter(p => p.type === 'insumo').forEach(product => {
    const c = consumo[product.name] || 0;
    if (c === 0) return;
    const s = saldo[product.name] || 0;
    const necessidade = Math.max(0, c - s);
    const unitCost = product.packageQty ? product.unitPrice / product.packageQty : 0;
    const costEst = necessidade * unitCost;
    if (necessidade > 0) { totalCost += costEst; itemsToBuy++; }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${product.name}</td>
      <td>${Math.round(c)}</td>
      <td>${Math.round(s)}</td>
      <td>${necessidade > 0
        ? `<strong style="color:var(--accent-red)">${Math.ceil(necessidade)}</strong>`
        : '<span style="color:var(--success,#2d7a46)">OK</span>'}</td>
      <td>${product.unit || '—'}</td>
      <td>${necessidade > 0 && unitCost > 0 ? formatMoney(costEst) : '—'}</td>
    `;
    tbody.appendChild(tr);
  });

  if (tbody.children.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:24px">Nenhum consumo calculado — verifique se os produtos têm ficha técnica e quantidade planejada.</td></tr>';
  }

  const summaryEl = document.getElementById('planoSummaryText');
  if (summaryEl) {
    summaryEl.style.display = '';
    summaryEl.className = 'plan-summary ' + (itemsToBuy === 0 ? 'plan-summary-ok' : 'plan-summary-warn');
    summaryEl.textContent = itemsToBuy === 0
      ? '✓ Estoque suficiente para o plano desta semana!'
      : `${itemsToBuy} insumo(s) a comprar. Custo estimado: ${formatMoney(totalCost)}`;
  }
}

function showLogin() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('appContent').style.display = 'none';
}

function showApp() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appContent').style.display = 'block';
}

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  const btn = event.target.querySelector('button[type="submit"]');
  errorEl.textContent = '';
  btn.textContent = 'Entrando...';
  btn.disabled = true;
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  btn.textContent = 'Entrar';
  btn.disabled = false;
  if (error) { errorEl.textContent = 'E-mail ou senha incorretos.'; return; }
  showApp();
  await initialize();
}

async function handleLogout() {
  await supabaseClient.auth.signOut();
  showLogin();
}

function exportPDF(mode) {
  const targetId = mode === 'dre' ? 'drePrintArea' : mode === 'compras' ? 'compras' : mode === 'relatorioVendas' ? 'relatorioVendas' : 'dashboard';
  const orientation = mode === 'dre' || mode === 'compras' || mode === 'relatorioVendas' ? 'portrait' : 'landscape';
  const target = document.getElementById(targetId);
  if (!target) return;

  const styleEl = document.createElement('style');
  styleEl.id = 'pdf-print-style';
  styleEl.textContent = `@page { size: A4 ${orientation}; margin: 8mm; }`;
  document.head.appendChild(styleEl);

  target.classList.add('print-target');
  document.body.classList.add('printing');

  const cleanup = () => {
    target.classList.remove('print-target');
    document.body.classList.remove('printing');
    const s = document.getElementById('pdf-print-style');
    if (s) s.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}

let appInitialized = false;

async function refreshData() {
  const btn = document.getElementById('refreshDataBtn');
  if (btn) { btn.textContent = '↻ Atualizando...'; btn.disabled = true; }
  try {
    [
      state.products,
      state.purchases,
      state.sales,
      state.clients,
      state.costs,
      state.inventoryHistory,
    ] = await Promise.all([
      loadProducts(),
      loadPurchases(),
      loadSales(),
      loadClients(),
      loadCostsFromDb(),
      loadInventoryHistory(),
    ]);
    renderAll();
  } finally {
    if (btn) { btn.textContent = '↻ Atualizar dados'; btn.disabled = false; }
  }
}

async function initialize() {
  [
    state.products,
    state.purchases,
    state.sales,
    state.clients,
    state.costs,
    state.inventoryHistory,
  ] = await Promise.all([
    loadProducts(),
    loadPurchases(),
    loadSales(),
    loadClients(),
    loadCostsFromDb(),
    loadInventoryHistory(),
  ]);

  if (!appInitialized) {
    elements.productForm.addEventListener('submit', addProduct);
    elements.recipeForm.addEventListener('submit', addRecipeProduct);
    elements.recipeProduct.addEventListener('change', handleRecipeProductChange);
    document.getElementById('recipeMargemDesejada').addEventListener('input', updateRecipeTotals);
    document.getElementById('recipeTaxas').addEventListener('input', updateRecipeTotals);
    document.getElementById('productType').addEventListener('change', ajustarFormProduto);
    iniciarCompras();
    elements.salesForm.addEventListener('submit', addSale);
    if (elements.clientForm) {
      elements.clientForm.addEventListener('submit', addClient);
    }
    if (elements.saveInventoryCountBtn) {
      elements.saveInventoryCountBtn.addEventListener('click', saveInventoryCount);
    }
    if (elements.inventoryTypeFilter) {
      elements.inventoryTypeFilter.addEventListener('change', () => {
        renderInventoryCountTable();
      });
    }
    elements.saleQuantity.addEventListener('input', updateSaleTotal);
    elements.saleUnitPrice.addEventListener('input', updateSaleTotal);
    document.querySelectorAll('[data-add-grupo]').forEach(b => b.addEventListener('click', () => {
      adicionarLinha(b.dataset.addGrupo).querySelector('select').focus();
    }));
    document.getElementById('gerarCortesBtn').addEventListener('click', gerarCortes);
    document.getElementById('novaFornadaBtn').addEventListener('click', novaFornada);
    document.getElementById('addPadraoBtn').addEventListener('click', adicionarPadrao);
    if (elements.chartYear) {
      elements.chartYear.addEventListener('change', () => renderDashboard());
    }
    const dashMonthEl = document.getElementById('dashMonth');
    if (dashMonthEl) dashMonthEl.addEventListener('change', () => renderDashboard());
    const dashProductEl = document.getElementById('dashProduct');
    if (dashProductEl) dashProductEl.addEventListener('change', () => renderDashboard());
    const dashClientEl = document.getElementById('dashClient');
    if (dashClientEl) dashClientEl.addEventListener('change', () => renderDashboard());
    document.querySelectorAll('.dash-quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const now = new Date();
        const yr = now.getFullYear(), mo = now.getMonth() + 1;
        const yearEl = document.getElementById('chartYear');
        const monthEl = document.getElementById('dashMonth');
        if (btn.dataset.quick === 'thisMonth') {
          if (yearEl) yearEl.value = yr;
          if (monthEl) monthEl.value = mo;
        } else if (btn.dataset.quick === 'lastMonth') {
          const lm = mo === 1 ? 12 : mo - 1;
          const ly = mo === 1 ? yr - 1 : yr;
          if (yearEl) yearEl.value = ly;
          if (monthEl) monthEl.value = lm;
        } else if (btn.dataset.quick === 'annual') {
          if (yearEl) yearEl.value = yr;
          if (monthEl) monthEl.value = 0;
        }
        renderDashboard();
      });
    });
    window.addEventListener('resize', () => {
      if (document.getElementById('dashboard')?.classList.contains('active')) {
        drawSalesByMonthChart(); drawSalesByWeekChart(); drawSalesByProductChart(); drawSalesByClientChart();
        drawDreByMonthChart(); drawPurchasesByMonthChart(); drawPurchasesByWeekChart(); drawPurchasesByBuyerChart(); drawInventoryByMonthChart();
      }
    });
    if (elements.loadBaseRecipeBtn) {
      elements.loadBaseRecipeBtn.addEventListener('click', () => {
        const baseName = 'Brownie Doce de Leite 90g';
        const baseProduct = state.products.find(p => p.name === baseName);
        if (!baseProduct) {
          alert('Produto base "' + baseName + '" não encontrado. Cadastre-o em Produtos primeiro.');
          return;
        }
        const copied = copyBaseRecipeToForm(baseProduct);
        if (!copied) alert('Produto base não possui ficha técnica com ingredientes.');
      });
    }
    const recipeYieldInput = document.getElementById('recipeYield');
    if (recipeYieldInput) {
      recipeYieldInput.addEventListener('input', updateRecipeTotals);
    }
    resetRecipeForm();
    if (elements.inventoryDate) {
      elements.inventoryDate.valueAsDate = new Date();
    }
    initBarcodeScanner();
    if (elements.costForm) {
      elements.costForm.addEventListener('submit', addCost);
    }
    if (elements.dreMonth) {
      elements.dreMonth.addEventListener('change', renderDRE);
    }
    if (elements.dreYear) {
      elements.dreYear.addEventListener('change', renderDRE);
    }
    if (elements.costsFilterMonth) {
      elements.costsFilterMonth.addEventListener('change', renderCosts);
    }
    if (elements.costsFilterYear) {
      elements.costsFilterYear.addEventListener('change', renderCosts);
    }
    initCostYearSelectors();
    const calcPlanBtn = document.getElementById('calcPlanBtn');
    if (calcPlanBtn) calcPlanBtn.addEventListener('click', calcularPlanejamento);
    const planInvRefDate = document.getElementById('planInvRefDate');
    if (planInvRefDate) planInvRefDate.addEventListener('change', renderPlanejamento);
    document.querySelectorAll('.plan-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.plan-mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.planMode = btn.dataset.mode;
        const hintEl = document.getElementById('planModeHint');
        if (state.planMode === 'plan') {
          if (hintEl) hintEl.textContent = 'Saldo inicial − consumo baseado no Plano de Venda (meta semanal × semanas) = necessidade de compra.';
          document.getElementById('planHeaderConsumo').textContent = '− Consumo (Plano)';
          document.getElementById('planHeaderSaldo').textContent   = '= Necessidade';
        } else {
          if (hintEl) hintEl.textContent = 'Saldo inicial + compras no período − consumo real pelas vendas = demanda de compra.';
          document.getElementById('planHeaderConsumo').textContent = '− Consumo';
          document.getElementById('planHeaderSaldo').textContent   = '= Saldo Atual';
        }
        renderPlanejamento();
      });
    });
    const savePlanoBtn = document.getElementById('savePlanoVendaBtn');
    if (savePlanoBtn) savePlanoBtn.addEventListener('click', savePlanoVenda);
    document.getElementById('planoPrevWeek')?.addEventListener('click', () => {
      state.planoWeekStart = addWeeks(state.planoWeekStart || getCurrentMonday(), -1);
      renderPlanoVenda();
    });
    document.getElementById('planoNextWeek')?.addEventListener('click', () => {
      state.planoWeekStart = addWeeks(state.planoWeekStart || getCurrentMonday(), 1);
      renderPlanoVenda();
    });
    document.getElementById('planoThisWeek')?.addEventListener('click', () => {
      state.planoWeekStart = getCurrentMonday();
      renderPlanoVenda();
    });
    document.getElementById('planoInvRefDate')?.addEventListener('change', renderPlanoVenda);
    document.getElementById('calcPlanoBtn')?.addEventListener('click', calcularNecessidadePlano);
    document.querySelectorAll('.plan-period-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const range = btn.dataset.period === 'month' ? getPlanMonthRange() : getPlanWeekRange();
        const fromEl = document.getElementById('planDateFrom');
        const toEl   = document.getElementById('planDateTo');
        if (fromEl) fromEl.value = range.from;
        if (toEl)   toEl.value   = range.to;
      });
    });
    const firstSection = document.getElementById('produtos');
    if (firstSection) firstSection.classList.add('active');
    initNavigation();
    appInitialized = true;
  }

  renderAll();
}

(async () => {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  buscaNaTabela('buscaFichas', elements.recipeProductsTable, 0);
  buscaNaTabela('buscaProdutos', elements.productsTable, 1);
  tornarPesquisavel(elements.purchaseProduct, 'Digite o nome do insumo');
  tornarPesquisavel(elements.saleClient, 'Digite o nome do cliente');
  tornarPesquisavel(elements.saleProduct, 'Digite o nome do produto');
  document.getElementById('loginForm').addEventListener('submit', handleLogin);
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('refreshDataBtn').addEventListener('click', refreshData);
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    showApp();
    await initialize();
  } else {
    showLogin();
  }
})();
