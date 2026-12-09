const session = JSON.parse(localStorage.getItem('jayphone_admin_session'));
if (!session) {
    window.location.href = 'login.html';
}

document.getElementById('adminWelcome').textContent = `Masuk sebagai: ${session.name} (@${session.username} • ${session.role})`;

let adminProducts = [];
let adminVouchers = [];
let adminOrders = [];
let adminLogs = [];

const ORDER_STATUS_OPTIONS = [
    'Menunggu Verifikasi Pembayaran',
    'Lunas • Sedang Dikemas',
    'Dalam Pengiriman (Diantar)',
    'Selesai Diterima'
];

async function loadAdminDashboardData() {
    const { data: prodData } = await window.jaySupabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
    adminProducts = prodData || [];

    const { data: vouchData } = await window.jaySupabase
        .from('vouchers')
        .select('*')
        .order('created_at', { ascending: false });
    adminVouchers = vouchData || [];

    const { data: ordData } = await window.jaySupabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
    adminOrders = ordData || [];

    const { data: logData } = await window.jaySupabase
        .from('login_logs')
        .select('*')
        .order('login_time', { ascending: false })
        .limit(30);
    adminLogs = logData || [];

    renderAdminUI();
}

function getStatusBadgeClass(status) {
    if (status.includes('Selesai')) return 'bg-emerald-100 text-emerald-800';
    if (status.includes('Pengiriman')) return 'bg-blue-100 text-blue-800';
    if (status.includes('Dikemas')) return 'bg-indigo-100 text-indigo-800';
    return 'bg-amber-50 text-amber-700';
}

