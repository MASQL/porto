function openAuthModal(defaultType = 'select') {
    const modal = document.getElementById('authModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    switchAuthView(defaultType);
}

function closeAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.classList.add('hidden');
    clearAuthMessages();
}

function switchAuthView(view) {
    clearAuthMessages();
    ['viewSelectType', 'viewUserAuth', 'viewAdminAuth'].forEach(v => {
        const el = document.getElementById(v);
        if (el) el.classList.add('hidden');
    });

    if (view === 'select') {
        document.getElementById('viewSelectType')?.classList.remove('hidden');
    } else if (view === 'user') {
        document.getElementById('viewUserAuth')?.classList.remove('hidden');
        switchUserTab('login');
    } else if (view === 'admin') {
        document.getElementById('viewAdminAuth')?.classList.remove('hidden');
    }
}

function switchUserTab(tab) {
    clearAuthMessages();
    const isLogin = tab === 'login';
    document.getElementById('formUserLogin')?.classList.toggle('hidden', !isLogin);
    document.getElementById('formUserRegister')?.classList.toggle('hidden', isLogin);

    const btnLogin = document.getElementById('tabUserLogin');
    const btnReg = document.getElementById('tabUserRegister');
    if (btnLogin && btnReg) {
        btnLogin.className = isLogin
            ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-white text-[#1d1d1f] shadow-xs transition'
            : 'flex-1 py-2 text-xs font-semibold text-gray-500 hover:text-[#1d1d1f] transition';
        btnReg.className = !isLogin
            ? 'flex-1 py-2 text-xs font-bold rounded-lg bg-white text-[#1d1d1f] shadow-xs transition'
            : 'flex-1 py-2 text-xs font-semibold text-gray-500 hover:text-[#1d1d1f] transition';
    }
}

function showAuthMessage(text, isError = true) {
    const box = document.getElementById('authFeedback');
    if (!box) return;
    box.textContent = text;
    box.className = `p-3 rounded-xl text-xs font-medium ${
        isError ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    }`;
    box.classList.remove('hidden');
}

function clearAuthMessages() {
    const box = document.getElementById('authFeedback');
    if (box) box.classList.add('hidden');
}

// --- DAFTAR USER BARU KE SUPABASE (public.users) ---
async function handleUserRegister(e, redirectHome = false) {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPass').value;

    showAuthMessage('Mendaftarkan akun ke database...', false);

    // Cek apakah email sudah terdaftar
    const { data: existing } = await window.jaySupabase
        .from('users')
        .select('id')
        .eq('email', email)
        .maybeSingle();

    if (existing) {
        return showAuthMessage('Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.');
    }

    const { data: insertedUser, error } = await window.jaySupabase
        .from('users')
        .insert([{ full_name: name, email, phone, password }])
        .select()
        .single();

    if (error) {
        return showAuthMessage('Gagal mendaftar: ' + error.message);
    }

    const sessionUser = {
        id: insertedUser.id,
        name: insertedUser.full_name,
        email: insertedUser.email,
        phone: insertedUser.phone,
        role: 'user'
    };

    localStorage.setItem('jayphone_current_user', JSON.stringify(sessionUser));
    await recordLoginLog(email, 'user', 'Pelanggan Baru (Register)');

    showAuthMessage('Pendaftaran berhasil! Masuk otomatis...', false);
    setTimeout(() => {
        if (redirectHome) {
            window.location.href = '../index.html';
        } else {
            closeAuthModal();
            updateNavbarAuthUI();
        }
    }, 800);
}

// --- LOGIN USER KE SUPABASE (public.users) ---
async function handleUserLogin(e, redirectHome = false) {
    e.preventDefault();
    const email = document.getElementById('loginUserEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginUserPass').value;

    showAuthMessage('Memeriksa akun...', false);

    const { data: user, error } = await window.jaySupabase
        .from('users')
        .select('*')
        .eq('email', email)
        .eq('password', password)
        .maybeSingle();

    if (error || !user) {
        return showAuthMessage('Email atau kata sandi salah, atau akun belum terdaftar.');
    }

    const sessionUser = {
        id: user.id,
        name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: 'user'
    };

    localStorage.setItem('jayphone_current_user', JSON.stringify(sessionUser));
    await recordLoginLog(user.email, 'user', 'Pelanggan');

    showAuthMessage(`Selamat datang kembali, ${user.full_name}!`, false);
    setTimeout(() => {
        if (redirectHome) {
            window.location.href = '../index.html';
        } else {
            closeAuthModal();
            updateNavbarAuthUI();
        }
    }, 800);
}

function logoutUser() {
    localStorage.removeItem('jayphone_current_user');
    updateNavbarAuthUI();
    document.getElementById('userProfileDropdown')?.classList.add('hidden');
}

// --- LOGIN ADMIN KE SUPABASE (public.admins) ---
async function handleAdminPopupLogin(e) {
    e.preventDefault();
    const selectedRole = document.getElementById('popupAdminRole').value;
    const identifier = document.getElementById('popupAdminId').value.trim().toLowerCase();
    const password = document.getElementById('popupAdminPass').value;

    showAuthMessage('Memverifikasi kredensial admin...', false);

    // Cari berdasarkan username ('admin') atau email ('admin@jayphone.id')
    const { data: adminData, error } = await window.jaySupabase
        .from('admins')
        .select('*')
        .or(`username.eq.${identifier},email.eq.${identifier}`)
        .eq('password', password)
        .maybeSingle();

    if (error || !adminData) {
        return showAuthMessage('Akses ditolak: Username/Email atau Kata Sandi Admin tidak valid.');
    }

    const session = {
        id: adminData.id,
        username: adminData.username,
        name: adminData.full_name,
        role: selectedRole,
        loginAt: new Date().toISOString()
    };

    localStorage.setItem('jayphone_admin_session', JSON.stringify(session));
    await recordLoginLog(adminData.username, 'admin', selectedRole);

    showAuthMessage('Verifikasi Admin berhasil. Membuka Dashboard...', false);
    setTimeout(() => {
        const isInAdminFolder = window.location.pathname.includes('/admin/');
        window.location.href = isInAdminFolder ? 'dashboard.html' : 'admin/dashboard.html';
    }, 800);
}

function updateNavbarAuthUI() {
    const currentUser = JSON.parse(localStorage.getItem('jayphone_current_user'));
    const guestBtn = document.getElementById('navGuestBtn');
    const loggedBtn = document.getElementById('navLoggedBtn');
    const navUserName = document.getElementById('navUserName');

    if (!guestBtn || !loggedBtn) return;

    if (currentUser) {
        guestBtn.classList.add('hidden');
        loggedBtn.classList.remove('hidden');
        navUserName.textContent = currentUser.name.split(' ')[0];
    } else {
        guestBtn.classList.remove('hidden');
        loggedBtn.classList.add('hidden');
    }
}

function toggleUserDropdown() {
    document.getElementById('userProfileDropdown')?.classList.toggle('hidden');
}

function toggleInputPassword(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (!input || !icon) return;
    if (input.type === 'password') {
        input.type = 'text';
        icon.textContent = 'visibility_off';
    } else {
        input.type = 'password';
        icon.textContent = 'visibility';
    }
}

document.addEventListener('DOMContentLoaded', updateNavbarAuthUI);