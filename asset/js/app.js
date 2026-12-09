let allProducts = [];
let dynamicSlides = [];
let currentCategory = 'All';
let searchQuery = '';
let currentSlide = 0;
let slideInterval = null;
let cart = JSON.parse(localStorage.getItem('jayphone_cart')) || [];

// State untuk Modal Detail Produk
let activeDetailProduct = null;
let selectedColorHex = '#1d1d1f';
let selectedColorName = 'Space Black';
let selectedVariantLabel = 'Standar';
let selectedVariantExtraPrice = 0;

function formatRupiah(num) {
    return 'Rp ' + Number(num).toLocaleString('id-ID');
}

// --- BANGUN SLIDE IKLAN OTOMATIS DARI PRODUK TERBARU ADMIN ---
function buildHeroSlidesFromProducts(products) {
    if (!products || products.length === 0) {
        dynamicSlides = HERO_SLIDES.map(s => ({ ...s, productId: null }));
        return;
    }

    const latestProducts = products.slice(0, 5);
    dynamicSlides = latestProducts.map((prod, index) => ({
        productId: prod.id,
        badge: index === 0
            ? `Rilis Terbaru • ${prod.category}`
            : (prod.badge || `Penawaran ${prod.category}`),
        title: `${prod.name}.`,
        subtitle: `${prod.tagline || 'Produk resmi JayPhone bergaransi penuh.'} Harga resmi mulai ${formatRupiah(prod.price)}.`,
        ctaText: prod.stock > 0 ? 'Lihat Spesifikasi' : 'Lihat Detail',
        filterCategory: prod.category,
        image: prod.image
    }));
}

function renderHero() {
    const slides = dynamicSlides.length > 0 ? dynamicSlides : HERO_SLIDES;
    if (currentSlide >= slides.length) currentSlide = 0;

    const slide = slides[currentSlide];
    document.getElementById('heroBadge').textContent = slide.badge;
    document.getElementById('heroTitle').textContent = slide.title;
    document.getElementById('heroSubtitle').textContent = slide.subtitle;
    document.getElementById('heroImage').src = slide.image;

    const cta = document.getElementById('heroCta');
    cta.querySelector('span').textContent = slide.ctaText;
    cta.onclick = () => {
        if (slide.productId) {
            openProductDetailModal(slide.productId);
            return;
        }
        filterCategory(slide.filterCategory);
        document.getElementById('catalogSection').scrollIntoView({ behavior: 'smooth' });
    };

    const dotsContainer = document.getElementById('sliderDots');
    dotsContainer.innerHTML = slides.map((_, idx) => `
        <button onclick="goToSlide(${idx})" aria-label="Slide ${idx + 1}" class="h-2 rounded-full transition-all ${idx === currentSlide ? 'w-6 bg-white' : 'w-2 bg-white/40'}"></button>
    `).join('');
}

function startAutoSlide() {
    if (slideInterval) clearInterval(slideInterval);
    slideInterval = setInterval(() => nextSlide(false), 5000);
}

function nextSlide(resetTimer = true) {
    const total = dynamicSlides.length > 0 ? dynamicSlides.length : HERO_SLIDES.length;
    currentSlide = (currentSlide + 1) % total;
    renderHero();
    if (resetTimer) startAutoSlide();
}

function prevSlide() {
    const total = dynamicSlides.length > 0 ? dynamicSlides.length : HERO_SLIDES.length;
    currentSlide = (currentSlide - 1 + total) % total;
    renderHero();
    startAutoSlide();
}

function goToSlide(idx) {
    currentSlide = idx;
    renderHero();
    startAutoSlide();
}

// --- AMBIL PRODUK DARI SUPABASE ---
async function loadProductsFromSupabase(isRealtimeUpdate = false) {
    const grid = document.getElementById('productGrid');
    if (!isRealtimeUpdate) {
        grid.innerHTML = `<div class="col-span-full text-center py-12 text-sm text-gray-500">Memuat katalog & promo terbaru JayPhone...</div>`;
    }

    const { data, error } = await window.jaySupabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

    if (error || !data) {
        allProducts = FALLBACK_PRODUCTS;
    } else {
        allProducts = data;
    }

    buildHeroSlidesFromProducts(allProducts);
    if (isRealtimeUpdate) currentSlide = 0;
    renderHero();
    startAutoSlide();
    renderProducts();
}