function renderAdminUI() {
    const totalRevenue = adminOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
    document.getElementById('statTotalModels').textContent = adminProducts.length + ' Model';
    document.getElementById('statTotalStock').textContent = adminProducts.reduce((s, p) => s + Number(p.stock || 0), 0) + ' Unit';
    document.getElementById('statTotalOrders').textContent = `${adminOrders.length} Order`;
    document.getElementById('statTotalRevenue').textContent = 'Rp ' + totalRevenue.toLocaleString('id-ID');

    // 1. Tabel Produk
    const tbody = document.getElementById('adminProductTable');
    tbody.innerHTML = adminProducts.map(p => `
        <tr>
            <td class="px-5 py-3.5 font-semibold flex items-center gap-3">
                <img src="${p.image}" class="w-10 h-10 rounded-lg object-cover bg-gray-100">
                <span>${p.name}</span>
            </td>
            <td class="px-5 py-3.5">${p.category}</td>
            <td class="px-5 py-3.5">Rp ${Number(p.price).toLocaleString('id-ID')}</td>
            <td class="px-5 py-3.5 font-semibold">${p.stock}</td>
            <td class="px-5 py-3.5 text-right">
                <button onclick="deleteProduct('${p.id}')" class="text-red-600 hover:underline text-xs font-semibold">Hapus</button>
            </td>
        </tr>
    `).join('');

    // 2. Tabel Kode Voucher & Masa Berlaku
    const vTable = document.getElementById('adminVoucherTable');
    if (vTable) {
        const now = new Date();
        vTable.innerHTML = adminVouchers.length === 0
            ? `<tr><td colspan="5" class="px-5 py-6 text-center text-gray-500">Belum ada kode voucher yang dibuat.</td></tr>`
            : adminVouchers.map(v => {
                const expDate = new Date(v.expires_at);
                const isExpired = expDate < now;
                return `
                    <tr>
                        <td class="px-5 py-3.5 font-mono font-bold text-blue-700">${v.code}</td>
                        <td class="px-5 py-3.5 font-bold">${v.discount_percent}%</td>
                        <td class="px-5 py-3.5 text-xs text-gray-600">${expDate.toLocaleString('id-ID')}</td>
                        <td class="px-5 py-3.5">
                            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                isExpired ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                            }">
                                ${isExpired ? 'Kadaluarsa' : 'Aktif'}
                            </span>
                        </td>
                        <td class="px-5 py-3.5 text-right">
                            <button onclick="deleteVoucher('${v.id}')" class="text-red-600 hover:underline text-xs font-semibold">Hapus</button>
                        </td>
                    </tr>
                `;
            }).join('');
    }

    // 3. Daftar Pesanan Masuk
    const orderList = document.getElementById('adminOrderList');
    orderList.innerHTML = adminOrders.length === 0
        ? `<p class="p-6 text-sm text-gray-500">Belum ada pesanan masuk dari etalase.</p>`
        : adminOrders.map(o => `
            <div class="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div class="space-y-1 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-bold text-blue-600">${o.id}</span>
                        <span class="text-xs text-gray-400">• ${new Date(o.created_at).toLocaleString('id-ID')}</span>
                        <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getStatusBadgeClass(o.status)}">
                            ${o.status}
                        </span>
                        ${o.voucher_code ? `<span class="text-[11px] bg-purple-50 text-purple-700 font-bold px-2 py-0.5 rounded-full">Voucher: ${o.voucher_code} (-Rp ${Number(o.discount_amount || 0).toLocaleString('id-ID')})</span>` : ''}
                    </div>
                    <p class="font-bold text-sm">${o.customer_name} (${o.phone}) — <span class="text-blue-700">Rp ${Number(o.total_amount).toLocaleString('id-ID')}</span></p>
                    <p class="text-xs text-gray-600">Metode: <strong>${o.payment_method}</strong> | Cabang: ${o.branch}</p>
                    <p class="text-xs text-gray-400">Alamat: ${o.address}</p>
                </div>

                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    ${o.payment_proof ? `
                        <button onclick="viewPaymentProof('${o.id}')" class="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-[#1d1d1f] text-xs font-semibold rounded-xl transition">
                            Bukti Bayar
                        </button>
                    ` : ''}

                    <input type="text" id="track-${o.id}" value="${o.tracking_info || ''}" placeholder="Info Kurir / No. Resi"
                        class="px-3 py-2 border border-gray-300 rounded-xl text-xs w-full sm:w-44 focus:border-blue-600 outline-none">

                    <select id="status-${o.id}" class="px-3 py-2 border border-gray-300 rounded-xl text-xs font-semibold bg-white focus:border-blue-600 outline-none">
                        ${ORDER_STATUS_OPTIONS.map(st => `
                            <option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>
                        `).join('')}
                    </select>

                    <button onclick="updateOrderStatus('${o.id}')" class="px-3.5 py-2 bg-[#1d1d1f] hover:bg-blue-600 text-white text-xs font-semibold rounded-xl transition">
                        Update
                    </button>
                </div>
            </div>
        `).join('');

    // 4. Tabel Riwayat Login
    const logTable = document.getElementById('adminLoginLogTable');
    if (logTable) {
        logTable.innerHTML = adminLogs.map(l => `
            <tr>
                <td class="px-5 py-3 font-medium">${l.account_identifier}</td>
                <td class="px-5 py-3">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${l.account_type === 'admin' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'}">
                        ${l.account_type.toUpperCase()}
                    </span>
                </td>
                <td class="px-5 py-3 text-gray-600">${l.role_detail || '-'}</td>
                <td class="px-5 py-3 text-gray-500 text-xs">${new Date(l.login_time).toLocaleString('id-ID')}</td>
            </tr>
        `).join('');
    }
}

// --- CRUD KODE VOUCHER ---
async function addVoucher(e) {
    e.preventDefault();
    const code = document.getElementById('vCode').value.trim().toUpperCase();
    const discountPercent = Number(document.getElementById('vPercent').value);
    const expiryInput = document.getElementById('vExpiry').value;

    if (!code || discountPercent <= 0 || discountPercent > 100 || !expiryInput) {
        return alert('Lengkapi kode, persentase diskon (1-100%), dan masa berlaku.');
    }

    const expiresAtISO = new Date(expiryInput).toISOString();

    const { error } = await window.jaySupabase.from('vouchers').insert([
        {
            code: code,
            discount_percent: discountPercent,
            expires_at: expiresAtISO,
            is_active: true
        }
    ]);

    if (error) {
        return alert('Gagal membuat voucher (pastikan kode belum pernah dipakai): ' + error.message);
    }

    e.target.reset();
    loadAdminDashboardData();
}