function filterCategory(cat) {
    currentCategory = cat;
    document.getElementById('catalogTitle').textContent = cat === 'All' ? 'Katalog Produk JayPhone' : `Kategori: ${cat}`;
    renderProducts();
}

function handleSearch(val) {
    searchQuery = val.toLowerCase().trim();
    renderProducts();
}

function renderProducts() {
    const filtered = allProducts.filter(p => {
        const matchCat = currentCategory === 'All'
            ? true
            : currentCategory === 'Promo'
                ? p.promo === true
                : p.category.toLowerCase() === currentCategory.toLowerCase();
        const matchSearch = p.name.toLowerCase().includes(searchQuery) || (p.tagline || '').toLowerCase().includes(searchQuery);
        return matchCat && matchSearch;
    });

    document.getElementById('productCount').textContent = `${filtered.length} Produk Tersedia`;
    const grid = document.getElementById('productGrid');

    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full text-center py-12 text-gray-500">Produk tidak ditemukan. Coba kata kunci lain.</div>`;
        return;
    }

    grid.innerHTML = filtered.map(item => `
        <div onclick="openProductDetailModal('${item.id}')" class="cursor-pointer bg-white rounded-3xl border border-gray-200/80 p-6 flex flex-col justify-between hover:shadow-lg hover:border-blue-300 transition group">
            <div>
                <div class="flex items-center justify-between mb-4">
                    <span class="text-[11px] font-semibold px-2.5 py-1 rounded-full ${item.promo ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-600'}">
                        ${item.badge || 'Resmi'}
                    </span>
                    <span class="text-xs text-gray-400">Stok: ${item.stock}</span>
                </div>
                <div class="aspect-square rounded-2xl bg-gray-50 overflow-hidden mb-5 relative">
                    <img src="${item.image}" alt="${item.name}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500">
                    <span class="absolute bottom-2.5 right-2.5 bg-white/90 backdrop-blur text-[#1d1d1f] text-[10px] font-bold px-2.5 py-1 rounded-full shadow-2xs opacity-0 group-hover:opacity-100 transition">
                        Detail Spesifikasi
                    </span>
                </div>
                <div class="flex items-center gap-1.5 mb-3">
                    ${(item.colors || ['#1d1d1f']).map(c => `<span class="w-3.5 h-3.5 rounded-full border border-gray-300" style="background:${c}"></span>`).join('')}
                </div>
                <h3 class="text-lg font-bold text-[#1d1d1f] group-hover:text-blue-600 transition">${item.name}</h3>
                <p class="text-xs text-gray-500 mt-1 line-clamp-2">${item.tagline || ''}</p>
            </div>
            <div class="pt-5 mt-5 border-t border-gray-100 flex items-center justify-between gap-2">
                <div>
                    <p class="text-[11px] text-gray-400">Mulai Dari</p>
                    <p class="text-base font-bold text-[#1d1d1f]">${formatRupiah(item.price)}</p>
                </div>
                <button onclick="event.stopPropagation(); openProductDetailModal('${item.id}')"
                    class="px-4 py-2.5 ${item.stock <= 0 ? 'bg-gray-200 text-gray-500' : 'bg-[#1d1d1f] hover:bg-blue-600 text-white'} text-xs font-semibold rounded-full transition">
                    ${item.stock <= 0 ? 'Stok Habis' : 'Pilih Varian'}
                </button>
            </div>
        </div>
    `).join('');
}

// =========================================================
// MODAL DETAIL SPESIFIKASI & PILIHAN VARIAN/WARNA
// =========================================================
function getColorHumanName(hex) {
    const map = {
        '#1d1d1f': 'Space Black / Titanium Hitam',
        '#2c2c2e': 'Graphite / Midnight',
        '#e3e4e5': 'Silver / Natural Titanium',
        '#f5e5d8': 'Desert Titanium / Starlight',
        '#d7c9b8': 'Natural Titanium',
        '#f4d03f': 'Gold Edition',
        '#ffffff': 'Pure White',
        '#2563eb': 'Pacific Blue',
        '#16a34a': 'Alpine Green'
    };
    return map[(hex || '').toLowerCase()] || `Varian Warna (${hex})`;
}

function getCategorySpecsAndVariants(product) {
    const cat = (product.category || '').toLowerCase();

    if (cat === 'iphone') {
        return {
            specs: [
                { label: 'Layar', value: 'Super Retina XDR OLED ProMotion 120Hz' },
                { label: 'Chipset', value: 'Apple Silicon Bionic / Pro Series' },
                { label: 'Kamera', value: 'Pro Camera System 48MP + Dolby Vision' },
                { label: 'Konektivitas', value: '5G Dual eSIM / Nano-SIM Resmi' }
            ],
            variants: [
                { label: '128 GB', extra: 0 },
                { label: '256 GB', extra: 2000000 },
                { label: '512 GB', extra: 4500000 }
            ]
        };
    }

    if (cat === 'mac') {
        return {
            specs: [
                { label: 'Prosesor', value: 'Apple M-Series Neural Engine' },
                { label: 'Layar', value: 'Liquid Retina XDR True Tone' },
                { label: 'Baterai', value: 'Hingga 18–22 Jam Pemakaian' },
                { label: 'Sistem', value: 'macOS Resmi + MagSafe Charging' }
            ],
            variants: [
                { label: '16GB / 256GB', extra: 0 },
                { label: '16GB / 512GB', extra: 3000000 },
                { label: '24GB / 1TB', extra: 6500000 }
            ]
        };
    }

    if (cat === 'ipad') {
        return {
            specs: [
                { label: 'Layar', value: 'Liquid Retina Anti-Reflective' },
                { label: 'Chipset', value: 'Apple M-Series / A-Series Chip' },
                { label: 'Dukungan', value: 'Apple Pencil Pro & Magic Keyboard' },
                { label: 'Kamera', value: '12MP Ultra Wide Center Stage' }
            ],
            variants: [
                { label: '128GB Wi-Fi', extra: 0 },
                { label: '256GB Wi-Fi', extra: 1800000 },
                { label: '256GB Wi-Fi + Cell', extra: 3500000 }
            ]
        };
    }

    if (cat === 'watch') {
        return {
            specs: [
                { label: 'Casing', value: 'Titanium / Aerospace Aluminum' },
                { label: 'Kesehatan', value: 'Sensor ECG, Detak Jantung & Oksigen' },
                { label: 'Ketahanan', value: 'Tahan Air 50m–100m & Debu IP6X' },
                { label: 'Baterai', value: 'Hingga 36 Jam + Fast Charge' }
            ],
            variants: [
                { label: '41mm / 42mm GPS', extra: 0 },
                { label: '45mm / 46mm GPS', extra: 750000 },
                { label: '49mm GPS + Cellular', extra: 2500000 }
            ]
        };
    }

    return {
        specs: [
            { label: 'Keaslian', value: '100% Original Apple / MFi Certified' },
            { label: 'Kompatibilitas', value: 'Ekosistem iPhone, iPad & Mac' },
            { label: 'Garansi', value: 'Garansi Resmi JayPhone Indonesia' },
            { label: 'Kemasan', value: 'Segel Resmi Green Peel Box' }
        ],
        variants: [
            { label: 'Standard Box', extra: 0 }
        ]
    };
}