async function deleteVoucher(id) {
    if (!confirm('Hapus kode voucher ini?')) return;
    const { error } = await window.jaySupabase.from('vouchers').delete().eq('id', id);
    if (error) return alert('Gagal menghapus voucher: ' + error.message);
    loadAdminDashboardData();
}

async function updateOrderStatus(orderId) {
    const newStatus = document.getElementById(`status-${orderId}`).value;
    const newTrack = document.getElementById(`track-${orderId}`).value.trim() || 'Sedang diproses oleh JayPhone';

    const { error } = await window.jaySupabase
        .from('orders')
        .update({ status: newStatus, tracking_info: newTrack })
        .eq('id', orderId);

    if (error) return alert('Gagal memperbarui status pesanan: ' + error.message);
    alert(`Status pesanan ${orderId} berhasil diperbarui ke "${newStatus}"!`);
    loadAdminDashboardData();
}

function viewPaymentProof(orderId) {
    const order = adminOrders.find(o => o.id === orderId);
    if (!order || !order.payment_proof) return alert('Bukti bayar tidak tersedia.');

    const win = window.open('', '_blank', 'width=520,height=680');
    win.document.write(`
        <html>
            <head><title>Bukti Pembayaran ${order.id}</title></head>
            <body style="font-family:sans-serif;text-align:center;padding:24px;background:#f5f5f7;">
                <h3 style="margin-bottom:4px;">Bukti Pembayaran ${order.id}</h3>
                <p style="font-size:13px;color:#555;margin-top:0;">${order.customer_name} • Rp ${Number(order.total_amount).toLocaleString('id-ID')}</p>
                <img src="${order.payment_proof}" style="max-width:100%;border-radius:12px;border:1px solid #ddd;box-shadow:0 4px 12px rgba(0,0,0,0.08);" />
            </body>
        </html>
    `);
}

async function addProduct(e) {
    e.preventDefault();
    const newProd = {
        id: 'jp-' + Date.now(),
        name: document.getElementById('pName').value.trim(),
        category: document.getElementById('pCat').value,
        price: Number(document.getElementById('pPrice').value),
        stock: Number(document.getElementById('pStock').value),
        image: document.getElementById('pImage').value.trim(),
        tagline: document.getElementById('pTagline').value.trim(),
        promo: true,
        badge: 'Baru di JayPhone',
        colors: ['#1d1d1f', '#e3e4e5']
    };

    const { error } = await window.jaySupabase.from('products').insert([newProd]);
    if (error) return alert('Gagal menyimpan produk: ' + error.message);

    e.target.reset();
    loadAdminDashboardData();
}

async function deleteProduct(id) {
    if (!confirm('Hapus produk ini dari database JayPhone?')) return;
    const { error } = await window.jaySupabase.from('products').delete().eq('id', id);
    if (error) return alert('Gagal menghapus: ' + error.message);
    loadAdminDashboardData();
}

function switchTab(tab) {
    ['products', 'vouchers', 'orders', 'logs'].forEach(t => {
        const isCurrent = t === tab;
        const sec = document.getElementById('section' + t.charAt(0).toUpperCase() + t.slice(1));
        const btn = document.getElementById('tabBtn' + t.charAt(0).toUpperCase() + t.slice(1));
        if (sec) sec.classList.toggle('hidden', !isCurrent);
        if (btn) {
            btn.className = isCurrent
                ? 'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium'
                : 'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-gray-400 hover:bg-white/10 hover:text-white transition';
        }
    });
}

function logoutAdmin() {
    localStorage.removeItem('jayphone_admin_session');
    window.location.href = 'login.html';
}

document.addEventListener('DOMContentLoaded', loadAdminDashboardData);