function openProductDetailModal(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;

    activeDetailProduct = product;
    const colors = (product.colors && product.colors.length > 0) ? product.colors : ['#1d1d1f', '#e3e4e5'];
    const { specs, variants } = getCategorySpecsAndVariants(product);

    selectedColorHex = colors[0];
    selectedColorName = getColorHumanName(colors[0]);
    selectedVariantLabel = variants[0].label;
    selectedVariantExtraPrice = variants[0].extra;

    document.getElementById('detailBadge').textContent = product.badge || 'Resmi JayPhone';
    document.getElementById('detailStock').textContent = `Stok Tersedia: ${product.stock} Unit`;
    document.getElementById('detailImage').src = product.image;
    document.getElementById('detailCategory').textContent = product.category;
    document.getElementById('detailName').textContent = product.name;
    document.getElementById('detailTagline').textContent = product.tagline || 'Produk resmi bergaransi penuh JayPhone Indonesia.';

    // Render Grid Spesifikasi 2x2
    document.getElementById('detailSpecsGrid').innerHTML = specs.map(s => `
        <div class="bg-white p-2.5 rounded-xl border border-gray-200/70">
            <p class="text-[10px] uppercase font-bold text-gray-400">${s.label}</p>
            <p class="font-semibold text-[#1d1d1f] mt-0.5 leading-snug">${s.value}</p>
        </div>
    `).join('');

    // Render Pilihan Warna
    document.getElementById('selectedColorLabel').textContent = selectedColorName;
    document.getElementById('detailColorOptions').innerHTML = colors.map((hex, idx) => `
        <button type="button" onclick="selectDetailColor('${hex}', this)"
            class="color-opt-btn w-8 h-8 rounded-full border-2 ${idx === 0 ? 'border-blue-600 ring-2 ring-blue-200' : 'border-gray-300'} transition"
            style="background:${hex}" title="${getColorHumanName(hex)}"></button>
    `).join('');

    // Render Pilihan Kapasitas / Varian
    const storageWrap = document.getElementById('detailStorageWrapper');
    if (variants.length <= 1) {
        storageWrap.classList.add('hidden');
    } else {
        storageWrap.classList.remove('hidden');
        document.getElementById('detailStorageOptions').innerHTML = variants.map((v, idx) => `
            <button type="button" onclick="selectDetailVariant('${v.label}', ${v.extra}, this)"
                class="variant-opt-btn py-2 px-2.5 rounded-xl border-2 text-xs font-bold transition ${
                    idx === 0 ? 'border-blue-600 bg-blue-50/50 text-blue-700' : 'border-gray-200 text-gray-700 hover:border-gray-300'
                }">
                ${v.label}
            </button>
        `).join('');
    }

    updateDetailModalPriceAndButton();
    document.getElementById('productDetailModal').classList.remove('hidden');
}

function selectDetailColor(hex, btnEl) {
    selectedColorHex = hex;
    selectedColorName = getColorHumanName(hex);
    document.getElementById('selectedColorLabel').textContent = selectedColorName;

    document.querySelectorAll('.color-opt-btn').forEach(b => {
        b.className = 'color-opt-btn w-8 h-8 rounded-full border-2 border-gray-300 transition';
    });
    btnEl.className = 'color-opt-btn w-8 h-8 rounded-full border-2 border-blue-600 ring-2 ring-blue-200 transition';
}

function selectDetailVariant(label, extraPrice, btnEl) {
    selectedVariantLabel = label;
    selectedVariantExtraPrice = Number(extraPrice);

    document.querySelectorAll('.variant-opt-btn').forEach(b => {
        b.className = 'variant-opt-btn py-2 px-2.5 rounded-xl border-2 border-gray-200 text-gray-700 hover:border-gray-300 text-xs font-bold transition';
    });
    btnEl.className = 'variant-opt-btn py-2 px-2.5 rounded-xl border-2 border-blue-600 bg-blue-50/50 text-blue-700 text-xs font-bold transition';

    updateDetailModalPriceAndButton();
}

function updateDetailModalPriceAndButton() {
    if (!activeDetailProduct) return;
    const totalVariantPrice = Number(activeDetailProduct.price) + selectedVariantExtraPrice;
    document.getElementById('detailPrice').textContent = formatRupiah(totalVariantPrice);

    const addBtn = document.getElementById('detailAddToCartBtn');
    if (activeDetailProduct.stock <= 0) {
        addBtn.disabled = true;
        addBtn.className = 'px-6 py-3 bg-gray-300 text-gray-600 text-xs font-bold rounded-full cursor-not-allowed inline-flex items-center gap-2';
        addBtn.innerHTML = `<span>Stok Habis</span>`;
    } else {
        addBtn.disabled = false;
        addBtn.className = 'px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-full transition inline-flex items-center gap-2 shadow-sm';
        addBtn.innerHTML = `<span class="material-symbols-outlined text-[18px]">add_shopping_cart</span><span>Tambah ke Keranjang</span>`;
        addBtn.onclick = () => {
            const variantDesc = selectedVariantLabel !== 'Standar'
                ? `${activeDetailProduct.name} (${selectedVariantLabel} • ${selectedColorName})`
                : `${activeDetailProduct.name} (${selectedColorName})`;

            addConfiguredProductToCart(activeDetailProduct.id, variantDesc, totalVariantPrice, activeDetailProduct.image);
            closeProductDetailModal();
        };
    }
}

function closeProductDetailModal() {
    document.getElementById('productDetailModal').classList.add('hidden');
}

// --- KERANJANG BELANJA ---
function addConfiguredProductToCart(productId, displayName, unitPrice, imageUrl) {
    const cartKey = `${productId}__${displayName}`;
    const existing = cart.find(c => (c.cartKey || c.id) === cartKey);

    if (existing) {
        existing.qty += 1;
    } else {
        cart.push({
            id: productId,
            cartKey: cartKey,
            name: displayName,
            price: Number(unitPrice),
            image: imageUrl,
            qty: 1
        });
    }
    saveCart();
    updateCartUI();
    toggleCartDrawer(true);
}

function updateQty(keyOrId, delta) {
    const idx = cart.findIndex(c => (c.cartKey || c.id) === keyOrId);
    if (idx === -1) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    saveCart();
    updateCartUI();
}

function saveCart() {
    localStorage.setItem('jayphone_cart', JSON.stringify(cart));
}

function updateCartUI() {
    const badge = document.getElementById('cartBadge');
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    if (totalQty > 0) {
        badge.textContent = totalQty;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }

    const container = document.getElementById('cartItemsContainer');
    const checkoutBtn = document.getElementById('checkoutBtn');

    if (cart.length === 0) {
        container.innerHTML = `<p class="text-center text-sm text-gray-500 py-12">Keranjang belanja JayPhone Anda masih kosong.</p>`;
        document.getElementById('cartTotal').textContent = 'Rp 0';
        checkoutBtn.classList.add('pointer-events-none', 'opacity-50');
        return;
    }

    checkoutBtn.classList.remove('pointer-events-none', 'opacity-50');
    let total = 0;
    container.innerHTML = cart.map(item => {
        total += item.price * item.qty;
        const itemKey = (item.cartKey || item.id).replace(/'/g, "\\'");
        return `
            <div class="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl">
                <img src="${item.image}" class="w-16 h-16 rounded-xl object-cover bg-white">
                <div class="flex-1 min-w-0">
                    <h4 class="text-xs font-bold leading-snug">${item.name}</h4>
                    <p class="text-xs text-blue-600 font-semibold mt-0.5">${formatRupiah(item.price)}</p>
                    <div class="flex items-center gap-2 mt-2">
                        <button onclick="updateQty('${itemKey}', -1)" class="w-6 h-6 rounded-full bg-white border text-xs font-bold">-</button>
                        <span class="text-xs font-semibold">${item.qty}</span>
                        <button onclick="updateQty('${itemKey}', 1)" class="w-6 h-6 rounded-full bg-white border text-xs font-bold">+</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    document.getElementById('cartTotal').textContent = formatRupiah(total);
}

function toggleCartDrawer(forceOpen = null) {
    const drawer = document.getElementById('cartDrawer');
    if (forceOpen === true) drawer.classList.remove('hidden');
    else if (forceOpen === false) drawer.classList.add('hidden');
    else drawer.classList.toggle('hidden');
}

// =========================================================
// SISTEM PELACAKAN PESANAN OTOMATIS (USER ORDER TRACKER)
// =========================================================
function getStepIndexFromStatus(status) {
    if (status.includes('Selesai')) return 4;
    if (status.includes('Pengiriman')) return 3;
    if (status.includes('Dikemas')) return 2;
    return 1;
}

function renderOrderCards(orders) {
    const container = document.getElementById('myOrdersListContainer');
    if (!orders || orders.length === 0) {
        container.innerHTML = `<p class="text-center text-sm text-gray-500 py-10">Belum ada riwayat pesanan ditemukan.</p>`;
        return;
    }

    const steps = [
        { label: 'Verifikasi', icon: 'receipt_long' },
        { label: 'Dikemas', icon: 'inventory_2' },
        { label: 'Diantar', icon: 'local_shipping' },
        { label: 'Selesai', icon: 'check_circle' }
    ];

    container.innerHTML = orders.map(o => {
        const activeStep = getStepIndexFromStatus(o.status || '');
        const itemsText = (o.items || []).map(i => `${i.name} (x${i.qty})`).join(', ');

        return `
            <div class="border border-gray-200 rounded-2xl p-5 space-y-4 bg-white shadow-2xs">
                <div class="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
                    <div>
                        <span class="text-xs font-bold text-blue-600">${o.id}</span>
                        <span class="text-xs text-gray-400"> • ${new Date(o.created_at).toLocaleString('id-ID')}</span>
                        <p class="text-sm font-bold text-[#1d1d1f] mt-0.5">${itemsText}</p>
                    </div>
                    <div class="text-right">
                        <span class="inline-block text-[11px] font-bold px-3 py-1 rounded-full ${
                            activeStep === 4 ? 'bg-emerald-100 text-emerald-800' :
                            activeStep === 3 ? 'bg-blue-100 text-blue-800' :
                            activeStep === 2 ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-50 text-amber-700'
                        }">${o.status}</span>
                        <p class="text-xs font-bold text-gray-700 mt-1">${formatRupiah(o.total_amount)}</p>
                    </div>
                </div>

                <div class="grid grid-cols-4 gap-2 pt-1">
                    ${steps.map((st, idx) => {
                        const stepNum = idx + 1;
                        const isDone = stepNum <= activeStep;
                        return `
                            <div class="text-center space-y-1.5">
                                <div class="w-9 h-9 mx-auto rounded-full flex items-center justify-center transition ${
                                    isDone ? 'bg-blue-600 text-white shadow-xs' : 'bg-gray-100 text-gray-400'
                                }">
                                    <span class="material-symbols-outlined text-[18px]">${st.icon}</span>
                                </div>
                                <p class="text-[11px] font-semibold ${isDone ? 'text-[#1d1d1f]' : 'text-gray-400'}">${st.label}</p>
                            </div>
                        `;
                    }).join('')}
                </div>

                <div class="bg-gray-50 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-gray-600">
                    <span class="material-symbols-outlined text-[16px] text-blue-600">info</span>
                    <span><strong>Info Pengiriman:</strong> ${o.tracking_info || 'Menunggu proses gudang JayPhone'}</span>
                </div>
            </div>
        `;
    }).join('');
}

async function openMyOrdersModal() {
    document.getElementById('myOrdersModal').classList.remove('hidden');
    document.getElementById('orderUpdateDot')?.classList.add('hidden');

    const currentUser = JSON.parse(localStorage.getItem('jayphone_current_user'));
    const container = document.getElementById('myOrdersListContainer');

    if (currentUser) {
        container.innerHTML = `<p class="text-center text-xs text-gray-500 py-8">Memuat status pesanan akun ${currentUser.name}...</p>`;
        const { data } = await window.jaySupabase
            .from('orders')
            .select('*')
            .eq('user_email', currentUser.email)
            .order('created_at', { ascending: false });
        renderOrderCards(data || []);
    } else {
        container.innerHTML = `<p class="text-center text-xs text-gray-500 py-8">Silakan <strong>Masuk Akun</strong> untuk melihat riwayat pesanan otomatis, atau ketik <strong>ID Pesanan / Nomor WhatsApp</strong> di kolom atas.</p>`;
    }
}

async function searchGuestOrders() {
    const keyword = document.getElementById('guestOrderSearchInput').value.trim();
    if (!keyword) return;

    const container = document.getElementById('myOrdersListContainer');
    container.innerHTML = `<p class="text-center text-xs text-gray-500 py-8">Mencari pesanan "${keyword}"...</p>`;

    const { data } = await window.jaySupabase
        .from('orders')
        .select('*')
        .or(`id.eq.${keyword.toUpperCase()},phone.eq.${keyword}`)
        .order('created_at', { ascending: false });

    renderOrderCards(data || []);
}

function closeMyOrdersModal() {
    document.getElementById('myOrdersModal').classList.add('hidden');
}

function subscribeRealtimeUpdates() {
    if (!window.jaySupabase) return;

    window.jaySupabase
        .channel('jayphone-live-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
            loadProductsFromSupabase(true);
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, (payload) => {
            const currentUser = JSON.parse(localStorage.getItem('jayphone_current_user'));
            const modalOpen = !document.getElementById('myOrdersModal').classList.contains('hidden');

            if (currentUser && payload.new && payload.new.user_email === currentUser.email) {
                document.getElementById('orderUpdateDot')?.classList.remove('hidden');
                if (modalOpen) openMyOrdersModal();
            } else if (modalOpen) {
                searchGuestOrders();
            }
        })
        .subscribe();
}

document.addEventListener('DOMContentLoaded', () => {
    renderHero();
    loadProductsFromSupabase();
    updateCartUI();
    subscribeRealtimeUpdates();
});